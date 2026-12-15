using System.Security.Cryptography;
using System.Text.Json;
using MediatR;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Valoir.Application.Auth.Commands;
using Valoir.Application.Auth.DTOs;
using Valoir.Application.Common.Interfaces;
using Valoir.Domain.Entities;
using Valoir.Domain.Enums;
using Valoir.Domain.Exceptions;
using Valoir.Infrastructure.Identity;

namespace Valoir.Infrastructure.Services;

/// <summary>
/// Verifies Google / Facebook tokens by asking the provider directly (no extra packages).
/// Google needs Auth:Google:ClientId; Facebook needs Auth:Facebook:AppId and Auth:Facebook:AppSecret.
/// </summary>
public class ExternalIdentityVerifier : IExternalIdentityVerifier
{
    private readonly HttpClient _http;
    private readonly IConfiguration _config;

    public ExternalIdentityVerifier(HttpClient http, IConfiguration config)
    {
        _http = http;
        _config = config;
    }

    public Task<ExternalIdentity> VerifyAsync(string provider, string token, CancellationToken ct = default) =>
        provider.ToLowerInvariant() switch
        {
            "google" => VerifyGoogleAsync(token, ct),
            "facebook" => VerifyFacebookAsync(token, ct),
            _ => throw new DomainException("Unsupported sign-in provider."),
        };

    private static string? Str(JsonElement root, string name) =>
        root.TryGetProperty(name, out var v) && v.ValueKind != JsonValueKind.Null ? v.ToString() : null;

    private async Task<ExternalIdentity> VerifyGoogleAsync(string idToken, CancellationToken ct)
    {
        var clientId = _config["Auth:Google:ClientId"];
        if (string.IsNullOrWhiteSpace(clientId)) throw new DomainException("Google sign-in is not configured.");

        using var res = await _http.GetAsync($"https://oauth2.googleapis.com/tokeninfo?id_token={Uri.EscapeDataString(idToken)}", ct);
        if (!res.IsSuccessStatusCode) throw new DomainException("Google sign-in failed.");

        using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(ct));
        var root = doc.RootElement;
        var iss = Str(root, "iss");
        if (Str(root, "aud") != clientId || (iss != "accounts.google.com" && iss != "https://accounts.google.com"))
            throw new DomainException("Google sign-in failed.");
        if (!string.Equals(Str(root, "email_verified"), "true", StringComparison.OrdinalIgnoreCase))
            throw new DomainException("Your Google e-mail address is not verified.");
        var email = Str(root, "email");
        if (string.IsNullOrWhiteSpace(email)) throw new DomainException("Google did not return an e-mail address.");
        return new ExternalIdentity(email!, Str(root, "name"));
    }

    private async Task<ExternalIdentity> VerifyFacebookAsync(string accessToken, CancellationToken ct)
    {
        var appId = _config["Auth:Facebook:AppId"];
        var secret = _config["Auth:Facebook:AppSecret"];
        if (string.IsNullOrWhiteSpace(appId) || string.IsNullOrWhiteSpace(secret))
            throw new DomainException("Facebook sign-in is not configured.");

        var appToken = Uri.EscapeDataString($"{appId}|{secret}");
        using (var debug = await _http.GetAsync(
                   $"https://graph.facebook.com/debug_token?input_token={Uri.EscapeDataString(accessToken)}&access_token={appToken}", ct))
        {
            if (!debug.IsSuccessStatusCode) throw new DomainException("Facebook sign-in failed.");
            using var d = JsonDocument.Parse(await debug.Content.ReadAsStringAsync(ct));
            if (!d.RootElement.TryGetProperty("data", out var data)
                || !string.Equals(Str(data, "is_valid"), "true", StringComparison.OrdinalIgnoreCase)
                || Str(data, "app_id") != appId)
                throw new DomainException("Facebook sign-in failed.");
        }

        using var me = await _http.GetAsync(
            $"https://graph.facebook.com/v19.0/me?fields=id,name,email&access_token={Uri.EscapeDataString(accessToken)}", ct);
        if (!me.IsSuccessStatusCode) throw new DomainException("Facebook sign-in failed.");
        using var doc = JsonDocument.Parse(await me.Content.ReadAsStringAsync(ct));
        var email = Str(doc.RootElement, "email");
        if (string.IsNullOrWhiteSpace(email)) throw new DomainException("Facebook did not return an e-mail address.");
        return new ExternalIdentity(email!, Str(doc.RootElement, "name"));
    }
}

