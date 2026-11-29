using System.Text;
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

    // Arabic movement syntax is intentionally natural, not an exact two-pattern regex.
    // This parser mirrors robot-maze.js. No arbitrary learner text is executed.
    private static readonly Dictionary<string, string> DirectionWords = new();
    private static readonly Dictionary<string, int> NumberWords = new();
    private static readonly HashSet<string> SingularDistance = new(StringComparer.Ordinal)
        { "خطوه", "خانه", "مربع", "مره" };
    private static readonly HashSet<string> ForbiddenWords = new(StringComparer.Ordinal)
        { "لا", "ليس", "ليست", "بدون", "الا", "غير", "او", "اذا", "لو" };

    static KhudhaRobot()
    {
        AddDirections("يمين", "يمين", "اليمين", "لليمين", "باليمين", "بيمين", "يمينا", "اليمني", "اليميني");
        AddDirections("يسار", "يسار", "اليسار", "لليسار", "باليسار", "بيسار", "يسارا", "اليسري");
        AddDirections("فوق", "فوق", "الفوق", "لفوق", "للفوق", "فوقا", "اعلي", "الاعلي", "للاعلي", "لاعلي", "بالاعلي", "عليا", "العليا", "اصعد", "اطلع", "صعود", "صعودا");
        AddDirections("تحت", "تحت", "التحت", "لتحت", "للتحت", "اسفل", "الاسفل", "للاسفل", "لاسفل", "بالاسفل", "سفلي", "السفلي", "انزل", "نزول", "نزولا");
        AddNumbers(1, "واحد", "واحده", "احد", "احدي");
        AddNumbers(2, "اثنين", "اثنان", "اثنتين", "اثنتان", "ثنتين", "ثنتان", "اتنين", "ثنين");
        AddNumbers(3, "ثلاث", "ثلاثه", "تلات", "تلاته");
        AddNumbers(4, "اربع", "اربعه");
        AddNumbers(5, "خمس", "خمسه");
        AddNumbers(6, "ست", "سته");
        AddNumbers(7, "سبع", "سبعه");
        AddNumbers(8, "ثمان", "ثمانيه", "ثماني");
        AddNumbers(9, "تسع", "تسعه");
        AddNumbers(2, "خطوتين", "خطوتان", "خانتين", "خانتان", "مربعين", "مربعان", "مرتين");
    }
    private static void AddDirections(string direction, params string[] words)
    {
        foreach (var word in words) DirectionWords[word] = direction;
    }
    private static void AddNumbers(int number, params string[] words)
    {
        foreach (var word in words) NumberWords[word] = number;
    }

    [GeneratedRegex(@"[\p{L}\p{Nd}]+")]
    private static partial Regex WordTokens();
    [GeneratedRegex(@"^\s*\(?[0-9]{1,2}[).:\-]\s*")]
    private static partial Regex ListNumber();
    [GeneratedRegex(@"(?:\s+(?:ثم|بعدها|وبعدين|وبعد|و)\s+)|[،,؛;]+")]
    private static partial Regex SentenceBreaks();
    [GeneratedRegex(@"^[0-9]+$")]
    private static partial Regex NumericToken();

    private static string NormalizeArabic(string value)
    {
        var normalized = NormalizeDigits(value.Normalize(NormalizationForm.FormKC));
        var output = new StringBuilder(normalized.Length);
        foreach (char c in normalized)
        {
            if (c is >= '\u064B' and <= '\u065F' or '\u0670' or '\u0640') continue;
            output.Append(c switch
            {
                'أ' or 'إ' or 'آ' or 'ٱ' => 'ا',
                'ى' => 'ي',
                'ة' => 'ه',
                _ => char.ToLowerInvariant(c)
            });
        }
        return output.ToString();
    }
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

    private static int? DistanceFor(string word)
    {
        if (NumericToken().IsMatch(word))
            return int.TryParse(word, out var count) ? count : int.MaxValue;
        if (NumberWords.TryGetValue(word, out var direct)) return direct;
        if (word.Length > 1 && (word[0] is 'ب' or 'ل') &&
            NumberWords.TryGetValue(word[1..], out var prefixed)) return prefixed;
        return null;
    }
    private static (string? Direction, int Count, string? Error) ParseSentence(string text, int line)
    {
        var cleaned = ListNumber().Replace(text, "");
        var tokens = WordTokens().Matches(cleaned).Select(m => m.Value).ToArray();
        if (tokens.Length > 35 || tokens.Any(ForbiddenWords.Contains))
            return (null, 0, $"السطر {line}: التعليمة ملتبسة. اكتب اتجاهًا ومسافة واضحين.");
        var directions = new HashSet<string>(StringComparer.Ordinal);
        var distances = new HashSet<int>();
        bool implicitOneStep = false;
        foreach (var word in tokens)
        {
            if (DirectionWords.TryGetValue(word, out var direction) ||
                (word.Length > 1 && word[0] == 'و' &&
                 DirectionWords.TryGetValue(word[1..], out direction)))
                directions.Add(direction);
            var distance = DistanceFor(word);
            if (distance.HasValue) distances.Add(distance.Value);
            if (SingularDistance.Contains(word)) implicitOneStep = true;
        }
        if (distances.Count == 0 && implicitOneStep) distances.Add(1);
        if (directions.Count != 1 || distances.Count != 1)
            return (null, 0, $"السطر {line}: حدد اتجاهًا واحدًا وعدد خطوات واضحًا، مثل «اذهب إلى اليمين خطوتين» أو «فوق ثلاث خطوات».");
        int count = distances.Single();
        if (count is < 1 or > 9)
            return (null, 0, $"السطر {line}: عدد الخطوات يجب أن يكون من 1 إلى 9.");
        return (directions.Single(), count, null);
    }

    private static ReviewContent NotYet(string message, string hint, bool moved = false) =>
        new(moved ? new[] { "كتبت تعليمات قابلة للتنفيذ، وهذه بداية جيدة." } : Array.Empty<string>(),
            new[] { message }, hint, false);

    public static ReviewContent Review(string submission)
    {
        // Preserve original editor line numbers, including blank lines.
        var lines = NormalizeArabic(submission).Replace("\r", "").Split('\n');
        if (lines.Length > 50)
            return NotYet("الخوارزمية تتجاوز 50 سطرًا.", "اختصر الأوامر وراجع الحاجة لكل حركة.");
        int x = 0, y = 6, steps = 0, commands = 0;
        for (int i = 0; i < lines.Length; i++)
        {
            var line = lines[i].Trim();
            if (line.Length == 0 || line is "ابدا" or "انتهي" or "انتهى") continue;
            foreach (var sentence in SentenceBreaks().Split(line))
            {
                if (string.IsNullOrWhiteSpace(sentence)) continue;
                var (direction, count, error) = ParseSentence(sentence, i + 1);
                if (error is not null)
                    return NotYet(error,
                        "اكتب بطريقتك مثل «يمين 2»، «اذهب إلى الأعلى ثلاث خطوات» أو «خطوتين لليسار». ويمكنك تغيير الصياغة بين الأسطر.", commands > 0);
                commands++;
                if (commands > 50)
                    return NotYet("الخوارزمية تتجاوز 50 تعليمة حركة.", "اختصر عدد التعليمات.", true);
                var (dx, dy) = Directions[direction!];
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
