using System.Security.Cryptography;
using System.Text;
using MediatR;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Valoir.Application.Auth.Commands;
using Valoir.Application.Auth.DTOs;
using Valoir.Application.Common.Interfaces;
using Valoir.Domain.Entities;
using Valoir.Domain.Enums;
using Valoir.Domain.Exceptions;
using Valoir.Infrastructure.Identity;
using Valoir.Infrastructure.Persistence;

namespace Valoir.Infrastructure.Services;

public class RegisterBuyerHandler : IRequestHandler<RegisterBuyerCommand, AuthResponse>
{
    private readonly UserManager<ApplicationUser> _users;
    private readonly IValoirDbContext _db;
    private readonly ITokenService _tokens;

    public RegisterBuyerHandler(UserManager<ApplicationUser> users, IValoirDbContext db, ITokenService tokens)
    {
        _users = users;
        _db = db;
        _tokens = tokens;
    }

    public async Task<AuthResponse> Handle(RegisterBuyerCommand cmd, CancellationToken ct)
    {
        var req = cmd.Request;
        if (!req.AcceptTerms || !req.AcceptPrivacyPolicy)
            throw new DomainException("Terms and Privacy Policy must be accepted.");

        if (await _users.FindByEmailAsync(req.Email) is not null)
            throw new DomainException("Email is already registered.");

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = req.Email.Trim().ToLowerInvariant(),
            Email = req.Email.Trim().ToLowerInvariant(),
            EmailConfirmed = true,
            FullName = req.FullName.Trim(),
            HasAcceptedTerms = true,
            AcceptedTermsAt = DateTime.UtcNow,
            HasAcceptedPrivacyPolicy = true,
            AcceptedPrivacyPolicyAt = DateTime.UtcNow,
            TermsAcceptanceIp = cmd.IpAddress,
            PreferredLanguage = string.IsNullOrWhiteSpace(req.PreferredLanguage) ? "en" : req.PreferredLanguage,
            PreferredTheme = "system",
            AccountStatus = UserAccountStatus.Active,
            CreatedAt = DateTime.UtcNow
        };

        var result = await _users.CreateAsync(user, req.Password);
        if (!result.Succeeded)
            throw new DomainException(string.Join("; ", result.Errors.Select(e => e.Description)));

        await _users.AddToRoleAsync(user, SuperAdminSeeder.BuyerRole);
        // Never assign Admin/SuperAdmin from public registration

        return await IssueTokensAsync(user, cmd.IpAddress, ct);
    }

    private async Task<AuthResponse> IssueTokensAsync(ApplicationUser user, string? ip, CancellationToken ct)
    {
        var roles = await _users.GetRolesAsync(user);
        Guid? boutiqueId = null;
        string? boutiqueStatus = null;

        if (roles.Contains(SuperAdminSeeder.VendorRole))
        {
            var boutique = await _db.Boutiques.AsNoTracking()
                .FirstOrDefaultAsync(b => b.OwnerUserId == user.Id, ct);
            if (boutique is not null)
            {
                boutiqueId = boutique.Id;
                boutiqueStatus = boutique.Status.ToString();
            }
        }

        var (access, accessExp) = _tokens.CreateAccessToken(user.Id, user.Email!, roles, boutiqueId);
        var refreshPlain = _tokens.GenerateRefreshToken();
        var refreshHash = _tokens.HashToken(refreshPlain);
        var refreshExp = DateTime.UtcNow.AddDays(14);

        _db.RefreshTokens.Add(RefreshToken.Create(user.Id, refreshHash, refreshExp, ip));
        await _db.SaveChangesAsync(ct);

        return new AuthResponse(access, refreshPlain, accessExp, refreshExp, user.Id, user.Email!, user.FullName ?? "",
            roles.ToList(), boutiqueId, boutiqueStatus);
    }
}

public class RegisterVendorHandler : IRequestHandler<RegisterVendorCommand, AuthResponse>
{
    private readonly UserManager<ApplicationUser> _users;
    private readonly IValoirDbContext _db;
    private readonly ITokenService _tokens;

