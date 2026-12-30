using System.Net;
using System.Text;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.HttpOverrides;
using FluentValidation;
using MediatR;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using StackExchange.Redis;
using Valoir.Application.Admin.Commands;
using Valoir.Application.Common.Behaviors;
using Valoir.Application.Common.Interfaces;
using Valoir.Infrastructure.Identity;
using Valoir.Infrastructure.Persistence;
using Valoir.Infrastructure.Services;
using Valoir.WebApi.HealthChecks;
using Valoir.WebApi.Hubs;
using Valoir.WebApi.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

// Run as a one-off migration job: `dotnet Valoir.WebApi.dll --migrate`
// (Docker: `docker compose run --rm migrate`). The web app itself never migrates on startup.
var migrateOnly = args.Any(a => string.Equals(a, "--migrate", StringComparison.OrdinalIgnoreCase));

var isDevOrTesting = builder.Environment.IsDevelopment() || builder.Environment.IsEnvironment("Testing");

// Empty strings in appsettings must not hide environment variables, so pick the first non-empty value.
static string? FirstNonEmpty(params string?[] values) =>
    values.FirstOrDefault(v => !string.IsNullOrWhiteSpace(v));

// Template values copied from .env.example / appsettings must never reach production.
static bool LooksLikePlaceholder(string value) =>
    value.Contains("CHANGE_ME", StringComparison.OrdinalIgnoreCase)
    || value.Contains("REPLACE_WITH", StringComparison.OrdinalIgnoreCase)
    || value.Contains("DEV_ONLY", StringComparison.OrdinalIgnoreCase);

// ==========================================
// 1. Database Connection Configuration
// ==========================================
var connectionString = FirstNonEmpty(
    builder.Configuration.GetConnectionString("DefaultConnection"),
    Environment.GetEnvironmentVariable("VALOIR_DB_CONNECTION"));

if (string.IsNullOrWhiteSpace(connectionString))
{
    if (isDevOrTesting)
    {
        connectionString = "Host=localhost;Database=valoir;Username=valoir;Password=valoir";
    }
    else
    {
        throw new InvalidOperationException(
            "CRITICAL SECURITY CONFIGURATION: Database connection string is required in production. " +
            "Please set 'ConnectionStrings__DefaultConnection' or the 'VALOIR_DB_CONNECTION' environment variable.");
    }
}
else if (!isDevOrTesting && LooksLikePlaceholder(connectionString))
{
    throw new InvalidOperationException(
        "CRITICAL SECURITY CONFIGURATION: The database connection string still contains a template password (CHANGE_ME). " +
        "Set a real password before running outside Development.");
}

builder.Services.AddDbContext<ValoirDbContext>(options =>
    options.UseNpgsql(connectionString));
builder.Services.AddScoped<IValoirDbContext>(sp => sp.GetRequiredService<ValoirDbContext>());

// ==========================================
// 2. Identity Configuration
// ==========================================
builder.Services.AddIdentity<ApplicationUser, IdentityRole<Guid>>(options =>
{
    options.Password.RequiredLength = 12;
    options.Password.RequireDigit = true;
    options.Password.RequireLowercase = true;
    options.Password.RequireUppercase = true;
    options.Password.RequireNonAlphanumeric = true;
    options.User.RequireUniqueEmail = true;
    options.Lockout.MaxFailedAccessAttempts = 5;
    options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
})
.AddEntityFrameworkStores<ValoirDbContext>()
.AddDefaultTokenProviders();

// ==========================================
// 3. JWT & Authentication Configuration
// ==========================================
var jwtKey = FirstNonEmpty(
    builder.Configuration["Jwt:Key"],
    Environment.GetEnvironmentVariable("VALOIR_JWT_KEY"));

if (string.IsNullOrWhiteSpace(jwtKey))
{
    if (isDevOrTesting)
    {
        jwtKey = "DEV_ONLY_CHANGE_ME_TO_A_LONG_RANDOM_SECRET_KEY_32CHARS_MIN";
    }
    else
    {
        throw new InvalidOperationException(
            "CRITICAL SECURITY CONFIGURATION: A secure JWT key is required in production. " +
            "Please configure 'Jwt__Key' or the 'VALOIR_JWT_KEY' environment variable.");
    }
}
else if (!isDevOrTesting && LooksLikePlaceholder(jwtKey))
{
    throw new InvalidOperationException(
        "CRITICAL SECURITY CONFIGURATION: The JWT key is a template or development value. " +
        "Please provide a strong, randomized secret key (at least 32 characters).");
}

