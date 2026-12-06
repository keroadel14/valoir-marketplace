using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Valoir.Application.Buyer;
using Valoir.Application.Common.Interfaces;
using Valoir.Domain.Entities;
using Valoir.Domain.Enums;
using Valoir.Domain.Exceptions;
using Valoir.Infrastructure.Persistence;
using Valoir.Infrastructure.Services;
using Valoir.IntegrationTests.Infrastructure;
using Xunit;

namespace Valoir.IntegrationTests.Payments;

/// <summary>Checkout must leave no half-created orders or stuck holds, whatever step fails.</summary>
[Collection("PostgresRedis")]
public class CheckoutAtomicityTests
{
    private readonly PostgresRedisFixture _fx;
    public CheckoutAtomicityTests(PostgresRedisFixture fx) => _fx = fx;

    private sealed class FakeUser : ICurrentUserService
    {
        public FakeUser(Guid id) => UserId = id;
        public Guid? UserId { get; }
        public string? Email => "buyer@example.test";
        public bool IsAuthenticated => true;
        public bool IsInRole(string role) => true;
        public string? IpAddress => null;
        public string? CorrelationId => null;
    }

    /// <summary>Real reservation service, but the Nth reservation fails (e.g. a concurrent buyer took the last unit).</summary>
    private sealed class FailingOnNthReserve : IInventoryReservationService
    {
        private readonly IInventoryReservationService _inner;
        private readonly int _failOn;
        private int _calls;
        public FailingOnNthReserve(IInventoryReservationService inner, int failOn) { _inner = inner; _failOn = failOn; }

        public Task<Guid> ReserveAsync(Guid variantId, Guid orderId, int quantity, TimeSpan ttl, CancellationToken ct = default)
            => ++_calls == _failOn
                ? throw new DomainException("Insufficient stock (simulated race).")
                : _inner.ReserveAsync(variantId, orderId, quantity, ttl, ct);
        public Task ConfirmAsync(Guid reservationId, CancellationToken ct = default) => _inner.ConfirmAsync(reservationId, ct);
        public Task ReleaseAsync(Guid reservationId, CancellationToken ct = default) => _inner.ReleaseAsync(reservationId, ct);
        public Task<OrderInventoryConfirmation> ConfirmByOrderAsync(Guid orderId, CancellationToken ct = default) => _inner.ConfirmByOrderAsync(orderId, ct);
        public Task ReleaseByOrderAsync(Guid orderId, CancellationToken ct = default) => _inner.ReleaseByOrderAsync(orderId, ct);
    }

    private sealed class FakeStripe : IStripeConnectService
    {
        private readonly bool _failPaymentIntent;
        public string? LastCurrency { get; private set; }
        public FakeStripe(bool failPaymentIntent) => _failPaymentIntent = failPaymentIntent;

        public Task<(string PaymentIntentId, string ClientSecret)> CreatePaymentIntentAsync(
            long amountCents, string currency, string? idempotencyKey, IReadOnlyDictionary<string, string>? metadata = null, CancellationToken ct = default)
        {
            LastCurrency = currency;
            if (_failPaymentIntent) throw new InvalidOperationException("Stripe is down.");
            return Task.FromResult(("pi_" + Guid.NewGuid().ToString("N"), "secret"));
        }
        public Task<string> CreateConnectedAccountOnboardingLinkAsync(Guid boutiqueId, string refreshUrl, string returnUrl, CancellationToken ct = default) => throw new NotSupportedException();
        public Task<(bool DetailsSubmitted, bool ChargesEnabled, bool PayoutsEnabled, string? AccountId)> GetAccountStatusAsync(string stripeAccountId, CancellationToken ct = default) => throw new NotSupportedException();
        public Task<string> CreateTransferAsync(string destinationAccountId, long amountCents, string currency, string? transferGroup, string? idempotencyKey, CancellationToken ct = default) => throw new NotSupportedException();
        public Task<string> CreateRefundAsync(string paymentIntentId, long? amountCents, string? reason, string? idempotencyKey, CancellationToken ct = default) => throw new NotSupportedException();
        public Task<string> CreateTransferReversalAsync(string transferId, long? amountCents, string? idempotencyKey, CancellationToken ct = default) => throw new NotSupportedException();
    }

