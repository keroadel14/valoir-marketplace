using FluentAssertions;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.SignalR;
using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.Extensions.DependencyInjection;
using Valoir.Domain.Enums;
using Valoir.Infrastructure.Identity;
using Valoir.WebApi.Hubs;
using Xunit;

namespace Valoir.IntegrationTests.Security;

/// <summary>Who ends up in which SignalR group, decided by the server from the database.</summary>
public class MarketplaceHubAuthorizationTests : IClassFixture<CustomWebApplicationFactory>, IAsyncLifetime
{
    private static readonly TimeSpan Wait = TimeSpan.FromSeconds(3);
    private readonly CustomWebApplicationFactory _factory;
    public MarketplaceHubAuthorizationTests(CustomWebApplicationFactory factory) => _factory = factory;

    public Task InitializeAsync() => _factory.InitializeAsync();
    public Task DisposeAsync() => Task.CompletedTask;

    private HubConnection Connect(Actor actor) =>
        new HubConnectionBuilder()
            .WithUrl(new Uri(_factory.Server.BaseAddress, "hubs/marketplace"), o =>
            {
                o.Transports = HttpTransportType.LongPolling;
                o.HttpMessageHandlerFactory = _ => _factory.Server.CreateHandler();
                o.AccessTokenProvider = () => Task.FromResult<string?>(actor.AccessToken);
            })
            .Build();

    private IHubContext<MarketplaceHub> Hub => _factory.Services.GetRequiredService<IHubContext<MarketplaceHub>>();

    [Fact]
    public async Task Vendor_ReceivesOnlyTheirOwnBoutiquesOrders()
    {
        var vendorA = await ApiActors.CreateAsync(_factory, SuperAdminSeeder.VendorRole);
        var vendorB = await ApiActors.CreateAsync(_factory, SuperAdminSeeder.VendorRole);

        await using var connection = Connect(vendorA);
        var received = new List<string>();
        connection.On<string>("ReceiveNewOrderNotification", payload => { lock (received) received.Add(payload); });
        await connection.StartAsync();

        // Groups are joined in OnConnectedAsync, which may finish just after StartAsync returns,
        // so keep sending until the vendor's own notification arrives.
        await SendUntil(
            async () =>
            {
                await MarketplaceHubNotifications.NotifyVendorNewOrder(Hub, vendorB.BoutiqueId!.Value, "order-for-B");
                await MarketplaceHubNotifications.NotifyVendorNewOrder(Hub, vendorA.BoutiqueId!.Value, "order-for-A");
            },
            () => { lock (received) return received.Contains("order-for-A"); });

        lock (received) received.Should().OnlyContain(p => p == "order-for-A");
    }

    [Fact]
    public async Task OnlyAdmins_ReceiveAdminNotifications()
    {
        var admin = await ApiActors.CreateAsync(_factory, SuperAdminSeeder.AdminRole);
        var buyer = await ApiActors.CreateAsync(_factory, SuperAdminSeeder.BuyerRole);

        await using var adminConnection = Connect(admin);
        await using var buyerConnection = Connect(buyer);
        var adminGot = 0;
        var buyerGot = 0;
        adminConnection.On<string>("ReceiveRefundNotification", _ => Interlocked.Increment(ref adminGot));
        buyerConnection.On<string>("ReceiveRefundNotification", _ => Interlocked.Increment(ref buyerGot));
        await adminConnection.StartAsync();
        await buyerConnection.StartAsync();

        await SendUntil(
            () => MarketplaceHubNotifications.NotifyAdminsRefund(Hub, "refund"),
            () => Volatile.Read(ref adminGot) > 0);
        await Task.Delay(300);
        Volatile.Read(ref buyerGot).Should().Be(0);
    }

    [Fact]
    public async Task SuspendedAccount_IsDisconnected_EvenWithAValidToken()
    {
        var vendor = await ApiActors.CreateAsync(_factory, SuperAdminSeeder.VendorRole);
        using (var scope = _factory.Services.CreateScope())
        {
            var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var user = await users.FindByIdAsync(vendor.UserId.ToString());
            user!.AccountStatus = UserAccountStatus.Suspended;
            await users.UpdateAsync(user);
        }

        await using var connection = Connect(vendor);
        var closed = new TaskCompletionSource();
        connection.Closed += _ => { closed.TrySetResult(); return Task.CompletedTask; };

        try
        {
            await connection.StartAsync();
            (await Task.WhenAny(closed.Task, Task.Delay(Wait))).Should().Be(closed.Task, "the server aborts the connection");
        }
        catch (Exception)
        {
            // Refused during the handshake: also correct.
        }

        connection.State.Should().Be(HubConnectionState.Disconnected);
    }

    private static async Task SendUntil(Func<Task> send, Func<bool> arrived)
    {
        var deadline = DateTime.UtcNow + TimeSpan.FromSeconds(10);
        while (!arrived() && DateTime.UtcNow < deadline)
        {
            await send();
            await Task.Delay(200);
        }
        arrived().Should().BeTrue("the expected message should arrive");
    }
}
