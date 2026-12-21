using System.Text.RegularExpressions;
using Microsoft.AspNetCore.StaticFiles;

namespace NewsFeed.Api;

/// <summary>
/// Sets cache headers on static files: index.html is always revalidated, the favicon is cached for 5 minutes, and hashed build files are cached for a year.
/// </summary>
public static partial class StaticAssetCache
{
    private const string NoCache = "no-cache";
    private const string ShortPublic = "public, max-age=300";
    private const string Immutable = "public, max-age=31536000, immutable";

    /// <summary>
    /// Sets the Cache-Control header of a static file response by file name.
    /// </summary>
    /// <param name="context">The static file response context.</param>
    public static void Apply(StaticFileResponseContext context)
    {
        var name = context.File.Name;
        if (name == "index.html")
        {
            context.Context.Response.Headers.CacheControl = NoCache;
        }
        else if (name == "favicon.svg")
        {
            context.Context.Response.Headers.CacheControl = ShortPublic;
        }
        else if (HashedFile().IsMatch(name))
        {
            context.Context.Response.Headers.CacheControl = Immutable;
        }
    }

    [GeneratedRegex(@"-[A-Za-z0-9]{8,}\.(js|css|woff2?|png|svg|ico)$")]
    private static partial Regex HashedFile();
}
