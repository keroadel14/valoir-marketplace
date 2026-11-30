using Microsoft.EntityFrameworkCore;
using StackExchange.Redis;
using Valoir.Application.Common.Interfaces;
using Valoir.Domain.Entities;
using Valoir.Domain.Exceptions;
using Valoir.Infrastructure.Persistence;

namespace Valoir.Infrastructure.Services;

/// <summary>
/// Atomic inventory reservation service backed by Redis Lua script + durable PostgreSQL records.
/// Ensures strict concurrency control and consistency between Redis and relational database.
/// Key patterns:
/// - Active holds: inv:hold:{variantId}:{orderId}
/// - Reserved aggregate: inv:reserved:{variantId}
/// </summary>
public class RedisInventoryReservationService : IInventoryReservationService
{
    private readonly IConnectionMultiplexer? _redis;
    private readonly ValoirDbContext _db;
    private readonly IDatabase? _dbRedis;

    // Lua script: Atomically increments reservation counter ONLY IF new total <= available stock.
    // Keys: [1] inv:reserved:{variantId}
    // Args: [1] quantity, [2] availableStock, [3] ttlSeconds
    private const string ReserveLuaScript = """
        local current = tonumber(redis.call('GET', KEYS[1]) or '0')
        local requested = tonumber(ARGV[1])
        local available = tonumber(ARGV[2])
        local ttl = tonumber(ARGV[3])

        if (current + requested) > available then
            return -1
        end

        local reserved = redis.call('INCRBY', KEYS[1], requested)
        if reserved > available then
            redis.call('DECRBY', KEYS[1], requested)
            return -1
        end

        redis.call('EXPIRE', KEYS[1], ttl)
        return reserved
        """;

    // Lua script: Decrements reserved counter safely without dropping below 0
    private const string DecrementLuaScript = """
        local current = tonumber(redis.call('GET', KEYS[1]) or '0')
        local decr = tonumber(ARGV[1])
        if current <= 0 then
            redis.call('SET', KEYS[1], '0')
            return 0
        end
        local updated = redis.call('DECRBY', KEYS[1], decr)
        if updated < 0 then
            redis.call('SET', KEYS[1], '0')
            return 0
        end
        return updated
        """;

    public RedisInventoryReservationService(ValoirDbContext db, IConnectionMultiplexer? redis = null)
    {
        _db = db;
        _redis = redis;
        _dbRedis = redis?.GetDatabase();
    }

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
            ttl = TimeSpan.FromMinutes(10);

        // 1. If using a relational database (PostgreSQL), lock the variant row to prevent concurrent DB race conditions
        ProductVariant? variant;
        Microsoft.EntityFrameworkCore.Storage.IDbContextTransaction? tx = null;

        if (_db.Database.IsRelational())
        {
            tx = await _db.Database.BeginTransactionAsync(ct);
            variant = await _db.ProductVariants
                .FromSqlInterpolated($"SELECT * FROM \"ProductVariants\" WHERE \"Id\" = {variantId} FOR UPDATE")
                .FirstOrDefaultAsync(ct);
        }
        else
        {
            // InMemory or testing provider fallback
            variant = await _db.ProductVariants.FirstOrDefaultAsync(v => v.Id == variantId, ct);
        }

        if (variant is null)
        {
            if (tx is not null) await tx.RollbackAsync(ct);
            throw new DomainException("Variant not found.");
        }

        // Validate available quantity (StockQuantity - ReservedQuantity)
        if (variant.AvailableQuantity < quantity)
        {
            if (tx is not null) await tx.RollbackAsync(ct);
            throw new DomainException($"Insufficient stock for SKU {variant.Sku}. Available: {variant.AvailableQuantity}");
        }

        var redisKey = $"inv:hold:{variantId}:{orderId}";
        var reservedKey = $"inv:reserved:{variantId}";
        var redisReserved = false;

