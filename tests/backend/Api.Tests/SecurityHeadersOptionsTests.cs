using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Options;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for the validation of the security header options.
/// </summary>
public sealed class SecurityHeadersOptionsTests
{
    /// <summary>
    /// Checks that an empty text or a max age of zero or less stops the app on start.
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
        using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(
            b => b.UseSetting("SecurityHeaders:" + key, value));

        var error = Assert.Throws<OptionsValidationException>(() => factory.CreateClient());

        Assert.Contains("SecurityHeaders options are not valid", Assert.Single(error.Failures));
    }
}
