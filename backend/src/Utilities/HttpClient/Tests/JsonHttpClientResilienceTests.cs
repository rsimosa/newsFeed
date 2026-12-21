using System.Net;
using Polly.CircuitBreaker;

namespace NewsFeed.Utilities.Tests;

/// <summary>
/// Tests for the resilience pipeline of the JSON client.
/// </summary>
public class JsonHttpClientResilienceTests
{
    private const string ListPath = "topstories.json";
    private const int ListLimit = 65536;

    /// <summary>
    /// A 503 answer is retried and the next 200 answer is used.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ServerErrorIsRetried()
    {
        var count = 0;
        var handler = new FakeHttpMessageHandler((_, _) =>
        {
            var status = HttpStatusCode.OK;
            if (Interlocked.Increment(ref count) == 1)
            {
                status = HttpStatusCode.ServiceUnavailable;
            }

            return Task.FromResult(FakeHttpMessageHandler.Reply(status, "[1]"));
        });

        var ids = await TestClients.Create(handler).GetAsync<long[]>(new HttpGetRequest
        {
            Path = ListPath,
            MaxBytes = ListLimit,
        });

        Assert.NotNull(ids);
        Assert.Equal([1L], ids);
        Assert.Equal(2, handler.Calls);
    }

    /// <summary>
    /// A call that never answers is retried and then fails.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task HungCallIsRetriedThenFails()
    {
        var handler = new FakeHttpMessageHandler(async (_, token) =>
        {
            await Task.Delay(Timeout.Infinite, token);
            return FakeHttpMessageHandler.Reply(HttpStatusCode.OK);
        });
        var client = TestClients.Create(handler, tune: resilience => resilience.CircuitBreaker.MinimumThroughput = 100);

        await Assert.ThrowsAsync<Polly.Timeout.TimeoutRejectedException>(() => client.GetAsync<long[]>(new HttpGetRequest
        {
            Path = ListPath,
            MaxBytes = ListLimit,
        }));

        Assert.Equal(4, handler.Calls);
    }

    /// <summary>
    /// After enough failures the circuit opens and the handler is not called again.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task OpenCircuitFailsWithoutCallingHandler()
    {
        var handler = new FakeHttpMessageHandler((_, _) => Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.ServiceUnavailable)));
        var client = TestClients.Create(handler, tune: resilience => resilience.Retry.MaxRetryAttempts = 1);

        await Assert.ThrowsAnyAsync<Exception>(() => client.GetAsync<long[]>(new HttpGetRequest
        {
            Path = ListPath,
            MaxBytes = ListLimit,
        }));
        var callsBefore = handler.Calls;
        await Assert.ThrowsAsync<BrokenCircuitException>(() => client.GetAsync<long[]>(new HttpGetRequest
        {
            Path = ListPath,
            MaxBytes = ListLimit,
        }));

        Assert.Equal(callsBefore, handler.Calls);
    }
}
