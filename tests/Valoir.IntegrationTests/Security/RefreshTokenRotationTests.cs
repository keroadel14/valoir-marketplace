using FluentAssertions;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Valoir.Application.Auth.Commands;
using Valoir.Application.Common.Interfaces;
using Valoir.Domain.Entities;
using Valoir.Domain.Enums;
using Valoir.Infrastructure.Identity;
using Valoir.Infrastructure.Persistence;
using Valoir.Infrastructure.Services;
using Valoir.IntegrationTests.Infrastructure;
using Xunit;

namespace Valoir.IntegrationTests.Security;

/// <summary>Refresh token rotation under concurrency, on real PostgreSQL.</summary>
[Collection("PostgresRedis")]
public class RefreshTokenRotationTests
{
    private readonly PostgresRedisFixture _fx;
    public RefreshTokenRotationTests(PostgresRedisFixture fx) => _fx = fx;

    private ServiceProvider BuildServices()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSingleton<IConfiguration>(new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["Jwt:Key"] = new string('k', 48) })
            .Build());
        services.AddDbContext<ValoirDbContext>(o => o.UseNpgsql(_fx.PostgresConnectionString));
        services.AddScoped<IValoirDbContext>(sp => sp.GetRequiredService<ValoirDbContext>());
        services.AddIdentityCore<ApplicationUser>()
            .AddRoles<IdentityRole<Guid>>()
            .AddEntityFrameworkStores<ValoirDbContext>();
        services.AddSingleton<ITokenService, JwtTokenService>();
        services.AddScoped<RefreshTokenHandler>();
        return services.BuildServiceProvider();
    }

    private static async Task<(Guid UserId, string RefreshToken)> SeedSessionAsync(IServiceProvider sp)
    {
        using var scope = sp.CreateScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var tokens = scope.ServiceProvider.GetRequiredService<ITokenService>();
        var db = scope.ServiceProvider.GetRequiredService<ValoirDbContext>();

        var email = $"rotate_{Guid.NewGuid():N}@test.local";
        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(), UserName = email, Email = email, FullName = "Rotation",
            AccountStatus = UserAccountStatus.Active, CreatedAt = DateTime.UtcNow
        };
        (await users.CreateAsync(user)).Succeeded.Should().BeTrue();

        var plain = tokens.GenerateRefreshToken();
        db.RefreshTokens.Add(RefreshToken.Create(user.Id, tokens.HashToken(plain), DateTime.UtcNow.AddDays(14), "test"));
        await db.SaveChangesAsync();
        return (user.Id, plain);
    }

    private static async Task<bool> TryRefreshAsync(IServiceProvider sp, string token)
    {
        using var scope = sp.CreateScope();
        try
        {
            await scope.ServiceProvider.GetRequiredService<RefreshTokenHandler>()
                .Handle(new RefreshTokenCommand(token, "test"), CancellationToken.None);
            return true;
        }
        catch (UnauthorizedAccessException)
        {
            return false;
        }
    }

    [Fact]
    public async Task SameTokenPresentedConcurrently_RotatesAtMostOnce_AndEndsTheSessions()
    {
        if (!_fx.IsReady) return;
        await using (await _fx.CreateMigratedContextAsync()) { }
        await using var sp = BuildServices();
        var (userId, token) = await SeedSessionAsync(sp);

        var attempts = await Task.WhenAll(Enumerable.Range(0, 10).Select(_ => Task.Run(() => TryRefreshAsync(sp, token))));

        attempts.Count(ok => ok).Should().BeLessThanOrEqualTo(1, "a refresh token can be exchanged only once");

        await using var check = _fx.CreateContext();
        var active = await check.RefreshTokens.AsNoTracking()
            .CountAsync(t => t.UserId == userId && t.RevokedAt == null);
        active.Should().Be(0, "a token used twice ends every session of its user");
    }

    [Fact]
    public async Task SequentialRotation_Works_AndOldTokenIsDead()
    {
        if (!_fx.IsReady) return;
        await using (await _fx.CreateMigratedContextAsync()) { }
        await using var sp = BuildServices();
        var (userId, token) = await SeedSessionAsync(sp);

        string next;
        using (var scope = sp.CreateScope())
        {
            var result = await scope.ServiceProvider.GetRequiredService<RefreshTokenHandler>()
                .Handle(new RefreshTokenCommand(token, "test"), CancellationToken.None);
            next = result.RefreshToken;
        }

        (await TryRefreshAsync(sp, token)).Should().BeFalse("the old token was rotated");
        (await TryRefreshAsync(sp, next)).Should().BeFalse("reusing the old token revoked the new one too");

        await using var check = _fx.CreateContext();
        (await check.RefreshTokens.AsNoTracking().CountAsync(t => t.UserId == userId && t.RevokedAt == null)).Should().Be(0);
    }
}
