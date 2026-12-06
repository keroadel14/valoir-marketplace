using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Npgsql;
using Valoir.Application.Common;
using Valoir.Application.Common.Interfaces;
using Valoir.Domain.Entities;
using Valoir.Domain.Enums;
using Valoir.Infrastructure.Persistence;
using Valoir.Infrastructure.Services;

namespace Valoir.WebApi.Controllers;

/// <summary>
/// Stripe webhook endpoint.
///
/// Guarantees:
///   - Outside Development/Testing every event must carry a valid Stripe signature.
///     Without a configured webhook secret the endpoint answers 503 and processes nothing.
///   - Each Stripe event id is processed at most once: the id is claimed in
///     ProcessedStripeEvents (unique index) inside the same transaction as all side effects.
///   - Only a unique-violation on that exact index counts as "duplicate". Any other
///     database error rolls back and returns 500 so Stripe retries.
/// </summary>
[ApiController]
[Route("api/v1/webhooks/stripe")]
[AllowAnonymous]
public class StripeWebhookController : ControllerBase
{
    internal const string ProcessedEventUniqueIndex = "IX_ProcessedStripeEvents_EventId";

    private readonly ValoirDbContext _db;
    private readonly IConfiguration _config;
    private readonly IWebHostEnvironment _env;
    private readonly ILogger<StripeWebhookController> _logger;
    private readonly IInventoryReservationService _inventory;

    public StripeWebhookController(
        ValoirDbContext db,
        IConfiguration config,
        IWebHostEnvironment env,
        ILogger<StripeWebhookController> logger,
        IInventoryReservationService inventory)
    {
        _db = db;
        _config = config;
        _env = env;
        _logger = logger;
        _inventory = inventory;
    }

    private bool UnsignedAllowed => _env.IsDevelopment() || _env.IsEnvironment("Testing");

    [HttpPost]
    public async Task<IActionResult> Handle(CancellationToken ct)
    {
        var json = await new StreamReader(Request.Body).ReadToEndAsync(ct);
        var signature = Request.Headers["Stripe-Signature"].ToString();
        var webhookSecret = FirstNonEmpty(
            _config["Stripe:WebhookSecret"],
            Environment.GetEnvironmentVariable("STRIPE_WEBHOOK_SECRET"));

        if (webhookSecret is not null)
        {
            if (string.IsNullOrWhiteSpace(signature))
                return BadRequest(new { error = "Missing Stripe-Signature header." });

            Stripe.Event stripeEvent;
            try
            {
                stripeEvent = Stripe.EventUtility.ConstructEvent(json, signature, webhookSecret);
            }
            catch (Stripe.StripeException ex)
            {
                _logger.LogWarning("Stripe webhook rejected: {Reason}", ex.Message);
                return BadRequest(new { error = "Invalid signature." });
            }

            return await ProcessEventAsync(stripeEvent.Id, stripeEvent.Type, stripeEvent, ct);
        }

        if (!UnsignedAllowed)
        {
            // 503 (not 200): Stripe keeps retrying, so no event is lost once the secret is set.
            _logger.LogCritical(
                "Stripe webhook received in {Environment} but Stripe:WebhookSecret / STRIPE_WEBHOOK_SECRET " +
                "is not configured. Unsigned events are refused outside Development.",
                _env.EnvironmentName);
            return StatusCode(StatusCodes.Status503ServiceUnavailable,
                new { error = "Stripe webhooks are not configured on this server." });
        }

        // Development only: accept unsigned payloads (e.g. hand-written curl tests).
        _logger.LogWarning("Accepting UNSIGNED Stripe webhook ({Environment} only).", _env.EnvironmentName);

        JsonElement root;
        try
        {
            using var doc = JsonDocument.Parse(json);
            root = doc.RootElement.Clone();
        }
        catch (JsonException)
        {
            return BadRequest(new { error = "Body is not valid JSON." });
        }

        // A made-up id would defeat idempotency, so an event without one is rejected.
        var eventId = root.TryGetProperty("id", out var idEl) ? idEl.GetString() : null;
        var eventType = root.TryGetProperty("type", out var typeEl) ? typeEl.GetString() : null;
        if (string.IsNullOrWhiteSpace(eventId) || string.IsNullOrWhiteSpace(eventType))
            return BadRequest(new { error = "Event must contain 'id' and 'type'." });

        return await ProcessEventAsync(eventId, eventType, root, ct);
    }

