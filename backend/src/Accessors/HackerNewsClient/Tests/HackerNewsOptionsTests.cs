using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the validation of the Hacker News options.
/// </summary>
public class HackerNewsOptionsTests
{
    /// <summary>
    /// A wrong base address fails validation, and the failure names BaseUrl.
    /// </summary>
    /// <param name="value">The wrong value.</param>
    [Theory]
    [InlineData("http://hacker-news.firebaseio.com/v0/")]
    [InlineData("http://example.com/v0/")]
    [InlineData("http://localhost.evil.com/v0/")]
    [InlineData("not a url")]
    [InlineData("https://example.com/v0")]
    public void WrongBaseUrlFailsValidation(string value)
    {
        using var provider = BuildProvider(new() { ["HackerNews:BaseUrl"] = value });

        var error = Assert.Throws<OptionsValidationException>(() => provider.GetRequiredService<IOptions<HackerNewsOptions>>().Value);

        Assert.Contains("BaseUrl", Assert.Single(error.Failures));
    }

    /// <summary>
    /// An https address, or an http address on a loopback host, passes validation.
    /// </summary>
    /// <param name="baseUrl">The base address.</param>
    [Theory]
    [InlineData("https://example.com/v0/")]
    [InlineData("http://127.0.0.1:1234/v0/")]
    [InlineData("http://localhost:1234/v0/")]
    [InlineData("http://[::1]:1234/v0/")]
    public void AllowedBaseUrlPassesValidation(string baseUrl)
    {
        using var provider = BuildProvider(new() { ["HackerNews:BaseUrl"] = baseUrl });

        Assert.Equal(baseUrl, provider.GetRequiredService<IOptions<HackerNewsOptions>>().Value.BaseUrl);
    }

    /// <summary>
    /// The default values pass validation.
    /// </summary>
    [Fact]
    public void DefaultsPassValidation()
    {
        using var provider = BuildProvider();

        Assert.Equal("https://hacker-news.firebaseio.com/v0/", provider.GetRequiredService<IOptions<HackerNewsOptions>>().Value.BaseUrl);
    }

    private static ServiceProvider BuildProvider(Dictionary<string, string?>? settings = null)
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(TestSettings.WithAddresses(settings)).Build();
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddAccessors(configuration);
        return services.BuildServiceProvider();
    }
}
