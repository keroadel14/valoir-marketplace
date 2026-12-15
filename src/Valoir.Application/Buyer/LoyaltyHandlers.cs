using MediatR;
using Microsoft.EntityFrameworkCore;
using Valoir.Application.Common.Interfaces;
using Valoir.Domain.Enums;
using Valoir.Domain.Exceptions;

namespace Valoir.Application.Buyer;

public record GetLoyaltyQuery : IRequest<LoyaltyDto>;

/// <summary>
/// Loyalty is computed, not stored: 1 point per full 10 currency units spent on paid orders (cancelled and refunded orders do not count).
/// Tiers by total spent: Bronze below 500, Silver from 500, Gold from 2,000.
/// </summary>
public record LoyaltyDto(int Points, string Tier, decimal TotalSpent, string? NextTier, decimal? NextTierAt);

public static class LoyaltyRules
{
    public const decimal SpendPerPoint = 10m;
    public const decimal SilverAt = 500m;
    public const decimal GoldAt = 2000m;

    public static LoyaltyDto For(decimal totalSpent)
    {
        var points = (int)Math.Floor(totalSpent / SpendPerPoint);
        return totalSpent >= GoldAt ? new LoyaltyDto(points, "Gold", totalSpent, null, null)
            : totalSpent >= SilverAt ? new LoyaltyDto(points, "Silver", totalSpent, "Gold", GoldAt)
            : new LoyaltyDto(points, "Bronze", totalSpent, "Silver", SilverAt);
    }
}

public class GetLoyaltyHandler : IRequestHandler<GetLoyaltyQuery, LoyaltyDto>
{
    private readonly IValoirDbContext _db;
    private readonly ICurrentUserService _user;
    public GetLoyaltyHandler(IValoirDbContext db, ICurrentUserService user) { _db = db; _user = user; }

    public async Task<LoyaltyDto> Handle(GetLoyaltyQuery request, CancellationToken ct)
    {
        var uid = _user.UserId ?? throw new DomainException("Not authenticated.");
        var spent = await _db.Orders.AsNoTracking()
            .Where(o => o.BuyerId == uid && o.PaidAt != null
                        && o.Status != OrderStatus.Cancelled && o.Status != OrderStatus.Refunded && o.Status != OrderStatus.PendingPayment)
            .SumAsync(o => (decimal?)o.TotalAmount, ct) ?? 0m;
        return LoyaltyRules.For(spent);
    }
}
