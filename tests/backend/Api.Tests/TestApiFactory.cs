using NewsFeed.Common;
using NewsFeed.Accessors;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Console;
using NSubstitute;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Starts the app with a fake stories accessor so that no test calls Hacker News.
/// </summary>
public sealed class TestApiFactory : WebApplicationFactory<Program>
{
    /// <summary>
    /// The fake accessor that a test sets up.
    /// </summary>
    public IStoriesAccessor Accessor { get; } = Substitute.For<IStoriesAccessor>();

    /// <summary>
    /// The fetch time that <see cref="Seed"/> gives to the snapshot.
    /// </summary>
    public DateTimeOffset FetchedAt { get; set; } = DateTimeOffset.UtcNow;

    /// <summary>
    /// Creates a story.
    /// </summary>
    /// <param name="id">The item number.</param>
    /// <param name="title">The title.</param>
    /// <param name="url">The link, or null.</param>
    /// <param name="author">The author.</param>
    /// <param name="time">The time of the post.</param>
    /// <returns>The story.</returns>
    public static Story CreateStory(long id, string title, string? url, string author, DateTimeOffset time)
    {
        return new Story
        {
            Id = id.ToString(System.Globalization.CultureInfo.InvariantCulture),
            Rank = (int)id,
            Title = title,
            Url = url,
            Author = author,
            Time = time,
            Points = 0,
            CommentCount = 0,
            DiscussionUrl = "https://news.ycombinator.com/item?id=" + id,
        };
    }

    /// <summary>
    /// Makes the fake accessor return a snapshot.
    /// </summary>
    /// <param name="stories">The stories of the snapshot.</param>
    public void Seed(params Story[] stories)
    {
        SeedSnapshot(new StoriesSnapshot
        {
            Stories = stories,
            FetchedAt = FetchedAt,
        });
    }

    /// <summary>
    /// Makes the fake accessor return the page of a query on a snapshot, with the rules of the real accessor.
    /// </summary>
    /// <param name="snapshot">The snapshot.</param>
    public void SeedSnapshot(StoriesSnapshot snapshot)
    {
        Accessor.GetStoriesAsync(Arg.Any<GetFeedStoriesCriteria>())
            .Returns(call => new GetFeedStoriesResult { Page = StoriesQueryRules.GetPage(snapshot, call.Arg<GetFeedStoriesCriteria>().Query) });
    }

    /// <summary>
    /// Creates a profile.
    /// </summary>
    /// <param name="id">The user name.</param>
    /// <param name="fetchedAt">The time when the profile was loaded.</param>
    /// <param name="isStale">True for the last good profile.</param>
    /// <returns>The profile.</returns>
    public static AuthorProfile CreateAuthor(string id, DateTimeOffset fetchedAt, bool isStale = false)
    {
        return new AuthorProfile
        {
            Id = id,
            Created = new DateTimeOffset(2007, 2, 22, 0, 0, 0, TimeSpan.Zero),
            Karma = 1500,
            About = "Plain text.",
            SubmittedCount = 42,
            RecentIds = [1, 2],
            FetchedAt = fetchedAt,
            IsStale = isStale,
        };
    }

    /// <summary>
    /// Makes the fake accessor return a profile and the page of a query on the stories of the author, with the rules of the real accessor. A null profile or a null snapshot stands for an unknown author.
    /// </summary>
    /// <param name="profile">The profile, or null.</param>
    /// <param name="snapshot">The stories of the author, or null.</param>
    public void SeedAuthor(AuthorProfile? profile, StoriesSnapshot? snapshot)
    {
        Accessor.GetAuthorAsync(Arg.Any<GetAuthorProfileCriteria>())
            .Returns(new GetAuthorProfileResult { Profile = profile });
        Accessor.GetAuthorStoriesAsync(Arg.Any<GetAuthorStoriesPageCriteria>())
            .Returns(call =>
            {
                StoriesPage? page = null;
                if (snapshot is not null)
                {
                    page = StoriesQueryRules.GetPage(snapshot, call.Arg<GetAuthorStoriesPageCriteria>().Query);
                }

                return new GetAuthorStoriesPageResult { Page = page };
            });
    }

    /// <inheritdoc />
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.ConfigureLogging(logging => logging.AddFilter<ConsoleLoggerProvider>((_, level) => level >= LogLevel.Error));
        builder.ConfigureServices(services =>
        {
            services.RemoveAll<IStoriesAccessor>();
            services.RemoveAll<IHostedService>();
            services.AddSingleton(Accessor);
        });
    }
}
