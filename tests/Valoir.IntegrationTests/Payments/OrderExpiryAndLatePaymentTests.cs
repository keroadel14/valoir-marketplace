using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Valoir.Domain.Entities;
using Valoir.Domain.Enums;
using Valoir.Infrastructure.Persistence;
using Valoir.Infrastructure.Services;
using Valoir.IntegrationTests.Infrastructure;
using Valoir.IntegrationTests.Inventory;
using Xunit;

namespace Valoir.IntegrationTests.Payments;

/// <summary>
/// Unpaid-order expiry (ExpiredOrderReaper) and payments that arrive after the stock is gone.
/// Run against real PostgreSQL so the row locks are exercised.
/// </summary>
[Collection("PostgresRedis")]
public class OrderExpiryAndLatePaymentTests
{
    private static readonly TimeSpan Grace = TimeSpan.FromMinutes(2);
    private readonly PostgresRedisFixture _fx;
    public OrderExpiryAndLatePaymentTests(PostgresRedisFixture fx) => _fx = fx;

    /// <summary>An unpaid order holding <paramref name="quantity"/> units; its hold ends <paramref name="holdEndsIn"/> from now.</summary>
    private async Task<(Guid VariantId, Guid OrderId, string PiId)> SeedUnpaidOrderAsync(
        int stock, int quantity, TimeSpan holdEndsIn)
    {
        await using var db = await _fx.CreateMigratedContextAsync();
        var piId = "pi_" + Guid.NewGuid().ToString("N");
        var variantId = await InventoryTestData.SeedVariantAsync(db, stock);

        var order = Order.Create(Guid.NewGuid(), 0m, holdEndsIn);
        order.AttachPaymentIntent(piId);
        db.Orders.Add(order);
        await db.SaveChangesAsync();

        await new RedisInventoryReservationService(db)
            .ReserveAsync(variantId, order.Id, quantity, TimeSpan.FromMinutes(10));
        return (variantId, order.Id, piId);
    }

    private async Task<int> ReapAsync()
    {
        await using var db = _fx.CreateContext();
        return await ExpiredOrderReaper.ReapAsync(
            db, new RedisInventoryReservationService(db), DateTime.UtcNow, Grace,
            NullLogger.Instance, CancellationToken.None);
    }

    private static string PaymentSucceeded(string piId) =>
        WebhookHarness.PaymentEvent("evt_" + Guid.NewGuid().ToString("N"), "payment_intent.succeeded", piId);

    private async Task<int> PostAsync(string json)
    {
        await using var db = _fx.CreateContext();
        return await WebhookHarness.PostAsync(WebhookHarness.Create(db, "Development"), json);
    }

    private static Task<int> RefundsFor(ValoirDbContext db, Guid orderId) =>
        db.OutboxMessages.AsNoTracking()
            .CountAsync(m => m.Type == OutboxTypes.StripeRefund && m.IdempotencyKey == $"refund-full-{orderId:N}");

    // ------------------------------------------------------------------ Expiry

    [Fact]
    public async Task ExpiredUnpaidOrder_IsCancelled_AndItsStockIsReleased()
    {
        if (!_fx.IsReady) return;
        var (variantId, orderId, _) = await SeedUnpaidOrderAsync(stock: 10, quantity: 3, holdEndsIn: TimeSpan.FromMinutes(-10));

        (await ReapAsync()).Should().BeGreaterThanOrEqualTo(1);

        await using var check = _fx.CreateContext();
        (await check.Orders.AsNoTracking().SingleAsync(o => o.Id == orderId)).Status.Should().Be(OrderStatus.Cancelled);
        (await InventoryTestData.ReadVariantAsync(check, variantId)).Should().Be((10, 0));
        (await check.InventoryReservations.AsNoTracking().SingleAsync(r => r.OrderId == orderId)).IsReleased.Should().BeTrue();
    }

    [Fact]
    public async Task OrderStillInsideTheGracePeriod_IsLeftAlone()
    {
        if (!_fx.IsReady) return;
        // The hold ended one minute ago, but the grace period is two minutes.
        var (variantId, orderId, _) = await SeedUnpaidOrderAsync(stock: 10, quantity: 3, holdEndsIn: TimeSpan.FromMinutes(-1));

        await ReapAsync();

        await using var check = _fx.CreateContext();
        (await check.Orders.AsNoTracking().SingleAsync(o => o.Id == orderId)).Status.Should().Be(OrderStatus.PendingPayment);
        (await InventoryTestData.ReadVariantAsync(check, variantId)).Should().Be((10, 3));
    }

