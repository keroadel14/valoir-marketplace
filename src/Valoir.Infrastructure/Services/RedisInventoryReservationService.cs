using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using StackExchange.Redis;
using Valoir.Application.Common.Interfaces;
using Valoir.Domain.Entities;
using Valoir.Domain.Exceptions;
using Valoir.Infrastructure.Persistence;

namespace Valoir.Infrastructure.Services;

/// <summary>
/// Inventory holds for checkout.
///
/// Who decides: PostgreSQL. Every reserve / confirm / release locks the affected rows
/// with SELECT ... FOR UPDATE inside a transaction and checks the state after the lock,
/// so two requests can never hold, sell or release the same units twice.
///
/// What Redis does: it mirrors the committed numbers (a per-variant reserved counter and
/// a per-order hold key with a TTL) for fast reads. Redis is written after the database
/// work and always receives the absolute value from PostgreSQL, never an increment, so:
///   - a Redis failure never fails or rolls back a checkout (it is logged instead);
///   - there is nothing to compensate, and a stale value is overwritten by the next
///     write for that variant.
///
/// Lock order, to avoid deadlocks: reservation rows first (sorted by VariantId, Id),
/// then variant rows in the same order. Reserve only locks the variant row.
///
/// Key patterns:
///   inv:hold:{variantId}:{orderId}  quantity held by one order (expires with the hold)
///   inv:reserved:{variantId}        total quantity currently held for the variant
/// </summary>
public class RedisInventoryReservationService : IInventoryReservationService
{
    private static readonly TimeSpan DefaultHold = TimeSpan.FromMinutes(10);
    private static readonly TimeSpan RedisGrace = TimeSpan.FromMinutes(1);

    // KEYS[1] reserved counter, KEYS[2] hold key
    // ARGV[1] reserved total from PostgreSQL, ARGV[2] hold quantity, ARGV[3] ttl seconds
    private const string MirrorReserveLua = """
        redis.call('SET', KEYS[1], ARGV[1], 'EX', tonumber(ARGV[3]))
        redis.call('SET', KEYS[2], ARGV[2], 'EX', tonumber(ARGV[3]))
        return tonumber(ARGV[1])
        """;

    // KEYS[1] reserved counter, KEYS[2] hold key
    // ARGV[1] reserved total from PostgreSQL after confirm/release, ARGV[2] ttl seconds
    private const string MirrorFinishLua = """
        redis.call('DEL', KEYS[2])
        local reserved = tonumber(ARGV[1])
        if reserved <= 0 then
            redis.call('DEL', KEYS[1])
        else
            redis.call('SET', KEYS[1], reserved, 'EX', tonumber(ARGV[2]))
        end
        return reserved
        """;

    private readonly ValoirDbContext _db;
    private readonly IDatabase? _redis;
    private readonly ILogger<RedisInventoryReservationService> _logger;

    public RedisInventoryReservationService(
        ValoirDbContext db,
        IConnectionMultiplexer? redis = null,
        ILogger<RedisInventoryReservationService>? logger = null)
    {
        _db = db;
        _redis = redis?.GetDatabase();
        _logger = logger ?? NullLogger<RedisInventoryReservationService>.Instance;
    }

    public static string HoldKey(Guid variantId, Guid orderId) => $"inv:hold:{variantId}:{orderId}";
    public static string ReservedKey(Guid variantId) => $"inv:reserved:{variantId}";

    // ------------------------------------------------------------------ Reserve

    public async Task<Guid> ReserveAsync(
        Guid variantId,
        Guid orderId,
        int quantity,
        TimeSpan ttl,
        CancellationToken ct = default)
    {
        if (quantity <= 0)
            throw new DomainException("Reservation quantity must be positive.");
        if (ttl <= TimeSpan.Zero)
            ttl = DefaultHold;

        var mirror = new List<RedisMirror>();

        var reservationId = await InTransactionAsync(async () =>
        {
            var variant = await LockVariantAsync(variantId, ct)
                ?? throw new DomainException("Variant not found.");

            // Checked after the row lock: no other transaction can change these numbers now.
            if (variant.AvailableQuantity < quantity)
                throw new DomainException(
                    $"Insufficient stock for SKU {variant.Sku}. Available: {variant.AvailableQuantity}");

            variant.Reserve(quantity);

            var holdKey = HoldKey(variantId, orderId);
            var reservation = InventoryReservation.Create(
                variantId, orderId, quantity, DateTime.UtcNow.Add(ttl), holdKey);
            _db.InventoryReservations.Add(reservation);

            await _db.SaveChangesAsync(ct);

            mirror.Add(RedisMirror.Reserve(variantId, holdKey, variant.ReservedQuantity, quantity, ttl + RedisGrace));
            return reservation.Id;
        }, ct);

        await ApplyMirrorAsync(mirror);
        return reservationId;
    }

    // ------------------------------------------------------------------ Confirm

