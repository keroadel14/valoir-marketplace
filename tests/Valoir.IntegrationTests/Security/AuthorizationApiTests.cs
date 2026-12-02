using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using Valoir.Application.Auth.DTOs;
using Valoir.Infrastructure.Identity;
using Xunit;

namespace Valoir.IntegrationTests.Security;

/// <summary>Ownership and role checks through the real HTTP pipeline (in-memory database).</summary>
public class AuthorizationApiTests : IClassFixture<CustomWebApplicationFactory>, IAsyncLifetime
{
    private readonly CustomWebApplicationFactory _factory;
    public AuthorizationApiTests(CustomWebApplicationFactory factory) => _factory = factory;

    public Task InitializeAsync() => _factory.InitializeAsync();
    public Task DisposeAsync() => Task.CompletedTask;

    private Task<Actor> Create(params string[] roles) => ApiActors.CreateAsync(_factory, roles);

    // ── Seller: VendorOrder ownership ─────────────────────────────────

    [Fact]
    public async Task Seller_CannotSeeOrChange_AnotherSellersOrder()
    {
        var owner = await Create(SuperAdminSeeder.VendorRole);
        var other = await Create(SuperAdminSeeder.VendorRole);
        var buyer = await Create(SuperAdminSeeder.BuyerRole);
        var (_, vendorOrderId) = await ApiActors.SeedPaidOrderAsync(_factory, buyer.UserId, owner.BoutiqueId!.Value);

        var intruder = other.Client(_factory);
        (await intruder.GetAsync($"/api/v1/seller/orders/{vendorOrderId}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await intruder.PostAsync($"/api/v1/seller/orders/{vendorOrderId}/process", null)).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await intruder.PostAsJsonAsync($"/api/v1/seller/orders/{vendorOrderId}/ship",
            new { trackingNumber = "TRK-1", carrier = "DHL" })).StatusCode.Should().Be(HttpStatusCode.NotFound);

        var list = await intruder.GetFromJsonAsync<JsonElement>("/api/v1/seller/orders");
        list.GetProperty("totalCount").GetInt32().Should().Be(0);

        // The owner still can.
        var ownerClient = owner.Client(_factory);
        (await ownerClient.GetAsync($"/api/v1/seller/orders/{vendorOrderId}")).StatusCode.Should().Be(HttpStatusCode.OK);
        (await ownerClient.PostAsync($"/api/v1/seller/orders/{vendorOrderId}/process", null)).StatusCode.Should().Be(HttpStatusCode.NoContent);
    }

