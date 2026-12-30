using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Valoir.Infrastructure.Identity;

namespace Valoir.WebApi.Infrastructure;

/// <summary>
/// Keeps public demo accounts view-only.
///
/// The demo admin's email and password are published in the README so visitors can look around the
/// admin screens. Without this guard anyone could use that account to suspend users, unlist products
/// or reject boutiques on the live site. Requests from a listed account may read anything their role
/// allows (GET, HEAD, OPTIONS) and may sign in, refresh and sign out; every other write is refused
/// with 403 and the problem code <c>demo_read_only</c>, before it reaches a controller.
///
/// The list comes from <c>Demo:ReadOnlyEmails</c> (or the comma-separated
/// <c>VALOIR_DEMO_READONLY_EMAILS</c>). When neither is set it defaults to the seeded demo admin.
/// </summary>
public sealed class DemoReadOnlyMiddleware
{
    public const string ProblemCode = "demo_read_only";

    private static readonly string[] AllowedWritePaths =
    {
        "/api/v1/auth/login",
        "/api/v1/auth/refresh",
        "/api/v1/auth/logout",
    };

    private readonly RequestDelegate _next;
    private readonly HashSet<string> _readOnlyEmails;

    public DemoReadOnlyMiddleware(RequestDelegate next, IConfiguration config)
    {
        _next = next;
        _readOnlyEmails = ReadOnlyEmails(config);
    }

    public async Task InvokeAsync(HttpContext http, IProblemDetailsService problems)
    {
        if (IsBlocked(http))
        {
            http.Response.StatusCode = StatusCodes.Status403Forbidden;
            var problem = new ProblemDetails
            {
                Status = StatusCodes.Status403Forbidden,
                Title = "View-only demo account",
                Detail = "This is a public demo account, so changes are turned off. You can browse everything, but nothing will be saved.",
            };
            problem.Extensions["code"] = ProblemCode;
            await problems.WriteAsync(new ProblemDetailsContext { HttpContext = http, ProblemDetails = problem });
            return;
        }

        await _next(http);
    }

    private bool IsBlocked(HttpContext http)
    {
        if (_readOnlyEmails.Count == 0) return false;
        if (http.User.Identity?.IsAuthenticated != true) return false;

        var method = http.Request.Method;
        if (HttpMethods.IsGet(method) || HttpMethods.IsHead(method) || HttpMethods.IsOptions(method)) return false;

        var email = http.User.FindFirstValue(ClaimTypes.Email) ?? http.User.FindFirstValue("email");
        if (string.IsNullOrWhiteSpace(email) || !_readOnlyEmails.Contains(email.Trim())) return false;

        var path = http.Request.Path.Value?.TrimEnd('/') ?? string.Empty;
        return !AllowedWritePaths.Any(p => string.Equals(p, path, StringComparison.OrdinalIgnoreCase));
    }

    public static HashSet<string> ReadOnlyEmails(IConfiguration config)
    {
        var fromConfig = config.GetSection("Demo:ReadOnlyEmails").Get<string[]>() ?? Array.Empty<string>();
        var fromEnv = (Environment.GetEnvironmentVariable("VALOIR_DEMO_READONLY_EMAILS") ?? string.Empty)
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

        var emails = fromConfig.Concat(fromEnv)
            .Where(e => !string.IsNullOrWhiteSpace(e))
            .Select(e => e.Trim())
            .ToList();

        if (emails.Count == 0) emails.Add(DemoCatalogSeeder.DemoAdminEmail);
        return new HashSet<string>(emails, StringComparer.OrdinalIgnoreCase);
    }
}