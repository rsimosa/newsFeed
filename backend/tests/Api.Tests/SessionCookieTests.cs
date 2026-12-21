using NewsFeed.Api.Session;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for the session cookie.
/// </summary>
public class SessionCookieTests
{
    private const string SigningKey = "a-test-signing-key-with-32-chars!!";
    private static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(30);
    private readonly FixedTime time = new();

    /// <summary>
    /// The cookie cannot be read by scripts, is not sent from other sites, and is sent to the API only.
    /// </summary>
    [Fact]
    public void CookieIsHttpOnlyStrictAndLimitedToTheApi()
    {
        var context = new DefaultHttpContext();
        context.Request.Scheme = "https";

        Create().Open(context);

        var cookie = context.Response.Headers.SetCookie.ToString();
        Assert.StartsWith("nf_session=", cookie, StringComparison.Ordinal);
        Assert.Contains("httponly", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("secure", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=strict", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("path=/api", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("max-age=1800", cookie, StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>
    /// A request without a cookie is active only when the session is not required.
    /// </summary>
    /// <param name="required">True when the session is required.</param>
    /// <param name="expected">True when the request is active.</param>
    [Theory]
    [InlineData(false, true)]
    [InlineData(true, false)]
    public void RequestWithoutACookieIsActiveOnlyWhenTheSessionIsNotRequired(bool required, bool expected)
    {
        Assert.Equal(expected, Create(required).IsValid(new DefaultHttpContext()));
    }

    /// <summary>
    /// A session is valid until the lifetime ends and not after.
    /// </summary>
    [Fact]
    public void SessionEndsAfterTheLifetime()
    {
        var session = Create();
        var context = new DefaultHttpContext();
        session.Open(context);

        time.Now = time.Now.Add(Lifetime).AddSeconds(-1);
        Assert.True(session.IsValid(ContextWithCookie(context)));

        time.Now = time.Now.AddSeconds(1);
        Assert.False(session.IsValid(ContextWithCookie(context)));
    }

    /// <summary>
    /// A cookie with a changed expiry time is not valid, so a browser cannot make its session longer.
    /// </summary>
    [Fact]
    public void CookieWithAChangedExpiryIsNotValid()
    {
        var session = Create();
        var context = new DefaultHttpContext();
        session.Open(context);
        var parts = CookieValue(context).Split('.');
        var longer = (long.Parse(parts[1], System.Globalization.CultureInfo.InvariantCulture) + 3600).ToString(System.Globalization.CultureInfo.InvariantCulture);

        Assert.False(session.IsValid(WithCookie(parts[0] + "." + longer + "." + parts[2])));
    }

    /// <summary>
    /// A cookie from another instance is valid when both instances have the same key, and not valid when the key is different.
    /// </summary>
    [Fact]
    public void CookieIsValidOnlyWithTheSameSigningKey()
    {
        var context = new DefaultHttpContext();
        Create().Open(context);

        Assert.True(Create().IsValid(ContextWithCookie(context)));
        Assert.False(CreateWithKey("another-test-signing-key-with-32-chars").IsValid(ContextWithCookie(context)));
    }

    /// <summary>
    /// A required session without a signing key of at least 32 characters is not valid, so the app does not start.
    /// </summary>
    /// <param name="signingKey">The signing key setting.</param>
    [Theory]
    [InlineData("")]
    [InlineData("too-short")]
    public void RequiredSessionNeedsASigningKey(string signingKey)
    {
        using var provider = Build(new Dictionary<string, string?> { ["Session:Required"] = "true", ["Session:SigningKey"] = signingKey });

        var error = Assert.Throws<OptionsValidationException>(() => provider.GetRequiredService<IOptions<SessionPolicyOptions>>().Value);
        Assert.Contains("SigningKey", error.Message, StringComparison.Ordinal);
    }

    /// <summary>
    /// A session that is not required needs no signing key.
    /// </summary>
    [Fact]
    public void NoSigningKeyIsNeededWhenTheSessionIsNotRequired()
    {
        using var provider = Build(new Dictionary<string, string?> { ["Session:Required"] = "false", ["Session:SigningKey"] = string.Empty });

        Assert.False(provider.GetRequiredService<IOptions<SessionPolicyOptions>>().Value.Required);
    }

    /// <summary>
    /// A broken cookie is not valid and does not throw.
    /// </summary>
    /// <param name="cookie">The value of the cookie.</param>
    [Theory]
    [InlineData("abc")]
    [InlineData("1.2.3")]
    [InlineData("-5.AA")]
    [InlineData("99999999999.ZZ")]
    [InlineData("99999999999.")]
    public void BrokenCookieIsNotValid(string cookie)
    {
        Assert.False(Create().IsValid(WithCookie(cookie)));
    }

    /// <summary>
    /// A lifetime of zero or less is not valid, so the app does not start.
    /// </summary>
    /// <param name="lifetime">The lifetime setting.</param>
    [Theory]
    [InlineData("00:00:00")]
    [InlineData("-00:00:01")]
    public void LifetimeOfZeroOrLessIsNotValid(string lifetime)
    {
        using var provider = Build(new Dictionary<string, string?> { ["Session:Lifetime"] = lifetime });

        Assert.Throws<OptionsValidationException>(() => provider.GetRequiredService<IOptions<SessionPolicyOptions>>().Value);
    }

    /// <summary>
    /// An absolute lifetime that is not above the lifetime is not valid, so the app does not start.
    /// </summary>
    /// <param name="absoluteLifetime">The absolute lifetime setting.</param>
    [Theory]
    [InlineData("00:30:00")]
    [InlineData("00:10:00")]
    public void AbsoluteLifetimeNotAboveTheLifetimeIsNotValid(string absoluteLifetime)
    {
        using var provider = Build(new Dictionary<string, string?> { ["Session:AbsoluteLifetime"] = absoluteLifetime });

        Assert.Throws<OptionsValidationException>(() => provider.GetRequiredService<IOptions<SessionPolicyOptions>>().Value);
    }

    /// <summary>
    /// A request is renewed only when less than half of the lifetime is left.
    /// </summary>
    /// <param name="seconds">The seconds from the start of the session to the request.</param>
    /// <param name="renewed">True when the response carries a new cookie.</param>
    [Theory]
    [InlineData(0, false)]
    [InlineData(899, false)]
    [InlineData(900, false)]
    [InlineData(901, true)]
    [InlineData(1799, true)]
    public void SessionIsRenewedWhenLessThanHalfOfTheLifetimeIsLeft(int seconds, bool renewed)
    {
        var session = Create();
        var opened = new DefaultHttpContext();
        session.Open(opened);
        time.Now = time.Now.AddSeconds(seconds);

        var request = ContextWithCookie(opened);
        session.Renew(request);

        Assert.Equal(renewed, request.Response.Headers.SetCookie.Count == 1);
    }

    /// <summary>
    /// A renewed cookie keeps the start time, ends a full lifetime from now, and keeps the cookie flags.
    /// </summary>
    [Fact]
    public void RenewedCookieKeepsTheStartTimeAndMovesTheExpiry()
    {
        var session = Create();
        var opened = new DefaultHttpContext();
        session.Open(opened);
        var start = DateTimeOffset.Parse("2026-12-17T12:00:00Z", System.Globalization.CultureInfo.InvariantCulture).ToUnixTimeSeconds();
        time.Now = time.Now.AddMinutes(20);

        var request = ContextWithCookie(opened);
        session.Renew(request);

        var parts = CookieValue(request).Split('.');
        Assert.Equal(start, long.Parse(parts[0], System.Globalization.CultureInfo.InvariantCulture));
        Assert.Equal(time.Now.ToUnixTimeSeconds() + 1800, long.Parse(parts[1], System.Globalization.CultureInfo.InvariantCulture));
        var cookie = request.Response.Headers.SetCookie.ToString();
        Assert.Contains("max-age=1800", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("httponly", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=strict", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("path=/api", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.True(session.IsValid(ContextWithCookie(request)));
    }

    /// <summary>
    /// A session that renews again and again ends at the absolute lifetime, and the last renewal stops at that time.
    /// </summary>
    [Fact]
    public void SessionEndsAtTheAbsoluteLifetime()
    {
        var session = Create(absoluteLifetime: "01:00:00");
        var start = time.Now;
        var opened = new DefaultHttpContext();
        session.Open(opened);

        time.Now = start.AddMinutes(16);
        var first = ContextWithCookie(opened);
        session.Renew(first);
        Assert.Equal(start.AddMinutes(46).ToUnixTimeSeconds(), ExpiryOf(first));

        time.Now = start.AddMinutes(45);
        var second = ContextWithCookie(first);
        session.Renew(second);
        Assert.Equal(start.AddHours(1).ToUnixTimeSeconds(), ExpiryOf(second));

        time.Now = start.AddMinutes(50);
        var third = ContextWithCookie(second);
        session.Renew(third);
        Assert.Equal(0, third.Response.Headers.SetCookie.Count);

        time.Now = start.AddHours(1).AddSeconds(-1);
        Assert.True(session.IsValid(ContextWithCookie(second)));
        time.Now = start.AddHours(1);
        var last = ContextWithCookie(second);
        session.Renew(last);
        Assert.False(session.IsValid(last));
        Assert.Equal(0, last.Response.Headers.SetCookie.Count);
    }

    /// <summary>
    /// A forged cookie, an expired cookie, and a request without a cookie are not renewed.
    /// </summary>
    [Fact]
    public void ForgedExpiredAndMissingCookiesAreNotRenewed()
    {
        var session = Create();
        var opened = new DefaultHttpContext();
        session.Open(opened);
        var parts = CookieValue(opened).Split('.');
        var forged = WithCookie(parts[0] + "." + (long.Parse(parts[1], System.Globalization.CultureInfo.InvariantCulture) - 600).ToString(System.Globalization.CultureInfo.InvariantCulture) + "." + parts[2]);
        var missing = new DefaultHttpContext();
        time.Now = time.Now.AddMinutes(20);

        session.Renew(forged);
        session.Renew(missing);
        time.Now = time.Now.AddMinutes(20);
        var expired = ContextWithCookie(opened);
        session.Renew(expired);

        Assert.Equal(0, forged.Response.Headers.SetCookie.Count);
        Assert.Equal(0, missing.Response.Headers.SetCookie.Count);
        Assert.Equal(0, expired.Response.Headers.SetCookie.Count);
    }

    /// <summary>
    /// With the session not required, the cookie service does not renew.
    /// </summary>
    [Fact]
    public void SessionNotRequiredDoesNotRenew()
    {
        var request = WithCookie("1.2.AA");

        Create(required: false).Renew(request);

        Assert.Equal(0, request.Response.Headers.SetCookie.Count);
    }

    private static long ExpiryOf(HttpContext response)
    {
        return long.Parse(CookieValue(response).Split('.')[1], System.Globalization.CultureInfo.InvariantCulture);
    }

    private static DefaultHttpContext WithCookie(string value)
    {
        var context = new DefaultHttpContext();
        context.Request.Headers.Cookie = "nf_session=" + value;
        return context;
    }

    private static string CookieValue(HttpContext response)
    {
        var header = response.Response.Headers.SetCookie.ToString();
        return header["nf_session=".Length..header.IndexOf(';', StringComparison.Ordinal)];
    }

    private static DefaultHttpContext ContextWithCookie(HttpContext response)
    {
        return WithCookie(CookieValue(response));
    }

    private ServiceProvider Build(Dictionary<string, string?> settings)
    {
        var defaults = new Dictionary<string, string?> { ["Session:Lifetime"] = "00:30:00", ["Session:AbsoluteLifetime"] = "08:00:00", ["Session:SigningKey"] = SigningKey };
        foreach (var setting in settings)
        {
            defaults[setting.Key] = setting.Value;
        }

        var configuration = new ConfigurationBuilder().AddInMemoryCollection(defaults).Build();
        var services = new ServiceCollection();
        services.AddSingleton<TimeProvider>(time);
        services.AddHumanSession(configuration);
        return services.BuildServiceProvider();
    }

    private SessionCookie CreateWithKey(string signingKey)
    {
        return Build(new Dictionary<string, string?> { ["Session:Required"] = "true", ["Session:SigningKey"] = signingKey }).GetRequiredService<SessionCookie>();
    }

    private SessionCookie Create(bool required = true, string absoluteLifetime = "08:00:00")
    {
        return Build(new Dictionary<string, string?> { ["Session:Required"] = required.ToString(), ["Session:AbsoluteLifetime"] = absoluteLifetime }).GetRequiredService<SessionCookie>();
    }

    private sealed class FixedTime : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = new(2026, 12, 17, 12, 0, 0, TimeSpan.Zero);

        public override DateTimeOffset GetUtcNow()
        {
            return Now;
        }
    }
}