    private async Task<(Guid V1, Guid V2)> SeedTwoPublishedVariantsAsync()
    {
        await using var db = await _fx.CreateMigratedContextAsync();
        var suffix = Guid.NewGuid().ToString("N")[..8];

        var boutique = Boutique.Create(Guid.NewGuid(), $"Boutique {suffix}", $"boutique-{suffix}");
        boutique.Approve(Guid.NewGuid());
        db.Boutiques.Add(boutique);

        var product = Product.Create(boutique.Id, $"Piece {suffix}", $"piece-{suffix}", 100m);
        product.Publish();
        db.Products.Add(product);

        var v1 = ProductVariant.Create(product.Id, $"A-{suffix}", 5);
        var v2 = ProductVariant.Create(product.Id, $"B-{suffix}", 5);
        db.ProductVariants.AddRange(v1, v2);
        await db.SaveChangesAsync();
        return (v1.Id, v2.Id);
    }

    private static CreateOrderCommand TwoLines(Guid v1, Guid v2) =>
        new(null, new[] { new CheckoutLineDto(v1, 2), new CheckoutLineDto(v2, 1) }, 0m);

    [Fact]
    public async Task WhenALaterReservationFails_NothingIsLeftBehind()
    {
        if (!_fx.IsReady) return;
        var (v1, v2) = await SeedTwoPublishedVariantsAsync();
        var buyerId = Guid.NewGuid();

        await using (var db = _fx.CreateContext())
        {
            var handler = new CreateOrderHandler(
                db, new FakeUser(buyerId),
                new FailingOnNthReserve(new RedisInventoryReservationService(db), failOn: 2),
                new FakeStripe(failPaymentIntent: false));

            var act = () => handler.Handle(TwoLines(v1, v2), CancellationToken.None);
            await act.Should().ThrowAsync<DomainException>();
        }

        await using var check = _fx.CreateContext();
        (await check.Orders.AsNoTracking().CountAsync(o => o.BuyerId == buyerId)).Should().Be(0);
        var rows = await check.ProductVariants.AsNoTracking().Where(v => v.Id == v1 || v.Id == v2).ToListAsync();
        rows.Should().OnlyContain(v => v.ReservedQuantity == 0 && v.StockQuantity == 5);
        (await check.InventoryReservations.AsNoTracking().CountAsync(r => r.VariantId == v1 || r.VariantId == v2)).Should().Be(0);
    }

    [Fact]
    public async Task WhenThePaymentIntentFails_TheOrderIsCancelled_AndTheStockIsReleased()
    {
        if (!_fx.IsReady) return;
        var (v1, v2) = await SeedTwoPublishedVariantsAsync();
        var buyerId = Guid.NewGuid();

        await using (var db = _fx.CreateContext())
        {
            var handler = new CreateOrderHandler(
                db, new FakeUser(buyerId), new RedisInventoryReservationService(db), new FakeStripe(failPaymentIntent: true));

            var act = () => handler.Handle(TwoLines(v1, v2), CancellationToken.None);
            await act.Should().ThrowAsync<InvalidOperationException>().WithMessage("Stripe is down.");
        }

        await using var check = _fx.CreateContext();
        var order = await check.Orders.AsNoTracking().SingleAsync(o => o.BuyerId == buyerId);
        order.Status.Should().Be(OrderStatus.Cancelled);
        var rows = await check.ProductVariants.AsNoTracking().Where(v => v.Id == v1 || v.Id == v2).ToListAsync();
        rows.Should().OnlyContain(v => v.ReservedQuantity == 0 && v.StockQuantity == 5);
        (await check.InventoryReservations.AsNoTracking().Where(r => r.OrderId == order.Id).AllAsync(r => r.IsReleased)).Should().BeTrue();
    }

    [Fact]
    public async Task SuccessfulCheckout_HoldsTheStock_AndChargesInThePlatformCurrency()
    {
        if (!_fx.IsReady) return;
        var (v1, v2) = await SeedTwoPublishedVariantsAsync();
        var buyerId = Guid.NewGuid();
        var stripe = new FakeStripe(failPaymentIntent: false);

        CreateOrderResult result;
        await using (var db = _fx.CreateContext())
        {
            var handler = new CreateOrderHandler(db, new FakeUser(buyerId), new RedisInventoryReservationService(db), stripe);
            result = await handler.Handle(TwoLines(v1, v2), CancellationToken.None);
        }

        result.TotalAmount.Should().Be(300m);
        stripe.LastCurrency.Should().Be(Valoir.Application.Common.PlatformCurrency.Code);

        await using var check = _fx.CreateContext();
        var order = await check.Orders.AsNoTracking().SingleAsync(o => o.Id == result.OrderId);
        order.Status.Should().Be(OrderStatus.PendingPayment);
        order.StripePaymentIntentId.Should().Be(result.PaymentIntentId);
        (await check.ProductVariants.AsNoTracking().SingleAsync(v => v.Id == v1)).ReservedQuantity.Should().Be(2);
        (await check.ProductVariants.AsNoTracking().SingleAsync(v => v.Id == v2)).ReservedQuantity.Should().Be(1);
    }
}
