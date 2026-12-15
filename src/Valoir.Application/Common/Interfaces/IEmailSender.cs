namespace Valoir.Application.Common.Interfaces;

/// <summary>Sends transactional e-mail (password reset). Implemented by an SMTP sender, or a logging sender when SMTP is not configured.</summary>
public interface IEmailSender
{
    Task SendAsync(string to, string subject, string htmlBody, CancellationToken ct = default);
}

/// <summary>A user identity proven by an external provider (Google, Facebook).</summary>
public record ExternalIdentity(string Email, string? FullName);

/// <summary>Verifies a token issued by an external provider and returns the proven identity. Throws DomainException when invalid.</summary>
public interface IExternalIdentityVerifier
{
    Task<ExternalIdentity> VerifyAsync(string provider, string token, CancellationToken ct = default);
}