    [Fact]
    public async Task PaidOrder_IsNeverExpired_EvenWhenItsHoldEndedLongAgo()
    {
        if (!_fx.IsReady) return;
        var (variantId, orderId, piId) = await SeedUnpaidOrderAsync(stock: 10, quantity: 3, holdEndsIn: TimeSpan.FromMinutes(-30));

        // Payment arrives (and is processed) before the reaper looks at the order.
        (await PostAsync(PaymentSucceeded(piId))).Should().Be(200);
        await ReapAsync();

        await using var check = _fx.CreateContext();
        (await check.Orders.AsNoTracking().SingleAsync(o => o.Id == orderId)).Status.Should().Be(OrderStatus.Paid);
        (await InventoryTestData.ReadVariantAsync(check, variantId)).Should().Be((7, 0));
        (await RefundsFor(check, orderId)).Should().Be(0);
    }

    [Fact]
    public async Task RunningTheReaperTwice_DoesNotReleaseStockTwice()
    {
        if (!_fx.IsReady) return;
        var (variantId, orderId, _) = await SeedUnpaidOrderAsync(stock: 10, quantity: 4, holdEndsIn: TimeSpan.FromMinutes(-10));

        await ReapAsync();
        await ReapAsync();

        await using var check = _fx.CreateContext();
        (await InventoryTestData.ReadVariantAsync(check, variantId)).Should().Be((10, 0)); // not negative
        (await check.Orders.AsNoTracking().SingleAsync(o => o.Id == orderId)).Status.Should().Be(OrderStatus.Cancelled);
    }

    // ------------------------------------------------------------------ Late payments

    [Fact]
    public async Task PaymentArrivingAfterExpiry_IsRefundedExactlyOnce()
    {
        if (!_fx.IsReady) return;
        var (variantId, orderId, piId) = await SeedUnpaidOrderAsync(stock: 10, quantity: 3, holdEndsIn: TimeSpan.FromMinutes(-10));
        await ReapAsync();

        // Two different Stripe events for the same PaymentIntent.
        (await PostAsync(PaymentSucceeded(piId))).Should().Be(200);
        (await PostAsync(PaymentSucceeded(piId))).Should().Be(200);

        await using var check = _fx.CreateContext();
        var order = await check.Orders.AsNoTracking().SingleAsync(o => o.Id == orderId);
        order.Status.Should().Be(OrderStatus.Cancelled);
        (await InventoryTestData.ReadVariantAsync(check, variantId)).Should().Be((10, 0));
        (await RefundsFor(check, orderId)).Should().Be(1);
        (await check.VendorLedgerEntries.AsNoTracking().CountAsync(l => l.OrderId == orderId)).Should().Be(0);
    }

    [Fact]
    public async Task PaymentWhenAHoldWasAlreadyReleased_CancelsAndRefunds_InsteadOfPayingSellers()
    {
        if (!_fx.IsReady) return;
        var (variantId, orderId, piId) = await SeedUnpaidOrderAsync(stock: 10, quantity: 3, holdEndsIn: TimeSpan.FromMinutes(10));

        // Something released the hold while the order was still PendingPayment.
        await using (var db = _fx.CreateContext())
            await new RedisInventoryReservationService(db).ReleaseByOrderAsync(orderId);

        (await PostAsync(PaymentSucceeded(piId))).Should().Be(200);

        await using var check = _fx.CreateContext();
        (await check.Orders.AsNoTracking().SingleAsync(o => o.Id == orderId)).Status.Should().Be(OrderStatus.Cancelled);
        (await InventoryTestData.ReadVariantAsync(check, variantId)).Should().Be((10, 0));
        (await RefundsFor(check, orderId)).Should().Be(1);
        (await check.OutboxMessages.AsNoTracking().CountAsync(m => m.Type == OutboxTypes.StripeTransfer && m.IdempotencyKey!.Contains(orderId.ToString("N")))).Should().Be(0);
        (await check.VendorLedgerEntries.AsNoTracking().CountAsync(l => l.OrderId == orderId)).Should().Be(0);
    }

    [Fact]
    public async Task ReaperRacingWithPayment_LeavesOneConsistentOutcome()
    {
        if (!_fx.IsReady) return;
        var (variantId, orderId, piId) = await SeedUnpaidOrderAsync(stock: 10, quantity: 4, holdEndsIn: TimeSpan.FromMinutes(-10));

        var reaper = Task.Run(ReapAsync);
        var payment = Task.Run(() => PostAsync(PaymentSucceeded(piId)));
        await Task.WhenAll(reaper, payment);
        (await payment).Should().Be(200);

        await using var check = _fx.CreateContext();
        var order = await check.Orders.AsNoTracking().SingleAsync(o => o.Id == orderId);
        var stock = await InventoryTestData.ReadVariantAsync(check, variantId);
        var refunds = await RefundsFor(check, orderId);

        if (order.Status == OrderStatus.Paid)
        {
            stock.Should().Be((6, 0));   // the payment won: stock is sold
            refunds.Should().Be(0);
        }
        else
        {
            order.Status.Should().Be(OrderStatus.Cancelled); // the reaper won: stock is back, buyer is refunded
            stock.Should().Be((10, 0));
            refunds.Should().Be(1);
        }
    }
}
