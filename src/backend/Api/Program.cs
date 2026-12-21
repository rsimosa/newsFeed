using NewsFeed.Api;

var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();

app.MapApi();
app.MapStaticSite();

app.Run();

/// <summary>
/// Entry point class that lets the test projects reach the app through WebApplicationFactory.
/// </summary>
public partial class Program;
