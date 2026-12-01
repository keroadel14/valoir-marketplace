using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Valoir.Infrastructure.Persistence;

namespace Valoir.WebApi.HealthChecks;

/// <summary>
/// Readiness check: the API is only "ready" when PostgreSQL is reachable
/// and every migration has been applied by the separate migration job.
/// </summary>
public sealed class DatabaseHealthCheck : IHealthCheck
{
    private readonly ValoirDbContext _db;

    public DatabaseHealthCheck(ValoirDbContext db) => _db = db;

    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default)
    {
        try
        {
            if (!await _db.Database.CanConnectAsync(cancellationToken))
                return HealthCheckResult.Unhealthy("Cannot connect to the database.");

            if (!_db.Database.IsRelational())
                return HealthCheckResult.Healthy("Non-relational provider (tests).");

            var pending = (await _db.Database.GetPendingMigrationsAsync(cancellationToken)).ToList();
            return pending.Count == 0
                ? HealthCheckResult.Healthy("Database reachable and up to date.")
                : HealthCheckResult.Unhealthy($"{pending.Count} pending migration(s). Run the migration job first.");
        }
        catch (Exception ex)
        {
            return HealthCheckResult.Unhealthy("Database check failed.", ex);
        }
    }
}
