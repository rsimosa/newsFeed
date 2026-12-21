using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using NewsFeed.Common;
using Microsoft.Net.Http.Headers;

namespace NewsFeed.Api;

/// <summary>
/// Makes the entity tag of a stories or author answer and checks it against the If-None-Match header of a request.
/// </summary>
public static class EntityTags
{
    private const int TagBytes = 8;

    /// <summary>
    /// Makes the weak entity tag of a page. It changes when the snapshot, its stale flag, or the query string changes.
    /// </summary>
    /// <param name="page">The page.</param>
    /// <param name="queryString">The query string of the request, with its leading question mark, or null.</param>
    /// <returns>The entity tag.</returns>
    public static EntityTagHeaderValue ForPage(StoriesPage page, string? queryString)
    {
        return For(page.UpdatedAt, page.IsStale, queryString);
    }

    /// <summary>
    /// Makes the weak entity tag of an answer. It changes when the time, the stale flag, or the source text changes.
    /// </summary>
    /// <param name="updatedAt">The time when the source last confirmed the data.</param>
    /// <param name="isStale">True when the data is the last good copy.</param>
    /// <param name="source">The text that tells the answers apart, for example the path and the query string, or null.</param>
    /// <returns>The entity tag.</returns>
    public static EntityTagHeaderValue For(DateTimeOffset updatedAt, bool isStale, string? source)
    {
        var text = string.Create(CultureInfo.InvariantCulture, $"{updatedAt.UtcTicks}|{isStale}|{source}");
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(text));
        return new EntityTagHeaderValue('"' + Convert.ToHexStringLower(hash.AsSpan(0, TagBytes)) + '"', isWeak: true);
    }

    /// <summary>
    /// Tells whether an If-None-Match header names an entity tag. It compares weakly, and the value * names every tag.
    /// </summary>
    /// <param name="ifNoneMatch">The tags of the header. Empty when the request has no header.</param>
    /// <param name="tag">The entity tag of the answer.</param>
    /// <returns>True when the browser already has this answer.</returns>
    public static bool Matches(IList<EntityTagHeaderValue> ifNoneMatch, EntityTagHeaderValue tag)
    {
        return ifNoneMatch.Any(candidate => candidate.Tag == EntityTagHeaderValue.Any.Tag || candidate.Compare(tag, useStrongComparison: false));
    }
}
