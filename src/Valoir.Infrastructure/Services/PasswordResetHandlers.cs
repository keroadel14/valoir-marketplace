using System.Text;
using MediatR;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Valoir.Application.Auth.Commands;
using Valoir.Application.Auth.DTOs;
using Valoir.Application.Common.Interfaces;
using Valoir.Domain.Enums;
using Valoir.Domain.Exceptions;
using Valoir.Infrastructure.Identity;

namespace Valoir.Infrastructure.Services;

internal static class Base64Url
{
    public static string Encode(string value) =>
        Convert.ToBase64String(Encoding.UTF8.GetBytes(value)).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    public static string Decode(string value)
    {
        var s = value.Replace('-', '+').Replace('_', '/');
        s = s.PadRight(s.Length + (4 - s.Length % 4) % 4, '=');
        return Encoding.UTF8.GetString(Convert.FromBase64String(s));
    }
}

/// <summary>
/// Starts a password reset. The answer is identical whether or not the e-mail belongs to an account, so the endpoint
/// cannot be used to discover registered addresses.
/// </summary>
public class ForgotPasswordHandler : IRequestHandler<ForgotPasswordCommand, ForgotPasswordResult>
{
    private readonly UserManager<ApplicationUser> _users;
    private readonly IEmailSender _email;
    private readonly IConfiguration _config;
    private readonly IHostEnvironment _env;

    public ForgotPasswordHandler(UserManager<ApplicationUser> users, IEmailSender email, IConfiguration config, IHostEnvironment env)
    {
        _users = users;
        _email = email;
        _config = config;
        _env = env;
    }

    public async Task<ForgotPasswordResult> Handle(ForgotPasswordCommand cmd, CancellationToken ct)
    {
        var user = await _users.FindByEmailAsync(cmd.Email.Trim().ToLowerInvariant());
        if (user is null || user.AccountStatus == UserAccountStatus.Suspended)
            return new ForgotPasswordResult(null);

        var token = await _users.GeneratePasswordResetTokenAsync(user);
        var baseUrl = (_config["App:FrontendUrl"]
                       ?? _config.GetSection("Cors:AllowedOrigins").Get<string[]>()?.FirstOrDefault()
                       ?? "http://localhost:5173").TrimEnd('/');
        var link = $"{baseUrl}/reset-password?email={Uri.EscapeDataString(user.Email!)}&token={Base64Url.Encode(token)}";

        var body =
            $"<p>Hello {System.Net.WebUtility.HtmlEncode(user.FullName ?? user.Email!)},</p>" +
            "<p>We received a request to reset your VALOIR password. This link works once and expires soon:</p>" +
            $"<p><a href=\"{link}\">Reset my password</a></p>" +
            "<p>If you did not ask for this, you can ignore this message.</p>";
        await _email.SendAsync(user.Email!, "Reset your VALOIR password", body, ct);

        return new ForgotPasswordResult(_env.IsDevelopment() ? link : null);
    }
}

public class ResetPasswordHandler : IRequestHandler<ResetPasswordCommand>
{
    private const string InvalidLink = "This password reset link is invalid or has expired.";
    private readonly UserManager<ApplicationUser> _users;
    private readonly IValoirDbContext _db;

    public ResetPasswordHandler(UserManager<ApplicationUser> users, IValoirDbContext db)
    {
        _users = users;
        _db = db;
    }

    public async Task Handle(ResetPasswordCommand cmd, CancellationToken ct)
    {
        var user = await _users.FindByEmailAsync(cmd.Email.Trim().ToLowerInvariant())
                   ?? throw new DomainException(InvalidLink);

        string token;
        try { token = Base64Url.Decode(cmd.Token); }
        catch (FormatException) { throw new DomainException(InvalidLink); }

        var result = await _users.ResetPasswordAsync(user, token, cmd.NewPassword);
        if (!result.Succeeded)
        {
            var invalidToken = result.Errors.Any(e => e.Code == nameof(IdentityErrorDescriber.InvalidToken));
            throw new DomainException(invalidToken ? InvalidLink : string.Join("; ", result.Errors.Select(e => e.Description)));
        }

        // A new password signs the account out everywhere and clears any lockout.
        var active = await _db.RefreshTokens.Where(t => t.UserId == user.Id && t.RevokedAt == null).ToListAsync(ct);
        foreach (var t in active) t.Revoke(null, cmd.IpAddress);
        await _db.SaveChangesAsync(ct);
        await _users.SetLockoutEndDateAsync(user, null);
        await _users.ResetAccessFailedCountAsync(user);
    }
}