    public RegisterVendorHandler(UserManager<ApplicationUser> users, IValoirDbContext db, ITokenService tokens)
    {
        _users = users;
        _db = db;
        _tokens = tokens;
    }

    public async Task<AuthResponse> Handle(RegisterVendorCommand cmd, CancellationToken ct)
    {
        var req = cmd.Request;
        if (!req.AcceptTerms || !req.AcceptPrivacyPolicy || !req.AcceptVendorAgreement)
            throw new DomainException("All legal agreements must be accepted.");

        if (await _users.FindByEmailAsync(req.Email) is not null)
            throw new DomainException("Email is already registered.");

        var slug = req.Slug.Trim().ToLowerInvariant();
        if (await _db.Boutiques.AnyAsync(b => b.Slug == slug, ct))
            throw new DomainException("Store slug is already taken.");

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = req.Email.Trim().ToLowerInvariant(),
            Email = req.Email.Trim().ToLowerInvariant(),
            EmailConfirmed = true,
            FullName = req.FullName.Trim(),
            HasAcceptedTerms = true,
            AcceptedTermsAt = DateTime.UtcNow,
            HasAcceptedPrivacyPolicy = true,
            AcceptedPrivacyPolicyAt = DateTime.UtcNow,
            TermsAcceptanceIp = cmd.IpAddress,
            PreferredLanguage = string.IsNullOrWhiteSpace(req.PreferredLanguage) ? "en" : req.PreferredLanguage,
            PreferredTheme = "system",
            AccountStatus = UserAccountStatus.Active,
            CreatedAt = DateTime.UtcNow
        };

        var result = await _users.CreateAsync(user, req.Password);
        if (!result.Succeeded)
            throw new DomainException(string.Join("; ", result.Errors.Select(e => e.Description)));

        await _users.AddToRoleAsync(user, SuperAdminSeeder.VendorRole);

        var boutique = Boutique.Create(user.Id, req.StoreName, slug, req.TradeLicenseOrVatId);
        _db.Boutiques.Add(boutique);
        await _db.SaveChangesAsync(ct);

        var roles = await _users.GetRolesAsync(user);
        var (access, accessExp) = _tokens.CreateAccessToken(user.Id, user.Email!, roles, boutique.Id);
        var refreshPlain = _tokens.GenerateRefreshToken();
        var refreshHash = _tokens.HashToken(refreshPlain);
        var refreshExp = DateTime.UtcNow.AddDays(14);
        _db.RefreshTokens.Add(RefreshToken.Create(user.Id, refreshHash, refreshExp, cmd.IpAddress));
        await _db.SaveChangesAsync(ct);

        return new AuthResponse(access, refreshPlain, accessExp, refreshExp, user.Id, user.Email!, user.FullName ?? "",
            roles.ToList(), boutique.Id, boutique.Status.ToString());
    }
}

public class LoginHandler : IRequestHandler<LoginCommand, AuthResponse>
{
    private readonly UserManager<ApplicationUser> _users;
    private readonly SignInManager<ApplicationUser> _signIn;
    private readonly IValoirDbContext _db;
    private readonly ITokenService _tokens;

    public LoginHandler(UserManager<ApplicationUser> users, SignInManager<ApplicationUser> signIn, IValoirDbContext db, ITokenService tokens)
    {
        _users = users;
        _signIn = signIn;
        _db = db;
        _tokens = tokens;
    }

