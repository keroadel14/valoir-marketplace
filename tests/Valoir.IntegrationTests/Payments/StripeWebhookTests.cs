using System.Text;
using FluentAssertions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Logging.Abstractions;
using Valoir.Domain.Enums;
using Valoir.Infrastructure.Persistence;
using Valoir.Infrastructure.Services;
using Valoir.IntegrationTests.Infrastructure;
using Valoir.IntegrationTests.Inventory;
using Valoir.WebApi.Controllers;
using Xunit;

namespace Valoir.IntegrationTests.Payments;

internal static class WebhookHarness
{
    public static StripeWebhookController Create(ValoirDbContext db, string environment, string? webhookSecret = null)
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["Stripe:WebhookSecret"] = webhookSecret })
            .Build();

        return new StripeWebhookController(
            db,
            config,
            new TestEnvironment(environment),
            NullLogger<StripeWebhookController>.Instance,
            new RedisInventoryReservationService(db));
    }

    public static async Task<int> PostAsync(StripeWebhookController controller, string json, string? signature = null)
    {
        var http = new DefaultHttpContext();
        http.Request.Body = new MemoryStream(Encoding.UTF8.GetBytes(json));
        if (signature is not null) http.Request.Headers["Stripe-Signature"] = signature;
        controller.ControllerContext = new ControllerContext { HttpContext = http };

        var result = await controller.Handle(CancellationToken.None);
        return result switch
        {
            ObjectResult o => o.StatusCode ?? 200,
            StatusCodeResult s => s.StatusCode,
            _ => throw new InvalidOperationException($"Unexpected result {result.GetType().Name}")
        };
    }

    public static string PaymentEvent(string eventId, string type, string paymentIntentId) =>
        "{\"id\":\"" + eventId + "\",\"type\":\"" + type +
        "\",\"data\":{\"object\":{\"id\":\"" + paymentIntentId + "\",\"object\":\"payment_intent\"}}}";

    private sealed class TestEnvironment : IWebHostEnvironment
    {
        public TestEnvironment(string name) => EnvironmentName = name;
        public string EnvironmentName { get; set; }
        public string ApplicationName { get; set; } = "Valoir.WebApi";
        public string WebRootPath { get; set; } = "";
        public IFileProvider WebRootFileProvider { get; set; } = new NullFileProvider();
        public string ContentRootPath { get; set; } = "";
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }
}

/// <summary>Configuration guards; they answer before touching the database.</summary>
public class StripeWebhookSecurityTests
{
    private static ValoirDbContext InMemory() => new(
        new DbContextOptionsBuilder<ValoirDbContext>().UseInMemoryDatabase("webhook-" + Guid.NewGuid()).Options);

