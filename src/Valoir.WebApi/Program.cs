using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using System.Text;
using FluentValidation;
using MediatR;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using StackExchange.Redis;
using Valoir.Application.Admin.Commands;
using Valoir.Application.Common.Interfaces;
using Valoir.Infrastructure.Identity;
using Valoir.Infrastructure.Persistence;
using Valoir.Infrastructure.Services;
using Valoir.WebApi.Hubs;

var builder = WebApplication.CreateBuilder(args);

// ==========================================
// 1. Database Connection Configuration
// ==========================================
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? Environment.GetEnvironmentVariable("VALOIR_DB_CONNECTION");

if (string.IsNullOrWhiteSpace(connectionString))
{
    if (builder.Environment.IsDevelopment() || builder.Environment.IsEnvironment("Testing"))
    {
        connectionString = "Host=localhost;Database=valoir;Username=valoir;Password=valoir";
    }
    else
    {
        throw new InvalidOperationException(
            "CRITICAL SECURITY CONFIGURATION: Database connection string is required in production. " +
            "Please set 'ConnectionStrings:DefaultConnection' in configuration or the 'VALOIR_DB_CONNECTION' environment variable.");
    }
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
var jwtKey = builder.Configuration["Jwt:Key"]
    ?? Environment.GetEnvironmentVariable("VALOIR_JWT_KEY");

if (string.IsNullOrWhiteSpace(jwtKey))
{
    if (builder.Environment.IsDevelopment() || builder.Environment.IsEnvironment("Testing"))
    {
        jwtKey = "DEV_ONLY_CHANGE_ME_TO_A_LONG_RANDOM_SECRET_KEY_32CHARS_MIN";
    }
    else
    {
        throw new InvalidOperationException(
            "CRITICAL SECURITY CONFIGURATION: A secure JWT key is required in production. " +
            "Please configure 'Jwt:Key' in configuration or the 'VALOIR_JWT_KEY' environment variable.");
    }
}
else if (!builder.Environment.IsDevelopment() && !builder.Environment.IsEnvironment("Testing") && jwtKey.Contains("DEV_ONLY", StringComparison.OrdinalIgnoreCase))
{
    throw new InvalidOperationException(
        "CRITICAL SECURITY CONFIGURATION: The default development JWT key cannot be used in production. " +
        "Please provide a strong, randomized secret key.");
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
builder.Services.AddHostedService<OutboxProcessor>();
builder.Services.AddSingleton<IRealtimeNotifier, Valoir.WebApi.Services.SignalRRealtimeNotifier>();

var redisCs = builder.Configuration.GetConnectionString("Redis") ?? Environment.GetEnvironmentVariable("VALOIR_REDIS");
if (!string.IsNullOrWhiteSpace(redisCs))
{
    builder.Services.AddSingleton<IConnectionMultiplexer>(_ => ConnectionMultiplexer.Connect(redisCs));
}

// MediatR: Application (commands/queries) + Infrastructure (auth handlers)
builder.Services.AddMediatR(cfg =>
{
    cfg.RegisterServicesFromAssembly(typeof(ApproveBoutiqueCommand).Assembly);
    cfg.RegisterServicesFromAssembly(typeof(AuthHandlersMarker).Assembly);
});
builder.Services.AddValidatorsFromAssembly(typeof(ApproveBoutiqueCommandValidator).Assembly);

// ==========================================
// 6. Rate Limiting, Controllers, Health Checks
// ==========================================
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddFixedWindowLimiter("auth", opt =>
    {
        opt.Window = TimeSpan.FromMinutes(1);
        opt.PermitLimit = 20;
        opt.QueueLimit = 0;
    });
});

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddSignalR();
builder.Services.AddHealthChecks();

// ==========================================
// 7. CORS Configuration (Environment-specific)
// ==========================================
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        if (builder.Environment.IsDevelopment())
        {
            policy.SetIsOriginAllowed(origin =>
            {
                if (string.IsNullOrEmpty(origin)) return false;
                if (Uri.TryCreate(origin, UriKind.Absolute, out var uri))
                {
                    return uri.Host is "localhost" or "127.0.0.1";
                }
                return false;
            })
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
        }
        else
        {
            var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
                ?? builder.Configuration["VALOIR_ALLOWED_ORIGINS"]?
                    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                ?? new[] { "https://valoir-marketplace.vercel.app" };

            policy.WithOrigins(allowedOrigins)
                .AllowAnyHeader()
                .AllowAnyMethod()
                .AllowCredentials();
        }
    });
});

var app = builder.Build();

// ==========================================
// 8. Seeders Execution
// ==========================================
await SuperAdminSeeder.SeedAsync(app.Services);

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
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.MapHub<MarketplaceHub>("/hubs/marketplace");
app.MapHealthChecks("/health");

app.Run();

public partial class Program { }
