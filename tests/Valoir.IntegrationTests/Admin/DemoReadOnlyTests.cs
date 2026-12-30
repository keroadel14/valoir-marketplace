using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Valoir.Application.Common.Interfaces;
using Valoir.Domain.Enums;
using Valoir.Infrastructure.Identity;
using Valoir.IntegrationTests.Security;
using Valoir.WebApi.Infrastructure;
using Xunit;

namespace Valoir.IntegrationTests.Admin;

/// <summary>
/// The demo admin's password is published in the README. These tests pin that the account can
/// look at every admin screen but the server refuses any change it tries to make.
/// </summary>
public class DemoReadOnlyTests : IClassFixture<CustomWebApplicationFactory>, IAsyncLifetime
{
    private readonly CustomWebApplicationFactory _factory;
    public DemoReadOnlyTests(CustomWebApplicationFactory factory) => _factory = factory;

    public Task InitializeAsync() => _factory.InitializeAsync();
    public Task DisposeAsync() => Task.CompletedTask;

    private static HttpClient ClientFor(WebApplicationFactory<Program> factory, string email, params string[] roles)
    {
        using var scope = factory.Services.CreateScope();
        var tokens = scope.ServiceProvider.GetRequiredService<ITokenService>();
        var (access, _) = tokens.CreateAccessToken(Guid.NewGuid(), email, roles);
        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", access);
        return client;
    }

    private HttpClient DemoAdmin(string email = DemoCatalogSeeder.DemoAdminEmail) =>
        ClientFor(_factory, email, SuperAdminSeeder.AdminRole);

    private static async Task ShouldBeDemoReadOnly(HttpResponseMessage res)
    {
        res.StatusCode.Should().Be(HttpStatusCode.Forbidden);
        var body = await res.Content.ReadFromJsonAsync<JsonElement>();
        body.GetProperty("code").GetString().Should().Be(DemoReadOnlyMiddleware.ProblemCode);
        body.GetProperty("detail").GetString().Should().NotBeNullOrWhiteSpace();
    }

    [Theory]
    [InlineData("/api/v1/admin/orders")]
    [InlineData("/api/v1/admin/users")]
    [InlineData("/api/v1/admin/boutiques")]
    public async Task DemoAdmin_CanStillOpenAdminScreens(string url)
    {
        var res = await DemoAdmin().GetAsync(url);
        res.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task DemoAdmin_CannotSuspendUser_AndTheUserStaysActive()
    {
        var target = await ApiActors.CreateAsync(_factory, SuperAdminSeeder.BuyerRole);

        var res = await DemoAdmin().PostAsJsonAsync($"/api/v1/admin/users/{target.UserId}/suspend", new { reason = "test" });
        await ShouldBeDemoReadOnly(res);

        using var scope = _factory.Services.CreateScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var user = await users.FindByIdAsync(target.UserId.ToString());
        user!.AccountStatus.Should().Be(UserAccountStatus.Active);
    }

    [Fact]
    public async Task DemoAdmin_CannotChangeBoutiquesOrProducts()
    {
        var vendor = await ApiActors.CreateAsync(_factory, SuperAdminSeeder.VendorRole);
        var client = DemoAdmin();
        var id = vendor.BoutiqueId!.Value;
        var any = Guid.NewGuid();

        await ShouldBeDemoReadOnly(await client.PostAsJsonAsync($"/api/v1/admin/boutiques/{id}/suspend", new { reason = "x" }));
        await ShouldBeDemoReadOnly(await client.PostAsJsonAsync($"/api/v1/admin/boutiques/{id}/reject", new { reason = "x" }));
        await ShouldBeDemoReadOnly(await client.PatchAsJsonAsync($"/api/v1/admin/boutiques/{id}/commission", new { rate = 0.5 }));
        await ShouldBeDemoReadOnly(await client.PostAsJsonAsync($"/api/v1/admin/products/{any}/unlist", new { reason = "x" }));
        await ShouldBeDemoReadOnly(await client.PostAsJsonAsync($"/api/v1/admin/products/{any}/feature", new { featured = true }));
        await ShouldBeDemoReadOnly(await client.PostAsync($"/api/v1/admin/orders/{any}/refund", null));
    }

    [Fact]
    public async Task DemoAdmin_IsBlockedOutsideAdminRoutesToo()
    {
        var res = await DemoAdmin().PostAsJsonAsync("/api/v1/buyer/addresses", new { line1 = "x" });
        await ShouldBeDemoReadOnly(res);
    }

    [Fact]
    public async Task DemoAdmin_EmailMatchIgnoresCase()
    {
        var target = await ApiActors.CreateAsync(_factory, SuperAdminSeeder.BuyerRole);
        var res = await DemoAdmin("Admin@Demo.VALOIR").PostAsJsonAsync($"/api/v1/admin/users/{target.UserId}/suspend", new { reason = "x" });
        await ShouldBeDemoReadOnly(res);
    }

    [Fact]
    public async Task DemoAdmin_CanStillSignOut()
    {
        var res = await DemoAdmin().PostAsJsonAsync("/api/v1/auth/logout", new { refreshToken = "not-a-real-token" });
        res.StatusCode.Should().NotBe(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task RealAdmin_IsNotAffected()
    {
        var admin = await ApiActors.CreateAsync(_factory, SuperAdminSeeder.AdminRole);
        var target = await ApiActors.CreateAsync(_factory, SuperAdminSeeder.BuyerRole);

        var res = await admin.Client(_factory).PostAsJsonAsync($"/api/v1/admin/users/{target.UserId}/suspend", new { reason = "test" });
        res.IsSuccessStatusCode.Should().BeTrue(await res.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task ConfiguredList_ReplacesTheDefault()
    {
        await using var custom = _factory.WithWebHostBuilder(b => b.ConfigureAppConfiguration((_, c) =>
            c.AddInMemoryCollection(new Dictionary<string, string?> { ["Demo:ReadOnlyEmails:0"] = "viewer@demo.valoir" })));

        var any = Guid.NewGuid();
        var viewer = ClientFor(custom, "viewer@demo.valoir", SuperAdminSeeder.AdminRole);
        await ShouldBeDemoReadOnly(await viewer.PostAsJsonAsync($"/api/v1/admin/users/{any}/suspend", new { reason = "x" }));

        var oldDemo = ClientFor(custom, DemoCatalogSeeder.DemoAdminEmail, SuperAdminSeeder.AdminRole);
        var res = await oldDemo.PostAsJsonAsync($"/api/v1/admin/users/{any}/suspend", new { reason = "x" });
        res.StatusCode.Should().NotBe(HttpStatusCode.Forbidden);
    }

    [Fact]
    public void DefaultList_IsTheSeededDemoAdmin()
    {
        var emails = DemoReadOnlyMiddleware.ReadOnlyEmails(new ConfigurationBuilder().Build());
        emails.Should().BeEquivalentTo(new[] { DemoCatalogSeeder.DemoAdminEmail });
    }
}