using FluentAssertions;
using StackExchange.Redis;
using Valoir.Infrastructure.Services;
using Valoir.IntegrationTests.Infrastructure;
using Valoir.IntegrationTests.Inventory;
using Xunit;

namespace Valoir.IntegrationTests.Redis;

/// <summary>
/// Redis is a mirror of PostgreSQL. These tests check that the mirror follows the
/// database, and that Redis being down never breaks a checkout.
/// </summary>
[Collection("PostgresRedis")]
public class RedisInventoryConcurrencyTests
{
    private readonly PostgresRedisFixture _fx;
    public RedisInventoryConcurrencyTests(PostgresRedisFixture fx) => _fx = fx;

    [Fact]
    public async Task Mirror_FollowsDatabase_ThroughReserveConfirmRelease()
    {
        if (!_fx.IsRedisReady) return;
        await using var mux = await ConnectionMultiplexer.ConnectAsync(_fx.RedisConnectionString);
        var redis = mux.GetDatabase();
        await using var db = await _fx.CreateMigratedContextAsync();

        var variantId = await InventoryTestData.SeedVariantAsync(db, stock: 10);
        var paidOrder = await InventoryTestData.SeedOrderAsync(db);
        var cancelledOrder = await InventoryTestData.SeedOrderAsync(db);
        var service = new RedisInventoryReservationService(db, mux);

        await service.ReserveAsync(variantId, paidOrder, 3, TimeSpan.FromMinutes(10));
        await service.ReserveAsync(variantId, cancelledOrder, 2, TimeSpan.FromMinutes(10));
        ((int)await redis.StringGetAsync(RedisInventoryReservationService.ReservedKey(variantId))).Should().Be(5);
        ((int)await redis.StringGetAsync(RedisInventoryReservationService.HoldKey(variantId, paidOrder))).Should().Be(3);

        await service.ConfirmByOrderAsync(paidOrder);
        ((int)await redis.StringGetAsync(RedisInventoryReservationService.ReservedKey(variantId))).Should().Be(2);
        (await redis.KeyExistsAsync(RedisInventoryReservationService.HoldKey(variantId, paidOrder))).Should().BeFalse();

        await service.ReleaseByOrderAsync(cancelledOrder);
        (await redis.KeyExistsAsync(RedisInventoryReservationService.ReservedKey(variantId))).Should().BeFalse();
    }

    [Fact]
    public async Task StaleMirror_IsOverwrittenByNextWrite()
    {
        if (!_fx.IsRedisReady) return;
        await using var mux = await ConnectionMultiplexer.ConnectAsync(_fx.RedisConnectionString);
        var redis = mux.GetDatabase();
        await using var db = await _fx.CreateMigratedContextAsync();

        var variantId = await InventoryTestData.SeedVariantAsync(db, stock: 10);
        await redis.StringSetAsync(RedisInventoryReservationService.ReservedKey(variantId), 999);

        var orderId = await InventoryTestData.SeedOrderAsync(db);
        await new RedisInventoryReservationService(db, mux).ReserveAsync(variantId, orderId, 1, TimeSpan.FromMinutes(10));

        ((int)await redis.StringGetAsync(RedisInventoryReservationService.ReservedKey(variantId))).Should().Be(1);
    }

    [Fact]
    public async Task RedisDown_CheckoutStillWorks()
    {
        if (!_fx.IsReady) return;
        // Nothing listens on this port; abortConnect=false gives a multiplexer whose calls fail.
        await using var deadMux = await ConnectionMultiplexer.ConnectAsync(
            "127.0.0.1:1,abortConnect=false,connectTimeout=200,syncTimeout=200,asyncTimeout=200");
        await using var db = await _fx.CreateMigratedContextAsync();

        var variantId = await InventoryTestData.SeedVariantAsync(db, stock: 4);
        var orderId = await InventoryTestData.SeedOrderAsync(db);
        var service = new RedisInventoryReservationService(db, deadMux);

        await service.ReserveAsync(variantId, orderId, 2, TimeSpan.FromMinutes(10));
        (await InventoryTestData.ReadVariantAsync(db, variantId)).Should().Be((4, 2));

        await service.ConfirmByOrderAsync(orderId);
        (await InventoryTestData.ReadVariantAsync(db, variantId)).Should().Be((2, 0));
    }
}
