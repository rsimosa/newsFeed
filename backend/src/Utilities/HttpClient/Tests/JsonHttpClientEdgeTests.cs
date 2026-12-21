using NewsFeed.Common;
using System.Net;
using Microsoft.Extensions.DependencyInjection;

namespace NewsFeed.Utilities.Tests;

/// <summary>
/// Tests for the error answers and the size limits of the generic HTTP client.
/// </summary>
public class JsonHttpClientEdgeTests
{
    private const string ListBody = "[1,2,3,4,5,6,7]";
    private const string ListPath = "topstories.json";
    private const int ListLimit = 65536;

    /// <summary>
    /// An error answer throws and is logged with its status code.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ErrorAnswerThrowsAndIsLogged()
    {
        var logs = new ListLoggerProvider();
        var handler = new FakeHttpMessageHandler((_, _) => Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.NotFound, ListBody)));
        var client = TestClients.Create(handler, logs: logs);

        await Assert.ThrowsAsync<HttpRequestException>(() => client.GetAsync<long[]>(new HttpGetRequest
        {
            Path = ListPath,
            MaxBytes = ListLimit,
        }));

        Assert.Contains("Warning: The web service answered with status code 404.", logs.Messages);
    }

    /// <summary>
    /// A success answer writes no warning.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task SuccessAnswerWritesNoWarning()
    {
        var logs = new ListLoggerProvider();
        var client = TestClients.Create(FakeHttpMessageHandler.Json(ListBody), logs: logs);

        await client.GetAsync<long[]>(new HttpGetRequest
        {
            Path = ListPath,
            MaxBytes = ListLimit,
        });

        Assert.DoesNotContain(logs.Messages, message => message.StartsWith("Warning", StringComparison.Ordinal));
    }

    /// <summary>
    /// An invalid JSON body throws with the text that the caller logs and keeps the parse error.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task InvalidJsonThrowsWithMessageAndInnerError()
    {
        var client = TestClients.Create(FakeHttpMessageHandler.Json("[1,2"));

        var error = await Assert.ThrowsAsync<NewsFeedException>(() => client.GetAsync<long[]>(new HttpGetRequest
        {
            Path = ListPath,
            MaxBytes = ListLimit,
        }));

        Assert.Equal("The answer is not valid JSON.", error.Message);
        Assert.IsAssignableFrom<System.Text.Json.JsonException>(error.InnerException);
    }

    /// <summary>
    /// A body above the limit throws with the limit in the text.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task OversizeBodyThrowsWithTheLimitInTheMessage()
    {
        var client = TestClients.Create(FakeHttpMessageHandler.Json(ListBody));

        var error = await Assert.ThrowsAsync<NewsFeedException>(() => client.GetAsync<long[]>(new HttpGetRequest
        {
            Path = ListPath,
            MaxBytes = 6,
        }));

        Assert.Equal("The answer is larger than 6 bytes.", error.Message);
    }

    /// <summary>
    /// A body that breaks while it is read throws a network message, not the size message.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task BrokenBodyThrowsANetworkMessage()
    {
        var handler = new FakeHttpMessageHandler((_, _) => Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new BrokenContent() }));
        var logs = new ListLoggerProvider();
        var client = TestClients.Create(handler, logs: logs);

        var error = await Assert.ThrowsAsync<NewsFeedException>(() => client.GetAsync<long[]>(new HttpGetRequest
        {
            Path = ListPath,
            MaxBytes = ListLimit,
        }));

        Assert.Equal("The answer could not be read.", error.Message);
        Assert.Contains("Warning: The answer body could not be read.", logs.Messages);
    }

    /// <summary>
    /// A body as large as the limit is accepted.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task BodyAsLargeAsTheLimitIsAccepted()
    {
        var client = TestClients.Create(FakeHttpMessageHandler.Json(ListBody));

        var ids = await client.GetAsync<long[]>(new HttpGetRequest
        {
            Path = ListPath,
            MaxBytes = 15,
        });

        Assert.Equal(7, ids?.Length);
    }

    /// <summary>
    /// A body that stalls after the headers fails with the unavailable error, and a later call still works.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task StalledBodyFailsAndDoesNotBlockALaterCall()
    {
        var stall = true;
        var handler = new FakeHttpMessageHandler((_, _) =>
        {
            if (stall)
            {
                return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new StalledContent() });
            }

            return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.OK, ListBody));
        });
        var logs = new ListLoggerProvider();
        var client = TestClients.Create(handler, resilience => resilience.TotalRequestTimeout.Timeout = TimeSpan.FromMilliseconds(300), logs);

        var error = await Assert.ThrowsAsync<NewsFeedException>(() => client.GetAsync<long[]>(new HttpGetRequest
        {
            Path = ListPath,
            MaxBytes = ListLimit,
        }));
        Assert.Equal("The answer did not arrive in time.", error.Message);
        Assert.Contains("Warning: The answer body did not arrive within 0.3 seconds.", logs.Messages);
        stall = false;
        var ids = await client.GetAsync<long[]>(new HttpGetRequest
        {
            Path = ListPath,
            MaxBytes = ListLimit,
        });

        Assert.Equal(7, ids?.Length);
    }

    /// <summary>
    /// A canceled call is not hidden.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task CanceledCallThrows()
    {
        var client = TestClients.Create(FakeHttpMessageHandler.Json(ListBody));
        using var source = new CancellationTokenSource();
        await source.CancelAsync();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => client.GetAsync<long[]>(new HttpGetRequest
        {
            Path = ListPath,
            MaxBytes = ListLimit,
            Cancellation = source.Token,
        }));
    }

    private sealed class BrokenContent : HttpContent
    {
        protected override Task SerializeToStreamAsync(Stream stream, TransportContext? context)
        {
            throw new IOException("The connection closed.");
        }

        protected override bool TryComputeLength(out long length)
        {
            length = 0;
            return false;
        }
    }

    private sealed class StalledContent : HttpContent
    {
        protected override async Task SerializeToStreamAsync(Stream stream, TransportContext? context)
        {
            await Task.Delay(Timeout.Infinite);
        }

        protected override async Task SerializeToStreamAsync(Stream stream, TransportContext? context, CancellationToken cancellationToken)
        {
            await Task.Delay(Timeout.Infinite, cancellationToken);
        }

        protected override bool TryComputeLength(out long length)
        {
            length = 0;
            return false;
        }
    }
}
