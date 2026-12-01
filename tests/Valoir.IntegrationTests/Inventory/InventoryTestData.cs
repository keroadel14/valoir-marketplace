using Microsoft.EntityFrameworkCore;
using Valoir.Domain.Entities;
using Valoir.Infrastructure.Persistence;

namespace Valoir.IntegrationTests.Inventory;

/// <summary>Seeds the minimum rows a reservation needs: a product with one variant, and orders.</summary>
internal static class InventoryTestData
{
    public static async Task<Guid> SeedVariantAsync(ValoirDbContext db, int stock)
    {
        var suffix = Guid.NewGuid().ToString("N")[..10];
        var product = Product.Create(Guid.NewGuid(), $"Test bag {suffix}", $"test-bag-{suffix}", 100m);
        db.Products.Add(product);
        var variant = ProductVariant.Create(product.Id, $"SKU-{suffix}", stock);
        db.ProductVariants.Add(variant);
        await db.SaveChangesAsync();
        return variant.Id;
    }

    public static async Task<Guid> SeedOrderAsync(ValoirDbContext db, string? paymentIntentId = null)
    {
        var order = Order.Create(Guid.NewGuid(), 0m, TimeSpan.FromMinutes(10));
        if (paymentIntentId is not null) order.AttachPaymentIntent(paymentIntentId);
        db.Orders.Add(order);
        await db.SaveChangesAsync();
        return order.Id;
    }

    public static async Task<(int Stock, int Reserved)> ReadVariantAsync(ValoirDbContext db, Guid variantId)
    {
        var v = await db.ProductVariants.AsNoTracking().SingleAsync(x => x.Id == variantId);
        return (v.StockQuantity, v.ReservedQuantity);
    }
}
