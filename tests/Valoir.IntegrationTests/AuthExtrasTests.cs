using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.RegularExpressions;
using FluentAssertions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Valoir.Application.Auth.DTOs;
using Valoir.Application.Buyer;
using Valoir.Application.Common.Interfaces;
using Valoir.Application.Seller;
using Valoir.Domain.Exceptions;
using Xunit;

namespace Valoir.IntegrationTests;

public sealed class CapturingEmailSender : IEmailSender
{
    public ConcurrentQueue<(string To, string Subject, string Body)> Sent { get; } = new();
    public Task SendAsync(string to, string subject, string htmlBody, CancellationToken ct = default)
    {
        Sent.Enqueue((to, subject, htmlBody));
        return Task.CompletedTask;
    }
}

public sealed class FakeExternalVerifier : IExternalIdentityVerifier
{
    public Task<ExternalIdentity> VerifyAsync(string provider, string token, CancellationToken ct = default)
    {
        // Test tokens look like "ok:person@example.test:Person Name"; anything else is rejected like a bad token.
        var parts = token.Split(':', 3);
        if (parts[0] != "ok" || parts.Length < 2) throw new DomainException($"{provider} sign-in failed.");
        return Task.FromResult(new ExternalIdentity(parts[1], parts.Length > 2 ? parts[2] : null));
    }
}

public class AuthExtrasFactory : CustomWebApplicationFactory
{
    public CapturingEmailSender Email { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        base.ConfigureWebHost(builder);
        builder.ConfigureAppConfiguration((_, c) => c.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Auth:Google:ClientId"] = "test-google-client",
            ["Auth:Facebook:AppId"] = "test-fb-app",
            ["Auth:Facebook:AppSecret"] = "test-fb-secret",
        }));
        builder.ConfigureTestServices(s =>
        {
            s.RemoveAll<IEmailSender>();
            s.AddSingleton<IEmailSender>(Email);
            s.RemoveAll<IExternalIdentityVerifier>();
            s.AddSingleton<IExternalIdentityVerifier, FakeExternalVerifier>();
        });
    }
}

public class AuthExtrasTests : IClassFixture<AuthExtrasFactory>, IAsyncLifetime
{
    private const string Password = "Str0ng!Passw0rd";
    private readonly AuthExtrasFactory _factory;
    private HttpClient _client = null!;

    public AuthExtrasTests(AuthExtrasFactory factory) => _factory = factory;
    public async Task InitializeAsync() { await _factory.InitializeAsync(); _client = _factory.CreateClient(); }
    public Task DisposeAsync() => Task.CompletedTask;

    private async Task<(string Email, AuthResponse Auth)> RegisterBuyerAsync()
    {
        var email = $"buyer_{Guid.NewGuid():N}@test.local";
        var res = await _client.PostAsJsonAsync("/api/v1/auth/register-buyer", new RegisterBuyerRequest(email, Password, "Test Buyer", true, true));
        res.StatusCode.Should().Be(HttpStatusCode.Created);
        return (email, (await res.Content.ReadFromJsonAsync<AuthResponse>())!);
    }

    private (string Email, string Token) ParseLink(string body)
    {
        var email = Uri.UnescapeDataString(Regex.Match(body, @"email=([^&""]+)").Groups[1].Value);
        var token = Regex.Match(body, @"token=([^""&]+)").Groups[1].Value;
        return (email, token);
    }

    private string? LastMailTo(string to) => _factory.Email.Sent.Where(m => m.To == to).Select(m => m.Body).LastOrDefault();

    // ── password reset ─────────────────────────────────────────────────
    [Fact]
    public async Task ForgotPassword_UnknownEmail_LooksIdentical_AndSendsNothing()
    {
        var unknown = $"nobody_{Guid.NewGuid():N}@test.local";
        var res = await _client.PostAsJsonAsync("/api/v1/auth/forgot-password", new ForgotPasswordRequest(unknown));
        res.StatusCode.Should().Be(HttpStatusCode.OK);
        (await res.Content.ReadFromJsonAsync<ForgotPasswordResult>())!.DevResetLink.Should().BeNull();
        LastMailTo(unknown).Should().BeNull();
    }