    [Theory]
    [InlineData("Admin")]
    [InlineData("Buyer")]
    public async Task NonVendors_CannotUseSellerEndpoints(string role)
    {
        var actor = await Create(role);
        var res = await actor.Client(_factory).GetAsync("/api/v1/seller/orders");
        res.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    // ── Buyer: order and address ownership ────────────────────────────

    [Fact]
    public async Task Buyer_CannotSeeAnotherBuyersOrder()
    {
        var vendor = await Create(SuperAdminSeeder.VendorRole);
        var owner = await Create(SuperAdminSeeder.BuyerRole);
        var other = await Create(SuperAdminSeeder.BuyerRole);
        var (orderId, _) = await ApiActors.SeedPaidOrderAsync(_factory, owner.UserId, vendor.BoutiqueId!.Value);

        (await other.Client(_factory).GetAsync($"/api/v1/buyer/orders/{orderId}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await owner.Client(_factory).GetAsync($"/api/v1/buyer/orders/{orderId}")).StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Buyer_CannotChangeAnotherBuyersAddress()
    {
        var owner = await Create(SuperAdminSeeder.BuyerRole);
        var other = await Create(SuperAdminSeeder.BuyerRole);
        var addressId = await ApiActors.SeedAddressAsync(_factory, owner.UserId);
        var intruder = other.Client(_factory);

        var body = new
        {
            fullName = "Intruder", phone = "+971500000001", line1 = "Elsewhere", city = "Dubai",
            postalCode = "00000", countryCode = "AE", label = "Home", isDefault = true
        };
        (await intruder.PutAsJsonAsync($"/api/v1/buyer/addresses/{addressId}", body)).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await intruder.DeleteAsync($"/api/v1/buyer/addresses/{addressId}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await intruder.PostAsync($"/api/v1/buyer/addresses/{addressId}/default", null)).StatusCode.Should().Be(HttpStatusCode.NotFound);

        var mine = await owner.Client(_factory).GetFromJsonAsync<JsonElement>("/api/v1/buyer/addresses");
        mine.GetArrayLength().Should().Be(1);
        mine[0].GetProperty("fullName").GetString().Should().Be("Owner");
    }

    [Fact]
    public async Task Buyer_CannotUseAdminEndpoints()
    {
        var buyer = await Create(SuperAdminSeeder.BuyerRole);
        (await buyer.Client(_factory).GetAsync("/api/v1/admin/metrics")).StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Admin_CannotOverrideCommission_SuperAdminCan()
    {
        var vendor = await Create(SuperAdminSeeder.VendorRole);
        var admin = await Create(SuperAdminSeeder.AdminRole);
        var superAdmin = await Create(SuperAdminSeeder.SuperAdminRole, SuperAdminSeeder.AdminRole);
        var url = $"/api/v1/admin/boutiques/{vendor.BoutiqueId}/commission";

        (await admin.Client(_factory).PatchAsJsonAsync(url, new { newRate = 0.2m })).StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await superAdmin.Client(_factory).PatchAsJsonAsync(url, new { newRate = 0.2m })).StatusCode.Should().Be(HttpStatusCode.NoContent);
    }

    // ── Admin and SuperAdmin over user accounts ───────────────────────

    [Fact]
    public async Task Admin_CannotSuspendAnotherAdmin_ButSuperAdminCan()
    {
        var admin = await Create(SuperAdminSeeder.AdminRole);
        var target = await Create(SuperAdminSeeder.AdminRole);
        var superAdmin = await Create(SuperAdminSeeder.SuperAdminRole, SuperAdminSeeder.AdminRole);
        var body = new { reason = "Policy review" };

        (await admin.Client(_factory).PostAsJsonAsync($"/api/v1/admin/users/{target.UserId}/suspend", body))
            .StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await superAdmin.Client(_factory).PostAsJsonAsync($"/api/v1/admin/users/{target.UserId}/suspend", body))
            .StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await admin.Client(_factory).PostAsync($"/api/v1/admin/users/{target.UserId}/reactivate", null))
            .StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task NobodySuspendsThemselves_OrASuperAdmin()
    {
        var admin = await Create(SuperAdminSeeder.AdminRole);
        var superAdmin = await Create(SuperAdminSeeder.SuperAdminRole, SuperAdminSeeder.AdminRole);
        var otherSuperAdmin = await Create(SuperAdminSeeder.SuperAdminRole, SuperAdminSeeder.AdminRole);
        var body = new { reason = "Testing limits" };

        (await admin.Client(_factory).PostAsJsonAsync($"/api/v1/admin/users/{admin.UserId}/suspend", body))
            .StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await superAdmin.Client(_factory).PostAsJsonAsync($"/api/v1/admin/users/{otherSuperAdmin.UserId}/suspend", body))
            .StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await admin.Client(_factory).PostAsJsonAsync($"/api/v1/admin/users/{superAdmin.UserId}/suspend", body))
            .StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Suspension_EndsTheUsersSessions()
    {
        var anonymous = _factory.CreateClient();
        var email = $"suspend_{Guid.NewGuid():N}@test.local";
        var registered = await anonymous.PostAsJsonAsync("/api/v1/auth/register-buyer",
            new RegisterBuyerRequest(email, "Str0ng!Passw0rd", "Soon Suspended", true, true));
        var session = (await registered.Content.ReadFromJsonAsync<AuthResponse>())!;

        var admin = await Create(SuperAdminSeeder.AdminRole);
        (await admin.Client(_factory).PostAsJsonAsync($"/api/v1/admin/users/{session.UserId}/suspend", new { reason = "Fraud check" }))
            .StatusCode.Should().Be(HttpStatusCode.NoContent);

        var refresh = await anonymous.PostAsJsonAsync("/api/v1/auth/refresh", new RefreshRequest(session.RefreshToken));
        refresh.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task UnknownRefreshToken_Is401_NotAServerError()
    {
        var res = await _factory.CreateClient().PostAsJsonAsync("/api/v1/auth/refresh", new RefreshRequest("not-a-real-token"));
        res.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        var problem = await res.Content.ReadFromJsonAsync<JsonElement>();
        problem.GetProperty("detail").GetString().Should().Contain("sign in again");
    }

    // ── Validation and error shape ────────────────────────────────────

    [Fact]
    public async Task InvalidRegistration_Is400_WithFieldMessages()
    {
        var res = await _factory.CreateClient().PostAsJsonAsync("/api/v1/auth/register-buyer",
            new RegisterBuyerRequest("not-an-email", "short", "", true, true));

        res.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var problem = await res.Content.ReadFromJsonAsync<JsonElement>();
        var errors = problem.GetProperty("errors");
        errors.TryGetProperty("Email", out _).Should().BeTrue();
        errors.TryGetProperty("Password", out _).Should().BeTrue();
        errors.TryGetProperty("FullName", out _).Should().BeTrue();
    }

    [Fact]
    public async Task EmptyCheckout_Is400_BeforeTouchingStockOrPayments()
    {
        var buyer = await Create(SuperAdminSeeder.BuyerRole);
        var res = await buyer.Client(_factory).PostAsJsonAsync("/api/v1/buyer/orders",
            new { shippingAddressId = (Guid?)null, lines = Array.Empty<object>(), shippingAmount = 0m });

        res.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task OverQuantityCheckoutLine_Is400()
    {
        var buyer = await Create(SuperAdminSeeder.BuyerRole);
        var res = await buyer.Client(_factory).PostAsJsonAsync("/api/v1/buyer/orders",
            new { lines = new[] { new { variantId = Guid.NewGuid(), quantity = 500 } }, shippingAmount = 0m });

        res.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }
}
