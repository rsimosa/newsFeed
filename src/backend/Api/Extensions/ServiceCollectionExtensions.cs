using System.IO.Compression;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.ResponseCompression;

namespace NewsFeed.Api;

/// <summary>
/// Registers the services of the API.
/// </summary>
public static class ServiceCollectionExtensions
{
    /// <summary>
    /// Adds the controllers, the enum names in JSON, the OpenAPI document v1, the problem answers, the exception handlers, and the response compression.
    /// </summary>
    /// <param name="services">The service collection.</param>
    /// <returns>The service collection.</returns>
    public static IServiceCollection AddApi(this IServiceCollection services)
    {
        services.AddProblemDetails();
        services.AddControllers().AddJsonOptions(options => options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
        services.ConfigureHttpJsonOptions(options => options.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));
        services.AddOpenApi("v1");
        services.AddExceptionHandler<RequestNotValidExceptionHandler>();
        services.AddExceptionHandler<NewsFeedExceptionHandler>();
        services.AddExceptionHandler<UnhandledExceptionHandler>();
        services.AddResponseCompression(options =>
        {
            options.EnableForHttps = true;
            options.Providers.Add<BrotliCompressionProvider>();
            options.Providers.Add<GzipCompressionProvider>();
            options.MimeTypes = ResponseCompressionDefaults.MimeTypes.Append("application/problem+json");
        });
        services.Configure<BrotliCompressionProviderOptions>(options => options.Level = CompressionLevel.Fastest);
        return services;
    }
}