if (jwtKey.Length < 32)
{
    throw new InvalidOperationException(
        $"CRITICAL: JWT Key must be at least 32 characters (256 bits). Current length is {jwtKey.Length}.");
}

// Ensure the resolved key is accessible to JwtTokenService via configuration
builder.Configuration["Jwt:Key"] = jwtKey;

var jwtIssuer = builder.Configuration["Jwt:Issuer"] ?? "valoir.luxury";
var jwtAudience = builder.Configuration["Jwt:Audience"] ?? "valoir.luxury";

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        ValidIssuer = jwtIssuer,
        ValidAudience = jwtAudience,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
        ClockSkew = TimeSpan.FromMinutes(1)
    };
    // Allow SignalR to receive access token via query string
    options.Events = new JwtBearerEvents
    {
        OnMessageReceived = context =>
        {
            var accessToken = context.Request.Query["access_token"];
            var path = context.HttpContext.Request.Path;
            if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/hubs"))
                context.Token = accessToken;
            return Task.CompletedTask;
        }
    };
});

// ==========================================
// 4. Authorization Policies
// ==========================================
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("SuperAdminOnly", p => p.RequireRole(SuperAdminSeeder.SuperAdminRole));
    options.AddPolicy("AdminOrAbove", p => p.RequireRole(SuperAdminSeeder.SuperAdminRole, SuperAdminSeeder.AdminRole));
});

// ==========================================
// 5. Application & Infrastructure Services
// ==========================================
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();
builder.Services.AddScoped<IAdminAuditService, AdminAuditService>();
builder.Services.AddScoped<IStripeConnectService, StripeConnectService>();
builder.Services.AddScoped<IInventoryReservationService, RedisInventoryReservationService>();
builder.Services.AddSingleton<ITokenService, JwtTokenService>();

// Password-reset e-mail: SMTP when Email:Smtp:Host is set, otherwise a logging sender (full message logged in Development only).
if (!string.IsNullOrWhiteSpace(builder.Configuration["Email:Smtp:Host"]))
    builder.Services.AddSingleton<IEmailSender, SmtpEmailSender>();
else
    builder.Services.AddSingleton<IEmailSender, LoggingEmailSender>();

// Google / Facebook sign-in (active only when Auth:Google:ClientId / Auth:Facebook:* are configured).
builder.Services.AddHttpClient<IExternalIdentityVerifier, ExternalIdentityVerifier>(c => c.Timeout = TimeSpan.FromSeconds(10));
builder.Services.AddHostedService<OutboxProcessor>();
builder.Services.AddHostedService<ExpiredOrderReaper>();
builder.Services.AddSingleton<IRealtimeNotifier, Valoir.WebApi.Services.SignalRRealtimeNotifier>();

var redisCs = FirstNonEmpty(
    builder.Configuration.GetConnectionString("Redis"),
    Environment.GetEnvironmentVariable("VALOIR_REDIS"));
if (!string.IsNullOrWhiteSpace(redisCs))
{
    builder.Services.AddSingleton<IConnectionMultiplexer>(_ => ConnectionMultiplexer.Connect(redisCs));
}

// MediatR: Application (commands/queries) + Infrastructure (auth handlers)
builder.Services.AddMediatR(cfg =>
{
    cfg.RegisterServicesFromAssembly(typeof(ApproveBoutiqueCommand).Assembly);
    cfg.RegisterServicesFromAssembly(typeof(AuthHandlersMarker).Assembly);
    // Validators run before every handler; without this they were registered but never executed.
    cfg.AddOpenBehavior(typeof(ValidationBehavior<,>));
});
builder.Services.AddValidatorsFromAssembly(typeof(ApproveBoutiqueCommandValidator).Assembly);

// ==========================================
// 6. Rate Limiting, Controllers, Health Checks
// ==========================================
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    // One window per client IP. A single shared window let one client lock everyone out of login.
    // The IP is the real client address once the forwarded-headers step below has run.
    // The limit is configurable (RateLimiting:AuthPermitLimit, default 20/min) so integration tests,
    // where every request comes from the same in-process client, can raise it.
    options.AddPolicy("auth", http =>
    {
        var permitLimit = http.RequestServices.GetRequiredService<IConfiguration>()
            .GetValue("RateLimiting:AuthPermitLimit", 20);
        return RateLimitPartition.GetFixedWindowLimiter(
            http.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                Window = TimeSpan.FromMinutes(1),
                PermitLimit = permitLimit,
                QueueLimit = 0
            });
    });
});

builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<ApiExceptionHandler>();

// Enums go over the wire as their names ("Paid", "Approved"), never as numbers,
// so the frontend can compare and display them directly. Integer input is still accepted.
builder.Services.AddControllers()
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddSignalR();
// /health       -> liveness: the process is up (no dependencies checked)
// /health/ready -> readiness: PostgreSQL (and Redis when configured) are reachable
var healthChecks = builder.Services.AddHealthChecks()
    .AddCheck<DatabaseHealthCheck>("database", tags: new[] { "ready" });
if (!string.IsNullOrWhiteSpace(redisCs))
{
    healthChecks.AddCheck<RedisHealthCheck>("redis", tags: new[] { "ready" });
}

// ==========================================
// 7. Network edge: CORS, reverse proxy, HTTPS
// ==========================================
// Every value below is read once here, so a bad setting stops the app at startup, not on a request.
var isDevelopment = builder.Environment.IsDevelopment();
var isTesting = builder.Environment.IsEnvironment("Testing");

static string[] SplitList(string? value) =>
    value?.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries) ?? Array.Empty<string>();

// --- CORS ---
var configuredOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? Array.Empty<string>();
var allowedOrigins = (configuredOrigins.Length > 0
        ? configuredOrigins
        : SplitList(builder.Configuration["VALOIR_ALLOWED_ORIGINS"]))
    .Select(o => o.TrimEnd('/'))
    .Distinct(StringComparer.OrdinalIgnoreCase)
    .ToArray();

foreach (var origin in allowedOrigins)
{
    if (origin.Contains('*') || !Uri.TryCreate(origin, UriKind.Absolute, out var uri) || uri.PathAndQuery != "/")
        throw new InvalidOperationException(
            $"CRITICAL SECURITY CONFIGURATION: '{origin}' is not a valid CORS origin. " +
            "Use scheme://host[:port] with no path and no wildcard, e.g. https://valoir.example.com.");
}

if (!isDevelopment && !isTesting && !migrateOnly && allowedOrigins.Length == 0)
{
    throw new InvalidOperationException(
        "CRITICAL SECURITY CONFIGURATION: No CORS origins configured. " +
        "Set 'VALOIR_ALLOWED_ORIGINS' (comma-separated, e.g. https://valoir.example.com).");
}

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        if (isDevelopment)
        {
            // Configured origins plus any localhost port (Vite 5173, preview 4173, ...) during local development only.
            policy.SetIsOriginAllowed(origin =>
                allowedOrigins.Contains(origin, StringComparer.OrdinalIgnoreCase)
                || (Uri.TryCreate(origin, UriKind.Absolute, out var uri) && uri.Host is "localhost" or "127.0.0.1"));
        }
        else
        {
            policy.WithOrigins(allowedOrigins);
        }

        policy.AllowAnyHeader().AllowAnyMethod().AllowCredentials();
    });
});

// --- Reverse proxy (X-Forwarded-For / X-Forwarded-Proto) ---
// Only proxies listed here may set the client IP and scheme. Without this step every request
// behind a proxy looked like it came from the proxy (one shared rate limit, wrong audit IPs).
var knownProxies = SplitList(builder.Configuration["VALOIR_KNOWN_PROXIES"]);
var knownNetworks = SplitList(builder.Configuration["VALOIR_KNOWN_NETWORKS"]);
var trustAllProxies = builder.Configuration.GetValue<bool>("VALOIR_TRUST_ALL_PROXIES");

builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.ForwardLimit = 1;

    if (trustAllProxies)
    {
        // For hosts whose load balancer IPs are not fixed (Render, Railway, Fly, Azure App Service).
        // Safe only when the container cannot be reached except through that load balancer.
        options.KnownNetworks.Clear();
        options.KnownProxies.Clear();
        return;
    }

    foreach (var proxy in knownProxies)
    {
        if (!IPAddress.TryParse(proxy, out var ip))
            throw new InvalidOperationException($"VALOIR_KNOWN_PROXIES: '{proxy}' is not an IP address.");
        options.KnownProxies.Add(ip);
    }

    foreach (var network in knownNetworks)
    {
        var parts = network.Split('/');
        if (parts.Length != 2 || !IPAddress.TryParse(parts[0], out var prefix) || !int.TryParse(parts[1], out var length))
            throw new InvalidOperationException($"VALOIR_KNOWN_NETWORKS: '{network}' is not CIDR, e.g. 10.0.0.0/8.");
        options.KnownNetworks.Add(new Microsoft.AspNetCore.HttpOverrides.IPNetwork(prefix, length));
    }
});

