using System.Net.Http.Headers;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;
using Valoir.Application.Common.Interfaces;
using Valoir.Domain.Entities;
using Valoir.Domain.Enums;
using Valoir.Infrastructure.Identity;
using Valoir.Infrastructure.Persistence;

namespace Valoir.IntegrationTests.Security;

/// <summary>
/// Creates users straight in the database and signs their access tokens with the app's own
/// token service, so authorization tests do not spend the per-IP login rate limit.
/// </summary>
internal sealed record Actor(Guid UserId, string Email, string AccessToken, Guid? BoutiqueId = null)
{
    public HttpClient Client(CustomWebApplicationFactory factory)
    {
        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", AccessToken);
        return client;
    }
}

internal static class ApiActors
{
    public static async Task<Actor> CreateAsync(CustomWebApplicationFactory factory, params string[] roles)
    {
        using var scope = factory.Services.CreateScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var tokens = scope.ServiceProvider.GetRequiredService<ITokenService>();
        var db = scope.ServiceProvider.GetRequiredService<ValoirDbContext>();

        var email = $"{string.Join("-", roles).ToLowerInvariant()}_{Guid.NewGuid():N}@test.local";
        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            FullName = "Test " + string.Join(" ", roles),
            AccountStatus = UserAccountStatus.Active,
            CreatedAt = DateTime.UtcNow
        };
        var created = await users.CreateAsync(user, "Str0ng!Passw0rd");
        if (!created.Succeeded) throw new InvalidOperationException(string.Join(", ", created.Errors.Select(e => e.Description)));
        await users.AddToRolesAsync(user, roles);

        Guid? boutiqueId = null;
        if (roles.Contains(SuperAdminSeeder.VendorRole))
        {
            var suffix = Guid.NewGuid().ToString("N")[..12];
            var boutique = Boutique.Create(user.Id, "Store " + suffix, "store-" + suffix);
            boutique.Approve(Guid.NewGuid());
            db.Boutiques.Add(boutique);
            await db.SaveChangesAsync();
            boutiqueId = boutique.Id;
        }

        var (access, _) = tokens.CreateAccessToken(user.Id, email, roles, boutiqueId);
        return new Actor(user.Id, email, access, boutiqueId);
    }

    /// <summary>A paid order from <paramref name="buyerId"/> with one vendor order for <paramref name="boutiqueId"/>.</summary>
    public static async Task<(Guid OrderId, Guid VendorOrderId)> SeedPaidOrderAsync(
        CustomWebApplicationFactory factory, Guid buyerId, Guid boutiqueId)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ValoirDbContext>();

        var order = Order.Create(buyerId, 0m, TimeSpan.FromMinutes(10));
        db.Orders.Add(order);
        var vendorOrder = VendorOrder.Create(order.Id, boutiqueId, 0.1m, 0m);
        vendorOrder.MarkPaid();
        db.VendorOrders.Add(vendorOrder);
        await db.SaveChangesAsync();
        return (order.Id, vendorOrder.Id);
    }

    public static async Task<Guid> SeedAddressAsync(CustomWebApplicationFactory factory, Guid userId)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ValoirDbContext>();
        var address = ShippingAddress.Create(userId, "Owner", "+971500000000", "1 Main St", "Dubai", "00000", "AE",
            null, null, "Home", true);
        db.ShippingAddresses.Add(address);
        await db.SaveChangesAsync();
        return address.Id;
    }
}