    public async Task<AuthResponse> Handle(LoginCommand cmd, CancellationToken ct)
    {
        var user = await _users.FindByEmailAsync(cmd.Request.Email.Trim().ToLowerInvariant())
            ?? throw new DomainException("Invalid email or password.");

        var check = await _signIn.CheckPasswordSignInAsync(user, cmd.Request.Password, lockoutOnFailure: true);
        if (check.IsLockedOut)
            throw new DomainException("Too many failed attempts. Try again in 15 minutes.");
        if (!check.Succeeded)
            throw new DomainException("Invalid email or password.");

        // Checked after the password, so the API never tells a stranger which emails are suspended.
        if (user.AccountStatus == UserAccountStatus.Suspended)
            throw new DomainException("Account is suspended.");

        var roles = await _users.GetRolesAsync(user);
        Guid? boutiqueId = null;
        string? boutiqueStatus = null;
        if (roles.Contains(SuperAdminSeeder.VendorRole))
        {
            var b = await _db.Boutiques.AsNoTracking().FirstOrDefaultAsync(x => x.OwnerUserId == user.Id, ct);
            if (b is not null) { boutiqueId = b.Id; boutiqueStatus = b.Status.ToString(); }
        }

        var (access, accessExp) = _tokens.CreateAccessToken(user.Id, user.Email!, roles, boutiqueId);
        var refreshPlain = _tokens.GenerateRefreshToken();
        var refreshHash = _tokens.HashToken(refreshPlain);
        var refreshExp = DateTime.UtcNow.AddDays(14);
        _db.RefreshTokens.Add(RefreshToken.Create(user.Id, refreshHash, refreshExp, cmd.IpAddress));
        await _db.SaveChangesAsync(ct);

        return new AuthResponse(access, refreshPlain, accessExp, refreshExp, user.Id, user.Email!, user.FullName ?? "",
            roles.ToList(), boutiqueId, boutiqueStatus);
    }
}

public class RefreshTokenHandler : IRequestHandler<RefreshTokenCommand, AuthResponse>
{
    private readonly UserManager<ApplicationUser> _users;
    private readonly ValoirDbContext _db;
    private readonly ITokenService _tokens;

    public RefreshTokenHandler(UserManager<ApplicationUser> users, ValoirDbContext db, ITokenService tokens)
    {
        _users = users;
        _db = db;
        _tokens = tokens;
    }

    /// <summary>
    /// Rotates a refresh token exactly once. The old token is claimed with a conditional UPDATE
    /// (<c>WHERE RevokedAt IS NULL</c>), so when two requests present the same token at the same
    /// moment only one of them gets a new token. The other is treated as reuse: every session of
    /// that user is revoked, because a token presented twice may have been stolen.
    /// </summary>
    public async Task<AuthResponse> Handle(RefreshTokenCommand cmd, CancellationToken ct)
    {
        var hash = _tokens.HashToken(cmd.RefreshToken);
        var stored = await _db.RefreshTokens.AsNoTracking().FirstOrDefaultAsync(t => t.TokenHash == hash, ct)
            ?? throw new UnauthorizedAccessException("Your session has ended. Please sign in again.");

        if (stored.IsRevoked)
        {
            await RevokeAllSessionsAsync(stored.UserId, cmd.IpAddress, ct);
            throw new UnauthorizedAccessException("Your session has ended. Please sign in again.");
        }

        if (stored.IsExpired)
            throw new UnauthorizedAccessException("Your session has expired. Please sign in again.");

        var user = await _users.FindByIdAsync(stored.UserId.ToString())
            ?? throw new UnauthorizedAccessException("Your session has ended. Please sign in again.");

        if (user.AccountStatus == UserAccountStatus.Suspended)
        {
            await RevokeAllSessionsAsync(user.Id, cmd.IpAddress, ct);
            throw new UnauthorizedAccessException("Account is suspended.");
        }

        var newPlain = _tokens.GenerateRefreshToken();
        var newHash = _tokens.HashToken(newPlain);
        var newExp = DateTime.UtcNow.AddDays(14);

        var relational = _db.Database.IsRelational();
        await using var tx = relational ? await _db.Database.BeginTransactionAsync(ct) : null;

        if (!await TryClaimAsync(stored.Id, newHash, cmd.IpAddress, ct))
        {
            // Someone rotated this token a moment ago: same token used twice.
            if (tx is not null) await tx.RollbackAsync(CancellationToken.None);
            await RevokeAllSessionsAsync(user.Id, cmd.IpAddress, ct);
            throw new UnauthorizedAccessException("Your session has ended. Please sign in again.");
        }

        _db.RefreshTokens.Add(RefreshToken.Create(user.Id, newHash, newExp, cmd.IpAddress));
        await _db.SaveChangesAsync(ct);
        if (tx is not null) await tx.CommitAsync(ct);

        var roles = await _users.GetRolesAsync(user);
        Guid? boutiqueId = null;
        string? boutiqueStatus = null;
        if (roles.Contains(SuperAdminSeeder.VendorRole))
        {
            var b = await _db.Boutiques.AsNoTracking().FirstOrDefaultAsync(x => x.OwnerUserId == user.Id, ct);
            if (b is not null) { boutiqueId = b.Id; boutiqueStatus = b.Status.ToString(); }
        }

        var (access, accessExp) = _tokens.CreateAccessToken(user.Id, user.Email!, roles, boutiqueId);
        return new AuthResponse(access, newPlain, accessExp, newExp, user.Id, user.Email!, user.FullName ?? "",
            roles.ToList(), boutiqueId, boutiqueStatus);
    }

