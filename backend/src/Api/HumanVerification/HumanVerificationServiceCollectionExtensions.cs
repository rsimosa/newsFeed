using NewsFeed.Utilities;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;

namespace NewsFeed.Api.HumanVerification;

/// <summary>
/// Registers the human verification in dependency injection.
/// </summary>
public static class HumanVerificationServiceCollectionExtensions
{
    private const string SessionRequiredKey = "Session:Required";

    /// <summary>
    /// Adds <see cref="IHumanVerifier"/> for Turnstile, the settings, and the keyed <see cref="IHttpClient"/>.
    /// The two keys are required only when the session is required.
    /// </summary>
    /// <param name="services">The service collection.</param>
    /// <param name="configuration">The configuration that holds the HumanVerification section and the Session:Required setting.</param>
    /// <returns>The service collection.</returns>
    public static IServiceCollection AddHumanVerification(this IServiceCollection services, IConfiguration configuration)
    {
        var keysRequired = configuration.GetValue<bool>(SessionRequiredKey);
        services.AddOptions<HumanVerificationOptions>()
            .Bind(configuration.GetSection(HumanVerificationOptions.ConfigName))
            .Validate(options => IsValid(options, keysRequired), "HumanVerification options are not valid: VerifyUrl must be an absolute https URL that ends with a slash (http only for a loopback host), ScriptUrl must be an absolute https URL, and SiteKey and SecretKey are required when Session:Required is true.")
            .ValidateOnStart();
        services.AddJsonHttpClient(
            TurnstileVerifier.HttpClientName,
            provider => provider.GetRequiredService<IOptions<HumanVerificationOptions>>().Value.VerifyUrl,
            retryUnsafeMethods: false);
        services.AddSingleton<IHumanVerifier, TurnstileVerifier>();
        return services;
    }

    private static bool IsValid(HumanVerificationOptions options, bool keysRequired)
    {
        var hasKeys = !keysRequired || (!string.IsNullOrWhiteSpace(options.SiteKey) && !string.IsNullOrWhiteSpace(options.SecretKey));
        return hasKeys
            && Uri.TryCreate(options.VerifyUrl, UriKind.Absolute, out var verifyUrl)
            && IsAllowedScheme(verifyUrl)
            && verifyUrl.AbsolutePath.EndsWith('/')
            && Uri.TryCreate(options.ScriptUrl, UriKind.Absolute, out var scriptUrl)
            && scriptUrl.Scheme == Uri.UriSchemeHttps;
    }

    private static bool IsAllowedScheme(Uri url)
    {
        if (url.Scheme == Uri.UriSchemeHttps)
        {
            return true;
        }

        return url.Scheme == Uri.UriSchemeHttp && url.IsLoopback;
    }
}
