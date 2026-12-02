using System.Net;
using System.Net.Http.Json;
using FluentAssertions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Valoir.Application.Auth.DTOs;
using Valoir.Infrastructure.Identity;
using Xunit;

namespace Valoir.IntegrationTests.Security;

/// <summary>Factory whose SuperAdmin email is configured but whose password is not (yet).</summary>
public sealed class UnseededSuperAdminFactory : CustomWebApplicationFactory
{
    public const string SuperAdminEmail = "owner@valoir.test";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        base.ConfigureWebHost(builder);
        builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["SuperAdmin:Email"] = SuperAdminEmail,
            ["SuperAdmin:Password"] = ""
        }));
    }
}

public class SuperAdminSeederTests : IClassFixture<UnseededSuperAdminFactory>, IAsyncLifetime
{
    private readonly UnseededSuperAdminFactory _factory;
    public SuperAdminSeederTests(UnseededSuperAdminFactory factory) => _factory = factory;

    public Task InitializeAsync() => _factory.InitializeAsync();
    public Task DisposeAsync() => Task.CompletedTask;

    [Fact]
    public async Task Seeder_NeverPromotes_AnAccountRegisteredWithTheSuperAdminEmail()
    {
        // A stranger registers the configured email before the real SuperAdmin is seeded.
        var res = await _factory.CreateClient().PostAsJsonAsync("/api/v1/auth/register-buyer",
            new RegisterBuyerRequest(UnseededSuperAdminFactory.SuperAdminEmail, "Str0ng!Passw0rd", "Stranger", true, true));
        res.StatusCode.Should().Be(HttpStatusCode.Created);

        var outcome = await SuperAdminSeeder.SeedAsync(_factory.Services);

        outcome.Should().Be(SeedOutcome.RefusedExistingAccount);
        using var scope = _factory.Services.CreateScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var stranger = await users.FindByEmailAsync(UnseededSuperAdminFactory.SuperAdminEmail);
        (await users.GetRolesAsync(stranger!)).Should().BeEquivalentTo(new[] { SuperAdminSeeder.BuyerRole });
    }
}
