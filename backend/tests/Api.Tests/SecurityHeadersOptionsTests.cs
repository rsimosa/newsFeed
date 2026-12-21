using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for the validation of the security header options.
/// </summary>
public sealed class SecurityHeadersOptionsTests
{
    /// <summary>
    /// Checks that an empty text or a max age of zero or less fails the validation that runs on start.
    /// </summary>
    /// <param name="key">The name of the setting.</param>
    /// <param name="value">The wrong value.</param>
    [Theory]
    [InlineData("ContentSecurityPolicy", "")]
    [InlineData("ReferrerPolicy", "")]
    [InlineData("PermissionsPolicy", "  ")]
    [InlineData("HstsMaxAgeSeconds", "0")]
    [InlineData("HstsMaxAgeSeconds", "-1")]
    public void InvalidSettingFailsOnStart(string key, string value)
    {
        var settings = new Dictionary<string, string?>
        {
            ["SecurityHeaders:ContentSecurityPolicy"] = "default-src 'self'",
            ["SecurityHeaders:ReferrerPolicy"] = "no-referrer",
            ["SecurityHeaders:PermissionsPolicy"] = "camera=()",
            ["SecurityHeaders:HstsMaxAgeSeconds"] = "60",
            ["SecurityHeaders:" + key] = value,
        };
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(settings).Build();
        using var provider = new ServiceCollection().AddApiSecurityHeaders(configuration).BuildServiceProvider();

        var error = Assert.Throws<OptionsValidationException>(
            () => provider.GetRequiredService<IStartupValidator>().Validate());

        Assert.Contains("SecurityHeaders options are not valid", Assert.Single(error.Failures));
    }
}
