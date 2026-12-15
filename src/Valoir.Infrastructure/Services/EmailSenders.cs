using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Valoir.Application.Common.Interfaces;

namespace Valoir.Infrastructure.Services;

/// <summary>
/// Used when no SMTP host is configured. In Development it writes the whole message (including the reset link) to the log
/// so the flow can be tried locally; elsewhere it only notes that an e-mail was suppressed, so links never reach production logs.
/// </summary>
public class LoggingEmailSender : IEmailSender
{
    private readonly ILogger<LoggingEmailSender> _logger;
    private readonly IHostEnvironment _env;

    public LoggingEmailSender(ILogger<LoggingEmailSender> logger, IHostEnvironment env)
    {
        _logger = logger;
        _env = env;
    }

    public Task SendAsync(string to, string subject, string htmlBody, CancellationToken ct = default)
    {
        if (_env.IsDevelopment())
            _logger.LogInformation("E-MAIL (not sent, no SMTP configured) to {To}: {Subject}\n{Body}", to, subject, htmlBody);
        else
            _logger.LogWarning("E-mail to {To} suppressed: configure Email:Smtp:Host to send real e-mail.", to);
        return Task.CompletedTask;
    }
}

/// <summary>SMTP sender. Configure Email:Smtp:Host (and Port, User, Password, From, EnableSsl).</summary>
public class SmtpEmailSender : IEmailSender
{
    private readonly IConfiguration _config;
    public SmtpEmailSender(IConfiguration config) => _config = config;

    public async Task SendAsync(string to, string subject, string htmlBody, CancellationToken ct = default)
    {
        var host = _config["Email:Smtp:Host"] ?? throw new InvalidOperationException("Email:Smtp:Host is not configured.");
        var port = int.TryParse(_config["Email:Smtp:Port"], out var p) ? p : 587;
        var user = _config["Email:Smtp:User"];
        var from = _config["Email:Smtp:From"] ?? user ?? "no-reply@valoir.local";
        var enableSsl = !string.Equals(_config["Email:Smtp:EnableSsl"], "false", StringComparison.OrdinalIgnoreCase);

        using var client = new SmtpClient(host, port) { EnableSsl = enableSsl };
        if (!string.IsNullOrWhiteSpace(user))
            client.Credentials = new NetworkCredential(user, _config["Email:Smtp:Password"]);

        using var message = new MailMessage(from, to, subject, htmlBody) { IsBodyHtml = true };
        await client.SendMailAsync(message, ct);
    }
}
