using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Valoir.Application.Common.Interfaces;
using Valoir.Domain.Enums;
using Valoir.Infrastructure.Persistence;

namespace Valoir.Infrastructure.Services;

/// <summary>
/// Cancels orders whose payment never arrived and gives their stock back.
///
/// Why this exists: an inventory hold lasts 10 minutes (Order.ExpiresAt / InventoryReservation.ExpiresAt),
/// but a timestamp alone releases nothing. Without this worker the units stay reserved in PostgreSQL
/// (Reserved count on the variant) and the product looks sold out forever. Redis TTLs are only a mirror.
///
/// Safety rules:
///   - Each order is handled in its own transaction and is first locked with SELECT ... FOR UPDATE,
///     the same lock order the Stripe webhook uses (order → reservations → variants). A payment that
///     is being processed therefore either finishes first (order is Paid: skipped here) or runs after
///     us and sees a Cancelled order (it is refunded, see StripeWebhookController).
///   - Status and expiry are re-checked after the lock, so two workers (or a retry) never act twice;
///     releasing is idempotent anyway.
///   - Grace period: a buyer can finish paying right at the deadline and Stripe's event arrives a bit
///     later. Orders are only cancelled GracePeriod after their hold ended.
///   - A failure on one order is logged and skipped; the next poll retries it. Nothing is lost if the
///     process dies mid-way because the transaction rolls back and the order is still PendingPayment.
/// </summary>
public class ExpiredOrderReaper : BackgroundService
{
    public static readonly TimeSpan PollInterval = TimeSpan.FromSeconds(30);
    public static readonly TimeSpan GracePeriod = TimeSpan.FromMinutes(2);
    private const int BatchSize = 50;

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<ExpiredOrderReaper> _logger;

    public ExpiredOrderReaper(IServiceScopeFactory scopeFactory, ILogger<ExpiredOrderReaper> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("ExpiredOrderReaper started (poll={Poll}, grace={Grace})", PollInterval, GracePeriod);
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _scopeFactory.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<ValoirDbContext>();
                var inventory = scope.ServiceProvider.GetRequiredService<IInventoryReservationService>();
                var cancelled = await ReapAsync(db, inventory, DateTime.UtcNow, GracePeriod, _logger, stoppingToken);
                if (cancelled > 0)
                    _logger.LogInformation("ExpiredOrderReaper cancelled {Count} unpaid order(s)", cancelled);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                _logger.LogError(ex, "ExpiredOrderReaper pass failed; will retry on the next poll");
            }

            try { await Task.Delay(PollInterval, stoppingToken); }
            catch (OperationCanceledException) { break; }
        }
        _logger.LogInformation("ExpiredOrderReaper stopped");
    }

    /// <summary>
    /// One pass. <paramref name="inventory"/> must use the same <paramref name="db"/> instance so the
    /// release joins the transaction opened here. Returns how many orders were cancelled.
    /// </summary>
    public static async Task<int> ReapAsync(
        ValoirDbContext db,
        IInventoryReservationService inventory,
        DateTime utcNow,
        TimeSpan gracePeriod,
        ILogger logger,
        CancellationToken ct)
    {
        var cutoff = utcNow - gracePeriod;
        var candidates = await db.Orders.AsNoTracking()
            .Where(o => o.Status == OrderStatus.PendingPayment && o.ExpiresAt != null && o.ExpiresAt <= cutoff)
            .OrderBy(o => o.ExpiresAt)
            .Select(o => o.Id)
            .Take(BatchSize)
            .ToListAsync(ct);

        var cancelled = 0;
        foreach (var orderId in candidates)
        {
            try
            {
                if (await CancelIfStillExpiredAsync(db, inventory, orderId, cutoff, ct))
                    cancelled++;
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Could not expire order {OrderId}; it stays PendingPayment and is retried next pass", orderId);
            }
        }
        return cancelled;
    }

    private static async Task<bool> CancelIfStillExpiredAsync(
        ValoirDbContext db, IInventoryReservationService inventory, Guid orderId, DateTime cutoff, CancellationToken ct)
    {
        db.ChangeTracker.Clear();
        var relational = db.Database.IsRelational();
        var tx = relational ? await db.Database.BeginTransactionAsync(ct) : null;
        try
        {
            if (relational)
            {
                await db.Database.ExecuteSqlInterpolatedAsync(
                    $"SELECT 1 FROM \"Orders\" WHERE \"Id\" = {orderId} FOR UPDATE", ct);
            }

            var order = await db.Orders.Include(o => o.VendorOrders).FirstOrDefaultAsync(o => o.Id == orderId, ct);

            // Re-check after the lock: it may have been paid or cancelled while we waited.
            if (order is null || order.Status != OrderStatus.PendingPayment
                || order.ExpiresAt is null || order.ExpiresAt > cutoff)
            {
                if (tx is not null) await tx.RollbackAsync(ct);
                return false;
            }

            order.MarkFailedOrCancelled();
            await inventory.ReleaseByOrderAsync(order.Id, ct);
            await db.SaveChangesAsync(ct);

            if (tx is not null) await tx.CommitAsync(ct);
            return true;
        }
        catch
        {
            if (tx is not null) await tx.RollbackAsync(CancellationToken.None);
            db.ChangeTracker.Clear();
            throw;
        }
        finally
        {
            if (tx is not null) await tx.DisposeAsync();
        }
    }
}
