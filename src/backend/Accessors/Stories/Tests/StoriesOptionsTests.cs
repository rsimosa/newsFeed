using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the settings of the stories accessor.
/// </summary>
public class StoriesOptionsTests
{
    private static ServiceProvider Build(Dictionary<string, string?> settings)
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(TestSettings.WithAddresses(settings)).Build();
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddAccessors(configuration);
        return services.BuildServiceProvider();
    }

    /// <summary>
    /// The Stories section of the configuration gives the settings.
    /// </summary>
    [Fact]
    public void StoriesOptionsBindFromConfiguration()
    {
        using var provider = Build(new() { ["Stories:FreshFor"] = "00:00:07", ["Stories:MaxStories"] = "12" });

        var options = provider.GetRequiredService<IOptions<StoriesOptions>>().Value;

        Assert.Equal(TimeSpan.FromSeconds(7), options.FreshFor);
        Assert.Equal(12, options.MaxStories);
    }

    /// <summary>
    /// The defaults pass validation.
    /// </summary>
    [Fact]
    public void DefaultsPassValidation()
    {
        using var provider = Build([]);

        var options = provider.GetRequiredService<IOptions<StoriesOptions>>().Value;

        Assert.Equal(TimeSpan.FromMinutes(5), options.FreshFor);
        Assert.Equal(8, options.MaxConcurrency);
        Assert.Equal(100, options.MaxAuthorItems);
        Assert.Equal(2097152, options.MaxUserBytes);
    }

    /// <summary>
    /// A wrong value fails validation, and the failure names the rule that the value breaks.
    /// </summary>
    /// <param name="key">The option name.</param>
    /// <param name="value">The wrong value.</param>
    /// <param name="rule">The part of the failure text that names the broken rule.</param>
    [Theory]
    [InlineData("FreshFor", "00:00:00", "every other value must be above zero")]
    [InlineData("MaxStories", "0", "every other value must be above zero")]
    [InlineData("MaxConcurrency", "0", "every other value must be above zero")]
    [InlineData("MaxTitleLength", "0", "every other value must be above zero")]
    [InlineData("MaxUrlLength", "0", "every other value must be above zero")]
    [InlineData("MaxListBytes", "0", "every other value must be above zero")]
    [InlineData("MaxItemBytes", "-1", "every other value must be above zero")]
    [InlineData("MaxAuthorItems", "0", "every other value must be above zero")]
    [InlineData("MaxUserBytes", "0", "every other value must be above zero")]
    [InlineData("DiscussionUrlPrefix", "", "DiscussionUrlPrefix must be an absolute https URL")]
    [InlineData("DiscussionUrlPrefix", "item?id=", "DiscussionUrlPrefix must be an absolute https URL")]
    [InlineData("DiscussionUrlPrefix", "http://news.ycombinator.com/item?id=", "DiscussionUrlPrefix must be an absolute https URL")]
    public void InvalidValueFailsValidation(string key, string value, string rule)
    {
        using var provider = Build(new() { [$"Stories:{key}"] = value });

        var error = Assert.Throws<OptionsValidationException>(() => provider.GetRequiredService<IOptions<StoriesOptions>>().Value);

        Assert.Contains(rule, Assert.Single(error.Failures));
    }
}
