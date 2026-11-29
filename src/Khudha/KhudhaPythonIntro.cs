using System.Text.RegularExpressions;

// The user's Python runs in the browser's isolated Pyodide Worker, not on the server.
// The review checks the learning objective, rather than a literal greeting sentence.
internal static class KhudhaPythonIntro
{
    public static bool AppliesTo(string field, int number) =>
        field == "cs-foundations" && number == 3;

    private static readonly Regex AssignString = new(
        """(?m)(?:^|;)[ \t]*(?<variable>[\p{L}_][\p{L}\p{N}_]*)[ \t]*=[ \t]*(?<quote>["'])(?<value>[^"'\r\n]{1,80})\k<quote>[ \t]*(?:#.*)?$""",
        RegexOptions.CultureInvariant);
    private static readonly Regex PrintCall = new(
        """(?m)(?:^|;)[ \t]*print[ \t]*\((?<args>(?s:.*?))\)""",
        RegexOptions.CultureInvariant);

    private static ReviewContent TryAgain(string problem) => new(
        Array.Empty<string>(), new[] { problem },
        "يمكنك تشغيل أي كود Python في المحرر. لإكمال المهمة، عرّفي متغيرًا باسم تختارينه ثم اظهريه باستخدام print. لا يُشترط نص الترحيب نفسه.", false);

    public static ReviewContent Review(string source)
    {
        if (source.Length > 10000 || string.IsNullOrWhiteSpace(source))
            return TryAgain("اكتبي برنامجًا قصيرًا يحتوي على متغير وتعليمة طباعة.");

        var calls = PrintCall.Matches(source).Cast<Match>()
            .Select(match => match.Groups["args"].Value).ToArray();
        if (calls.Length == 0)
            return TryAgain("أضيفي تعليمة print بحروف صغيرة لعرض الناتج. تنبيه: Print بحرف كبير ليس print في لغة Python.");

        var assignments = AssignString.Matches(source).Cast<Match>()
            .Select(match => new
            {
                Variable = match.Groups["variable"].Value,
                Value = match.Groups["value"].Value.Trim()
            }).Where(item => item.Value.Length > 0).ToArray();
        if (assignments.Length == 0)
            return TryAgain("المطلوب في هذه المهمة تجربة متغير يحتفظ باسم، مثل name = \"سارة\" أو student = \"ليلى\".");

        var usable = assignments.Where(item => !IsPlaceholder(item.Value)).ToArray();
        if (usable.Length == 0)
            return TryAgain("غيّري قيمة «اسمك هنا» إلى اسم حقيقي أو مستعار تختارينه.");

        var referenced = usable.FirstOrDefault(item => calls.Any(args =>
            Regex.IsMatch(args, $@"(?<![\p{{L}}\p{{N}}_]){Regex.Escape(item.Variable)}(?![\p{{L}}\p{{N}}_])")));
        if (referenced is null)
            return TryAgain("شغّلي برنامجًا يعرض قيمة المتغير باستخدام print؛ مثل print(name) أو print(\"أهلًا\", name) أو print(f\"أهلًا {name}\").");

        return new ReviewContent(
            new[]
            {
                $"أنشأتِ المتغير {referenced.Variable} ووضعتِ فيه قيمة اخترتِها.",
                "استخدمتِ print لعرض قيمة المتغير. يمكنك تغيير الرسالة أو كتابة أوامر Python أخرى بحرية."
            },
            Array.Empty<string>(),
            "أحسنتِ! جرّبتِ تعريف متغير وعرض قيمته. ليس مطلوبًا نسخ جملة الترحيب حرفيًا.", true);
    }

    private static bool IsPlaceholder(string name)
    {
        var normalized = name.Trim().ToLowerInvariant();
        return normalized is "اسمك هنا" or "اكتب اسمك هنا" or "اسمك" or "your name" or "student";
    }
}
