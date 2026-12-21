using System.Net;
using NewsFeed.Api.HumanVerification;
using NewsFeed.Common;
using NewsFeed.Utilities;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for the human verification through Cloudflare Turnstile.
/// </summary>
public class HumanVerificationTests
{
    /// <summary>
    /// A token that passes is accepted. The request to Cloudflare is a POST of the secret and the token.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task PassedCheckIsAcceptedAndTheRequestHoldsTheSecretAndTheToken()
    {
        var handler = StubHandler.Verdict(true);

        Assert.True(await Create(handler).VerifyAsync(new VerifyHumanCriteria { ChallengeToken = "the-token" }));

        var request = Assert.Single(handler.Requests);
        Assert.Equal(HttpMethod.Post, request.Method);
        Assert.Equal("/turnstile/v0/siteverify", request.RequestUri?.AbsolutePath);
        Assert.Equal("{\"secret\":\"the-secret\",\"response\":\"the-token\"}", Assert.Single(handler.Bodies));
    }

    /// <summary>
    /// The address of the browser goes to Cloudflare as remoteip, and a missing address is left out.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task RemoteAddressGoesToCloudflareWhenKnown()
    {
        var handler = StubHandler.Verdict(true);
        var verifier = Create(handler);

        await verifier.VerifyAsync(new VerifyHumanCriteria
        {
            ChallengeToken = "t",
            RemoteIp = "203.0.113.9",
        });
        await verifier.VerifyAsync(new VerifyHumanCriteria { ChallengeToken = "t" });

        Assert.Equal("{\"secret\":\"the-secret\",\"response\":\"t\",\"remoteip\":\"203.0.113.9\"}", handler.Bodies[0]);
        Assert.Equal("{\"secret\":\"the-secret\",\"response\":\"t\"}", handler.Bodies[1]);
    }

    /// <summary>
    /// A token that Cloudflare refuses is not accepted.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task RefusedTokenIsNotAccepted()
    {
        Assert.False(await Create(StubHandler.Verdict(false)).VerifyAsync(new VerifyHumanCriteria { ChallengeToken = "t" }));
    }

    /// <summary>
    /// A missing, blank, or very long token fails without a call to Cloudflare.
    /// </summary>
    /// <param name="length">The length of the token, or -1 for no token.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData(-1)]
    [InlineData(0)]
    [InlineData(2049)]
    public async Task UnusableTokenFailsWithoutACall(int length)
    {
        var handler = StubHandler.Verdict(true);
        string? token = null;
        if (length == 0)
        {
            token = "  ";
        }

        if (length > 0)
        {
            token = new string('x', length);
        }

        Assert.False(await Create(handler).VerifyAsync(new VerifyHumanCriteria { ChallengeToken = token }));
        Assert.Empty(handler.Requests);
    }

    /// <summary>
    /// A token of the longest allowed length goes to Cloudflare.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task TokenAtTheLengthLimitGoesToCloudflare()
    {
        var handler = StubHandler.Verdict(true);

        Assert.True(await Create(handler).VerifyAsync(new VerifyHumanCriteria { ChallengeToken = new string('x', 2048) }));
        Assert.Single(handler.Requests);
    }

    private static readonly Dictionary<string, Func<StubHandler>> UnavailableHandlers = new()
    {
        ["server error 500"] = () => StubHandler.Reply(HttpStatusCode.InternalServerError, "x"),
        ["bad gateway 502"] = () => StubHandler.Reply(HttpStatusCode.BadGateway, "x"),
        ["network error"] = () => new StubHandler((_, _) => throw new HttpRequestException("down")),
        ["null answer"] = () => StubHandler.Reply(HttpStatusCode.OK, "null"),
    };

    /// <summary>
    /// A service that does not answer, a network error, or an empty answer is an error and never a pass.
    /// </summary>
    /// <param name="failure">The kind of failure.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("server error 500")]
    [InlineData("bad gateway 502")]
    [InlineData("network error")]
    [InlineData("null answer")]
    public async Task FailingServiceIsUnavailable(string failure)
    {
        var verifier = Create(UnavailableHandlers[failure]());

        await Assert.ThrowsAsync<NewsFeedException>(() => verifier.VerifyAsync(new VerifyHumanCriteria { ChallengeToken = "t" }));
    }

