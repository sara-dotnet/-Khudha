using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.RateLimiting;
using System.Threading.RateLimiting;
using System.Text.Encodings.Web;
using System.Text.Unicode;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.Data.SqlClient;

var selfTest = args.Contains("--self-test", StringComparer.Ordinal);
var builder = WebApplication.CreateBuilder(args.Where(arg => arg != "--self-test").ToArray());
if (selfTest)
{
    KhudhaSelfTests.Run(new KhudhaCatalog(builder.Environment));
    return;
}
builder.Services.ConfigureHttpJsonOptions(options =>
    options.SerializerOptions.Encoder = JavaScriptEncoder.Create(UnicodeRanges.All));
var dataPath = Path.GetFullPath(builder.Configuration["Khudha:DataPath"]
    ?? Path.Combine(builder.Environment.ContentRootPath, "App_Data"));
Directory.CreateDirectory(dataPath);
var keyPath = Path.Combine(dataPath, "keys");
Directory.CreateDirectory(keyPath);
builder.Services.AddDataProtection().PersistKeysToFileSystem(new DirectoryInfo(keyPath));
builder.Services.AddHostedService<ImageRetentionService>();
builder.Services.AddSingleton<KhudhaAi>();
builder.Services.AddSingleton<KhudhaCatalog>();
builder.Services.AddSingleton<KhudhaFlow>();
builder.Services.AddSingleton<KhudhaAccounts>();
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme).AddCookie(options =>
{
    options.Cookie.Name = "khudha.account";
    options.Cookie.HttpOnly = true;
    options.Cookie.SameSite = SameSiteMode.Strict;
    options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
    options.ExpireTimeSpan = TimeSpan.FromDays(14);
});
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = 429;
    options.AddPolicy("software-lab", h => RateLimitPartition.GetFixedWindowLimiter(
        h.Connection.RemoteIpAddress?.ToString() ?? "", _ => new FixedWindowRateLimiterOptions
        { PermitLimit = 30, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
    options.AddPolicy("discovery", h => RateLimitPartition.GetFixedWindowLimiter(
        h.Connection.RemoteIpAddress?.ToString() ?? "", _ => new FixedWindowRateLimiterOptions
        { PermitLimit = 6, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
    options.AddPolicy("account", h => RateLimitPartition.GetFixedWindowLimiter(
        h.Connection.RemoteIpAddress?.ToString() ?? "", _ => new FixedWindowRateLimiterOptions
        { PermitLimit = 10, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
});
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 65536);

var app = builder.Build();
app.Use(async (context, next) =>
{
    try { await next(context); }
    catch (FlowFault error)
    {
        context.Response.StatusCode = error.Status;
        await context.Response.WriteAsJsonAsync(new { error = error.Message, details = error.Details });
    }
    catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested) { }
    catch (SqlException error)
    {
        app.Logger.LogError(error, "SQL request failed");
        context.Response.StatusCode = 503;
        await context.Response.WriteAsJsonAsync(new { error = "تعذر الاتصال بقاعدة البيانات. أعد المحاولة." });
    }
    catch (Exception error)
    {
        app.Logger.LogError(error, "Request failed");
        context.Response.StatusCode = 500;
        await context.Response.WriteAsJsonAsync(new { error = "تعذر إكمال الطلب. أعد المحاولة؛ والتفاصيل في تيرمنال تشغيل الموقع." });
    }
});

app.UseDefaultFiles();
app.UseStaticFiles();
app.UseAuthentication();
app.UseRateLimiter();
app.MapKhudhaProfile();
app.MapKhudhaDiscovery();
app.MapSoftwareLab();
var accounts = app.MapGroup("/api/account").AddEndpointFilter(async (invocation, next) =>
{
    invocation.HttpContext.Response.Headers.CacheControl = "no-store";
    if (HttpMethods.IsPost(invocation.HttpContext.Request.Method) &&
        invocation.HttpContext.Request.Headers["X-Khudha-Request"] != "account")
        return Results.BadRequest(new { error = "أعد الطلب من صفحة الحساب." });
    return await next(invocation);
});
accounts.MapGet("", (HttpContext h) => Results.Ok(new { email = h.User.Identity?.Name, displayName = h.User.FindFirst(System.Security.Claims.ClaimTypes.GivenName)?.Value }));
foreach (var route in new[] { "register", "login" })
{
    var register = route == "register";
    accounts.MapPost("/" + route, async (AccountInput input, HttpContext h, KhudhaAccounts service, KhudhaFlow flow) =>
    {
        if (KhudhaAccounts.UserId(h).HasValue) throw new FlowFault(409, "سجّل الخروج أولًا لتبديل الحساب.");
        await service.SignInAsync(h, input, register, flow.ReadCookie(h));
        return Results.NoContent();
    }).RequireRateLimiting("account");
}
accounts.MapPost("/logout", async (HttpContext h) =>
{
    await h.SignOutAsync();
    h.Response.Cookies.Delete("khudha.session", new CookieOptions { Path = "/" });
    return Results.NoContent();
});
accounts.MapGet("/progress", async (HttpContext h, KhudhaFlow flow) =>
    Results.Ok(await flow.AccountProgressAsync(h)));
accounts.MapPost("/sessions/{id:guid}", async (Guid id, HttpContext h, KhudhaFlow flow) =>
{
    await flow.SelectSavedSessionAsync(h, id);
    return Results.NoContent();
});
app.MapGet("/api/catalog", async (HttpContext h, KhudhaFlow flow) =>
    Results.Ok(await flow.CatalogAsync(h.RequestAborted)));
app.MapGet("/api/fields", async (HttpContext h, KhudhaFlow flow) =>
    Results.Ok(await flow.FieldsAsync(h.RequestAborted)));
app.MapGet("/api/session", async (HttpContext h, KhudhaFlow flow) =>
    Results.Ok(await flow.SnapshotAsync(h)));
app.MapPost("/api/session", async (StartInput input, HttpContext h, KhudhaFlow flow) =>
    Results.Ok(await flow.StartAsync(input, h)));
app.MapPost("/api/session/track", async (TrackInput input, HttpContext h, KhudhaFlow flow) =>
    Results.Ok(await flow.SelectTrackAsync(input, h)));
app.MapPost("/api/session/chat", async (ExploreInput input, HttpContext h, KhudhaFlow flow) =>
    Results.Ok(await flow.ExploreAsync(input, h)));
app.MapPost("/api/tasks", async (TaskStartInput input, HttpContext h, KhudhaFlow flow) =>
    Results.Ok(await flow.NewTaskAsync(input, h)));
app.MapGet("/api/tasks/{taskId:guid}/images/{attemptId:guid}", async
    (Guid taskId, Guid attemptId, HttpContext h, KhudhaFlow flow) => await flow.ImageAsync(taskId, attemptId, h));
app.MapPost("/api/tasks/{taskId:guid}/attempts", async
    (Guid taskId, AttemptInput input, HttpContext h, KhudhaFlow flow) =>
    Results.Ok(await flow.ReviewAsync(taskId, input, h))).WithMetadata(new Microsoft.AspNetCore.Mvc.RequestSizeLimitAttribute(1250000));
app.MapPost("/api/tasks/{taskId:guid}/hint", async
    (Guid taskId, HintInput input, HttpContext h, KhudhaFlow flow) =>
    Results.Ok(await flow.HintAsync(taskId, input, h)));

// Keep the connection probe that has already been verified locally.
app.MapGeminiEndpoints();
app.Run();