    private async Task<IActionResult> ProcessEventAsync(string eventId, string eventType, object payload, CancellationToken ct)
    {
        // Fast path for Stripe's normal retries; the unique index below is the real guarantee.
        if (await _db.ProcessedStripeEvents.AsNoTracking().AnyAsync(e => e.EventId == eventId, ct))
        {
            _logger.LogInformation("Duplicate Stripe event {EventId} ignored", eventId);
            return Ok(new { status = "duplicate" });
        }

        IDbContextTransaction? tx = _db.Database.IsRelational()
            ? await _db.Database.BeginTransactionAsync(ct)
            : null;
        var claimed = false;

        try
        {
            // 1. Claim the event id. A concurrent delivery of the same event blocks here
            //    until the first transaction finishes, then fails with a unique violation.
            _db.ProcessedStripeEvents.Add(ProcessedStripeEvent.Create(eventId, eventType, "ok"));
            await _db.SaveChangesAsync(ct);
            claimed = true;

            // 2. Business effects, same transaction.
            switch (eventType)
            {
                case "payment_intent.succeeded":
                    await OnPaymentSucceededAsync(payload, ct);
                    break;
                case "payment_intent.payment_failed":
                    await OnPaymentFailedAsync(payload, ct);
                    break;
                case "account.updated":
                    await OnAccountUpdatedAsync(payload, ct);
                    break;
                default:
                    _logger.LogInformation("Unhandled Stripe event type {Type}", eventType);
                    break;
            }

            await _db.SaveChangesAsync(ct);
            if (tx is not null) await tx.CommitAsync(ct);
            return Ok(new { status = "processed" });
        }
        catch (DbUpdateException ex) when (!claimed && IsDuplicateEventViolation(ex))
        {
            await RollbackAsync(tx);
            _logger.LogInformation("Duplicate Stripe event {EventId} ignored (concurrent delivery)", eventId);
            return Ok(new { status = "duplicate" });
        }
        catch (Exception ex)
        {
            await RollbackAsync(tx);
            // Nothing was committed, including the claim, so Stripe's retry runs it again.
            _logger.LogError(ex, "Error processing Stripe event {EventId} type={Type}", eventId, eventType);
            return StatusCode(StatusCodes.Status500InternalServerError);
        }
        finally
        {
            if (tx is not null) await tx.DisposeAsync();
        }
    }

    private async Task RollbackAsync(IDbContextTransaction? tx)
    {
        if (tx is not null)
            await tx.RollbackAsync(CancellationToken.None);
        _db.ChangeTracker.Clear();
    }

    /// <summary>True only for a unique violation on ProcessedStripeEvents.EventId.</summary>
    internal static bool IsDuplicateEventViolation(DbUpdateException ex) =>
        ex.InnerException is PostgresException
        {
            SqlState: PostgresErrorCodes.UniqueViolation,
            ConstraintName: ProcessedEventUniqueIndex
        };

