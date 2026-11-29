using System.Text.RegularExpressions;

// A deterministic judge for the first introductory CS task: no AI can guess
// whether a route reached the target. No arbitrary learner code is executed.
internal static partial class KhudhaRobot
{
    private static readonly string[] Rows =
    {
        "###......",
        "#...#####",
        "##.....##",
        "#.###.###",
        "#.....#.#",
        "##.######",
        "S..######"
    };
    // Directions are absolute on the map: no rotation or previous heading to remember.
    private static readonly Dictionary<string, (int Dx, int Dy)> Directions = new()
    {
        ["فوق"] = (0, -1),
        ["تحت"] = (0, 1),
        ["يمين"] = (1, 0),
        ["يسار"] = (-1, 0)
    };

    public static bool AppliesTo(string field, int number, TaskContent content) =>
        field == "cs-foundations" && number == 1 && content.Title.Contains("روبوت", StringComparison.Ordinal);

    [GeneratedRegex(@"^(?:تحرك\s+)?(فوق|تحت|يمين|يسار)\s+([0-9]{1,2})$")]
    private static partial Regex MoveCommand();

    private static string NormalizeDigits(string value)
    {
        var chars = value.ToCharArray();
        for (int i = 0; i < chars.Length; i++)
        {
            if (chars[i] is >= '٠' and <= '٩') chars[i] = (char)('0' + (chars[i] - '٠'));
            else if (chars[i] is >= '۰' and <= '۹') chars[i] = (char)('0' + (chars[i] - '۰'));
        }
        return new string(chars);
    }

    private static ReviewContent NotYet(string message, string hint, bool moved = false) =>
        new(moved ? new[] { "كتبت تعليمات قابلة للتنفيذ، وهذه بداية جيدة." } : Array.Empty<string>(),
            new[] { message }, hint, false);

    public static ReviewContent Review(string submission)
    {
        // Preserve blank lines so server feedback matches the numbered code editor.
        var lines = NormalizeDigits(submission).Replace("\r", "").Split('\n');
        if (lines.Length > 50)
            return NotYet("الخوارزمية تتجاوز 50 سطرًا.", "اختصر الأوامر وراجع الحاجة لكل حركة.");
        int x = 0, y = 6, steps = 0, commands = 0;
        for (int i = 0; i < lines.Length; i++)
        {
            var line = lines[i].Trim();
            if (line.Length == 0 || line is "ابدأ" or "انتهى") continue;
            var match = MoveCommand().Match(line);
            if (!match.Success || !int.TryParse(match.Groups[2].Value, out int count) || count is < 1 or > 9)
                return NotYet($"السطر {i + 1} لا يحتوي تعليمة مفهومة.",
                    "اكتب مثلًا: فوق 2 أو يمين 3. ويمكن كتابة تحرك فوق 2 أيضًا. أمر واحد في كل سطر، والعدد من 1 إلى 9.", commands > 0);
            var (dx, dy) = Directions[match.Groups[1].Value];
            commands++;
            for (int step = 1; step <= count; step++)
            {
                if (steps >= 60)
                    return NotYet("تجاوزت الخوارزمية حد 60 خطوة حركة.",
                        "اختصر عدد الحركات وراجع مسارك.", true);
                int nx = x + dx, ny = y + dy;
                if (nx < 0 || nx >= 9 || ny < 0 || ny >= Rows.Length || Rows[ny][nx] == '#')
                {
                    var target = nx < 0 || nx >= 9 || ny < 0 || ny >= Rows.Length
                        ? "خارج حدود الخريطة" : $"الصف {ny + 1}، العمود {nx + 1}";
                    return NotYet($"السطر {i + 1}، الحركة {step}: الروبوت عند الصف {y + 1}، العمود {x + 1} وحاول الانتقال إلى {target}.",
                        "ابحث عن السطر المميز في المحرر وقارن موضع الروبوت بأرقام صفوف الخريطة وأعمدتها.", true);
                }
                x = nx; y = ny; steps++;
            }
        }
        if (commands == 0)
            return NotYet("لم تُكتب تعليمات حركة بعد.", "ابدأ باختيار أول ممر مفتوح على الخريطة، ثم اكتب تعليمة حركة.");
        if (x != 8 || y != 0)
            return NotYet($"نفذ الروبوت التعليمات ولكنه لم يصل إلى محطة التسليم. آخر موضع: الصف {y + 1}، العمود {x + 1}.",
                "راجع آخر موقع وصل إليه على الخريطة، ثم عدّل تعليمات الحركة والمسافات.", true);
        return new ReviewContent(
            new[] { "كتبت تعليمات حركة واضحة بترتيب قابل للتنفيذ دون اصطدام.",
                    $"وصل الروبوت إلى محطة التسليم بعد {steps} خطوة حركة." },
            Array.Empty<string>(),
            "أحسنت! نفّذ الحاسب خوارزميتك ووصل إلى الهدف. لاحظ أثر ترتيب التعليمات والمسافات في النتيجة.",
            true);
    }
}
