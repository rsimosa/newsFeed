namespace NewsFeed.Api.Session;

/// <summary>
/// Registers the human session check.
/// </summary>
public static class SessionServiceCollectionExtensions
{
    /// <summary>
    /// Adds <see cref="SessionCookie"/> and the settings of the session.
    /// </summary>
    /// <param name="services">The service collection.</param>
    /// <param name="configuration">The configuration that holds the Session section.</param>
    /// <returns>The service collection.</returns>
    public static IServiceCollection AddHumanSession(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<SessionPolicyOptions>()
            .Bind(configuration.GetSection(SessionPolicyOptions.ConfigName))
            .Validate(options => options.Lifetime > TimeSpan.Zero, "Session options are not valid: Lifetime must be above zero.")
            .Validate(options => options.AbsoluteLifetime > options.Lifetime, "Session options are not valid: AbsoluteLifetime must be above Lifetime.")
            .Validate(options => !options.Required || options.SigningKey.Length >= SessionPolicyOptions.MinSigningKeyLength, $"Session options are not valid: SigningKey must have at least {SessionPolicyOptions.MinSigningKeyLength} characters when Required is true.")
            .ValidateOnStart();
        services.AddSingleton<SessionCookie>();
        return services;
    }
}
