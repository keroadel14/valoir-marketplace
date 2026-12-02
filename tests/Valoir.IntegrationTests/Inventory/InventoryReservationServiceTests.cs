using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Valoir.Domain.Entities;
using Valoir.Domain.Exceptions;
using Valoir.Infrastructure.Services;
using Valoir.IntegrationTests.Infrastructure;
using Xunit;

namespace Valoir.IntegrationTests.Inventory;

/// <summary>
/// Reservation life cycle and concurrency against real PostgreSQL (row locks), without Redis.
/// Each concurrent operation uses its own DbContext, like separate HTTP requests do.
/// </summary>
[Collection("PostgresRedis")]
public class InventoryReservationServiceTests
{
    private readonly PostgresRedisFixture _fx;
    public InventoryReservationServiceTests(PostgresRedisFixture fx) => _fx = fx;

    [Fact]
    public async Task Confirm_SellsStock_AndClearsHold()
    {
        if (!_fx.IsReady) return;
        await using var db = await _fx.CreateMigratedContextAsync();
        var variantId = await InventoryTestData.SeedVariantAsync(db, stock: 10);
        var orderId = await InventoryTestData.SeedOrderAsync(db);

        var service = new RedisInventoryReservationService(db);
        await service.ReserveAsync(variantId, orderId, 3, TimeSpan.FromMinutes(10));
        (await InventoryTestData.ReadVariantAsync(db, variantId)).Should().Be((10, 3));

        var result = await service.ConfirmByOrderAsync(orderId);

        result.Confirmed.Should().Be(1);
        result.HasReleasedHolds.Should().BeFalse();
        (await InventoryTestData.ReadVariantAsync(db, variantId)).Should().Be((7, 0));
    }

    [Fact]
    public async Task Release_ReturnsStock_AndIsIdempotent()
    {
        if (!_fx.IsReady) return;
        await using var db = await _fx.CreateMigratedContextAsync();
        var variantId = await InventoryTestData.SeedVariantAsync(db, stock: 5);
        var orderId = await InventoryTestData.SeedOrderAsync(db);
        var service = new RedisInventoryReservationService(db);
        var reservationId = await service.ReserveAsync(variantId, orderId, 2, TimeSpan.FromMinutes(10));

        await service.ReleaseAsync(reservationId);
        await service.ReleaseAsync(reservationId);
        await service.ReleaseByOrderAsync(orderId);

        (await InventoryTestData.ReadVariantAsync(db, variantId)).Should().Be((5, 0));
    }

    [Fact]
    public async Task Confirm_AfterRelease_IsRefused_AndReportedByOrder()
    {
        if (!_fx.IsReady) return;
        await using var db = await _fx.CreateMigratedContextAsync();
        var variantId = await InventoryTestData.SeedVariantAsync(db, stock: 5);
        var orderId = await InventoryTestData.SeedOrderAsync(db);
        var service = new RedisInventoryReservationService(db);
        var reservationId = await service.ReserveAsync(variantId, orderId, 2, TimeSpan.FromMinutes(10));
        await service.ReleaseAsync(reservationId);

        var single = async () => await service.ConfirmAsync(reservationId);
        await single.Should().ThrowAsync<ReservationAlreadyReleasedException>();

        var byOrder = await service.ConfirmByOrderAsync(orderId);
        byOrder.Confirmed.Should().Be(0);
        byOrder.ReleasedReservationIds.Should().ContainSingle().Which.Should().Be(reservationId);
        (await InventoryTestData.ReadVariantAsync(db, variantId)).Should().Be((5, 0));
    }

    [Fact]
    public async Task Release_AfterConfirm_KeepsTheSale()
    {
        if (!_fx.IsReady) return;
        await using var db = await _fx.CreateMigratedContextAsync();
        var variantId = await InventoryTestData.SeedVariantAsync(db, stock: 5);
        var orderId = await InventoryTestData.SeedOrderAsync(db);
        var service = new RedisInventoryReservationService(db);
        var reservationId = await service.ReserveAsync(variantId, orderId, 2, TimeSpan.FromMinutes(10));
        await service.ConfirmAsync(reservationId);

        await service.ReleaseAsync(reservationId);
        await service.ReleaseByOrderAsync(orderId);

        (await InventoryTestData.ReadVariantAsync(db, variantId)).Should().Be((3, 0));
    }

