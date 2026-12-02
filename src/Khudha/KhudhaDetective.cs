using System.Text.Json;
using System.Text;
using System.Globalization;

// A fixed, simulated defensive investigation. The learner never visits a link
// and the review cannot be influenced by text masquerading as instructions.
internal static class KhudhaDetective
{
    private static readonly HashSet<string> EvidenceIds = new(StringComparer.Ordinal)
    {
        "sender", "domain", "secret", "urgency", "style", "timing"
    };

    public static bool AppliesTo(string field, int number) =>
        field == "cs-foundations" && number == 2;

    private static ReviewContent NotYet(string message, string hint) =>
        new(Array.Empty<string>(), new[] { message }, hint, false);

    private static string Normalize(string value)
    {
        var result = new StringBuilder(value.Length);
        foreach (var ch in value.Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(ch) == UnicodeCategory.NonSpacingMark) continue;
            result.Append(ch switch { 'أ' or 'إ' or 'آ' => 'ا', 'ى' => 'ي', 'ة' => 'ه', _ => ch });
        }
        return result.ToString().Normalize(NormalizationForm.FormC).ToLowerInvariant();
    }

    private static bool ReasonUsesEvidence(IEnumerable<string> evidence, string reason)
    {
        var text = Normalize(reason);
        var anchors = new Dictionary<string, string[]>(StringComparer.Ordinal)
        {
            ["sender"] = ["support", "grant-helpdesk", "عنوان المرسل", "البريد", "المرسل", "نطاق المرسل"],
            ["domain"] = ["award-login", "grant-helpdesk", "نطاق الرابط", "عنوان البوابه", "الرابط", "النطاق"],
            ["secret"] = ["كلمه المرور", "رمز التحقق", "بيانات الدخول", "كلمه", "رمز"],
            ["urgency"] = ["20 دقيقه", "مهله", "استعجال", "الغاء الطلب", "يلغى", "ايقاف الطلب"]
        };
        return evidence.Where(anchors.ContainsKey).Any(id =>
            anchors[id].Any(anchor => text.Contains(Normalize(anchor), StringComparison.Ordinal)));
    }

    public static ReviewContent Review(string submission)
    {
        JsonDocument doc;
        try { doc = JsonDocument.Parse(submission); }
        catch (JsonException) { return NotYet("تقرير التحقيق غير مكتمل أو غير قابل للقراءة.",
            "استخدم نموذج التحقيق الظاهر في المهمة: حدد الأدلة ثم القرار ثم سبب اختيارك."); }
        using (doc)
        {
            var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object ||
                !root.TryGetProperty("kind", out var kind) || kind.ValueKind != JsonValueKind.String ||
                kind.GetString() != "khudha-detective-v1" ||
                !root.TryGetProperty("evidence", out var list) || list.ValueKind != JsonValueKind.Array ||
                !root.TryGetProperty("action", out var actionValue) || actionValue.ValueKind != JsonValueKind.String ||
                !root.TryGetProperty("reason", out var reasonValue) || reasonValue.ValueKind != JsonValueKind.String)
                return NotYet("أكمل نموذج التحقيق المعروض، ثم أرسل تقريرك.",
                    "اختر الأدلة التي لاحظتها، والتصرف المناسب، وفسر قرارك بجملة أو جملتين.");

            var evidence = new HashSet<string>(StringComparer.Ordinal);
            foreach (var item in list.EnumerateArray())
            {
                if (item.ValueKind != JsonValueKind.String ||
                    item.GetString() is not string id || !EvidenceIds.Contains(id))
                    return NotYet("تقرير الأدلة يحتوي قيمة غير معروفة.", "استخدم الخيارات الظاهرة في لوحة الأدلة.");
                evidence.Add(id);
            }
            var action = actionValue.GetString() ?? "";
            var reason = (reasonValue.GetString() ?? "").Trim();
            var strengths = new List<string>();
            var improvements = new List<string>();
            if (evidence.Contains("sender")) strengths.Add("لاحظت الفرق بين اسم الجهة وعنوان البريد الحقيقي للمرسل.");
            else improvements.Add("افحص عنوان البريد الحقيقي: هل يتبع الجهة التي تدعي الرسالة أنها تمثلها؟");
            if (evidence.Contains("domain")) strengths.Add("انتبهت إلى أن نطاق رابط التحقق يختلف عن عنوان البوابة المعروفة.");
            else improvements.Add("اقرأ نطاق الرابط المكتوب في الرسالة وقارنه بعنوان البوابة الرسمي في ملف البلاغ.");
            if (evidence.Contains("secret")) strengths.Add("رصدت طلب كلمة المرور ورمز التحقق، وهي بيانات حساسة لا تُسلّم عبر رابط رسالة مشبوهة.");
            else improvements.Add("راجع ما تطلبه الرسالة منك إدخاله؛ هل يتضمن بيانات دخول أو رمز تحقق؟");
            if (evidence.Contains("urgency")) strengths.Add("لاحظت محاولة الاستعجال والضغط بمهلة قصيرة، وهي قرينة داعمة.");
            var reasonLinked = ReasonUsesEvidence(evidence, reason);
            if (!reasonLinked)
                improvements.Add("اربط تفسيرك بدليل اخترته، مثل اختلاف عنوان المرسل أو نطاق الرابط أو طلب كلمة المرور ورمز التحقق.");
            else strengths.Add("ربطت تفسيرك بدليل محدد من الرسالة.");
            if (action == "official") strengths.Add("اخترت التحقق عبر قناة رسمية مستقلة والإبلاغ عن الرسالة بدل فتح رابطها.");
            else improvements.Add("اختر إجراءً لا يفتح رابط الرسالة ولا يشارك كلمة المرور أو رمز التحقق؛ تحقق عبر عنوان رسمي تكتبه بنفسك.");
            if (reason.Length < 25)
                improvements.Add("اكتب تفسيرًا قصيرًا يذكر الدليل الذي اعتمدت عليه وسبب اختيار الإجراء.");
            var completed = improvements.Count == 0;
            return new ReviewContent(strengths.ToArray(), improvements.ToArray(),
                completed
                    ? "عمل ممتاز! ربطت الأدلة التقنية بتصرف آمن. التحقيق الرقمي يعتمد على التحقق من المصدر والروابط والطلبات قبل التفاعل معها."
                    : "ارجع إلى الرسالة وملف البلاغ وقارن التفاصيل واحدة واحدة؛ عدّل تقريرك ثم أعد مراجعته.",
                completed);
        }
    }
}
