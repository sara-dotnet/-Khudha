using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;

public sealed record AccountInput(string? Email, string? Password, string? DisplayName = null);

public sealed class KhudhaAccounts(IConfiguration configuration)
{
    private readonly SemaphoreSlim _schemaGate = new(1);
    private volatile bool _ready;
    private readonly PasswordHasher<string> _hasher = new();

    internal async Task<SqlConnection> OpenAsync(CancellationToken ct)
    {
        var connection = new SqlConnection(configuration.GetConnectionString("Khudha"));
        try
        {
            await connection.OpenAsync(ct);
            if (!_ready)
            {
                await _schemaGate.WaitAsync(ct);
                try
                {
                    if (!_ready)
                    {
                        await using var command = new SqlCommand("""
                            SET XACT_ABORT ON;
                            BEGIN TRANSACTION;
                            DECLARE @result int;
                            EXEC @result = sp_getapplock @Resource='Khudha.AccountSchema', @LockMode='Exclusive', @LockOwner='Transaction', @LockTimeout=10000;
                            IF @result < 0 THROW 50001, 'Account schema lock unavailable', 1;
                            IF OBJECT_ID('dbo.KhudhaAccounts','U') IS NULL
                                CREATE TABLE dbo.KhudhaAccounts (
                                    Id uniqueidentifier PRIMARY KEY, Email nvarchar(254) NOT NULL UNIQUE,
                                    PasswordHash nvarchar(512) NOT NULL
                                );
                            IF COL_LENGTH('dbo.KhudhaAccounts','DisplayName') IS NULL
                                ALTER TABLE dbo.KhudhaAccounts ADD DisplayName nvarchar(60) NULL;
                            IF OBJECT_ID('dbo.KhudhaSessionOwners','U') IS NULL
                                CREATE TABLE dbo.KhudhaSessionOwners (
                                    SessionId uniqueidentifier PRIMARY KEY REFERENCES dbo.Sessions(Id) ON DELETE CASCADE,
                                    AccountId uniqueidentifier NOT NULL REFERENCES dbo.KhudhaAccounts(Id),
                                    LinkedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME()
                                );
                            COMMIT;
                            """, connection);
                        await command.ExecuteNonQueryAsync(ct);
                        _ready = true;
                    }
                }
                finally { _schemaGate.Release(); }
            }
            return connection;
        }
        catch
        {
            await connection.DisposeAsync();
            throw;
        }
    }

    internal static Guid? UserId(HttpContext h) =>
        Guid.TryParse(h.User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;

    public async Task SignInAsync(HttpContext h, AccountInput input, bool register, Guid? guestSession)
    {
        var email = input.Email?.Trim().ToLowerInvariant() ?? "";
        var password = input.Password ?? "";
        if (email.Length is 0 or > 254 || !new System.ComponentModel.DataAnnotations.EmailAddressAttribute().IsValid(email)
            || password.Length is 0 or > 128)
            throw new FlowFault(400, "أدخل بريدًا إلكترونيًا صحيحًا وكلمة مرور.");

        var displayName = input.DisplayName?.Trim() ?? "";
        if (register && (displayName.Length is < 2 or > 60 || !displayName.Any(char.IsLetter) || displayName.Any(char.IsControl)))
            throw new FlowFault(400, "أدخل اسمًا من حرفين إلى 60 حرفًا.");
        if (register && (password.Length < 15 || !password.Any(char.IsLetter)
            || !password.Any(char.IsDigit) || !password.Any(c => char.IsSymbol(c) || char.IsPunctuation(c))))
            throw new FlowFault(400, "اختر كلمة مرور من 15 حرفًا على الأقل، فيها حروف ورقم ورمز.");
        var ct = h.RequestAborted;
        await using var connection = await OpenAsync(ct);
        Guid id;
        if (register)
        {
            id = Guid.NewGuid();
            await using var insert = new SqlCommand("INSERT dbo.KhudhaAccounts(Id,Email,PasswordHash,DisplayName) VALUES(@id,@email,@hash,@name);", connection);
            insert.Parameters.AddWithValue("@id", id);
            insert.Parameters.AddWithValue("@email", email);
            insert.Parameters.AddWithValue("@name", displayName);
            insert.Parameters.AddWithValue("@hash", _hasher.HashPassword(email, password));
            try { await insert.ExecuteNonQueryAsync(ct); }
            catch (SqlException error) when (error.Number is 2601 or 2627)
            { throw new FlowFault(409, "تعذر إنشاء الحساب بهذا البريد. جرّب تسجيل الدخول."); }
        }
        else
        {
            await using var lookup = new SqlCommand("SELECT Id,PasswordHash,DisplayName FROM dbo.KhudhaAccounts WHERE Email=@email;", connection);
            lookup.Parameters.AddWithValue("@email", email);
            await using var reader = await lookup.ExecuteReaderAsync(ct);
            if (!await reader.ReadAsync(ct) || _hasher.VerifyHashedPassword(email, reader.GetString(1), password) == PasswordVerificationResult.Failed)
                throw new FlowFault(401, "البريد الإلكتروني أو كلمة المرور غير صحيحة.");
            id = reader.GetGuid(0);
            displayName = reader.IsDBNull(2) ? "" : reader.GetString(2);
        }

        if (guestSession is Guid session)
        {
            await using var claim = new SqlCommand("""
                INSERT dbo.KhudhaSessionOwners(SessionId,AccountId)
                SELECT Id,@account FROM dbo.Sessions WHERE Id=@session
                AND NOT EXISTS (SELECT 1 FROM dbo.KhudhaSessionOwners WITH(UPDLOCK,HOLDLOCK) WHERE SessionId=@session);
                """, connection);
            claim.Parameters.AddWithValue("@account", id);
            claim.Parameters.AddWithValue("@session", session);
            await claim.ExecuteNonQueryAsync(ct);
        }
        var identity = new ClaimsIdentity(
            [new Claim(ClaimTypes.NameIdentifier,id.ToString()), new Claim(ClaimTypes.Name,email), new Claim(ClaimTypes.GivenName,displayName)],
            CookieAuthenticationDefaults.AuthenticationScheme);
        await h.SignInAsync(new ClaimsPrincipal(identity), new AuthenticationProperties { IsPersistent = true });
    }
}
