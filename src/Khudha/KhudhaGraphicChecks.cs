using System.Text.Json;

internal static class KhudhaGraphicChecks
{
    internal static StructuredTaskReview? Evaluate(string slug, int number, TaskContent task, string submission)
    {
        string[] titles = ["شخّص ملصق العميل", "دافع عن قرار الشعار", "صمّم غلافًا يقنع العميل"];
        if (slug != "graphic" || number is < 1 or > 3 || task.Title != titles[number - 1] || task.Criteria.Length != 2) return null;
        var values = new Dictionary<string, string>(StringComparer.Ordinal);
        var duplicate = false;
        foreach (var line in submission.Split('\n'))
        {
            var at = line.IndexOf(" · ", StringComparison.Ordinal);
            if (at > 0 && !values.TryAdd(line[..at].Trim(), line[(at + 3)..].Trim())) duplicate = true;
        }
        string Get(string key) => values.GetValueOrDefault(key) ?? "";
        CriterionResult Check(int index, bool passed, string evidence, string feedback) => new(index, task.Criteria[index - 1],
            passed ? "met" : string.IsNullOrWhiteSpace(evidence) ? "missing" : "needs-improvement", string.IsNullOrWhiteSpace(evidence) ? [] : [evidence], feedback);
        var reasoningKey = number == 1 ? "ما المشكلة وما التعديل الذي تقترحه؟" : number == 2 ? "توصيتي والدليل والتنازل والتحسين" : "قراران بصريان ودليلهما من الاختبار";
        var reason = Get(reasoningKey);
        bool ready; string evidence, feedback;
        if (number == 1)
        {
            evidence = Get("العنصر الذي يحتاج إصلاحًا");
            ready = !duplicate && (evidence is "العنوان" or "الموعد" or "عبارة الدخول المجاني");
            feedback = ready ? "حددت العنصر الذي تتناوله ملاحظتك؛ صحة التحليل تُراجع مع شرحك." : "اختر العنصر الذي تتحدث عنه حتى يمكن ربط الشرح به.";
        }
        else if (number == 2)
        {
            evidence = Get("نتيجة اختبار الشعار"); ready = false;
            try
            {
                using var doc = JsonDocument.Parse(evidence); var value = doc.RootElement;
                ready = !duplicate && value.ValueKind == JsonValueKind.Object
                    && value.TryGetProperty("selected", out var selected) && selected.ValueKind == JsonValueKind.String && (selected.GetString() is "wordmark" or "symbol")
                    && value.TryGetProperty("small", out var small) && small.ValueKind == JsonValueKind.True
                    && value.TryGetProperty("mono", out var mono) && mono.ValueKind == JsonValueKind.True;
            }
            catch (JsonException) { }
            feedback = ready ? "اخترت اتجاهًا بعد اختبار الحجم الصغير واللون الواحد؛ قبول التوصية يعتمد على تبريرها." : "اختبر الاتجاهين بالحجم الصغير وبلون واحد، ثم اختر اتجاهًا للكوب. الاختيار وحده لا يكمل المهمة.";
            if (ready) evidence = evidence.Contains("wordmark", StringComparison.Ordinal) ? "اتجاه الاسم؛ اختبار التصغير واللون الواحد." : "اتجاه الرمز؛ اختبار التصغير واللون الواحد.";
        }
        else
        {
            ready = !duplicate && CoverValid(Get("بيانات الغلاف"));
            evidence = string.IsNullOrWhiteSpace(Get("بيانات الغلاف")) ? "" : "بيانات عناصر الغلاف ونتائج اختباري النسخة المصغرة والرمادية.";
            feedback = ready ? "المعلومات المطلوبة موجودة والعنوان أكبر من النصوص الثانوية، وشُغّل الاختباران للنسخة الحالية. ستراجع الصورة والتبرير أيضًا."
                : "احتفظ بالعنوان والعبارة والمؤلفة والتاريخ، واجعل حجم العنوان أكبر من النصوص الثانوية. شغّل الاختبارين بعد آخر تعديل، ثم أعد الإرسال.";
        }
        var first = Check(1, ready, evidence, feedback);
        // Completeness is structural; the model judges meaning in the selected element's context.
        // Do not veto valid pronouns or equivalent wording with a keyword whitelist.
        if (string.IsNullOrWhiteSpace(reason)) return new([first, Check(2, false, "", "لم تضف شرحًا بعد. اكتب ملاحظتك ودليلها وما تريد تغييره.")]);
        if (reason.Length > 600) return new([first, Check(2, false, reason[..Math.Min(reason.Length,100)], "اختصر شرحك إلى 600 حرف أو أقل مع إبقاء الملاحظة والتعديل.")]);
        return new([first], 2, reason);
    }

