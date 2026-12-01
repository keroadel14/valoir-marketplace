using Valoir.Domain.Common;
using Valoir.Domain.Exceptions;

namespace Valoir.Domain.Entities;

/// <summary>
/// A temporary stock hold (default 10 minutes) taken during checkout.
///
/// State machine (terminal states never change):
///
///     Active ──Confirm()──▶ Confirmed   (payment succeeded, stock sold)
///        │
///        └────Release()──▶ Released    (payment failed, order cancelled, hold expired)
///
/// Confirm() on a Confirmed hold and Release() on a Released hold are no-ops, so
/// retried webhooks and background jobs are safe. Crossing from one terminal state
/// to the other throws.
///
/// PostgreSQL is the source of truth for this record. Redis only mirrors it.
/// </summary>
public class InventoryReservation : BaseEntity
{
    public Guid VariantId { get; private set; }
    public Guid OrderId { get; private set; }
    public int Quantity { get; private set; }
    public DateTime ExpiresAt { get; private set; }
    public bool IsReleased { get; private set; }
    public bool IsConfirmed { get; private set; }
    public string? RedisKey { get; private set; }

    private InventoryReservation() { }

    public static InventoryReservation Create(Guid variantId, Guid orderId, int quantity, DateTime expiresAt, string? redisKey = null)
    {
        if (variantId == Guid.Empty) throw new DomainException("Reservation requires a variant.");
        if (orderId == Guid.Empty) throw new DomainException("Reservation requires an order.");
        if (quantity <= 0) throw new DomainException("Reservation quantity must be positive.");

        return new InventoryReservation
        {
            VariantId = variantId,
            OrderId = orderId,
            Quantity = quantity,
            ExpiresAt = expiresAt,
            IsReleased = false,
            IsConfirmed = false,
            RedisKey = redisKey
        };
    }

    /// <summary>Neither confirmed nor released yet: the stock is still held.</summary>
    public bool IsActive => !IsConfirmed && !IsReleased;

    public bool IsExpired => IsExpiredAt(DateTime.UtcNow);

    public bool IsExpiredAt(DateTime utcNow) => IsActive && utcNow >= ExpiresAt;

    /// <summary>
    /// Turns the hold into a sale. Idempotent for an already confirmed hold.
    /// An expired but still active hold can be confirmed: the payment arrived before
    /// anything released it, so the stock is still ours.
    /// </summary>
    /// <returns>true when the state changed, false when it was already confirmed.</returns>
    public bool Confirm()
    {
        if (IsConfirmed) return false;
        if (IsReleased)
            throw new ReservationAlreadyReleasedException(Id);

        IsConfirmed = true;
        Touch();
        return true;
    }

    /// <summary>
    /// Gives the held stock back. Idempotent for an already released hold.
    /// </summary>
    /// <returns>true when the state changed, false when it was already released.</returns>
    public bool Release()
    {
        if (IsReleased) return false;
        if (IsConfirmed)
            throw new DomainException("Cannot release a confirmed reservation.");

        IsReleased = true;
        Touch();
        return true;
    }
}

/// <summary>
/// Raised when a payment tries to confirm stock whose hold was already given back.
/// The caller decides what happens next (manual review, refund); it is never retried
/// automatically because retrying cannot bring the stock back.
/// </summary>
public sealed class ReservationAlreadyReleasedException : DomainException
{
    public Guid ReservationId { get; }

    public ReservationAlreadyReleasedException(Guid reservationId)
        : base($"Reservation {reservationId} was already released and cannot be confirmed.")
    {
        ReservationId = reservationId;
    }
}