    public async Task ConfirmAsync(Guid reservationId, CancellationToken ct = default)
    {
        var mirror = new List<RedisMirror>();

        await InTransactionAsync(async () =>
        {
            var reservation = await LockReservationAsync(reservationId, ct)
                ?? throw new DomainException("Reservation not found.");

            if (reservation.IsConfirmed) return 0;                 // retry of a finished call
            if (reservation.IsReleased)
                throw new ReservationAlreadyReleasedException(reservation.Id);

            var variant = await LockVariantAsync(reservation.VariantId, ct)
                ?? throw new DomainException("Variant not found.");

            variant.ConfirmSale(reservation.Quantity);
            reservation.Confirm();
            await _db.SaveChangesAsync(ct);

            mirror.Add(RedisMirror.Finish(reservation, variant.ReservedQuantity));
            return 0;
        }, ct);

        await ApplyMirrorAsync(mirror);
    }

    public async Task<OrderInventoryConfirmation> ConfirmByOrderAsync(Guid orderId, CancellationToken ct = default)
    {
        var mirror = new List<RedisMirror>();

        var result = await InTransactionAsync(async () =>
        {
            var reservations = await LockOrderReservationsAsync(orderId, ct);
            var confirmed = 0;
            var alreadyConfirmed = 0;
            var released = new List<Guid>();

            // One lock + one refresh per variant: an order can hold several reservations on
            // the same variant, and re-reading it between them would drop unsaved changes.
            var variants = await LockVariantsAsync(reservations.Where(r => r.IsActive).Select(r => r.VariantId), ct);

            foreach (var reservation in reservations)
            {
                if (reservation.IsConfirmed) { alreadyConfirmed++; continue; }
                if (reservation.IsReleased) { released.Add(reservation.Id); continue; }

                var variant = variants.GetValueOrDefault(reservation.VariantId)
                    ?? throw new DomainException($"Variant {reservation.VariantId} not found.");

                variant.ConfirmSale(reservation.Quantity);
                reservation.Confirm();
                confirmed++;
                mirror.Add(RedisMirror.Finish(reservation, variant.ReservedQuantity));
            }

            if (confirmed > 0)
                await _db.SaveChangesAsync(ct);

            return new OrderInventoryConfirmation(confirmed, alreadyConfirmed, released);
        }, ct);

        await ApplyMirrorAsync(mirror);
        return result;
    }

    // ------------------------------------------------------------------ Release

    public async Task ReleaseAsync(Guid reservationId, CancellationToken ct = default)
    {
        var mirror = new List<RedisMirror>();

        await InTransactionAsync(async () =>
        {
            var reservation = await LockReservationAsync(reservationId, ct)
                ?? throw new DomainException("Reservation not found.");

            // Released: nothing to do. Confirmed: the stock is sold, releasing it would oversell.
            if (!reservation.IsActive) return 0;

            var variant = await LockVariantAsync(reservation.VariantId, ct);
            variant?.ReleaseReservation(reservation.Quantity);
            reservation.Release();
            await _db.SaveChangesAsync(ct);

            if (variant is not null)
                mirror.Add(RedisMirror.Finish(reservation, variant.ReservedQuantity));
            return 0;
        }, ct);

        await ApplyMirrorAsync(mirror);
    }

    public async Task ReleaseByOrderAsync(Guid orderId, CancellationToken ct = default)
    {
        var mirror = new List<RedisMirror>();

        await InTransactionAsync(async () =>
        {
            var reservations = await LockOrderReservationsAsync(orderId, ct);
            var changed = false;

            var active = reservations.Where(r => r.IsActive).ToList();
            var variants = await LockVariantsAsync(active.Select(r => r.VariantId), ct);

            foreach (var reservation in active)
            {
                var variant = variants.GetValueOrDefault(reservation.VariantId);
                variant?.ReleaseReservation(reservation.Quantity);
                reservation.Release();
                changed = true;

                if (variant is not null)
                    mirror.Add(RedisMirror.Finish(reservation, variant.ReservedQuantity));
            }

            if (changed)
                await _db.SaveChangesAsync(ct);
            return 0;
        }, ct);

        await ApplyMirrorAsync(mirror);
    }

    // ------------------------------------------------------------------ Transactions & locks

    /// <summary>
    /// Joins the caller's transaction when one is open (the Stripe webhook opens one so the
    /// event claim and every side effect commit together); otherwise opens and commits its own.
    /// </summary>
    private async Task<T> InTransactionAsync<T>(Func<Task<T>> work, CancellationToken ct)
    {
        if (!_db.Database.IsRelational() || _db.Database.CurrentTransaction is not null)
            return await work();

        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        try
        {
            var result = await work();
            await tx.CommitAsync(ct);
            return result;
        }
        catch
        {
            await tx.RollbackAsync(CancellationToken.None);
            throw;
        }
    }