    internal static string? Hint(string title) => title == "شخّص ملصق العميل"
        ? "قارن ما يجذب عينك أولًا بما يحتاج الزائر إلى معرفته. اختر عنصرًا تتحدث عنه، ثم اسأل: ما الشيء الظاهر فيه الذي يساعد الفهم أو يصعّبه؟ وكيف يمكن تغييره؟"
        : null;

    internal static string GradingContext(string title) => title == "شخّص ملصق العميل" ? """
        PRIVATE GRADER CONTEXT — do not reproduce this reference as a learner-facing solution.
        This fixed practice poster contains: a prominent purple 'دخول مجاني' headline at 42px;
        'معرض الزهور' at 30px dark text; a normal description; the date '18 ديسمبر 2026 · 5 مساءً'
        at 17px in light gray #b8b2bf on white below the description; and the school-library location.
        The task is open critique: any selected region may be discussed, but observations must match
        these visible facts and the suggested change must address the stated problem.
        Resolve omitted subjects and pronouns from the learner's selected region. If they selected
        الموعد, 'حجمه صغير، لونه ضعيف، مكانه تحت، أكبره وأجعله غامقًا' clearly refers to that region.
        Do not require them to repeat 'الموعد' or formal terms like 'التباين' in the explanation.
        Treat that contextual reference as legitimate evidence, not as a missing answer.
        Accept a valid explanation and fix. Reject unsupported claims, contradictions and empty praise.
        When rejecting, identify the actual incorrect claim or missing component, explain why briefly,
        then offer one guiding question. Do not just repeat the criterion or name another correct option.
        """ : "";

    internal static bool CoverValid(string json)
    {
        try
        {
            using var doc = JsonDocument.Parse(json); var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object || !root.TryGetProperty("thumbnail", out var thumbnail) || thumbnail.ValueKind != JsonValueKind.True
                || !root.TryGetProperty("grayscale", out var grayscale) || grayscale.ValueKind != JsonValueKind.True
                || !root.TryGetProperty("layout", out var layout) || layout.ValueKind != JsonValueKind.Array || layout.GetArrayLength() != 6) return false;
            var parts = layout.EnumerateArray().ToArray();
            foreach (var p in parts)
            {
                if (p.ValueKind != JsonValueKind.Object || !Number(p, "x", 0, 440, out _) || !Number(p, "y", 0, 580, out _) || !Number(p, "size", 1, 300, out _)) return false;
            }
            foreach (var (i, expected) in new[] { (1,"أسرار الحديقة"), (2,"حكايات من عالم النبات"), (4,"نور سالم"), (5,"الطبعة الأولى 2026") })
                if (!parts[i].TryGetProperty("name", out var name) || name.ValueKind != JsonValueKind.String || name.GetString() != expected) return false;
            Number(parts[1], "size", 1, 300, out var title);
            return new[] { 2, 4, 5 }.All(i => Number(parts[i], "size", 1, 300, out var size) && title > size);
        }
        catch (JsonException) { return false; }
    }
    private static bool Number(JsonElement part, string key, double min, double max, out double number)
    {
        number = 0;
        return part.TryGetProperty(key, out var value) && value.ValueKind == JsonValueKind.Number && value.TryGetDouble(out number) && double.IsFinite(number) && number >= min && number <= max;
    }
}
