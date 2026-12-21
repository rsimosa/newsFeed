using Microsoft.AspNetCore.HttpOverrides;
using NewsFeed.Accessors;
using NewsFeed.Api;
using NewsFeed.Managers;

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.ConfigureKestrel(options => options.AddServerHeader = false);
builder.Services.AddAccessors(builder.Configuration);
builder.Services.AddScoped<IFeedManager, FeedManager>();
builder.Services.AddApi();
builder.Services.AddApiSecurityHeaders(builder.Configuration);
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedProto;
    options.ForwardLimit = 1;
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
});
var app = builder.Build();

app.UseApi();
app.UseApiSecurityHeaders();
app.UseForwardedHeaders();
app.MapApi();
app.MapStaticSite();

app.Run();

/// <summary>
/// Entry point class that lets the test projects reach the app through WebApplicationFactory.
/// </summary>
public partial class Program;