    private async Task<bool> TryClaimAsync(Guid tokenId, string replacedBy, string? ip, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        if (_db.Database.IsRelational())
        {
            var rows = await _db.RefreshTokens
                .Where(t => t.Id == tokenId && t.RevokedAt == null)
                .ExecuteUpdateAsync(set => set
                    .SetProperty(t => t.RevokedAt, now)
                    .SetProperty(t => t.ReplacedByTokenHash, replacedBy)
                    .SetProperty(t => t.RevokedByIp, ip)
                    .SetProperty(t => t.UpdatedAt, now), ct);
            return rows == 1;
        }

        // In-memory provider (API tests): no concurrent writers, a tracked update is enough.
        var token = await _db.RefreshTokens.FirstAsync(t => t.Id == tokenId, ct);
        if (token.IsRevoked) return false;
        token.Revoke(replacedBy, ip);
        await _db.SaveChangesAsync(ct);
        return true;
    }

    private async Task RevokeAllSessionsAsync(Guid userId, string? ip, CancellationToken ct)
        => await SessionRevocation.RevokeAllAsync(_db, userId, ip, ct);
}

/// <summary>Ends every active session of a user (reuse detection, suspension).</summary>
public static class SessionRevocation
{
    public static async Task<int> RevokeAllAsync(ValoirDbContext db, Guid userId, string? ip, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        if (db.Database.IsRelational())
        {
            return await db.RefreshTokens
                .Where(t => t.UserId == userId && t.RevokedAt == null)
                .ExecuteUpdateAsync(set => set
                    .SetProperty(t => t.RevokedAt, now)
                    .SetProperty(t => t.RevokedByIp, ip)
                    .SetProperty(t => t.UpdatedAt, now), ct);
        }

        var active = await db.RefreshTokens.Where(t => t.UserId == userId && t.RevokedAt == null).ToListAsync(ct);
        foreach (var t in active) t.Revoke(null, ip);
        await db.SaveChangesAsync(ct);
        return active.Count;
    }
}

public class LogoutHandler : IRequestHandler<LogoutCommand>
{
    private readonly IValoirDbContext _db;
    private readonly ITokenService _tokens;

    public LogoutHandler(IValoirDbContext db, ITokenService tokens)
    {
        _db = db;
        _tokens = tokens;
    }

    public async Task Handle(LogoutCommand cmd, CancellationToken ct)
    {
        var hash = _tokens.HashToken(cmd.RefreshToken);
        var stored = await _db.RefreshTokens.FirstOrDefaultAsync(t => t.TokenHash == hash, ct);
        if (stored is null || stored.IsRevoked) return;
        stored.Revoke(null, cmd.IpAddress);
        await _db.SaveChangesAsync(ct);
    }
}