    [Theory]
    [InlineData("Production")]
    [InlineData("Staging")]
    public async Task UnsignedEvent_WithoutSecret_IsRefusedOutsideDevelopment(string environment)
    {
        await using var db = InMemory();
        var controller = WebhookHarness.Create(db, environment, webhookSecret: null);

        var status = await WebhookHarness.PostAsync(controller,
            WebhookHarness.PaymentEvent("evt_unsigned", "payment_intent.succeeded", "pi_x"));

        status.Should().Be(StatusCodes.Status503ServiceUnavailable);
        (await db.ProcessedStripeEvents.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task EventWithBadSignature_IsRejected()
    {
        await using var db = InMemory();
        var controller = WebhookHarness.Create(db, "Production", webhookSecret: "whsec_test_secret");

        var status = await WebhookHarness.PostAsync(controller,
            WebhookHarness.PaymentEvent("evt_forged", "payment_intent.succeeded", "pi_x"),
            signature: "t=1,v1=forged");

        status.Should().Be(StatusCodes.Status400BadRequest);
        (await db.ProcessedStripeEvents.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task EventWithoutSignatureHeader_IsRejected_WhenSecretConfigured()
    {
        await using var db = InMemory();
        var controller = WebhookHarness.Create(db, "Development", webhookSecret: "whsec_test_secret");

        var status = await WebhookHarness.PostAsync(controller,
            WebhookHarness.PaymentEvent("evt_nosig", "payment_intent.succeeded", "pi_x"));

        status.Should().Be(StatusCodes.Status400BadRequest);
    }

    [Fact]
    public async Task UnsignedEvent_WithoutId_IsRejected_InDevelopment()
    {
        await using var db = InMemory();
        var controller = WebhookHarness.Create(db, "Development");

        var status = await WebhookHarness.PostAsync(controller, """{"type":"payment_intent.succeeded"}""");

        status.Should().Be(StatusCodes.Status400BadRequest);
    }
}

/// <summary>Payment flow against real PostgreSQL (Development: unsigned events allowed).</summary>
[Collection("PostgresRedis")]
public class StripeWebhookPaymentTests
{
    private readonly PostgresRedisFixture _fx;
    public StripeWebhookPaymentTests(PostgresRedisFixture fx) => _fx = fx;

    private async Task<(Guid VariantId, Guid OrderId, string PiId)> SeedReservedOrderAsync(int stock, int quantity)
    {
        await using var db = await _fx.CreateMigratedContextAsync();
        var piId = "pi_" + Guid.NewGuid().ToString("N");
        var variantId = await InventoryTestData.SeedVariantAsync(db, stock);
        var orderId = await InventoryTestData.SeedOrderAsync(db, piId);
        await new RedisInventoryReservationService(db).ReserveAsync(variantId, orderId, quantity, TimeSpan.FromMinutes(10));
        return (variantId, orderId, piId);
    }

    [Fact]
    public async Task PaymentSucceeded_SellsReservedStock_InsteadOfReleasingIt()
    {
        if (!_fx.IsReady) return;
        var (variantId, orderId, piId) = await SeedReservedOrderAsync(stock: 10, quantity: 3);

        await using var db = _fx.CreateContext();
        var status = await WebhookHarness.PostAsync(WebhookHarness.Create(db, "Development"),
            WebhookHarness.PaymentEvent("evt_" + Guid.NewGuid().ToString("N"), "payment_intent.succeeded", piId));

        status.Should().Be(200);
        await using var check = _fx.CreateContext();
        (await InventoryTestData.ReadVariantAsync(check, variantId)).Should().Be((7, 0));
        (await check.Orders.AsNoTracking().SingleAsync(o => o.Id == orderId)).Status.Should().Be(OrderStatus.Paid);
        (await check.InventoryReservations.AsNoTracking().SingleAsync(r => r.OrderId == orderId)).IsConfirmed.Should().BeTrue();
    }

    [Fact]
    public async Task SameEventDeliveredConcurrently_IsProcessedOnce()
    {
        if (!_fx.IsReady) return;
        var (variantId, orderId, piId) = await SeedReservedOrderAsync(stock: 10, quantity: 2);
        var eventJson = WebhookHarness.PaymentEvent("evt_" + Guid.NewGuid().ToString("N"), "payment_intent.succeeded", piId);

        var deliveries = Enumerable.Range(0, 8).Select(async _ =>
        {
            await using var db = _fx.CreateContext();
            return await WebhookHarness.PostAsync(WebhookHarness.Create(db, "Development"), eventJson);
        });

        var statuses = await Task.WhenAll(deliveries);

        statuses.Should().OnlyContain(s => s == 200);
        await using var check = _fx.CreateContext();
        (await InventoryTestData.ReadVariantAsync(check, variantId)).Should().Be((8, 0));
        (await check.Orders.AsNoTracking().SingleAsync(o => o.Id == orderId)).Status.Should().Be(OrderStatus.Paid);
    }

    [Fact]
    public async Task SucceededAndFailedRacing_LeaveOneConsistentOutcome()
    {
        if (!_fx.IsReady) return;
        var (variantId, orderId, piId) = await SeedReservedOrderAsync(stock: 10, quantity: 4);

        var succeeded = Task.Run(async () =>
        {
            await using var db = _fx.CreateContext();
            return await WebhookHarness.PostAsync(WebhookHarness.Create(db, "Development"),
                WebhookHarness.PaymentEvent("evt_" + Guid.NewGuid().ToString("N"), "payment_intent.succeeded", piId));
        });
        var failed = Task.Run(async () =>
        {
            await using var db = _fx.CreateContext();
            return await WebhookHarness.PostAsync(WebhookHarness.Create(db, "Development"),
                WebhookHarness.PaymentEvent("evt_" + Guid.NewGuid().ToString("N"), "payment_intent.payment_failed", piId));
        });

        (await Task.WhenAll(succeeded, failed)).Should().OnlyContain(s => s == 200);

        await using var check = _fx.CreateContext();
        var order = await check.Orders.AsNoTracking().SingleAsync(o => o.Id == orderId);
        var stock = await InventoryTestData.ReadVariantAsync(check, variantId);
        if (order.Status == OrderStatus.Paid)
            stock.Should().Be((6, 0));
        else
        {
            order.Status.Should().Be(OrderStatus.Cancelled);
            stock.Should().Be((10, 0));
        }
    }

    [Fact]
    public async Task UnknownPaymentIntent_IsAcknowledged()
    {
        if (!_fx.IsReady) return;
        await using var db = await _fx.CreateMigratedContextAsync();

        var status = await WebhookHarness.PostAsync(WebhookHarness.Create(db, "Development"),
            WebhookHarness.PaymentEvent("evt_" + Guid.NewGuid().ToString("N"), "payment_intent.succeeded", "pi_missing"));

        status.Should().Be(200);
    }
}
