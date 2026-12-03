using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;

public sealed record ProfileEdit(string? DisplayName, string? Avatar);
public sealed record ThemeEdit(string? Theme);
public sealed record PasswordEdit(string? CurrentPassword, string? NewPassword);

public static class KhudhaProfile
{
    public static void MapKhudhaProfile(this WebApplication app)
    {
        var group = app.MapGroup("/api/profile").AddEndpointFilter(async (ctx, next) =>
        {
            var h = ctx.HttpContext;
            h.Response.Headers.CacheControl = "no-store";
            if (!KhudhaAccounts.UserId(h).HasValue) throw new FlowFault(401, "سجّل الدخول لفتح إعدادات حسابك.");
            if (HttpMethods.IsPost(h.Request.Method) && h.Request.Headers["X-Khudha-Request"] != "account")
                throw new FlowFault(400, "أعد الطلب من صفحة الحساب.");
            return await next(ctx);
        });
        group.MapGet("", async (HttpContext h, KhudhaAccounts accounts) =>
        {
            await using var db = await Open(accounts, h.RequestAborted);
            await using var cmd = new SqlCommand("SELECT a.Email,a.DisplayName,p.Avatar,p.Theme FROM dbo.KhudhaAccounts a LEFT JOIN dbo.KhudhaProfileSettings p ON a.Id=p.AccountId WHERE a.Id=@id", db);
            cmd.Parameters.AddWithValue("@id", KhudhaAccounts.UserId(h)!.Value);
            await using var r = await cmd.ExecuteReaderAsync(h.RequestAborted);
            if (!await r.ReadAsync(h.RequestAborted)) throw new FlowFault(401, "سجّل الدخول من جديد.");
            return Results.Ok(new { email = r.GetString(0), displayName = r.IsDBNull(1) ? "" : r.GetString(1), avatar = r.IsDBNull(2) ? "" : r.GetString(2), theme = r.IsDBNull(3) ? "light" : r.GetString(3) });
        });
        group.MapPost("", async (ProfileEdit input, HttpContext h, KhudhaAccounts accounts) =>
        {
            var name = input.DisplayName?.Trim() ?? "";
            if (name.Length is < 2 or > 60 || !name.Any(char.IsLetter) || name.Any(char.IsControl))
                throw new FlowFault(400, "أدخل اسمًا من 2 إلى 60 حرفًا.");
            var avatar = input.Avatar ?? "";
            if (avatar.Length > 44000) throw new FlowFault(400, "الصورة كبيرة. اختر صورة أخرى.");
            if (avatar.Length > 0)
            {
                if (!avatar.StartsWith("data:image/jpeg;base64,", StringComparison.Ordinal)) throw new FlowFault(400, "صيغة الصورة غير مدعومة.");
                byte[] bytes;
                try { bytes = Convert.FromBase64String(avatar[23..]); }
                catch (FormatException) { throw new FlowFault(400, "تعذر قراءة الصورة."); }
                if (bytes.Length < 4 || bytes[0] != 0xff || bytes[1] != 0xd8 || bytes[^2] != 0xff || bytes[^1] != 0xd9)
                    throw new FlowFault(400, "الصورة غير صالحة.");
            }
            await using var db = await Open(accounts, h.RequestAborted);
            await using var tx = (SqlTransaction)await db.BeginTransactionAsync(h.RequestAborted);
            await using var cmd = new SqlCommand("UPDATE dbo.KhudhaAccounts SET DisplayName=@name WHERE Id=@id; UPDATE dbo.KhudhaProfileSettings SET Avatar=@avatar WHERE AccountId=@id;", db, tx);
            cmd.Parameters.AddWithValue("@id", KhudhaAccounts.UserId(h)!.Value);
            cmd.Parameters.AddWithValue("@name", name);
            cmd.Parameters.AddWithValue("@avatar", avatar);
            await cmd.ExecuteNonQueryAsync(h.RequestAborted);
            await tx.CommitAsync(h.RequestAborted);
            // Refresh the name claim while retaining the existing cookie lifetime.
            var auth = await h.AuthenticateAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            var identity = new ClaimsIdentity(h.User.Identity as ClaimsIdentity);
            foreach (var claim in identity.FindAll(ClaimTypes.GivenName).ToArray()) identity.RemoveClaim(claim);
            identity.AddClaim(new Claim(ClaimTypes.GivenName, name));
            await h.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, new ClaimsPrincipal(identity), auth.Properties);
            return Results.NoContent();
        });
        group.MapPost("/theme", async (ThemeEdit input, HttpContext h, KhudhaAccounts accounts) =>
        {
            if (input.Theme is not ("light" or "dark")) throw new FlowFault(400, "اختر السمة الفاتحة أو الداكنة.");
            await using var db = await Open(accounts, h.RequestAborted);
            await using var cmd = new SqlCommand("UPDATE dbo.KhudhaProfileSettings SET Theme=@theme WHERE AccountId=@id", db);
            cmd.Parameters.AddWithValue("@id", KhudhaAccounts.UserId(h)!.Value);
            cmd.Parameters.AddWithValue("@theme", input.Theme);
            await cmd.ExecuteNonQueryAsync(h.RequestAborted);
            return Results.NoContent();
        });
        group.MapPost("/password", async (PasswordEdit input, HttpContext h, KhudhaAccounts accounts) =>
        {
            var password = input.NewPassword ?? "";
            if (password.Length is < 15 or > 128 || !password.Any(char.IsLetter) || !password.Any(char.IsDigit) || !password.Any(c => char.IsSymbol(c) || char.IsPunctuation(c)))
                throw new FlowFault(400, "اختر كلمة مرور من 15 إلى 128 حرفًا، فيها حروف ورقم ورمز.");
            if (string.IsNullOrEmpty(input.CurrentPassword) || input.CurrentPassword.Length > 128) throw new FlowFault(400, "أدخل كلمة المرور الحالية.");
            if (password == input.CurrentPassword) throw new FlowFault(400, "اختر كلمة مرور مختلفة عن الحالية.");
            await using var db = await Open(accounts, h.RequestAborted);
            string email, hash;
            await using (var read = new SqlCommand("SELECT Email,PasswordHash FROM dbo.KhudhaAccounts WHERE Id=@id", db))
            {
                read.Parameters.AddWithValue("@id", KhudhaAccounts.UserId(h)!.Value);
                await using var r = await read.ExecuteReaderAsync(h.RequestAborted);
                if (!await r.ReadAsync(h.RequestAborted)) throw new FlowFault(401, "سجّل الدخول من جديد.");
                email = r.GetString(0); hash = r.GetString(1);
            }
            var hasher = new PasswordHasher<string>();
            if (hasher.VerifyHashedPassword(email, hash, input.CurrentPassword) == PasswordVerificationResult.Failed)
                throw new FlowFault(400, "كلمة المرور الحالية غير صحيحة.");
            await using var write = new SqlCommand("UPDATE dbo.KhudhaAccounts SET PasswordHash=@hash WHERE Id=@id AND PasswordHash=@old", db);
            write.Parameters.AddWithValue("@id", KhudhaAccounts.UserId(h)!.Value);
            write.Parameters.AddWithValue("@old", hash);
            write.Parameters.AddWithValue("@hash", hasher.HashPassword(email, password));
            if (await write.ExecuteNonQueryAsync(h.RequestAborted) != 1) throw new FlowFault(409, "تغيّرت كلمة المرور. سجّل الدخول من جديد.");
            return Results.NoContent();
        }).RequireRateLimiting("account");
    }

    private static async Task<SqlConnection> Open(KhudhaAccounts accounts, CancellationToken ct)
    {
        var db = await accounts.OpenAsync(ct);
        try
        {
            await using var cmd = new SqlCommand("""
                SET XACT_ABORT ON;
                BEGIN TRANSACTION;
                DECLARE @result int;
                EXEC @result=sp_getapplock @Resource='Khudha.ProfileSchema',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=10000;
                IF @result < 0 THROW 50001,'Profile schema lock unavailable',1;
                IF OBJECT_ID('dbo.KhudhaProfileSettings','U') IS NULL
                    CREATE TABLE dbo.KhudhaProfileSettings (
                        AccountId uniqueidentifier PRIMARY KEY REFERENCES dbo.KhudhaAccounts(Id),
                        Avatar nvarchar(max) NOT NULL DEFAULT '',
                        Theme varchar(5) NOT NULL DEFAULT 'light' CHECK (Theme IN ('light','dark'))
                    );
                INSERT dbo.KhudhaProfileSettings(AccountId)
                    SELECT Id FROM dbo.KhudhaAccounts a WHERE NOT EXISTS(SELECT 1 FROM dbo.KhudhaProfileSettings p WHERE p.AccountId=a.Id);
                COMMIT;
                """, db);
            await cmd.ExecuteNonQueryAsync(ct);
            return db;
        }
        catch { await db.DisposeAsync(); throw; }
    }
}