    private async Task OnPaymentSucceededAsync(object payload, CancellationToken ct)
    {
        var piId = ExtractPaymentIntentId(payload);
        if (string.IsNullOrEmpty(piId)) return;

        var order = await LockOrderByPaymentIntentAsync(piId, ct);
        if (order is null)
        {
            _logger.LogWarning("No order for PaymentIntent {PiId}", piId);
            return;
        }

        if (order.Status == OrderStatus.Cancelled)
        {
            // Money arrived for an order whose stock was already given back (typically the hold
            // expired while the buyer was still on the payment page). The goods cannot be
            // promised any more, so the whole payment goes back to the buyer via the outbox.
            _logger.LogWarning(
                "LATE PAYMENT FOR CANCELLED ORDER: order {OrderNumber} ({OrderId}), PaymentIntent {PiId}. " +
                "Stock was released; a full refund is queued.",
                order.OrderNumber, order.Id, piId);
            await QueueFullRefundAsync(order, piId, ct);
            return;
        }

        if (order.Status != OrderStatus.PendingPayment)
            return; // already paid / further along: nothing to do

        // 0. If any hold of this order was already released, the stock may be sold to someone
        //    else. Do not mark the order paid and never pay sellers: cancel it, free whatever
        //    is still held, and refund the buyer in full.
        var hasReleasedHold = await _db.InventoryReservations.AsNoTracking()
            .AnyAsync(r => r.OrderId == order.Id && r.IsReleased, ct);
        if (hasReleasedHold)
        {
            _logger.LogError(
                "PAYMENT WITH RELEASED STOCK: order {OrderNumber} ({OrderId}), PaymentIntent {PiId}. " +
                "Order cancelled, no seller payout created, full refund queued.",
                order.OrderNumber, order.Id, piId);
            order.MarkFailedOrCancelled();
            await _inventory.ReleaseByOrderAsync(order.Id, ct);
            await QueueFullRefundAsync(order, piId, ct);
            return;
        }

        // 1. Inventory first: turn every hold into a sale. Holds are confirmed, never released,
        //    on this path; releasing them first would hand the sold stock back to the shelf.
        var inventory = await _inventory.ConfirmByOrderAsync(order.Id, ct);
        if (inventory.HasReleasedHolds)
        {
            // A hold was released between the check above and the confirmation. Throwing rolls
            // back this whole event (including the confirmations just made); Stripe retries it
            // and step 0 then takes the refund path.
            throw new InvalidOperationException(
                $"Order {order.OrderNumber}: hold(s) released while confirming payment " +
                $"({string.Join(", ", inventory.ReleasedReservationIds)}); the event will be retried.");
        }

        // 2. Then the order.
        order.MarkPaid();

        // 3. Payouts and ledger, via the outbox, in the same transaction.
        foreach (var vo in order.VendorOrders)
        {
            var boutique = await _db.Boutiques.AsNoTracking().FirstOrDefaultAsync(b => b.Id == vo.BoutiqueId, ct);
            if (boutique?.StripeAccountId is null) continue;
            if (boutique.PayoutHoldEnabled) continue;

            var amountCents = (long)(vo.VendorNetPayout * 100);
            if (amountCents <= 0) continue;
            var key = $"xfer-{vo.Id:N}-{amountCents}";
            var payloadJson = JsonSerializer.Serialize(new StripeTransferPayload(
                boutique.StripeAccountId, amountCents, PlatformCurrency.Code, order.OrderNumber, key, vo.Id));
            _db.OutboxMessages.Add(OutboxMessage.Create(OutboxTypes.StripeTransfer, payloadJson, key));

            _db.VendorLedgerEntries.Add(VendorLedgerEntry.Create(
                vo.BoutiqueId, LedgerTransactionType.Sale, vo.Subtotal, vo.Id, order.Id,
                notes: "Sale", idempotencyKey: $"ledger-sale-{vo.Id:N}"));
            _db.VendorLedgerEntries.Add(VendorLedgerEntry.Create(
                vo.BoutiqueId, LedgerTransactionType.Commission, -vo.CommissionAmount, vo.Id, order.Id,
                notes: "Platform commission", idempotencyKey: $"ledger-comm-{vo.Id:N}"));
        }
        // SaveChanges + commit happen in ProcessEventAsync.
    }

