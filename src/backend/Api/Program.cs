using NewsFeed.Accessors;
using NewsFeed.Api;
using NewsFeed.Api.HumanVerification;
using NewsFeed.Api.Session;
using NewsFeed.Managers;

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.ConfigureKestrel(options => options.AddServerHeader = false);
builder.Services.AddAccessors(builder.Configuration);
builder.Services.AddScoped<IFeedManager, FeedManager>();
builder.Services.AddApi();
builder.Services.AddHumanSession(builder.Configuration);
builder.Services.AddHumanVerification(builder.Configuration);
builder.Services.AddApiRateLimiting(builder.Configuration);
builder.Services.AddApiSecurityHeaders(builder.Configuration);
var app = builder.Build();

app.UseApiSecurityHeaders();
app.UseApiRateLimiting();
app.UseApi();
app.UseHumanSession();
app.MapApi();
app.MapStaticSite();

app.Lifetime.ApplicationStarted.Register(() => _ = WarmUpAsync(app.Services));

app.Run();

static async Task WarmUpAsync(IServiceProvider services)
{
    using var scope = services.CreateScope();
    await scope.ServiceProvider.GetRequiredService<IFeedManager>().WarmUpAsync(CancellationToken.None);
}

/// <summary>
/// Entry point class that lets the test projects reach the app through WebApplicationFactory.
/// </summary>
public partial class Program;
