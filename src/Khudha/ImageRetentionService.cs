using Microsoft.Extensions.Hosting;

public sealed class ImageRetentionService(IConfiguration configuration, ILogger<ImageRetentionService> logger,
    IWebHostEnvironment environment)
    : BackgroundService
{
    private const int DefaultRetentionDays = 90;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var root = Path.GetFullPath(configuration["Khudha:DataPath"]
            ?? Path.Combine(environment.ContentRootPath, "App_Data"));
        var images = Path.Combine(root, "attempt-images");
        var retentionDays = int.TryParse(configuration["Khudha:AttemptRetentionDays"], out var configured)
            ? Math.Clamp(configured, 30, 3650)
            : DefaultRetentionDays;

        using var timer = new PeriodicTimer(TimeSpan.FromHours(24));
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await timer.WaitForNextTickAsync(stoppingToken);
                if (!Directory.Exists(images)) continue;
                var cutoff = DateTime.UtcNow.AddDays(-retentionDays);
                foreach (var file in Directory.EnumerateFiles(images, "*.jpg", SearchOption.AllDirectories))
                {
                    stoppingToken.ThrowIfCancellationRequested();
                    try
                    {
                        if (File.GetLastWriteTimeUtc(file) < cutoff) File.Delete(file);
                    }
                    catch (IOException error) { logger.LogWarning(error, "Could not expire an old attempt image"); }
                    catch (UnauthorizedAccessException error) { logger.LogWarning(error, "Could not expire an old attempt image"); }
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { break; }
            catch (Exception error) { logger.LogError(error, "Attempt image retention cleanup failed"); }
        }
    }
}