    [Fact]
    public async Task ConcurrentReserves_NeverExceedStock()
    {
        if (!_fx.IsReady) return;
        Guid variantId;
        await using (var seed = await _fx.CreateMigratedContextAsync())
            variantId = await InventoryTestData.SeedVariantAsync(seed, stock: 5);

        var attempts = Enumerable.Range(0, 20).Select(async _ =>
        {
            await using var db = _fx.CreateContext();
            var orderId = await InventoryTestData.SeedOrderAsync(db);
            try
            {
                await new RedisInventoryReservationService(db)
                    .ReserveAsync(variantId, orderId, 1, TimeSpan.FromMinutes(10));
                return true;
            }
            catch (DomainException)
            {
                return false;
            }
        });

        var results = await Task.WhenAll(attempts);

        results.Count(ok => ok).Should().Be(5);
        await using var check = _fx.CreateContext();
        (await InventoryTestData.ReadVariantAsync(check, variantId)).Should().Be((5, 5));
        (await check.InventoryReservations.CountAsync(r => r.VariantId == variantId)).Should().Be(5);
    }

    [Fact]
    public async Task Reserve_AfterPriorSales_UsesRemainingStock()
    {
        if (!_fx.IsReady) return;
        Guid variantId;
        await using (var seed = await _fx.CreateMigratedContextAsync())
        {
            // 10 in stock, 8 sold: 2 left.
            variantId = await InventoryTestData.SeedVariantAsync(seed, stock: 10);
            var soldOrder = await InventoryTestData.SeedOrderAsync(seed);
            var service = new RedisInventoryReservationService(seed);
            await service.ReserveAsync(variantId, soldOrder, 8, TimeSpan.FromMinutes(10));
            await service.ConfirmByOrderAsync(soldOrder);
        }

        var attempts = Enumerable.Range(0, 10).Select(async _ =>
        {
            await using var db = _fx.CreateContext();
            var orderId = await InventoryTestData.SeedOrderAsync(db);
            try
            {
                await new RedisInventoryReservationService(db)
                    .ReserveAsync(variantId, orderId, 1, TimeSpan.FromMinutes(10));
                return true;
            }
            catch (DomainException)
            {
                return false;
            }
        });

        (await Task.WhenAll(attempts)).Count(ok => ok).Should().Be(2);
        await using var check = _fx.CreateContext();
        (await InventoryTestData.ReadVariantAsync(check, variantId)).Should().Be((2, 2));
    }

    [Fact]
    public async Task ConcurrentConfirms_OfSameHold_SellOnce()
    {
        if (!_fx.IsReady) return;
        Guid variantId, orderId;
        await using (var seed = await _fx.CreateMigratedContextAsync())
        {
            variantId = await InventoryTestData.SeedVariantAsync(seed, stock: 10);
            orderId = await InventoryTestData.SeedOrderAsync(seed);
            await new RedisInventoryReservationService(seed)
                .ReserveAsync(variantId, orderId, 4, TimeSpan.FromMinutes(10));
        }

        var confirms = Enumerable.Range(0, 10).Select(async _ =>
        {
            await using var db = _fx.CreateContext();
            return await new RedisInventoryReservationService(db).ConfirmByOrderAsync(orderId);
        });

        var results = await Task.WhenAll(confirms);

        results.Sum(r => r.Confirmed).Should().Be(1);
        await using var check = _fx.CreateContext();
        (await InventoryTestData.ReadVariantAsync(check, variantId)).Should().Be((6, 0));
    }