    private async Task<ProductVariant?> LockVariantAsync(Guid variantId, CancellationToken ct)
    {
        if (_db.Database.IsRelational())
        {
            await _db.Database.ExecuteSqlInterpolatedAsync(
                $"SELECT 1 FROM \"ProductVariants\" WHERE \"Id\" = {variantId} FOR UPDATE", ct);
            // The caller may have loaded this variant before the lock (checkout does);
            // refresh it so we never decide on numbers read before we owned the row.
            await RefreshTrackedAsync<ProductVariant>(v => v.Id == variantId, ct);
        }

        return await _db.ProductVariants.FirstOrDefaultAsync(v => v.Id == variantId, ct);
    }

    /// <summary>Locks each distinct variant once, in id order (same order everywhere, so no deadlock).</summary>
    private async Task<Dictionary<Guid, ProductVariant>> LockVariantsAsync(IEnumerable<Guid> variantIds, CancellationToken ct)
    {
        var locked = new Dictionary<Guid, ProductVariant>();
        foreach (var id in variantIds.Distinct().OrderBy(id => id))
        {
            var variant = await LockVariantAsync(id, ct);
            if (variant is not null) locked[id] = variant;
        }
        return locked;
    }

    private async Task<InventoryReservation?> LockReservationAsync(Guid reservationId, CancellationToken ct)
    {
        if (_db.Database.IsRelational())
        {
            await _db.Database.ExecuteSqlInterpolatedAsync(
                $"SELECT 1 FROM \"InventoryReservations\" WHERE \"Id\" = {reservationId} FOR UPDATE", ct);
            await RefreshTrackedAsync<InventoryReservation>(r => r.Id == reservationId, ct);
        }

        return await _db.InventoryReservations.FirstOrDefaultAsync(r => r.Id == reservationId, ct);
    }

    private async Task<List<InventoryReservation>> LockOrderReservationsAsync(Guid orderId, CancellationToken ct)
    {
        if (_db.Database.IsRelational())
        {
            await _db.Database.ExecuteSqlInterpolatedAsync(
                $"SELECT 1 FROM \"InventoryReservations\" WHERE \"OrderId\" = {orderId} ORDER BY \"VariantId\", \"Id\" FOR UPDATE",
                ct);
            await RefreshTrackedAsync<InventoryReservation>(r => r.OrderId == orderId, ct);
        }

        return await _db.InventoryReservations
            .Where(r => r.OrderId == orderId)
            .OrderBy(r => r.VariantId).ThenBy(r => r.Id)
            .ToListAsync(ct);
    }

    private async Task RefreshTrackedAsync<T>(Func<T, bool> match, CancellationToken ct) where T : class
    {
        var stale = _db.ChangeTracker.Entries<T>()
            .Where(e => e.State is EntityState.Unchanged or EntityState.Modified && match(e.Entity))
            .ToList();

        foreach (var entry in stale)
            await entry.ReloadAsync(ct);
    }

    // ------------------------------------------------------------------ Redis mirror

    private async Task ApplyMirrorAsync(IReadOnlyList<RedisMirror> writes)
    {
        if (_redis is null || writes.Count == 0) return;

        foreach (var write in writes)
        {
            try
            {
                if (write.IsReserve)
                {
                    await _redis.ScriptEvaluateAsync(
                        MirrorReserveLua,
                        new RedisKey[] { ReservedKey(write.VariantId), write.HoldKey },
                        new RedisValue[] { write.ReservedTotal, write.HoldQuantity, (int)write.Ttl.TotalSeconds });
                }
                else
                {
                    await _redis.ScriptEvaluateAsync(
                        MirrorFinishLua,
                        new RedisKey[] { ReservedKey(write.VariantId), write.HoldKey },
                        new RedisValue[] { write.ReservedTotal, (int)write.Ttl.TotalSeconds });
                }
            }
            catch (Exception ex) when (ex is RedisException or TimeoutException or ObjectDisposedException)
            {
                // The database already holds the correct numbers. Redis is only a mirror and the
                // next write for this variant overwrites it with the absolute value again.
                _logger.LogWarning(ex,
                    "Redis inventory mirror failed for variant {VariantId} (hold key {HoldKey}). " +
                    "PostgreSQL is correct; Redis will be corrected on the next write for this variant.",
                    write.VariantId, write.HoldKey);
            }
        }
    }

    private sealed record RedisMirror(
        bool IsReserve, Guid VariantId, string HoldKey, int ReservedTotal, int HoldQuantity, TimeSpan Ttl)
    {
        public static RedisMirror Reserve(Guid variantId, string holdKey, int reservedTotal, int quantity, TimeSpan ttl)
            => new(true, variantId, holdKey, reservedTotal, quantity, ttl);

        public static RedisMirror Finish(InventoryReservation reservation, int reservedTotal)
            => new(false, reservation.VariantId,
                reservation.RedisKey ?? RedisInventoryReservationService.HoldKey(reservation.VariantId, reservation.OrderId),
                reservedTotal, 0, DefaultHold + RedisGrace);
    }
}
