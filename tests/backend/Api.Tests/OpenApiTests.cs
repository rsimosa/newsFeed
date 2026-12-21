using System.Net;
using System.Text.Json;
using NewsFeed.Common;
using NewsFeed.Managers;
using NSubstitute;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for the OpenAPI document.
/// </summary>
public sealed class OpenApiTests : IDisposable
{
    private static readonly DateTimeOffset Time = new(2026, 12, 1, 8, 0, 0, TimeSpan.Zero);
    private readonly TestApiFactory factory = new();

    /// <summary>
    /// Deletes the app.
    /// </summary>
    public void Dispose()
    {
        factory.Dispose();
    }

    /// <summary>
    /// Checks the path, the status codes, and the 200 schema of the document against a real response.
    /// </summary>
    [Fact]
    public async Task DocumentMatchesRealResponse()
    {
        factory.Manager.GetStoriesAsync(Arg.Any<GetStoriesCriteria>()).Returns(new GetStoriesResult
        {
            Page = new StoriesPage
            {
                Stories =
                [
                    new Story
                    {
                        Id = "1",
                        Rank = 1,
                        Title = "Rust is great",
                        Url = null,
                        Author = "ann",
                        Time = Time,
                        Points = 0,
                        CommentCount = 0,
                        DiscussionUrl = "https://news.ycombinator.com/item?id=1",
                    },
                ],
                Total = 1,
                PageCount = 1,
                Page = 1,
                PageSize = 10,
                UpdatedAt = Time,
                IsStale = false,
            },
        });
        using var client = factory.CreateClient();

        using var documentResponse = await client.GetAsync("/openapi/v1.json");
        Assert.Equal(HttpStatusCode.OK, documentResponse.StatusCode);
        using var document = JsonDocument.Parse(await documentResponse.Content.ReadAsStringAsync());
        using var real = JsonDocument.Parse(await client.GetStringAsync("/api/v1/stories"));

        var operation = document.RootElement.GetProperty("paths").GetProperty("/api/v1/stories").GetProperty("get");
        var responses = operation.GetProperty("responses");
        foreach (var code in new[] { "200", "400", "500", "503" })
        {
            Assert.True(responses.TryGetProperty(code, out _), code);
        }

        var schema = responses.GetProperty("200").GetProperty("content").GetProperty("application/json").GetProperty("schema");
        var documented = Resolve(document.RootElement, schema).GetProperty("properties").EnumerateObject().Select(p => p.Name);
        var actual = real.RootElement.EnumerateObject().Select(p => p.Name);
        Assert.Equal(actual.Order(), documented.Order());
    }

    /// <summary>
    /// Checks that an unknown OpenAPI path is 404 and not the SPA page.
    /// </summary>
    [Fact]
    public async Task UnknownOpenApiPathReturnsNotFound()
    {
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/openapi/v9.json");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    /// <summary>
    /// Checks that the stories endpoint lists the 403 answer.
    /// </summary>
    [Fact]
    public async Task StoriesEndpointListsForbiddenAnswer()
    {
        using var client = factory.CreateClient();

        using var document = JsonDocument.Parse(await client.GetStringAsync("/openapi/v1.json"));

        var responses = document.RootElement.GetProperty("paths").GetProperty("/api/v1/stories").GetProperty("get").GetProperty("responses");
        Assert.True(responses.TryGetProperty("403", out var forbidden));
        Assert.True(forbidden.GetProperty("content").TryGetProperty("application/problem+json", out _));
    }

    /// <summary>
    /// Checks that the Sort and Feed parameters show their enum names.
    /// </summary>
    [Fact]
    public async Task SortAndFeedShowEnumNames()
    {
        using var client = factory.CreateClient();

        using var document = JsonDocument.Parse(await client.GetStringAsync("/openapi/v1.json"));

        var parameters = document.RootElement.GetProperty("paths").GetProperty("/api/v1/stories").GetProperty("get").GetProperty("parameters");
        foreach (var name in new[] { "sort", "feed" })
        {
            var parameter = parameters.EnumerateArray().Single(p => string.Equals(p.GetProperty("name").GetString(), name, StringComparison.OrdinalIgnoreCase));
            var values = Resolve(document.RootElement, parameter.GetProperty("schema")).GetProperty("enum").EnumerateArray();
            Assert.All(values, value => Assert.Equal(JsonValueKind.String, value.ValueKind));
        }
    }

    private static JsonElement Resolve(JsonElement root, JsonElement schema)
    {
        if (!schema.TryGetProperty("$ref", out var reference))
        {
            return schema;
        }

        var name = reference.GetString()!.Split('/').Last();
        return root.GetProperty("components").GetProperty("schemas").GetProperty(name);
    }
}
