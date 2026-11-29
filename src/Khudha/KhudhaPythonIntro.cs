using System.Text.RegularExpressions;

// CS foundation task 3: a deliberately small Python teaching subset.
// The server NEVER executes submitted source code.
internal static class KhudhaPythonIntro
{
    public static bool AppliesTo(string field, int number) =>
        field == "cs-foundations" && number == 3;

    private static readonly Regex Assignment = new(
        """^name\s*=\s*(["'])([^"'\\\r\n]{1,40})\1$""",
        RegexOptions.CultureInvariant);
    private static readonly Regex Print = new(
        """^print\(\s*(["'])([^"'\\\r\n]*)\1\s*\+\s*name\s*\)$""",
        RegexOptions.CultureInvariant);

    private static ReviewContent TryAgain(string problem) =>
        new(Array.Empty<string>(), new[] { problem },
            "ابدأ من المثال الموجود في المحرر: name = \"سارة\" ثم print(\"مرحبًا يا \" + name). لا تحتاج أوامر أخرى.", false);

    public static ReviewContent Review(string source)
    {
        var lines = source.Replace("\r", "").Split('\n');
        if (lines.Length > 12 || source.Length > 1000)
            return TryAgain("اختصر البرنامج إلى 12 سطرًا و1000 حرف كحد أقصى.");
        string? name = null;
        string? prefix = null;
        var printFound = false;
        for (var i = 0; i < lines.Length; i++)
        {
            var line = lines[i].Trim();
            if (line.Length == 0 || line.StartsWith('#')) continue;
            var assignment = Assignment.Match(line);
            if (assignment.Success)
            {
                if (name is not null) return TryAgain($"السطر {i + 1}: يكفي تعيين الاسم مرة واحدة.");
                name = assignment.Groups[2].Value.Trim();
                if (string.IsNullOrWhiteSpace(name))
                    return TryAgain($"السطر {i + 1}: اكتبي اسمًا أو اسمًا مستعارًا داخل علامتي الاقتباس.");
                continue;
            }
            var statement = Print.Match(line);
            if (statement.Success)
            {
                if (name is null) return TryAgain($"السطر {i + 1}: عرّفي المتغير name قبل استخدامه.");
                if (printFound) return TryAgain($"السطر {i + 1}: يكفي أمر print واحد في هذه التجربة.");
                prefix = statement.Groups[2].Value;
                printFound = true;
                continue;
            }
            return TryAgain($"السطر {i + 1}: التعليمة غير مفهومة في هذا التدريب. استخدمي name = \"...\" ثم print(\"...\" + name).");
        }
        if (name is null) return TryAgain("أضيفي السطر الأول لتعريف المتغير name باسم من اختيارك.");
        if (!printFound) return TryAgain("أضيفي تعليمة print التي تعرض رسالة الترحيب مع المتغير name.");
        if (IsPlaceholder(name)) return TryAgain("استبدلي النص «اسمك هنا» باسم تختارينه أو اسم مستعار، ثم شغّلي البرنامج.");
        var output = (prefix ?? "") + name;
        if (!HasGreeting(output)) return TryAgain("اجعلي النص الذي تعرضه print رسالة ترحيب، مثل «مرحبًا يا » قبل الاسم.");
        return new ReviewContent(
            new[] { "عرّفتِ متغيرًا باسم تختارينه باستخدام صيغة Python صحيحة.",
                "استخدمتِ print مع المتغير name وظهر الترحيب بالاسم في المخرجات." },
            Array.Empty<string>(),
            $"أحسنتِ! الناتج: {output}. الآن جرّبتِ كيف يحتفظ البرنامج بقيمة في متغير ويعرضها عبر print.", true);
    }

    private static bool IsPlaceholder(string name)
    {
        var normalized = name.Trim().ToLowerInvariant();
        return normalized is "اسمك هنا" or "اكتب اسمك هنا" or "اسمك" or "your name" or "student";
    }

    private static bool HasGreeting(string output) =>
        output.Contains("مرحب", StringComparison.OrdinalIgnoreCase) ||
        output.Contains("أهل", StringComparison.OrdinalIgnoreCase) ||
        output.Contains("اهل", StringComparison.OrdinalIgnoreCase) ||
        output.Contains("سلام", StringComparison.OrdinalIgnoreCase) ||
        output.Contains("hello", StringComparison.OrdinalIgnoreCase);
}
