using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Valoir.Infrastructure.Identity;

/// <summary>
/// Creates the roles and the first SuperAdmin account. Idempotent.
///
/// Rules:
/// - Credentials come only from configuration / environment variables, never from code.
/// - It never promotes an account that already exists. Anyone can register with the configured
///   email before the first seed runs; promoting that account would hand SuperAdmin to a stranger.
/// - Outside Development it refuses the development password and anything that looks like a template.
/// - Deployed environments run it from the migration job (<c>--migrate</c>), so the web container
///   does not need the SuperAdmin password at all.
/// </summary>
public static class SuperAdminSeeder
{
    public const string SuperAdminRole = "SuperAdmin";
    public const string AdminRole = "Admin";
    public const string VendorRole = "Vendor";
    public const string BuyerRole = "Buyer";

    private static readonly string[] AllRoles = { SuperAdminRole, AdminRole, VendorRole, BuyerRole };

    // Shipped in appsettings.Development.json; must never protect a real deployment.
    private const string DevelopmentPassword = "SuperAdmin@Valoir2026!";

    /// <summary>Roles only. Safe to run on every web start.</summary>
    public static async Task SeedRolesAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("SuperAdminSeeder");
        await EnsureRolesAsync(roleManager, logger);
    }

    /// <summary>Roles plus the SuperAdmin account, when its credentials are configured.</summary>
    public static async Task<SeedOutcome> SeedAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var config = scope.ServiceProvider.GetRequiredService<IConfiguration>();
        var env = scope.ServiceProvider.GetService<IHostEnvironment>();
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("SuperAdminSeeder");

        await EnsureRolesAsync(roleManager, logger);

        var email = FirstNonEmpty(config["SuperAdmin:Email"], Environment.GetEnvironmentVariable("VALOIR_SUPERADMIN_EMAIL"))
            ?.Trim().ToLowerInvariant();
        var password = FirstNonEmpty(config["SuperAdmin:Password"], Environment.GetEnvironmentVariable("VALOIR_SUPERADMIN_PASSWORD"));
        var fullName = FirstNonEmpty(config["SuperAdmin:FullName"]) ?? "VALOIR Super Administrator";

        if (email is null)
        {
            logger.LogInformation("SuperAdmin email not configured; skipping account seed.");
            return SeedOutcome.NotConfigured;
        }

        var user = await userManager.FindByEmailAsync(email);
        if (user is not null)
        {
            if (await userManager.IsInRoleAsync(user, SuperAdminRole))
            {
                // Older seeds created SuperAdmin without Admin; Admin endpoints need both.
                if (!await userManager.IsInRoleAsync(user, AdminRole))
                    await userManager.AddToRoleAsync(user, AdminRole);
                logger.LogInformation("SuperAdmin {Email} already exists.", email);
                return SeedOutcome.AlreadyExists;
            }

            // Never promote. Someone registered this email first (or it is a normal account).
            logger.LogCritical(
                "SuperAdmin seed refused: {Email} already belongs to an account that is not a SuperAdmin. " +
                "It was NOT promoted. Configure a different SuperAdmin email, or promote the account by hand " +
                "in the database after confirming who owns it.", email);
            return SeedOutcome.RefusedExistingAccount;
        }

        if (string.IsNullOrWhiteSpace(password))
        {
            logger.LogWarning("SuperAdmin password not configured; account {Email} was not created.", email);
            return SeedOutcome.NotConfigured;
        }

        var isDevelopment = env is null || env.IsDevelopment() || env.IsEnvironment("Testing");
        if (!isDevelopment && (password == DevelopmentPassword || LooksLikePlaceholder(password)))
        {
            throw new InvalidOperationException(
                "CRITICAL SECURITY CONFIGURATION: the SuperAdmin password is the development value or a template. " +
                "Set a unique 'SuperAdmin__Password' (VALOIR_SUPERADMIN_PASSWORD) for this environment.");
        }

        user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            FullName = fullName,
            HasAcceptedTerms = true,
            AcceptedTermsAt = DateTime.UtcNow,
            HasAcceptedPrivacyPolicy = true,
            AcceptedPrivacyPolicyAt = DateTime.UtcNow,
            PreferredLanguage = "en",
            PreferredTheme = "system",
            AccountStatus = Domain.Enums.UserAccountStatus.Active,
            CreatedAt = DateTime.UtcNow
        };

        // Identity applies the password policy (12+ chars, upper, lower, digit, symbol).
        var created = await userManager.CreateAsync(user, password);
        if (!created.Succeeded)
        {
            var errors = string.Join(", ", created.Errors.Select(e => e.Description));
            if (!isDevelopment)
                throw new InvalidOperationException($"SuperAdmin account could not be created: {errors}");
            logger.LogError("SuperAdmin account could not be created: {Errors}", errors);
            return SeedOutcome.Failed;
        }

        // SuperAdmin also holds Admin so every [Authorize(Roles = "Admin")] endpoint accepts it.
        var roles = await userManager.AddToRolesAsync(user, new[] { SuperAdminRole, AdminRole });
        if (!roles.Succeeded)
        {
            await userManager.DeleteAsync(user);
            throw new InvalidOperationException(
                "SuperAdmin roles could not be assigned: " + string.Join(", ", roles.Errors.Select(e => e.Description)));
        }

        logger.LogInformation("Created SuperAdmin {Email}.", email);
        return SeedOutcome.Created;
    }

    private static async Task EnsureRolesAsync(RoleManager<IdentityRole<Guid>> roleManager, ILogger logger)
    {
        foreach (var roleName in AllRoles)
        {
            if (await roleManager.RoleExistsAsync(roleName)) continue;

            var result = await roleManager.CreateAsync(new IdentityRole<Guid>(roleName));
            if (!result.Succeeded)
                throw new InvalidOperationException(
                    $"Role {roleName} could not be created: " + string.Join(", ", result.Errors.Select(e => e.Description)));
            logger.LogInformation("Created role {Role}", roleName);
        }
    }

    private static string? FirstNonEmpty(params string?[] values) =>
        values.FirstOrDefault(v => !string.IsNullOrWhiteSpace(v));

    private static bool LooksLikePlaceholder(string value) =>
        value.Contains("CHANGE_ME", StringComparison.OrdinalIgnoreCase)
        || value.Contains("REPLACE_WITH", StringComparison.OrdinalIgnoreCase);
}

public enum SeedOutcome
{
    NotConfigured,
    Created,
    AlreadyExists,
    RefusedExistingAccount,
    Failed
}
