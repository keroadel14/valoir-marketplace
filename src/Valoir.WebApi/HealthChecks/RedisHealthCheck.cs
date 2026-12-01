using Microsoft.Extensions.Diagnostics.HealthChecks;
using StackExchange.Redis;

namespace Valoir.WebApi.HealthChecks;

/// <summary>
/// Readiness check for Redis. Registered only when a Redis connection string is configured.
/// Reported as Degraded (not Unhealthy) because inventory reservations fall back to PostgreSQL.
/// </summary>
public sealed class RedisHealthCheck : IHealthCheck
{
    private readonly IConnectionMultiplexer _redis;

    public RedisHealthCheck(IConnectionMultiplexer redis) => _redis = redis;

    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default)
    {
        try
        {
            var latency = await _redis.GetDatabase().PingAsync();
            return HealthCheckResult.Healthy($"Redis ping {latency.TotalMilliseconds:0} ms.");
        }
        catch (Exception ex)
        {
            return HealthCheckResult.Degraded("Redis unreachable; falling back to PostgreSQL reservations.", ex);
        }
    }
}