        // 2. Atomic Redis check and hold if Redis is configured
        if (_dbRedis is not null)
        {
            var ttlSeconds = (int)(ttl + TimeSpan.FromMinutes(1)).TotalSeconds;
            // CRITICAL: Compare against variant.AvailableQuantity (actual remaining stock), NOT total StockQuantity!
            var result = (long)await _dbRedis.ScriptEvaluateAsync(
                ReserveLuaScript,
                new RedisKey[] { reservedKey },
                new RedisValue[] { quantity, variant.AvailableQuantity, ttlSeconds });

            if (result < 0)
            {
                if (tx is not null) await tx.RollbackAsync(ct);
                throw new DomainException($"Concurrent reservation exceeded available stock for SKU {variant.Sku}.");
            }

            redisReserved = true;
            await _dbRedis.StringSetAsync(redisKey, quantity, ttl);
        }

        // 3. Persist reservation to database with compensating rollback in case of failure
        try
        {
            variant.Reserve(quantity);
            var reservation = InventoryReservation.Create(
                variantId,
                orderId,
                quantity,
                DateTime.UtcNow.Add(ttl),
                redisKey);

            _db.InventoryReservations.Add(reservation);
            await _db.SaveChangesAsync(ct);

            if (tx is not null)
            {
                await tx.CommitAsync(ct);
            }

            return reservation.Id;
        }
        catch
        {
            // Compensating action: If DB commit fails, roll back the Redis reservation to maintain strict consistency
            if (redisReserved && _dbRedis is not null)
            {
                try
                {
                    await _dbRedis.KeyDeleteAsync(redisKey);
                    await _dbRedis.ScriptEvaluateAsync(
                        DecrementLuaScript,
                        new RedisKey[] { reservedKey },
                        new RedisValue[] { quantity });
                }
                catch
                {
                    // Suppress compensation error so the root exception is thrown
                }
            }

            if (tx is not null)
            {
                await tx.RollbackAsync(ct);
            }

            throw;
        }
    }

    public async Task ConfirmAsync(Guid reservationId, CancellationToken ct = default)
    {
        var reservation = await _db.InventoryReservations.FirstOrDefaultAsync(r => r.Id == reservationId, ct)
            ?? throw new DomainException("Reservation not found.");

        if (reservation.IsReleased || reservation.IsConfirmed) return;

        var variant = await _db.ProductVariants.FirstOrDefaultAsync(v => v.Id == reservation.VariantId, ct)
            ?? throw new DomainException("Variant not found.");

        variant.ConfirmSale(reservation.Quantity);
        reservation.Confirm();

        if (_dbRedis is not null && !string.IsNullOrEmpty(reservation.RedisKey))
        {
            await _dbRedis.KeyDeleteAsync(reservation.RedisKey);
            var reservedKey = $"inv:reserved:{reservation.VariantId}";
            await _dbRedis.ScriptEvaluateAsync(
                DecrementLuaScript,
                new RedisKey[] { reservedKey },
                new RedisValue[] { reservation.Quantity });
        }

        await _db.SaveChangesAsync(ct);
    }

    public async Task ReleaseAsync(Guid reservationId, CancellationToken ct = default)
    {
        var reservation = await _db.InventoryReservations.FirstOrDefaultAsync(r => r.Id == reservationId, ct)
            ?? throw new DomainException("Reservation not found.");

        if (reservation.IsReleased || reservation.IsConfirmed) return;

        var variant = await _db.ProductVariants.FirstOrDefaultAsync(v => v.Id == reservation.VariantId, ct);
        variant?.ReleaseReservation(reservation.Quantity);
        reservation.Release();

        if (_dbRedis is not null && !string.IsNullOrEmpty(reservation.RedisKey))
        {
            await _dbRedis.KeyDeleteAsync(reservation.RedisKey);
            var reservedKey = $"inv:reserved:{reservation.VariantId}";
            await _dbRedis.ScriptEvaluateAsync(
                DecrementLuaScript,
                new RedisKey[] { reservedKey },
                new RedisValue[] { reservation.Quantity });
        }

        await _db.SaveChangesAsync(ct);
    }

    public async Task ReleaseByOrderAsync(Guid orderId, CancellationToken ct = default)
    {
        var reservations = await _db.InventoryReservations
            .Where(r => r.OrderId == orderId && !r.IsReleased && !r.IsConfirmed)
            .ToListAsync(ct);

        foreach (var r in reservations)
        {
            await ReleaseAsync(r.Id, ct);
        }
    }
}