    [Fact]
    public async Task ConcurrentConfirmAndRelease_ExactlyOneWins()
    {
        if (!_fx.IsReady) return;

        for (var round = 0; round < 10; round++)
        {
            Guid variantId, orderId;
            await using (var seed = await _fx.CreateMigratedContextAsync())
            {
                variantId = await InventoryTestData.SeedVariantAsync(seed, stock: 10);
                orderId = await InventoryTestData.SeedOrderAsync(seed);
                await new RedisInventoryReservationService(seed)
                    .ReserveAsync(variantId, orderId, 3, TimeSpan.FromMinutes(10));
            }

            var confirm = Task.Run(async () =>
            {
                await using var db = _fx.CreateContext();
                await new RedisInventoryReservationService(db).ConfirmByOrderAsync(orderId);
            });
            var release = Task.Run(async () =>
            {
                await using var db = _fx.CreateContext();
                await new RedisInventoryReservationService(db).ReleaseByOrderAsync(orderId);
            });
            await Task.WhenAll(confirm, release);

            await using var check = _fx.CreateContext();
            var reservation = await check.InventoryReservations.AsNoTracking().SingleAsync(r => r.OrderId == orderId);
            (reservation.IsConfirmed ^ reservation.IsReleased).Should().BeTrue("exactly one terminal state");

            var expected = reservation.IsConfirmed ? (7, 0) : (10, 0);
            (await InventoryTestData.ReadVariantAsync(check, variantId)).Should().Be(expected);
        }
    }

    [Fact]
    public async Task Reserve_RefreshesVariantLoadedBeforeTheLock()
    {
        if (!_fx.IsReady) return;
        Guid variantId;
        await using (var seed = await _fx.CreateMigratedContextAsync())
            variantId = await InventoryTestData.SeedVariantAsync(seed, stock: 1);

        // Checkout loads the variant first, then reserves. Another buyer takes the
        // last unit in between: the reserve must see that, not the stale copy.
        await using var slow = _fx.CreateContext();
        var stale = await slow.ProductVariants.SingleAsync(v => v.Id == variantId);
        stale.AvailableQuantity.Should().Be(1);

        await using (var fast = _fx.CreateContext())
        {
            var fastOrder = await InventoryTestData.SeedOrderAsync(fast);
            await new RedisInventoryReservationService(fast)
                .ReserveAsync(variantId, fastOrder, 1, TimeSpan.FromMinutes(10));
        }

        var slowOrder = await InventoryTestData.SeedOrderAsync(slow);
        var act = async () => await new RedisInventoryReservationService(slow)
            .ReserveAsync(variantId, slowOrder, 1, TimeSpan.FromMinutes(10));

        await act.Should().ThrowAsync<DomainException>().WithMessage("*Insufficient stock*");
    }

    [Fact]
    public async Task OrderWithTwoHoldsOnTheSameVariant_ConfirmsBoth()
    {
        if (!_fx.IsReady) return;
        await using var db = await _fx.CreateMigratedContextAsync();
        var variantId = await InventoryTestData.SeedVariantAsync(db, stock: 10);
        var orderId = await InventoryTestData.SeedOrderAsync(db);
        var service = new RedisInventoryReservationService(db);
        await service.ReserveAsync(variantId, orderId, 2, TimeSpan.FromMinutes(10));
        await service.ReserveAsync(variantId, orderId, 3, TimeSpan.FromMinutes(10));

        await using var webhook = _fx.CreateContext();
        var result = await new RedisInventoryReservationService(webhook).ConfirmByOrderAsync(orderId);

        result.Confirmed.Should().Be(2);
        (await InventoryTestData.ReadVariantAsync(webhook, variantId)).Should().Be((5, 0));
    }

    [Fact]
    public async Task OrderWithTwoHoldsOnTheSameVariant_ReleasesBoth()
    {
        if (!_fx.IsReady) return;
        await using var db = await _fx.CreateMigratedContextAsync();
        var variantId = await InventoryTestData.SeedVariantAsync(db, stock: 10);
        var orderId = await InventoryTestData.SeedOrderAsync(db);
        var service = new RedisInventoryReservationService(db);
        await service.ReserveAsync(variantId, orderId, 2, TimeSpan.FromMinutes(10));
        await service.ReserveAsync(variantId, orderId, 3, TimeSpan.FromMinutes(10));

        await using var other = _fx.CreateContext();
        await new RedisInventoryReservationService(other).ReleaseByOrderAsync(orderId);

        (await InventoryTestData.ReadVariantAsync(other, variantId)).Should().Be((10, 0));
    }
}