public class GetAuthProvidersHandler : IRequestHandler<GetAuthProvidersQuery, AuthProvidersResponse>
{
    private readonly IConfiguration _config;
    public GetAuthProvidersHandler(IConfiguration config) => _config = config;

    public Task<AuthProvidersResponse> Handle(GetAuthProvidersQuery request, CancellationToken ct)
    {
        string? NullIfBlank(string? v) => string.IsNullOrWhiteSpace(v) ? null : v;
        var fbReady = !string.IsNullOrWhiteSpace(_config["Auth:Facebook:AppSecret"]);
        return Task.FromResult(new AuthProvidersResponse(
            NullIfBlank(_config["Auth:Google:ClientId"]),
            fbReady ? NullIfBlank(_config["Auth:Facebook:AppId"]) : null));
    }
}

/// <summary>
/// Signs in (or creates) a buyer from a verified external identity. Existing accounts are matched by e-mail, but accounts
/// with an Admin/SuperAdmin role can only sign in with their password.
/// </summary>
public class ExternalLoginHandler : IRequestHandler<ExternalLoginCommand, AuthResponse>
{
    private readonly UserManager<ApplicationUser> _users;
    private readonly IValoirDbContext _db;
    private readonly ITokenService _tokens;
    private readonly IExternalIdentityVerifier _verifier;

    public ExternalLoginHandler(UserManager<ApplicationUser> users, IValoirDbContext db, ITokenService tokens, IExternalIdentityVerifier verifier)
    {
        _users = users;
        _db = db;
        _tokens = tokens;
        _verifier = verifier;
    }

    public async Task<AuthResponse> Handle(ExternalLoginCommand cmd, CancellationToken ct)
    {
        var identity = await _verifier.VerifyAsync(cmd.Provider, cmd.Token, ct);
        var email = identity.Email.Trim().ToLowerInvariant();

        var user = await _users.FindByEmailAsync(email);
        if (user is null)
        {
            user = new ApplicationUser
            {
                Id = Guid.NewGuid(),
                UserName = email,
                Email = email,
                EmailConfirmed = true, // the provider verified it
                FullName = string.IsNullOrWhiteSpace(identity.FullName) ? email.Split('@')[0] : identity.FullName!.Trim(),
                PreferredLanguage = "en",
                PreferredTheme = "system",
                AccountStatus = UserAccountStatus.Active,
                CreatedAt = DateTime.UtcNow,
            };
            var created = await _users.CreateAsync(user);   // no password: sign-in is through the provider
            if (!created.Succeeded)
                throw new DomainException(string.Join("; ", created.Errors.Select(e => e.Description)));
            await _users.AddToRoleAsync(user, SuperAdminSeeder.BuyerRole);
        }

        if (user.AccountStatus == UserAccountStatus.Suspended)
            throw new DomainException("Account is suspended.");

        var roles = await _users.GetRolesAsync(user);
        if (roles.Contains(SuperAdminSeeder.AdminRole) || roles.Contains(SuperAdminSeeder.SuperAdminRole))
            throw new DomainException("Administrator accounts must sign in with their password.");

        Guid? boutiqueId = null;
        string? boutiqueStatus = null;
        if (roles.Contains(SuperAdminSeeder.VendorRole))
        {
            var b = await _db.Boutiques.AsNoTracking().FirstOrDefaultAsync(x => x.OwnerUserId == user.Id, ct);
            if (b is not null) { boutiqueId = b.Id; boutiqueStatus = b.Status.ToString(); }
        }

        var (access, accessExp) = _tokens.CreateAccessToken(user.Id, user.Email!, roles, boutiqueId);
        var refreshPlain = _tokens.GenerateRefreshToken();
        var refreshExp = DateTime.UtcNow.AddDays(14);
        _db.RefreshTokens.Add(RefreshToken.Create(user.Id, _tokens.HashToken(refreshPlain), refreshExp, cmd.IpAddress));
        await _db.SaveChangesAsync(ct);

        return new AuthResponse(access, refreshPlain, accessExp, refreshExp, user.Id, user.Email!, user.FullName ?? "",
            roles.ToList(), boutiqueId, boutiqueStatus);
    }
}
