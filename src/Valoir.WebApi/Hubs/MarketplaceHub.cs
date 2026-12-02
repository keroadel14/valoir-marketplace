using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Valoir.Domain.Enums;
using Valoir.Infrastructure.Identity;
using Valoir.Infrastructure.Persistence;

namespace Valoir.WebApi.Hubs;

/// <summary>
/// Real-time hub for vendor order alerts and admin notifications.
///
/// Group membership is decided only on the server, from the database, when a connection opens:
/// - "admin": the account currently holds Admin or SuperAdmin;
/// - "vendor:{boutiqueId}": the account currently owns that boutique.
/// Claims in the token are not enough on their own: a token issued before a role was removed or a
/// boutique changed hands would otherwise keep its old groups until it expires. Clients cannot join
/// or leave groups themselves, and the connection closes when its access token expires
/// (CloseOnAuthenticationExpiration in Program.cs).
/// </summary>
[Authorize]
public class MarketplaceHub : Hub
{
    public const string AdminGroup = "admin";
    public const string VendorGroupPrefix = "vendor:";

    private readonly UserManager<ApplicationUser> _users;
    private readonly ValoirDbContext _db;
    private readonly ILogger<MarketplaceHub> _logger;

    public MarketplaceHub(UserManager<ApplicationUser> users, ValoirDbContext db, ILogger<MarketplaceHub> logger)
    {
        _users = users;
        _db = db;
        _logger = logger;
    }

    public override async Task OnConnectedAsync()
    {
        var userIdValue = Context.User?.FindFirstValue(ClaimTypes.NameIdentifier) ?? Context.User?.FindFirstValue("sub");
        var user = Guid.TryParse(userIdValue, out var userId) ? await _users.FindByIdAsync(userId.ToString()) : null;

        if (user is null || user.AccountStatus == UserAccountStatus.Suspended)
        {
            _logger.LogInformation("Hub connection refused for {UserId}: unknown or suspended account.", userIdValue);
            Context.Abort();
            return;
        }

        var roles = await _users.GetRolesAsync(user);

        if (roles.Contains(SuperAdminSeeder.SuperAdminRole) || roles.Contains(SuperAdminSeeder.AdminRole))
            await Groups.AddToGroupAsync(Context.ConnectionId, AdminGroup);

        if (roles.Contains(SuperAdminSeeder.VendorRole))
        {
            var boutiqueId = await _db.Boutiques.AsNoTracking()
                .Where(b => b.OwnerUserId == user.Id)
                .Select(b => (Guid?)b.Id)
                .FirstOrDefaultAsync(Context.ConnectionAborted);

            if (boutiqueId.HasValue)
                await Groups.AddToGroupAsync(Context.ConnectionId, VendorGroupPrefix + boutiqueId.Value);
        }

        await base.OnConnectedAsync();
    }

    // SignalR removes a closed connection from all of its groups by itself.
}

public static class MarketplaceHubNotifications
{
    public static Task NotifyAdminsNewDispute(IHubContext<MarketplaceHub> hub, object payload)
        => hub.Clients.Group(MarketplaceHub.AdminGroup).SendAsync("ReceiveDisputeNotification", payload);

    public static Task NotifyAdminsBoutiqueStatus(IHubContext<MarketplaceHub> hub, object payload)
        => hub.Clients.Group(MarketplaceHub.AdminGroup).SendAsync("ReceiveBoutiqueStatusChanged", payload);

    public static Task NotifyAdminsRefund(IHubContext<MarketplaceHub> hub, object payload)
        => hub.Clients.Group(MarketplaceHub.AdminGroup).SendAsync("ReceiveRefundNotification", payload);

    public static Task NotifyVendorNewOrder(IHubContext<MarketplaceHub> hub, Guid boutiqueId, object payload)
        => hub.Clients.Group(MarketplaceHub.VendorGroupPrefix + boutiqueId).SendAsync("ReceiveNewOrderNotification", payload);
}
