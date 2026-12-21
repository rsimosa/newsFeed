using System.Net;
using System.Text.Json;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for the OpenAPI document.
/// </summary>
public sealed class OpenApiTests : IDisposable
{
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
        factory.Seed(TestApiFactory.CreateStory(1, "Rust is great", null, "ann", DateTimeOffset.UnixEpoch));
        using var client = factory.CreateClient();

        using var documentResponse = await client.GetAsync("/openapi/v1.json");
        Assert.Equal(HttpStatusCode.OK, documentResponse.StatusCode);
        using var document = JsonDocument.Parse(await documentResponse.Content.ReadAsStringAsync());
        using var real = JsonDocument.Parse(await client.GetStringAsync("/api/v1/stories"));

        var operation = document.RootElement.GetProperty("paths").GetProperty("/api/v1/stories").GetProperty("get");
        var responses = operation.GetProperty("responses");
        foreach (var code in new[] { "200", "304", "400", "500", "503" })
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
        foreach (var name in new[] { "sort", "feed", "type" })
        {
            var parameter = parameters.EnumerateArray().Single(p => string.Equals(p.GetProperty("name").GetString(), name, StringComparison.OrdinalIgnoreCase));
            var values = Resolve(document.RootElement, parameter.GetProperty("schema")).GetProperty("enum").EnumerateArray().Where(value => value.ValueKind != JsonValueKind.Null || name != "type");
            Assert.All(values, value => Assert.Equal(JsonValueKind.String, value.ValueKind));
        }
    }

    /// <summary>
    /// Checks that the story schema has the type and poll, the type shows enum names, and a poll option has its fields.
    /// </summary>
    [Fact]
    public async Task StorySchemaHasTypeAndPoll()
    {
        using var client = factory.CreateClient();

        using var document = JsonDocument.Parse(await client.GetStringAsync("/openapi/v1.json"));

        var schemas = document.RootElement.GetProperty("components").GetProperty("schemas");
        var items = schemas.GetProperty("StoriesResponse").GetProperty("properties").GetProperty("items").GetProperty("items");
        var story = Resolve(document.RootElement, items).GetProperty("properties");
        Assert.True(story.TryGetProperty("poll", out _));
        var type = Resolve(document.RootElement, story.GetProperty("type")).GetProperty("enum").EnumerateArray();
        Assert.All(type, value => Assert.Equal(JsonValueKind.String, value.ValueKind));
        var option = schemas.GetProperty("PollOptionResponse").GetProperty("properties");
        Assert.True(option.TryGetProperty("id", out _));
        Assert.True(option.TryGetProperty("text", out _));
        Assert.True(option.TryGetProperty("votes", out _));
    }

    /// <summary>
    /// Checks that both author paths are in the document with the 200, 304, 400, 403, 404, 500 and 503 answers, and that the 404 answer is problem details.
    /// </summary>
    /// <param name="path">The path in the document.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("/api/v1/authors/{id}")]
    [InlineData("/api/v1/authors/{id}/stories")]
    public async Task AuthorPathsAreInTheDocumentWithANotFoundAnswer(string path)
    {
        using var client = factory.CreateClient();

        using var document = JsonDocument.Parse(await client.GetStringAsync("/openapi/v1.json"));

        var responses = document.RootElement.GetProperty("paths").GetProperty(path).GetProperty("get").GetProperty("responses");
        foreach (var code in new[] { "200", "304", "400", "403", "404", "500", "503" })
        {
            Assert.True(responses.TryGetProperty(code, out _), code);
        }

        Assert.True(responses.GetProperty("404").GetProperty("content").TryGetProperty("application/problem+json", out _));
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
