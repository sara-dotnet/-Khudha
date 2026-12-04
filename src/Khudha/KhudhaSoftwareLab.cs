using System.Text.Json;
using Jint;

public sealed record SoftwareRunInput(int Step, string Code);
public sealed record SoftwareCase(string Name, bool Passed, string Feedback, int Group, string? Input = null, string? Actual = null, string? Expected = null);
public sealed record SoftwareRunResult(SoftwareCase[] Cases, bool Passed);

public static class KhudhaSoftwareLab
{
    internal static readonly string[] Titles = ["طوّر منطق حجز المقاعد", "أصلح إلغاء الحجز", "اكتب اختبارات تكشف العيوب"];
    private static readonly SemaphoreSlim Slots = new(2, 2);
    public static void MapSoftwareLab(this WebApplication app)
    {
        app.MapPost("/api/software-lab/run", async Task<IResult> (SoftwareRunInput input, HttpContext http) =>
        {
            http.Response.Headers.CacheControl = "no-store";
            if (http.Request.Headers["X-Khudha-Request"] != "software-lab") return Results.BadRequest();
            if (!Valid(input)) return Results.BadRequest(new { error = "أرسل رقم المهمة وكودًا لا يتجاوز 12000 حرف." });
            return Results.Ok(await Task.Run(() => Run(input.Step, input.Code, http.RequestAborted), http.RequestAborted));
        }).RequireRateLimiting("software-lab");
    }
    private static bool Valid(SoftwareRunInput x) => x.Step is >= 1 and <= 3 && !string.IsNullOrWhiteSpace(x.Code) && x.Code.Length <= 12000;
    internal static SoftwareRunResult Run(int step, string code, CancellationToken ct = default)
    {
        if (!Valid(new(step, code))) return new([new("المحاولة", false, "أكمل الكود أو حالات الاختبار أولًا.", 1)], false);
        if (!Slots.Wait(0, ct)) return new([new("التشغيل", false, "المختبر مشغول. أعد التشغيل بعد قليل.", 1)], false);
        try
        {
            var rows = step == 3 ? TestDesign(code) : TestFunction(step, code, ct);
            return new(rows, rows.Length > 0 && rows.All(r => r.Passed));
        }
        finally { Slots.Release(); }
    }
    private sealed record Booking(bool Authenticated, int Available, JsonElement Requested, bool ActiveBooking);
    private sealed record BookingResult(int Status, double Remaining);
    private static BookingResult Expected(Booking x, string mutant = "")
    {
        if (!x.Authenticated && mutant != "auth") return new(401, x.Available);
        var integer = x.Requested.ValueKind == JsonValueKind.Number && x.Requested.TryGetDouble(out var n) && double.IsFinite(n) && Math.Truncate(n) == n;
        var seats = integer ? x.Requested.GetDouble() : 0;
        if (mutant == "string" && x.Requested.ValueKind == JsonValueKind.String && double.TryParse(x.Requested.GetString(), System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out n) && double.IsFinite(n) && Math.Truncate(n) == n) { integer = true; seats = n; }
        if ((!integer || seats <= 0) && !(mutant == "zero" && integer && seats == 0) && mutant != "validation") return new(400, x.Available);
        if (x.ActiveBooking && mutant != "duplicate") return new(409, x.Available);
        if ((mutant == "boundary" ? seats >= x.Available : seats > x.Available) && mutant != "capacity") return new(409, x.Available);
        return new(201, mutant == "remaining" ? x.Available : x.Available - seats);
    }
    private static Booking B(bool auth, int available, object seats, bool active = false) =>
        new(auth, available, JsonSerializer.SerializeToElement(seats), active);
    private static SoftwareCase[] TestFunction(int step, string code, CancellationToken ct)
    {
        var tests = step == 1
            ? new (string, object, object, int)[] {
                ("حجز مقعد واحد", B(true, 5, 1), new BookingResult(201,4),1),
                ("حجز عدة مقاعد", B(true, 7, 3), new BookingResult(201,4),1),
                ("عدم تسجيل الدخول", B(false, 4, 1), new BookingResult(401,4),1),
                ("طلب صفر مقاعد", B(true, 4, 0), new BookingResult(400,4),1),
                ("عدد سالب", B(true, 4, -2), new BookingResult(400,4),1),
                ("عدد كسري", B(true, 4, 1.5), new BookingResult(400,4),1),
                ("قيمة نصية", B(true, 4, "2"), new BookingResult(400,4),1),
                ("المقعد الأخير", B(true, 1, 1), new BookingResult(201,0),2),
                ("عدم كفاية المقاعد", B(true, 2, 3), new BookingResult(409,2),2),
                ("عدد كبير يتجاوز السعة", B(true, 4, 3000000000L), new BookingResult(409,4),2),
                ("حجز نشط سابق", B(true, 5, 1, true), new BookingResult(409,5),2),
                ("أولوية التحقق", B(false, 0, -1, true), new BookingResult(401,0),2)
            }
            : new (string, object, object, int)[] {
                ("إلغاء حجز صاحبه", new {ownerId="u1",actorId="u1",available=3,reservedSeats=2,cancelled=false},new {status=200,available=5,cancelled=true},1),
                ("حجز مستخدم آخر", new {ownerId="u1",actorId="u2",available=3,reservedSeats=2,cancelled=false},new {status=403,available=3,cancelled=false},1),
                ("الحجز ملغى مسبقًا", new {ownerId="u1",actorId="u1",available=5,reservedSeats=2,cancelled=true},new {status=409,available=5,cancelled=true},2),
                ("صلاحية الوصول لحجز ملغى", new {ownerId="u1",actorId="u2",available=5,reservedSeats=2,cancelled=true},new {status=403,available=5,cancelled=true},2),
                ("إرجاع جميع المقاعد", new {ownerId="u7",actorId="u7",available=0,reservedSeats=4,cancelled=false},new {status=200,available=4,cancelled=true},2)
            };
        var rows = new List<SoftwareCase>();
        foreach (var (name, input, expected, group) in tests)
        {
            ct.ThrowIfCancellationRequested();
            try
            {
                var engine = new Engine(o => {
                    o.LimitMemory(8_000_000).MaxStatements(15000).LimitRecursion(48)
                        .TimeoutInterval(TimeSpan.FromMilliseconds(200)).CancellationToken(ct);
                    o.Constraints.RegexTimeout = TimeSpan.FromMilliseconds(50);
                    o.Constraints.StackOverflowGuard = true;
                });
                var arg = JsonSerializer.Serialize(input, KhudhaAi.Json);
                // Capture JSON intrinsics before untrusted code. No CLR, filesystem, modules or host objects are exposed.
                var script = "(function(){'use strict';const encode=JSON.stringify,decode=JSON.parse;" +
                    "const fn=(function(){\n" + code + "\n;return " + (step == 1 ? "createBooking" : "cancelBooking") + ";})();" +
                    "const input=decode(" + JsonSerializer.Serialize(arg) + ");const before=encode(input);const result=fn(input);" +
                    "return encode({result:result,unchanged:encode(input)===before});})()";
                var value = engine.Evaluate(script);
                if (!value.IsString() || value.AsString().Length > 4000) throw new InvalidOperationException();
                using var output = JsonDocument.Parse(value.AsString());
                var actual = output.RootElement.GetProperty("result");
                var unchanged = output.RootElement.GetProperty("unchanged").GetBoolean();
                var wanted = JsonSerializer.SerializeToElement(expected, KhudhaAi.Json);
                bool pass = unchanged && wanted.EnumerateObject().All(p => actual.TryGetProperty(p.Name, out var v) && JsonElement.DeepEquals(v,p.Value));
                rows.Add(new(name, pass, pass ? "نجح الاختبار." : !unchanged ? "عدّلت بيانات الإدخال الأصلية. أعد نتيجة جديدة دون تغييرها." : "النتيجة لا تطابق عقد الدالة في هذه الحالة. قارن المتوقع بالفعلي أدناه.", group, arg, actual.GetRawText(), wanted.GetRawText()));
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested) { throw; }
            catch (Exception error) when (error is not OutOfMemoryException)
            {
                var kind = error.GetType().Name;
                var message = kind.Contains("Timeout") || kind.Contains("Statements") ? "التنفيذ لم ينته ضمن الحد المسموح. راجع شروط الحلقات والتوقف."
                    : kind.Contains("Memory") ? "استهلك الكود ذاكرة أكبر من حد المختبر. راجع إنشاء المصفوفات والتكرار."
                    : kind.Contains("Recursion") ? "التكرار الاستدعائي تجاوز الحد المسموح. راجع شرط التوقف."
                    : "تعذّر تنفيذ الدالة. راجع الصياغة واسم الدالة، وتأكد أنها تعيد كائنًا بالحقول المطلوبة.";
                rows.Add(new(name,false,message,group));
                break;
            }
        }
        return rows.ToArray();
    }
    private static SoftwareCase[] TestDesign(string code)
    {
        try
        {
            using var document = JsonDocument.Parse(code);
            var root = document.RootElement;
            if (root.ValueKind != JsonValueKind.Array || root.GetArrayLength() is < 6 or > 16)
                return [new("مجموعة الاختبار",false,"اكتب من 6 إلى 16 حالة اختبار، تشمل النجاح والرفض والحدود.",1)];
            var cases = new List<(Booking Input, BookingResult Expected)>();
            var rows = new List<SoftwareCase>();
            foreach (var row in root.EnumerateArray())
            {
                var name = row.GetProperty("name").GetString();
                var rawInput = row.GetProperty("input");
                _ = rawInput.GetProperty("authenticated").GetBoolean();
                _ = rawInput.GetProperty("activeBooking").GetBoolean();
                _ = rawInput.GetProperty("available").GetInt32();
                _ = rawInput.GetProperty("requested");
                _ = row.GetProperty("expected").GetProperty("status").GetInt32();
                _ = row.GetProperty("expected").GetProperty("remaining").GetInt32();
                var input = rawInput.Deserialize<Booking>(KhudhaAi.Json);
                var expected = row.GetProperty("expected").Deserialize<BookingResult>(KhudhaAi.Json);
                if (string.IsNullOrWhiteSpace(name) || name.Length > 100 || input is null || expected is null || input.Available is < 0 or > 100)
                    throw new JsonException();
                var pass = Expected(input) == expected;
                rows.Add(new(name,pass,pass?"التوقع يطابق عقد الخدمة.":"التوقع الذي كتبته لا يطابق عقد الخدمة. راجع هذه الحالة قبل اعتماد الاختبار.",1));
                cases.Add((input,expected));
            }
            // Execute the submitted test cases against independent defect variants on the server.
            foreach (var (mutant,label) in new[] {("auth","الصلاحية"),("zero","العدد صفر"),("string","نوع العدد"),("duplicate","الحجز المكرر"),("boundary","الحد الأقصى"),("capacity","تجاوز السعة"),("remaining","تحديث المقاعد")})
            {
                bool caught = cases.Any(c => Expected(c.Input) == c.Expected && Expected(c.Input,mutant) != c.Expected);
                rows.Add(new("تغطية: "+label,caught,caught?"اختباراتك تكشف هذا النوع من الخلل.":"أضف حالة تكشف خللًا متعلقًا بـ "+label+"، مع توقع صحيح.",2));
            }
            return rows.ToArray();
        }
        catch (Exception error) when (error is JsonException or InvalidOperationException or KeyNotFoundException or FormatException or OverflowException)
        { return [new("صيغة الاختبارات",false,"استخدم مصفوفة JSON: لكل حالة name وinput وexpected وبنفس أنواع الحقول الموضحة.",1)]; }
    }
    internal static StructuredTaskReview? Evaluate(string slug,int step,TaskContent task,string submission)
    {
        if (slug!="web-development" || step is < 1 or > 3 || task.Title!=Titles[step-1]) return null;
        string code="";
        try {
            var line=submission.Split('\n').SingleOrDefault(x=>x.StartsWith("تقرير البرمجيات · ",StringComparison.Ordinal));
            if(line is not null) { using var doc=JsonDocument.Parse(line["تقرير البرمجيات · ".Length..]); code=doc.RootElement.GetProperty("code").GetString()??""; }
        } catch(Exception e) when(e is JsonException or InvalidOperationException or KeyNotFoundException) { }
        var run=Run(step,code);
        var results=Enumerable.Range(1,2).Select(group=> {
            var checks=run.Cases.Where(c=>c.Group==group).ToArray();var pass=checks.Length>0&&checks.All(c=>c.Passed);
            return new CriterionResult(group,task.Criteria[group-1],pass?"met":"needs-improvement",
                checks.Where(c=>c.Passed).Select(c=>c.Name).ToArray(), pass?"نجحت اختبارات هذا المعيار على الخادم.":string.Join("\n",checks.Where(c=>!c.Passed).Select(c=>c.Name+": "+c.Feedback).DefaultIfEmpty("أكمل التنفيذ ثم أعد تشغيل الاختبارات.")));
        }).ToArray();
        return new(results);
    }
}
