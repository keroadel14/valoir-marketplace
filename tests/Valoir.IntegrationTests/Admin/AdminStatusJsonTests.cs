using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using Valoir.Infrastructure.Identity;
using Valoir.IntegrationTests.Security;
using Xunit;

namespace Valoir.IntegrationTests.Admin;

/// <summary>
/// The admin screens compare and display statuses as text. These tests pin the wire format:
/// enum values must leave the API as their names, never as numbers.
/// </summary>
public class AdminStatusJsonTests : IClassFixture<CustomWebApplicationFactory>, IAsyncLifetime
{
    private readonly CustomWebApplicationFactory _factory;
    public AdminStatusJsonTests(CustomWebApplicationFactory factory) => _factory = factory;

    public Task InitializeAsync() => _factory.InitializeAsync();
    public Task DisposeAsync() => Task.CompletedTask;

    [Fact]
    public async Task AdminOrders_ReturnStatusAsName()
    {
        var vendor = await ApiActors.CreateAsync(_factory, SuperAdminSeeder.VendorRole);
        var buyer = await ApiActors.CreateAsync(_factory, SuperAdminSeeder.BuyerRole);
        var admin = await ApiActors.CreateAsync(_factory, SuperAdminSeeder.AdminRole);
        var (orderId, _) = await ApiActors.SeedPaidOrderAsync(_factory, buyer.UserId, vendor.BoutiqueId!.Value);
        var client = admin.Client(_factory);

        var list = await client.GetFromJsonAsync<JsonElement>($"/api/v1/admin/orders?buyerId={buyer.UserId}");
        var status = list.GetProperty("items")[0].GetProperty("status");
        status.ValueKind.Should().Be(JsonValueKind.String);
        status.GetString().Should().Be("PendingPayment");

        var detail = await client.GetFromJsonAsync<JsonElement>($"/api/v1/admin/orders/{orderId}");
        detail.GetProperty("status").GetString().Should().Be("PendingPayment");
        detail.GetProperty("vendorOrders")[0].GetProperty("status").GetString().Should().Be("Paid");
    }

    [Fact]
    public async Task AdminBoutiques_ReturnStatusAsName()
    {
        var vendor = await ApiActors.CreateAsync(_factory, SuperAdminSeeder.VendorRole);
        var admin = await ApiActors.CreateAsync(_factory, SuperAdminSeeder.AdminRole);

        var detail = await admin.Client(_factory).GetFromJsonAsync<JsonElement>($"/api/v1/admin/boutiques/{vendor.BoutiqueId}");
        var status = detail.GetProperty("status");
        status.ValueKind.Should().Be(JsonValueKind.String);
        status.GetString().Should().Be("Approved");
    }

    [Theory]
    [InlineData("PendingPayment")]
    [InlineData("Paid")]
    [InlineData("Dispatched")]
    [InlineData("Delivered")]
    [InlineData("Cancelled")]
    [InlineData("Refunded")]
    public async Task AdminOrders_AcceptEveryFilterTheScreenSends(string status)
    {
        var admin = await ApiActors.CreateAsync(_factory, SuperAdminSeeder.AdminRole);
        var res = await admin.Client(_factory).GetAsync($"/api/v1/admin/orders?status={status}");
        res.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Theory]
    [InlineData("Pending")]
    [InlineData("Shipped")]
    public async Task AdminOrders_RejectStatusNamesThatDoNotExist(string status)
    {
        var admin = await ApiActors.CreateAsync(_factory, SuperAdminSeeder.AdminRole);
        var res = await admin.Client(_factory).GetAsync($"/api/v1/admin/orders?status={status}");
        res.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }
}