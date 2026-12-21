using System.Text.RegularExpressions;
using NewsFeed.Common;

namespace NewsFeed.Accessors;

/// <summary>
/// The search rule of the query rules.
/// </summary>
internal static partial class StoriesQueryRules
{
    /// <summary>
    /// Runs the search: the exact group, then the fuzzy group when it applies. Each group follows the sort order.
    /// </summary>
    private static List<Story> Search(List<Story> stories, string search, StoriesQuery query)
    {
        var exact = stories.Where(story => ContainsText(story, search)).ToList();
        var result = Order(exact, query.Sort).ToList();
        if (exact.Count >= query.PageSize || search.Length > MaxFuzzySearchLength)
        {
            return result;
        }

        var tokens = search.ToLowerInvariant().Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
        var fuzzy = stories.Except(exact).Where(story => MatchesAll(tokens, story.Title));
        result.AddRange(Order(fuzzy, query.Sort));
        return result;
    }

    /// <summary>
    /// Tells whether the title or the link of a story contains the text, ignoring case.
    /// </summary>
    private static bool ContainsText(Story story, string search)
    {
        if (story.Title.Contains(search, StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }

        return story.Url is not null && story.Url.Contains(search, StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>
    /// Tells whether every token matches a word of the title.
    /// </summary>
    private static bool MatchesAll(string[] tokens, string title)
    {
        var words = WordPattern().Matches(title).Select(match => match.Value.ToLowerInvariant()).ToList();
        return tokens.All(token => words.Any(word => MatchesWord(token, word)));
    }

    /// <summary>
    /// Tells whether a token matches a title word. The word is cut to the length that the distance needs before the comparison.
    /// </summary>
    private static bool MatchesWord(string token, string word)
    {
        if (word.Contains(token, StringComparison.Ordinal))
        {
            return true;
        }

        var allowed = AllowedDistance(token.Length);
        var comparedLength = token.Length + allowed;
        var compared = word;
        if (word.Length > comparedLength)
        {
            compared = word[..comparedLength];
        }
        return EditDistance(token, compared) <= allowed;
    }

    /// <summary>
    /// Gets the edit distance that a token of the given length allows.
    /// </summary>
    private static int AllowedDistance(int tokenLength)
    {
        if (tokenLength >= LongTokenLength)
        {
            return 2;
        }

        if (tokenLength >= MediumTokenLength)
        {
            return 1;
        }

        return 0;
    }

    /// <summary>
    /// Computes the Levenshtein distance between two strings.
    /// </summary>
    private static int EditDistance(string left, string right)
    {
        var previous = new int[right.Length + 1];
        var current = new int[right.Length + 1];
        for (var j = 0; j <= right.Length; j++)
        {
            previous[j] = j;
        }

        for (var i = 1; i <= left.Length; i++)
        {
            current[0] = i;
            for (var j = 1; j <= right.Length; j++)
            {
                var substitution = previous[j - 1];
                if (left[i - 1] != right[j - 1])
                {
                    substitution++;
                }
                current[j] = Math.Min(substitution, Math.Min(previous[j], current[j - 1]) + 1);
            }

            (previous, current) = (current, previous);
        }

        return previous[right.Length];
    }

    /// <summary>
    /// Gets the pattern of a title word: a run of letters or digits.
    /// </summary>
    /// <returns>The pattern.</returns>
    [GeneratedRegex(@"[\p{L}\p{N}]+")]
    private static partial Regex WordPattern();
}
