namespace NewsFeed.Api.HumanVerification;

/// <summary>
/// Tells whether the token of a challenge comes from a person. It hides which service makes the challenge, so a provider can be swapped.
/// </summary>
public interface IHumanVerifier
{
    /// <summary>
    /// Asks the service whether a token comes from a person who passed the challenge.
    /// </summary>
    /// <param name="criteria">The token, the address of the browser, and the token that cancels the request.</param>
    /// <returns>True when the token is valid and was not used before.</returns>
    /// <exception cref="NewsFeed.Common.NewsFeedException">The service did not give a usable answer.</exception>
    Task<bool> VerifyAsync(VerifyHumanCriteria criteria);
}
