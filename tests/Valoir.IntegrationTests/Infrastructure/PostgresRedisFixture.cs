using Microsoft.EntityFrameworkCore;
using Testcontainers.PostgreSql;
using Testcontainers.Redis;
using Valoir.Infrastructure.Persistence;
using Xunit;

namespace Valoir.IntegrationTests.Infrastructure;

/// <summary>
/// Shared fixture: real PostgreSQL + Redis once per test collection.
///
/// Default: starts both with Testcontainers (needs Docker).
/// Without Docker you can point the tests at servers you already run:
///   VALOIR_TEST_POSTGRES = "Host=localhost;Port=5432;Database=valoir_test;Username=...;Password=..."
///   VALOIR_TEST_REDIS    = "localhost:6379"   (optional; Redis tests skip without it)
/// </summary>
public sealed class PostgresRedisFixture : IAsyncLifetime
{
    private PostgreSqlContainer? _pg;
    private RedisContainer? _redis;
    private bool _migrated;
    private readonly SemaphoreSlim _migrateLock = new(1, 1);

    public string PostgresConnectionString { get; private set; } = "";
    public string RedisConnectionString { get; private set; } = "";

    /// <summary>PostgreSQL is available.</summary>
    public bool IsReady { get; private set; }

    /// <summary>Redis is available as well.</summary>
    public bool IsRedisReady => IsReady && !string.IsNullOrEmpty(RedisConnectionString);

    public async Task InitializeAsync()
    {
        var externalPg = Environment.GetEnvironmentVariable("VALOIR_TEST_POSTGRES");
        if (!string.IsNullOrWhiteSpace(externalPg))
        {
            PostgresConnectionString = externalPg;
            RedisConnectionString = Environment.GetEnvironmentVariable("VALOIR_TEST_REDIS") ?? "";
            IsReady = true;
            return;
        }

        DockerAvailability.EnsureAvailableOrThrow();
        if (!DockerAvailability.IsAvailable)
        {
            IsReady = false;
            return;
        }

        _pg = new PostgreSqlBuilder()
            .WithImage("postgres:16-alpine")
            .WithDatabase("valoir_test")
            .WithUsername("valoir")
            .WithPassword("valoir_test_pw")
            .Build();

        _redis = new RedisBuilder()
            .WithImage("redis:7-alpine")
            .Build();

        await Task.WhenAll(_pg.StartAsync(), _redis.StartAsync());

        PostgresConnectionString = _pg.GetConnectionString();
        RedisConnectionString = _redis.GetConnectionString();
        IsReady = true;
    }

    public async Task DisposeAsync()
    {
        if (_pg is not null) await _pg.DisposeAsync();
        if (_redis is not null) await _redis.DisposeAsync();
    }

    /// <summary>A new DbContext on the test database. Migrations are applied once per run.</summary>
    public async Task<ValoirDbContext> CreateMigratedContextAsync()
    {
        if (!IsReady) throw new InvalidOperationException(DockerAvailability.SkipReason);

        var db = CreateContext();
        if (_migrated) return db;

        await _migrateLock.WaitAsync();
        try
        {
            if (!_migrated)
            {
                await db.Database.MigrateAsync();
                _migrated = true;
            }
        }
        finally
        {
            _migrateLock.Release();
        }
        return db;
    }

    /// <summary>A new DbContext without running migrations (call CreateMigratedContextAsync once first).</summary>
    public ValoirDbContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<ValoirDbContext>()
            .UseNpgsql(PostgresConnectionString)
            .Options;
        return new ValoirDbContext(options);
    }
}

[CollectionDefinition("PostgresRedis")]
public class PostgresRedisCollection : ICollectionFixture<PostgresRedisFixture> { }
