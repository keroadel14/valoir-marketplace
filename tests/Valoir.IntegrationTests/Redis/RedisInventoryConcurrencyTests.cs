using FluentAssertions;
using StackExchange.Redis;
using Valoir.IntegrationTests.Infrastructure;
using Xunit;

namespace Valoir.IntegrationTests.Redis;

[Collection("PostgresRedis")]
public class RedisInventoryConcurrencyTests
{
    private readonly PostgresRedisFixture _fx;
    public RedisInventoryConcurrencyTests(PostgresRedisFixture fx) => _fx = fx;

    private const string ReserveLua = """
        local current = tonumber(redis.call('GET', KEYS[1]) or '0')
        local requested = tonumber(ARGV[1])
        local available = tonumber(ARGV[2])
        local ttl = tonumber(ARGV[3])

        if (current + requested) > available then
            return -1
        end

        local reserved = redis.call('INCRBY', KEYS[1], requested)
        if reserved > available then
            redis.call('DECRBY', KEYS[1], requested)
            return -1
        end

        redis.call('EXPIRE', KEYS[1], ttl)
        return reserved
        """;

    private const string DecrementLua = """
        local current = tonumber(redis.call('GET', KEYS[1]) or '0')
        local decr = tonumber(ARGV[1])
        if current <= 0 then
            redis.call('SET', KEYS[1], '0')
            return 0
        end
        local updated = redis.call('DECRBY', KEYS[1], decr)
        if updated < 0 then
            redis.call('SET', KEYS[1], '0')
            return 0
        end
        return updated
        """;

    [Fact]
    public async Task ConcurrentLuaReserves_NeverExceedStock()
    {
        if (!_fx.IsReady) return;

        await using var mux = await ConnectionMultiplexer.ConnectAsync(_fx.RedisConnectionString);
        var db = mux.GetDatabase();
        var stock = 10;
        var reservedKey = $"test:inv:reserved:{Guid.NewGuid():N}";

        var tasks = Enumerable.Range(0, 50).Select(async _ =>
        {
            var r = (long)await db.ScriptEvaluateAsync(
                ReserveLua,
                new RedisKey[] { reservedKey },
                new RedisValue[] { 1, stock, 60 });
            return r > 0;
        });

        var results = await Task.WhenAll(tasks);
        var success = results.Count(x => x);
        success.Should().Be(stock);
        var final = (long)(await db.StringGetAsync(reservedKey));
        final.Should().Be(stock);
        await db.KeyDeleteAsync(reservedKey);
    }

    [Fact]
    public async Task ConcurrentLuaReserves_WithPriorSales_UsesAvailableStockNotInitialStock()
    {
        if (!_fx.IsReady) return;

        await using var mux = await ConnectionMultiplexer.ConnectAsync(_fx.RedisConnectionString);
        var db = mux.GetDatabase();

        // Scenario: Initial stock was 10, but 8 were already sold.
        // Available stock is strictly 2.
        var availableStock = 2;
        var reservedKey = $"test:inv:reserved:{Guid.NewGuid():N}";

        var tasks = Enumerable.Range(0, 20).Select(async _ =>
        {
            var r = (long)await db.ScriptEvaluateAsync(
                ReserveLua,
                new RedisKey[] { reservedKey },
                new RedisValue[] { 1, availableStock, 60 });
            return r > 0;
        });

        var results = await Task.WhenAll(tasks);
        var successfulReservations = results.Count(x => x);

        // Crucial guarantee: Must reserve exactly availableStock (2), never the original 10!
        successfulReservations.Should().Be(availableStock);
        var finalReserved = (long)(await db.StringGetAsync(reservedKey));
        finalReserved.Should().Be(availableStock);

        await db.KeyDeleteAsync(reservedKey);
    }

    [Fact]
    public async Task DecrementLua_NeverDropsCounterBelowZero()
    {
        if (!_fx.IsReady) return;

        await using var mux = await ConnectionMultiplexer.ConnectAsync(_fx.RedisConnectionString);
        var db = mux.GetDatabase();
        var reservedKey = $"test:inv:reserved:{Guid.NewGuid():N}";

        // Set counter to 2
        await db.StringSetAsync(reservedKey, 2);

        // Decrement by 5 (exceeds current 2)
        var result = (long)await db.ScriptEvaluateAsync(
            DecrementLua,
            new RedisKey[] { reservedKey },
            new RedisValue[] { 5 });

        result.Should().Be(0);
        var finalVal = (long)(await db.StringGetAsync(reservedKey));
        finalVal.Should().Be(0);

        await db.KeyDeleteAsync(reservedKey);
    }
}
