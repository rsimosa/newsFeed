using NewsFeed.Common;
using NewsFeed.Utilities;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace NewsFeed.Api.HumanVerification;

/// <summary>
/// Checks a token with Cloudflare Turnstile. A service that does not answer is an error, never a pass.
/// </summary>
/// <param name="http">The client that sends the request to Cloudflare.</param>
/// <param name="options">The settings of the human verification.</param>
/// <param name="log">The log of this class.</param>
public sealed class TurnstileVerifier(
    [FromKeyedServices(TurnstileVerifier.HttpClientName)] IHttpClient http,
    IOptions<HumanVerificationOptions> options,
    ILog<TurnstileVerifier> log) : IHumanVerifier
{
    /// <summary>
    /// The key of the <see cref="IHttpClient"/> for Cloudflare Turnstile.
    /// </summary>
    public const string HttpClientName = "Turnstile";

    private const string VerifyPath = "siteverify";
    private const int MaxChallengeTokenLength = 2048;
    private const int MaxAnswerBytes = 16384;

    /// <inheritdoc />
    public async Task<bool> VerifyAsync(VerifyHumanCriteria criteria)
    {
        var challengeToken = criteria.ChallengeToken;
        if (string.IsNullOrWhiteSpace(challengeToken) || challengeToken.Length > MaxChallengeTokenLength)
        {
            return false;
        }

        var request = new TurnstileRequest
        {
            Secret = options.Value.SecretKey,
            Response = challengeToken,
            RemoteIp = criteria.RemoteIp,
        };
        TurnstileResponse? answer;
        try
        {
            answer = await http.PostAsync<TurnstileResponse>(new HttpPostRequest
            {
                Path = VerifyPath,
                Body = request,
                MaxBytes = MaxAnswerBytes,
                Cancellation = criteria.Cancellation,
            });
        }
        catch (Exception exception) when (!criteria.Cancellation.IsCancellationRequested)
        {
            log.Warning(exception, "The human check service did not answer.");
            throw new NewsFeedException("The human check service did not answer.", exception);
        }

        if (answer is null)
        {
            throw new NewsFeedException("The human check service sent an empty answer.", new InvalidOperationException("Empty answer."));
        }

        if (!answer.Success)
        {
            log.Information("The human check failed: {Codes}.", string.Join(',', answer.ErrorCodes ?? []));
        }

        return answer.Success;
    }
}