    /// <summary>
    /// A cancel from the caller is not turned into an unavailable error.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task CancelFromTheCallerStaysACancel()
    {
        using var source = new CancellationTokenSource();
        await source.CancelAsync();
        var verifier = Create(StubHandler.Verdict(true));

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => verifier.VerifyAsync(new VerifyHumanCriteria
        {
            ChallengeToken = "t",
            Cancellation = source.Token,
        }));
    }

    /// <summary>
    /// When the session is required, both keys are needed, or the app does not start.
    /// </summary>
    /// <param name="siteKey">The site key.</param>
    /// <param name="secretKey">The secret key.</param>
    [Theory]
    [InlineData("", "secret")]
    [InlineData("site", "")]
    [InlineData(" ", " ")]
    public void RequiredSessionWithoutKeysIsNotValid(string siteKey, string secretKey)
    {
        using var provider = Build(
            new Dictionary<string, string?> { ["Session:Required"] = "true", ["HumanVerification:SiteKey"] = siteKey, ["HumanVerification:SecretKey"] = secretKey },
            StubHandler.Verdict(true));

        var error = Assert.Throws<OptionsValidationException>(() => provider.GetRequiredService<IOptions<HumanVerificationOptions>>().Value);

        Assert.Contains("SiteKey and SecretKey are required", Assert.Single(error.Failures));
    }

    /// <summary>
    /// When the session is not required, no keys are needed.
    /// </summary>
    [Fact]
    public void NoKeysAreNeededWhenTheSessionIsNotRequired()
    {
        using var provider = Build(
            new Dictionary<string, string?> { ["Session:Required"] = "false", ["HumanVerification:SiteKey"] = "", ["HumanVerification:SecretKey"] = "" },
            StubHandler.Verdict(true));

        var options = provider.GetRequiredService<IOptions<HumanVerificationOptions>>().Value;

        Assert.Equal(string.Empty, options.SecretKey);
    }

    /// <summary>
    /// A missing or bad address is not valid.
    /// </summary>
    /// <param name="name">The name of the setting.</param>
    /// <param name="value">The value of the setting.</param>
    [Theory]
    [InlineData("VerifyUrl", "not a url")]
    [InlineData("VerifyUrl", "http://example.com/")]
    [InlineData("VerifyUrl", "")]
    [InlineData("VerifyUrl", "https://challenges.cloudflare.com/turnstile/v0")]
    [InlineData("ScriptUrl", "")]
    [InlineData("ScriptUrl", "http://challenges.cloudflare.com/api.js")]
    public void BadAddressIsNotValid(string name, string value)
    {
        using var provider = Build(new Dictionary<string, string?> { ["HumanVerification:" + name] = value }, StubHandler.Verdict(true));

        var error = Assert.Throws<OptionsValidationException>(() => provider.GetRequiredService<IOptions<HumanVerificationOptions>>().Value);

        Assert.Contains(name, Assert.Single(error.Failures));
    }

    private static ServiceProvider Build(Dictionary<string, string?> settings, StubHandler handler)
    {
        var all = new Dictionary<string, string?>
        {
            ["HumanVerification:VerifyUrl"] = "https://challenges.cloudflare.com/turnstile/v0/",
            ["HumanVerification:ScriptUrl"] = "https://challenges.cloudflare.com/turnstile/v0/api.js",
            ["HumanVerification:SiteKey"] = "the-site",
            ["HumanVerification:SecretKey"] = "the-secret",
        };
        foreach (var pair in settings)
        {
            all[pair.Key] = pair.Value;
        }

        var configuration = new ConfigurationBuilder().AddInMemoryCollection(all).Build();
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddUtilities(configuration);
        services.AddHumanVerification(configuration);
        services.AddHttpClient(TurnstileVerifier.HttpClientName).ConfigurePrimaryHttpMessageHandler(() => handler);
        return services.BuildServiceProvider();
    }

    private static IHumanVerifier Create(StubHandler handler)
    {
        return Build([], handler).GetRequiredService<IHumanVerifier>();
    }
}
