using MediatR;
using Microsoft.EntityFrameworkCore;
using Valoir.Application.Common.Interfaces;
using Valoir.Domain.Enums;
using Valoir.Domain.Exceptions;

namespace Valoir.Application.Seller;

public record GetSellerStatsQuery : IRequest<SellerStatsDto>;

public record SellerTopProductDto(Guid ProductId, string Title, string Slug, int UnitsSold, decimal Revenue);

/// <summary>Computed from reviews and paid vendor orders; there is no stored statistics table.</summary>
public record SellerStatsDto(double? AverageRating, int ReviewCount, IReadOnlyList<SellerTopProductDto> TopProducts);

public class GetSellerStatsHandler : IRequestHandler<GetSellerStatsQuery, SellerStatsDto>
{
    private static readonly VendorOrderStatus[] SoldStatuses =
    {
        VendorOrderStatus.Paid, VendorOrderStatus.Processing, VendorOrderStatus.Shipped, VendorOrderStatus.Delivered,
    };

    private readonly IValoirDbContext _db;
    private readonly ICurrentUserService _user;
    public GetSellerStatsHandler(IValoirDbContext db, ICurrentUserService user) { _db = db; _user = user; }

    public async Task<SellerStatsDto> Handle(GetSellerStatsQuery request, CancellationToken ct)
    {
        var uid = _user.UserId ?? throw new DomainException("Not authenticated.");
        var boutique = await _db.Boutiques.AsNoTracking().FirstOrDefaultAsync(b => b.OwnerUserId == uid, ct)
            ?? throw new DomainException("No boutique.");

        // Rating: average of the visible reviews on this boutique's products.
        var ratings = await (
            from r in _db.ProductReviews.AsNoTracking()
            join p in _db.Products.AsNoTracking() on r.ProductId equals p.Id
            where p.BoutiqueId == boutique.Id && r.IsVisible
            select r.Rating).ToListAsync(ct);
        double? average = ratings.Count == 0 ? null : Math.Round(ratings.Average(x => (double)x), 1);

        // Best sellers by revenue, counting only orders that were actually paid.
        var sold = await (
            from vo in _db.VendorOrders.AsNoTracking()
            where vo.BoutiqueId == boutique.Id && SoldStatuses.Contains(vo.Status)
            join oi in _db.OrderItems.AsNoTracking() on vo.Id equals oi.VendorOrderId
            join v in _db.ProductVariants.AsNoTracking() on oi.VariantId equals v.Id
            group new { oi.Quantity, oi.UnitPriceSnapshot } by v.ProductId into g
            select new { ProductId = g.Key, Units = g.Sum(x => x.Quantity), Revenue = g.Sum(x => x.Quantity * x.UnitPriceSnapshot) })
            .OrderByDescending(x => x.Revenue)
            .Take(5)
            .ToListAsync(ct);

        var ids = sold.Select(x => x.ProductId).ToList();
        var products = await _db.Products.AsNoTracking().Where(p => ids.Contains(p.Id)).ToDictionaryAsync(p => p.Id, ct);
        var top = sold
            .Where(x => products.ContainsKey(x.ProductId))
            .Select(x => new SellerTopProductDto(x.ProductId, products[x.ProductId].Title, products[x.ProductId].Slug, x.Units, x.Revenue))
            .ToList();

        return new SellerStatsDto(average, ratings.Count, top);
    }
}