    [Fact]
    public async Task ForgotThenReset_ChangesThePassword()
    {
        var (email, _) = await RegisterBuyerAsync();
        var res = await _client.PostAsJsonAsync("/api/v1/auth/forgot-password", new ForgotPasswordRequest(email));
        res.StatusCode.Should().Be(HttpStatusCode.OK);
        var result = await res.Content.ReadFromJsonAsync<ForgotPasswordResult>();
        result!.DevResetLink.Should().Contain("/reset-password?email=");   // Development only

        var body = LastMailTo(email);
        body.Should().NotBeNull();
        var (linkEmail, token) = ParseLink(body!);
        linkEmail.Should().Be(email);

        const string newPassword = "An0ther!LongPass";
        var reset = await _client.PostAsJsonAsync("/api/v1/auth/reset-password", new ResetPasswordRequest(email, token, newPassword));
        reset.StatusCode.Should().Be(HttpStatusCode.NoContent);

        (await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, newPassword))).StatusCode.Should().Be(HttpStatusCode.OK);
        (await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, Password))).IsSuccessStatusCode.Should().BeFalse();

        // the link works once
        var again = await _client.PostAsJsonAsync("/api/v1/auth/reset-password", new ResetPasswordRequest(email, token, "Yet!An0therLongPass"));
        again.IsSuccessStatusCode.Should().BeFalse();
    }

    [Fact]
    public async Task Reset_WithTamperedToken_IsRejected()
    {
        var (email, _) = await RegisterBuyerAsync();
        await _client.PostAsJsonAsync("/api/v1/auth/forgot-password", new ForgotPasswordRequest(email));
        var (_, token) = ParseLink(LastMailTo(email)!);

        var res = await _client.PostAsJsonAsync("/api/v1/auth/reset-password", new ResetPasswordRequest(email, token[..^4] + "AAAA", "An0ther!LongPass"));
        res.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, Password))).StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Reset_SignsTheAccountOutEverywhere()
    {
        var (email, auth) = await RegisterBuyerAsync();
        await _client.PostAsJsonAsync("/api/v1/auth/forgot-password", new ForgotPasswordRequest(email));
        var (_, token) = ParseLink(LastMailTo(email)!);
        (await _client.PostAsJsonAsync("/api/v1/auth/reset-password", new ResetPasswordRequest(email, token, "An0ther!LongPass")))
            .StatusCode.Should().Be(HttpStatusCode.NoContent);

        var refresh = await _client.PostAsJsonAsync("/api/v1/auth/refresh", new RefreshRequest(auth.RefreshToken));
        refresh.IsSuccessStatusCode.Should().BeFalse();
    }

    [Fact]
    public async Task Reset_ValidatesThePasswordLength()
    {
        var (email, _) = await RegisterBuyerAsync();
        var res = await _client.PostAsJsonAsync("/api/v1/auth/reset-password", new ResetPasswordRequest(email, "abc", "short"));
        res.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    // ── external sign-in ───────────────────────────────────────────────
    [Fact]
    public async Task Providers_ListTheConfiguredOnes()
    {
        var p = await _client.GetFromJsonAsync<AuthProvidersResponse>("/api/v1/auth/providers");
        p!.GoogleClientId.Should().Be("test-google-client");
        p.FacebookAppId.Should().Be("test-fb-app");
    }

    [Fact]
    public async Task ExternalLogin_CreatesABuyer_ThenSignsTheSameAccountInAgain()
    {
        var email = $"social_{Guid.NewGuid():N}@test.local";
        var first = await _client.PostAsJsonAsync("/api/v1/auth/external/google", new ExternalLoginRequest($"ok:{email}:Social Person"));
        first.StatusCode.Should().Be(HttpStatusCode.OK);
        var a = await first.Content.ReadFromJsonAsync<AuthResponse>();
        a!.Roles.Should().Contain("Buyer");
        a.AccessToken.Should().NotBeNullOrEmpty();
        a.FullName.Should().Be("Social Person");

        var second = await _client.PostAsJsonAsync("/api/v1/auth/external/facebook", new ExternalLoginRequest($"ok:{email}"));
        (await second.Content.ReadFromJsonAsync<AuthResponse>())!.UserId.Should().Be(a.UserId);
    }

    [Fact]
    public async Task ExternalLogin_LinksToAnExistingAccountWithTheSameEmail()
    {
        var (email, auth) = await RegisterBuyerAsync();
        var res = await _client.PostAsJsonAsync("/api/v1/auth/external/google", new ExternalLoginRequest($"ok:{email}"));
        (await res.Content.ReadFromJsonAsync<AuthResponse>())!.UserId.Should().Be(auth.UserId);
    }

    [Fact]
    public async Task ExternalLogin_RejectsAnInvalidToken()
    {
        var res = await _client.PostAsJsonAsync("/api/v1/auth/external/google", new ExternalLoginRequest("forged"));
        res.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task ExternalLogin_NeverSignsInAnAdministrator()
    {
        using var scope = _factory.Services.CreateScope();
        var users = scope.ServiceProvider.GetRequiredService<Microsoft.AspNetCore.Identity.UserManager<Valoir.Infrastructure.Identity.ApplicationUser>>();
        var email = $"admin_{Guid.NewGuid():N}@test.local";
        var admin = new Valoir.Infrastructure.Identity.ApplicationUser { Id = Guid.NewGuid(), UserName = email, Email = email, EmailConfirmed = true, FullName = "Admin" };
        (await users.CreateAsync(admin, Password)).Succeeded.Should().BeTrue();
        (await users.AddToRoleAsync(admin, "Admin")).Succeeded.Should().BeTrue();

        var res = await _client.PostAsJsonAsync("/api/v1/auth/external/google", new ExternalLoginRequest($"ok:{email}"));
        res.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    // ── computed statistics ────────────────────────────────────────────
    [Fact]
    public async Task SellerStats_AreEmptyForABrandNewBoutique()
    {
        var email = $"vendor_{Guid.NewGuid():N}@test.local";
        var reg = await _client.PostAsJsonAsync("/api/v1/auth/register-vendor", new RegisterVendorRequest(
            email, Password, "Vendor Name", "Stats Boutique", $"stats-{Guid.NewGuid():N}"[..20], "VAT-1", true, true, true));
        var auth = await reg.Content.ReadFromJsonAsync<AuthResponse>();
        using var req = new HttpRequestMessage(HttpMethod.Get, "/api/v1/seller/stats");
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", auth!.AccessToken);
        var res = await _client.SendAsync(req);
        res.StatusCode.Should().Be(HttpStatusCode.OK);
        var stats = await res.Content.ReadFromJsonAsync<SellerStatsDto>();
        stats!.AverageRating.Should().BeNull();
        stats.ReviewCount.Should().Be(0);
        stats.TopProducts.Should().BeEmpty();
    }

    [Fact]
    public async Task Loyalty_StartsAtBronzeWithZeroPoints_AndRequiresSignIn()
    {
        (await _client.GetAsync("/api/v1/buyer/loyalty")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        var (_, auth) = await RegisterBuyerAsync();
        using var req = new HttpRequestMessage(HttpMethod.Get, "/api/v1/buyer/loyalty");
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        var res = await _client.SendAsync(req);
        res.StatusCode.Should().Be(HttpStatusCode.OK);
        var l = await res.Content.ReadFromJsonAsync<LoyaltyDto>();
        l!.Points.Should().Be(0);
        l.Tier.Should().Be("Bronze");
        l.NextTier.Should().Be("Silver");
    }
}