    /// <summary>
    /// Queues one full refund for the order. The idempotency key is per order, so a second
    /// event for the same PaymentIntent (different Stripe event id) cannot refund twice.
    /// </summary>
    private async Task QueueFullRefundAsync(Order order, string piId, CancellationToken ct)
    {
        var key = $"refund-full-{order.Id:N}";
        var queued = await _db.OutboxMessages.AsNoTracking().AnyAsync(m => m.IdempotencyKey == key, ct)
            || _db.ChangeTracker.Entries<OutboxMessage>().Any(e => e.Entity.IdempotencyKey == key);
        if (queued) return;

        var payload = JsonSerializer.Serialize(new StripeRefundPayload(piId, null, "requested_by_customer", key));
        _db.OutboxMessages.Add(OutboxMessage.Create(OutboxTypes.StripeRefund, payload, key));
    }

    private async Task OnPaymentFailedAsync(object payload, CancellationToken ct)
    {
        var piId = ExtractPaymentIntentId(payload);
        if (string.IsNullOrEmpty(piId)) return;

        var order = await LockOrderByPaymentIntentAsync(piId, ct);
        if (order is null) return;
        if (order.Status != OrderStatus.PendingPayment) return;

        order.MarkFailedOrCancelled();
        await _inventory.ReleaseByOrderAsync(order.Id, ct);
    }

    /// <summary>
    /// Locks the order row so a "succeeded" and a "failed" event for the same PaymentIntent
    /// (different event ids) cannot both act on the order at the same time.
    /// </summary>
    private async Task<Order?> LockOrderByPaymentIntentAsync(string piId, CancellationToken ct)
    {
        if (_db.Database.IsRelational())
        {
            await _db.Database.ExecuteSqlInterpolatedAsync(
                $"SELECT 1 FROM \"Orders\" WHERE \"StripePaymentIntentId\" = {piId} FOR UPDATE", ct);
        }

        return await _db.Orders
            .Include(o => o.VendorOrders)
            .FirstOrDefaultAsync(o => o.StripePaymentIntentId == piId, ct);
    }

    private async Task OnAccountUpdatedAsync(object payload, CancellationToken ct)
    {
        string? accountId = null;
        bool detailsSubmitted = false, chargesEnabled = false, payoutsEnabled = false;

        if (payload is Stripe.Event stripeEvent && stripeEvent.Data.Object is Stripe.Account acct)
        {
            accountId = acct.Id;
            detailsSubmitted = acct.DetailsSubmitted;
            chargesEnabled = acct.ChargesEnabled;
            payoutsEnabled = acct.PayoutsEnabled;
        }
        else if (payload is JsonElement el)
        {
            if (el.TryGetProperty("data", out var data) && data.TryGetProperty("object", out var obj))
            {
                accountId = obj.TryGetProperty("id", out var id) ? id.GetString() : null;
                detailsSubmitted = obj.TryGetProperty("details_submitted", out var ds) && ds.GetBoolean();
                chargesEnabled = obj.TryGetProperty("charges_enabled", out var ce) && ce.GetBoolean();
                payoutsEnabled = obj.TryGetProperty("payouts_enabled", out var pe) && pe.GetBoolean();
            }
        }

        if (string.IsNullOrEmpty(accountId)) return;

        var boutique = await _db.Boutiques.FirstOrDefaultAsync(b => b.StripeAccountId == accountId, ct);
        if (boutique is null) return;
        boutique.UpdateStripeStatus(accountId, detailsSubmitted, chargesEnabled, payoutsEnabled);
    }

    private static string? ExtractPaymentIntentId(object payload)
    {
        if (payload is Stripe.Event ev && ev.Data.Object is Stripe.PaymentIntent pi)
            return pi.Id;
        if (payload is JsonElement el
            && el.TryGetProperty("data", out var data)
            && data.TryGetProperty("object", out var obj)
            && obj.TryGetProperty("id", out var id))
            return id.GetString();
        return null;
    }

    private static string? FirstNonEmpty(params string?[] values) =>
        values.FirstOrDefault(v => !string.IsNullOrWhiteSpace(v))?.Trim();
}