// --- HTTPS ---
// On by default outside Development. Turn it off only where TLS does not exist at all,
// such as the local docker compose stack on http://localhost (VALOIR_HTTPS_REDIRECT=false).
var httpsRedirect = !isDevelopment && !isTesting
    && builder.Configuration.GetValue("VALOIR_HTTPS_REDIRECT", true);

if (httpsRedirect)
{
    builder.Services.AddHttpsRedirection(o =>
    {
        o.RedirectStatusCode = StatusCodes.Status308PermanentRedirect;
        o.HttpsPort = builder.Configuration.GetValue("VALOIR_HTTPS_PORT", 443);
    });
    builder.Services.AddHsts(o =>
    {
        o.MaxAge = TimeSpan.FromDays(180);
        o.IncludeSubDomains = false;
    });
}

var app = builder.Build();

// ==========================================
// 8a. Migration job (separate deployment step)
// ==========================================
if (migrateOnly)
{
    using var scope = app.Services.CreateScope();
    var migrationLogger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("Migrations");
    var db = scope.ServiceProvider.GetRequiredService<ValoirDbContext>();

    var pending = (await db.Database.GetPendingMigrationsAsync()).ToList();
    migrationLogger.LogInformation("Pending migrations: {Count} {Names}", pending.Count, string.Join(", ", pending));

    await db.Database.MigrateAsync();
    migrationLogger.LogInformation("Database is up to date.");

    // Roles + SuperAdmin are idempotent, so the migration job is the natural place to seed them once.
    await SuperAdminSeeder.SeedAsync(app.Services);
    return;
}

// ==========================================
// 8b. Startup guard: never run against an un-migrated database
// ==========================================
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<ValoirDbContext>();
    if (db.Database.IsRelational())
    {
        var pending = (await db.Database.GetPendingMigrationsAsync()).ToList();
        if (pending.Count > 0)
        {
            throw new InvalidOperationException(
                $"Database has {pending.Count} pending migration(s): {string.Join(", ", pending)}. " +
                "Run the migration step first: `dotnet run --project src/Valoir.WebApi -- --migrate` " +
                "or `docker compose run --rm migrate`.");
        }
    }
}

// ==========================================
// 8c. Seeders Execution
// ==========================================
// The SuperAdmin account is created by the migration job in deployed environments, so the web
// container never needs the SuperAdmin password. Development and tests still seed it here.
if (isDevOrTesting)
    await SuperAdminSeeder.SeedAsync(app.Services);
else
    await SuperAdminSeeder.SeedRolesAsync(app.Services);

// Demo data seeder is strictly disabled in production
if (app.Environment.IsDevelopment())
{
    var demoEnabled = app.Configuration.GetValue<bool>("Demo:Enabled", false)
        || string.Equals(Environment.GetEnvironmentVariable("VALOIR_DEMO_ENABLED"), "true", StringComparison.OrdinalIgnoreCase);

    if (demoEnabled)
    {
        await DemoDataSeeder.SeedAsync(app.Services);
    }
}

// ==========================================
// 9. Middleware Pipeline
// ==========================================
// Order matters: the real client IP and scheme must be known before anything reads them.
app.UseForwardedHeaders();
app.UseExceptionHandler();

if (httpsRedirect)
{
    app.UseHsts();
    // Container health probes call plain http inside the network; never redirect them.
    app.UseWhen(http => !http.Request.Path.StartsWithSegments("/health"), b => b.UseHttpsRedirection());
}

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors();
app.UseRateLimiter();
app.UseAuthentication();
// Public demo accounts (their passwords are in the README) can look but not change anything.
app.UseMiddleware<DemoReadOnlyMiddleware>();
app.UseAuthorization();
app.MapControllers();
// A hub connection outlives the request that opened it; close it when its access token expires
// so a suspended user or a revoked role does not keep receiving events.
app.MapHub<MarketplaceHub>("/hubs/marketplace", o => o.CloseOnAuthenticationExpiration = true);
app.MapHealthChecks("/health", new HealthCheckOptions { Predicate = _ => false });
app.MapHealthChecks("/health/ready", new HealthCheckOptions { Predicate = c => c.Tags.Contains("ready") });

app.Run();

public partial class Program { }