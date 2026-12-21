using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using NewsFeed.Accessors;

namespace NewsFeed.Api.IntegrationTests;

/// <summary>
/// Tests that a poll goes through the mapper, the accessor, the manager and the controller of the real app, with a fake Hacker News.
/// </summary>
public class PollsTests(WebApplicationFactory<Program> factory) : IClassFixture<WebApplicationFactory<Program>>
{
    private const string PollWithOptions = """{"id":1,"type":"poll","by":"ann","time":1700000000,"title":"Poll: Q?","score":3,"parts":[11,12,13]}""";

    private static string ItemBody(long id)
    {
        return id switch
        {
            1 => PollWithOptions,
            2 => FakeHttpMessageHandler.ItemJson(2),
            3 => """{"id":3,"type":"job","by":"ann","time":1700000000,"title":"Job"}""",
            11 => """{"id":11,"type":"pollopt","by":"bob","time":1700000000,"poll":1,"score":6,"text":"Yes"}""",
            12 => """{"id":12,"type":"pollopt","by":"bob","time":1700000000,"poll":1,"score":0,"text":"No"}""",
            _ => """{"id":13,"type":"pollopt","by":"bob","time":1700000000,"poll":1,"score":2,"text":"Dead","dead":true}""",
        };
    }

    /// <summary>
    /// The real app sends the poll with its live options, the option count, and no real network call.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task RealAppSendsAPollWithItsResults()
    {
        var handler = FakeHttpMessageHandler.Feed("[1,2,3]", ItemBody);
        using var app = factory.WithWebHostBuilder(builder => builder.ConfigureServices(services =>
            services.AddHttpClient(HackerNewsHttpClient.ClientName).ConfigurePrimaryHttpMessageHandler(() => handler)));
        using var client = app.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories?type=Poll");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var item = Assert.Single(document.RootElement.GetProperty("items").EnumerateArray());
        Assert.Equal("Poll", item.GetProperty("type").GetString());
        var poll = item.GetProperty("poll");
        Assert.Equal(3, poll.GetProperty("optionCount").GetInt32());
        Assert.Equal(["Yes", "No"], poll.GetProperty("options").EnumerateArray().Select(option => option.GetProperty("text").GetString()));
        Assert.Equal(6, poll.GetProperty("options")[0].GetProperty("votes").GetInt32());
        Assert.True(handler.Calls > 0);
    }
}
