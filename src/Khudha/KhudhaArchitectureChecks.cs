using System.Text.RegularExpressions;

internal static class KhudhaArchitectureChecks
{
    internal const string SiteTitle = "أين نضع مدخل المكتبة؟";
    internal const string ZonesTitle = "صمّم توزيع مكتبة الحي";
    internal static string? Hint(int number, string title, string question)
    {
        if (number == 1 && title == SiteTitle)
            return "تخيّل أنك تزور المكتبة سيرًا: هل تصل للمدخل من طريق للمشاة أم تمر وسط السيارات؟ ثم فكّر في قارئ يحتاج التركيز: ما مصدر الصوت قرب الجهة التي اخترتها؟ استخدم الخريطة للمقارنة.";
        if (number == 2 && title == ZonesTitle)
            return question.Contains("خدمات", StringComparison.Ordinal)
                ? "الخدمات مثل دورات المياه ومخزن الأدوات. يحتاج الناس إلى الوصول إليها بسهولة، لكنها لا تحتاج أفضل إطلالة أو أكثر مكان هدوءًا. قارن احتياجها باحتياج القراءة والأنشطة قبل اختيار مكانها."
                : "تتبّع رحلة الزائر من المدخل للاستقبال. بعدها قارن حاجات الغرف: القراءة تحتاج هدوءًا، والأنشطة قد تصدر صوتًا. اسأل نفسك: هل ساعد توزيعي الزائر، وهل أبعدت الصوت عن القارئ؟";
        return null;
    }
    internal static StructuredTaskReview? Evaluate(string slug, int number, TaskContent task, string submission)
    {
        if (slug != "arch" || task.Criteria.Length != 2) return null;
        if ((number != 1 || task.Title != SiteTitle) && (number != 2 || task.Title != ZonesTitle)) return null;
        var fields = new Dictionary<string, string>(StringComparer.Ordinal);
        var duplicate = false;
        foreach (var line in submission.Split('\n'))
        {
            var split = line.IndexOf(" · ", StringComparison.Ordinal);
            if (split > 0 && !fields.TryAdd(line[..split].Trim(), line[(split + 3)..].Trim())) duplicate = true;
        }
        CriterionResult Result(int index, bool pass, string evidence, string feedback) => new(index,
            (number == 1 ? new[] { "اختيار مدخل مناسب لوصول المشاة.", "اختيار جهة هادئة للقراءة." }
                : new[] { "ترتيب الغرف وتسهيل الوصول للاستقبال.", "مراعاة هدوء القراءة وصوت الأنشطة وحركة الزوار." })[index - 1], pass ? "met" : string.IsNullOrWhiteSpace(evidence) ? "missing" : "needs-improvement",
            string.IsNullOrWhiteSpace(evidence) ? [] : [evidence], feedback);
        if (number == 1)
        {
            var value = fields.GetValueOrDefault("قرارات الموقع") ?? "";
            var match = Regex.Match(value, @"^المدخل=(الحديقة الشمالية|ممر المشاة الشرقي|خدمة السيارات الجنوبية|الشارع الغربي المزدحم)؛ القراءة=(الحديقة الشمالية|ممر المشاة الشرقي|خدمة السيارات الجنوبية|الشارع الغربي المزدحم)$");
            var entrance = match.Success && !duplicate && match.Groups[1].Value == "ممر المشاة الشرقي";
            var reading = match.Success && !duplicate && match.Groups[2].Value == "الحديقة الشمالية";
            return new([
                Result(1, entrance, value, entrance ? "وصول الزائر مناسب: المدخل متصل بطريق المشاة."
                    : "وصول الزائر يحتاج تعديلًا. تتبّع طريق شخص يصل سيرًا، وابحث عن وصول لا يختلط بالسيارات."),
                Result(2, reading, value, reading ? "مكان القراءة مناسب لأن الضوضاء حوله أقل."
                    : "راجع هدوء مكان القراءة. قارن مصادر الصوت حول الجهات المختلفة، ثم عدّل اختيارك.")
            ]);
        }
        var allocation = fields.GetValueOrDefault("توزيع المكتبة") ?? "";
        string[] names = ["قاعة القراءة", "الاستقبال", "قاعة الأنشطة", "الخدمات"];
        string[] allowed = ["الجناح الشمالي الغربي", "الجناح الشمالي الشرقي", "الجناح الجنوبي الغربي", "بجوار المدخل"];
        var entries = allocation.Split('؛', StringSplitOptions.TrimEntries);
        var placement = new Dictionary<string, string>(StringComparer.Ordinal);
        var valid = !duplicate && entries.Length == 4;
        foreach (var entry in entries)
        {
            var pair = entry.Split('=', StringSplitOptions.TrimEntries);
            if (pair.Length == 2 && pair[1] == "الجناح الجنوبي الشرقي") pair[1] = "بجوار المدخل";
            if (pair.Length != 2 || !names.Contains(pair[0]) || !allowed.Contains(pair[1]) || !placement.TryAdd(pair[0], pair[1])) valid = false;
        }
        valid = valid && names.All(placement.ContainsKey) && placement.Values.Distinct().Count() == 4;
        var reception = valid && (placement.GetValueOrDefault("الاستقبال") is "بجوار المدخل" or "الجناح الشمالي الشرقي");
        var zoning = valid && (placement.GetValueOrDefault("قاعة القراءة") is "الجناح الشمالي الغربي" or "الجناح الشمالي الشرقي")
            && (placement.GetValueOrDefault("قاعة الأنشطة") is "الجناح الجنوبي الغربي" or "بجوار المدخل");
        var receptionEvidence = placement.GetValueOrDefault("الاستقبال") ?? "";
        if (receptionEvidence == "بجوار المدخل") receptionEvidence = "الجناح الجنوبي الشرقي";
        string Place(string room) => placement.GetValueOrDefault(room) == "بجوار المدخل" ? "الجناح الجنوبي الشرقي" : placement.GetValueOrDefault(room) ?? "";
        var zoneEvidence = valid ? "القراءة: " + Place("قاعة القراءة") + "؛ الأنشطة: " + Place("قاعة الأنشطة") : allocation;
        return new([
            Result(1, reception, valid ? "الاستقبال: " + receptionEvidence : allocation, !valid ? "ضع كل غرفة مرة واحدة في مكان مستقل."
                : reception ? "الاستقبال قريب من المدخل ويسهل الوصول إليه."
                : "الزائر يحتاج العثور على الاستقبال بسهولة. راجع المسافة التي يسيرها من المدخل إلى المكان الذي اخترته."),
            Result(2, zoning, zoneEvidence, zoning ? "القراءة بعيدة عن مصادر الصوت، ويمكن الوصول إلى الغرف من الممر."
                : "راجع قرب القراءة من مصادر الصوت. الأنشطة قد تسبب ضوضاء. أما الخدمات فتحتاج وصولًا سهلًا أكثر من حاجتها لإطلالة مميزة.")
        ]);
    }
}
