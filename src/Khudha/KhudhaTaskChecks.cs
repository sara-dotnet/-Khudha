internal static class KhudhaTaskChecks
{
    private sealed record AnswerKey(string[] Fields, string[][] Answers, string Hint);
    private static readonly Dictionary<(string, int, string), AnswerKey> Keys = new()
    {
        [("business-foundations", 1, "أي مشروع ينجح أكثر؟")] = new(["المشروع", "سبب اختياري"],
            [["كشك قهوة بجانب جامعة", "وجود زبائن قريبين"], ["محل ملابس في حي هادئ", "قلة المنافسين"], ["تطبيق توصيل في مدينة مزدحمة", "توفير وقت العميل"]],
            "اربط سببك بالمشروع: قرب الجامعة يجلب زبائن للكشك، والحي الهادئ قد يقلل المنافسة، والتوصيل يوفر وقت سكان المدينة المزدحمة."),
        [("graphic", 2, "أي شعار أفضل؟")] = new(["الشعار الأفضل للكوب", "السبب"], [["الشعار 1", "سهولة قراءة الاسم"], ["الشعار 1", "وضوح المسافة حول الاسم"]], "قارن قراءة الاسم والفراغ حوله عند تصغير الشعار."),
        [("arch", 1, "أي غرفة تريد أن تعيش فيها؟")] = new(["الغرفة", "سبب اختياري"], [["غرفة بنافذة كبيرة", "نور القراءة"], ["غرفة بنافذة كبيرة", "رؤية الخارج"], ["غرفة بجدار مغلق", "الخصوصية"]], "اختر سببًا يظهر في الغرفة نفسها. الجدار المغلق يحجب رؤية الخارج وضوء النافذة."),
        [("web-development", 1, "اختبر تنبيه الموعد")] = new(["وقت الإرسال"], [["8:50"]], "اطرح مدة التذكير من وقت الموعد."),
        [("web-development", 2, "رتب منطق التذكير")] = new(["مراحل التنفيذ"], [["التحقق من الوقت ← حفظ الموعد ← جدولة التنبيه ← إرسال التنبيه"]], "راجع تسلسل التحقق والحفظ والجدولة والإرسال."),
        [("data-analysis", 1, "اكتشف السجل المكرر")] = new(["الصف المكرر"], [["3"]], "قارن المعرّف والساعة مع الصفوف السابقة."),
        [("data-analysis", 2, "قارن ضغط الفترتين")] = new(["الزوار في الساعة صباحًا", "الزوار في الساعة مساءً", "الفترة الأعلى ضغطًا"], [["20", "24", "المساء"]], "اقسم عدد الزوار على ساعات كل فترة، ثم قارن الناتجين."),
        [("marketing", 1, "اقرأ رسالة الإعلان")] = new(["الجمهور", "الرسالة", "علامة النجاح"], [["محبو الطبيعة", "زر المنتزه", "زيادة زيارات المنتزه"]], "اربط صورة الإعلان بجمهوره ورسالته، ثم اختر مؤشرًا يقيس أثره."),
        [("operations", 1, "حدد محطة الاختناق")] = new(["المحطة"], [["التحضير"]], "قارن عدد الطلبات التي تعالجها كل محطة في الساعة."),
        [("operations", 2, "رتب وردية التجهيز")] = new(["خطوات الطلب"], [["تأكيد الأصناف ← طباعة ملصق الطلب ← مطابقة العبوة بالملصق ← تسليم الطلب"]], "تأكد من طباعة الملصق قبل المطابقة ومن المطابقة قبل التسليم."),
        [("identity", 1, "اختبر الشعار عند التصغير")] = new(["نسخة الختم", "دليل الوضوح"], [["النسخة 1", "بقاء الاسم مقروءًا"], ["النسخة 1", "قلة التفاصيل"]], "اختبر قراءة الاسم وعدد التفاصيل بحجم الختم."),
        [("ui-ux", 1, "قارن بين تجربتي طلب")] = new(["الشاشة الأسهل", "سبب الاختيار"], [["التطبيق 2", "وضوح زر التأكيد"], ["التطبيق 2", "ترتيب المعلومات"]], "قارن بروز زر التأكيد وسط الخيارات في الشاشتين."),
        [("interiors", 1, "اقرأ ضوء الغرفة")] = new(["الغرفة", "سبب الراحة"], [["غرفة بنافذة كبيرة", "ضوء النهار"]], "ابحث عن مصدر ضوء النهار المناسب للقراءة."),
        [("urban", 1, "اقرأ خريطة الحي")] = new(["موقع المعبر"], [["مقابل المدرسة"]], "ابحث عن معبر يربط المدرسة بالمحطة بأقصر التفاف."),
    };

    internal static ReviewContent? Review(string slug, int number, TaskContent task, string submission)
    {
        var values = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var line in submission.Split('\n'))
        {
            var separator = line.IndexOf(" · ", StringComparison.Ordinal);
            if (separator > 0)
                values.TryAdd(line[..separator].Trim(), line[(separator + 3)..].Trim());
        }
        if (Keys.TryGetValue((slug, number, task.Title), out var key))
        {
            var answers = key.Fields.Select(field => values.GetValueOrDefault(field));
            return key.Answers.Any(answer => answer.SequenceEqual(answers))
                ? new ReviewContent([], [], "إجابتك صحيحة.", true)
                : Reject("الاختيار لا يحقق معيار المهمة. راجع محاولتك، ويمكنك طلب تلميح عند الحاجة.");
        }

        return (slug, number, task.Title) switch
        {
            ("business-foundations", 2, "المقهى يخسر، ماذا تفعل؟") when
                !BusinessRationale(values.GetValueOrDefault("قراري"), values.GetValueOrDefault("لماذا اخترت الحل وما مخاطره؟")) =>
                Reject("التبرير لا يوضح أثر القرار ومخاطرته بما يكفي. راجع تفسير اختيارك."),
            ("identity", 2, "اضبط مساحة الشعار") =>
                int.TryParse(values.GetValueOrDefault("الهامش بالملم"), out var margin) && margin is >= 8 and <= 16
                    ? new ReviewContent([], [], "الهامش مناسب للطباعة.", true)
                    : Reject("اترك هامشًا بين 8 و16 ملم."),
            ("arch", 2, "رتب غرفتك") => ReviewRoom(values.GetValueOrDefault("توزيع الأثاث")),
            ("interiors", 2, "أضف مكتبًا إلى غرفة صغيرة") when
                !InteriorRationale(values.GetValueOrDefault("الحل"), values.GetValueOrDefault("كيف يحافظ حلك على الممر؟")) =>
                Reject("التبرير لا يوضح أثر الحل المختار في استخدام الغرفة والحركة داخلها."),
            ("ui-ux", 2, "رتب شاشة الدفع") => ReviewPaymentOrder(values.GetValueOrDefault("عناصر الشاشة")),
            ("urban", 2, "قارن مسارين للمشي") when
                !UrbanTradeoff(values.GetValueOrDefault("المسار"), values.GetValueOrDefault("ما الذي كسبته وماذا تنازلت عنه؟")) =>
                Reject("التبرير لا يوضح المكسب والتنازل المرتبطين بالمسار الذي اخترته."),
            ("urban", 3, "صمم ساحة انتظار للمشاة") when
                !PlazaLayout(values.GetValueOrDefault("توزيع عناصر الساحة")) =>
                Reject("أعد توزيع المقعد والمظلة واللوحة خارج الصف 2، واترك محور الدخول إلى المحطة مفتوحًا."),
            ("data-analysis", 3, "ابنِ لوحة لقرار التوظيف") when values.GetValueOrDefault("بداية الوردية") != "10:00" =>
                Reject("ابدأ الوردية في ساعة الذروة بحسب أعداد الزيارات."),
            ("operations", 3, "خطط لساعة الذروة") when
                values.GetValueOrDefault("موظفو المحطات") != "الطلب 1، التحضير 2، التسليم 1" =>
                Reject("وزّع الموظفين الأربعة بحيث تستطيع كل محطة معالجة 24 طلبًا على الأقل."),
            ("marketing", 2, "وزع ميزانية الحملة") when
                !HasCampaignBudget(values.GetValueOrDefault("ميزانية القنوات")) =>
                Reject("وزّع 500 ريال كاملة على القنوات الثلاث."),
            ("business-foundations", 3, "صمم مشروعك في 10 دقائق") when
                !decimal.TryParse(values.GetValueOrDefault("كم سعره بالريال؟"), System.Globalization.NumberStyles.AllowDecimalPoint,
                    System.Globalization.CultureInfo.InvariantCulture, out var price) || price < 4 =>
                Reject("ضع سعرًا يغطي تكلفة الوحدة البالغة 4 ريالات."),
            _ => null
        };
    }

    private static bool HasCampaignBudget(string? answer)
    {
        var match = System.Text.RegularExpressions.Regex.Match(answer ?? "",
            @"^إنستقرام ([0-9]{1,3})، تيك توك ([0-9]{1,3})، إعلانات Google ([0-9]{1,3})$");
        return match.Success && Enumerable.Range(1, 3).Sum(i => int.Parse(match.Groups[i].Value)) == 500;
    }

    private static bool ContainsAny(string? text, params string[] terms) =>
        !string.IsNullOrWhiteSpace(text) && terms.Any(term => text.Contains(term, StringComparison.OrdinalIgnoreCase));

    private static bool BusinessRationale(string? decision, string? text)
    {
        var (benefit, risk) = decision switch
        {
            "رفع السعر" => (new[] { "دخل", "ربح", "إيراد", "سعر", "قيمة الكوب" }, new[] { "زبون", "عميل", "طلب", "مبيعات", "يقل", "يترك", "ينخفض" }),
            "خفض المصاريف" => (new[] { "مصاريف", "تكلفة", "هدر", "يوفر", "تقل" }, new[] { "جودة", "خدمة", "وقت", "موظف", "يتأثر", "ينخفض" }),
            "تقديم عرض جديد" => (new[] { "زبون", "عميل", "مبيعات", "طلب", "يجذب", "يشتر" }, new[] { "ربح", "هامش", "تكلفة", "خصم", "يقل", "ينخفض" }),
            _ => (Array.Empty<string>(), Array.Empty<string>())
        };
        return ContainsAny(text, benefit) && ContainsAny(text, risk);
    }

    private static string BusinessHint(string? decision) => decision switch
    {
        "رفع السعر" => "اذكر أثر رفع السعر على الدخل، ثم مخاطرة احتمال انخفاض الطلب أو خسارة زبائن.",
        "خفض المصاريف" => "اذكر كيف يقلل القرار التكلفة، ثم مخاطرة قد تمس الجودة أو الخدمة.",
        "تقديم عرض جديد" => "اذكر كيف يجذب العرض زبائن أو طلبات، ثم مخاطرة الخصم على هامش الربح.",
        _ => "اختر حلًا للمقهى، ثم اشرح أثره ومخاطرة محتملة في سطر واحد."
    };

    private static bool InteriorRationale(string? solution, string? text) => solution switch
    {
        "مكتب جداري قابل للطي" => ContainsAny(text, "يطوى", "طي", "قابل للطي") && ContainsAny(text, "ممر", "مساحة", "كرسي", "الحركة"),
        "مكتب طويل بجوار النافذة" => ContainsAny(text, "ضوء", "نافذة", "النهار") && ContainsAny(text, "ممر", "حركة", "سحب الكرسي", "مساحة"),
        "مكتب تحت سرير مرتفع" => ContainsAny(text, "تحت", "أسفل", "رأسي", "سرير") && ContainsAny(text, "مساحة", "ممر", "سلم", "ارتفاع"),
        _ => false
    };

    private static string InteriorHint(string? solution) => solution switch
    {
        "مكتب جداري قابل للطي" => "اشرح كيف يطوى المكتب، وأين تترك مساحة للكرسي كي لا يسد الممر.",
        "مكتب طويل بجوار النافذة" => "اذكر فائدة ضوء النافذة، ثم وضح كيف يبقى الممر مفتوحًا عند سحب الكرسي.",
        "مكتب تحت سرير مرتفع" => "اشرح كيف يوفر التوزيع مساحة، واذكر فحص ارتفاع السرير أو مساحة السلم والممر.",
        _ => "اختر حلًا، ثم اربطه بمساحة الغرفة وحركة الشخص في الممر."
    };

    private static bool UrbanTradeoff(string? route, string? text) => route switch
    {
        "الشارع المباشر" => ContainsAny(text, "أقصر", "أسرع", "180", "مباشر", "مسافة أقل")
            && ContainsAny(text, "ظل أقل", "شمس", "حرارة", "20%", "أقل ظل"),
        "ممر الحديقة" => ContainsAny(text, "ظل", "80%", "أبرد", "راحة")
            && ContainsAny(text, "أطول", "240", "مسافة", "وقت أكثر"),
        _ => false
    };

    private static string UrbanHint(string? route) => route == "ممر الحديقة"
        ? "اذكر كسب الظل في ممر الحديقة، ثم تنازلك عن المسافة الإضافية (240 مترًا بدل 180)."
        : "اذكر كسب المسار المباشر الأقصر، ثم تنازلك عن الظل الأقل مقارنة بممر الحديقة.";

    private static ReviewContent ReviewPaymentOrder(string? answer)
    {
        var expectedItems = new[] { "عرض العروض", "حفظ للسلة", "تأكيد الدفع", "العودة للمتجر" };
        var steps = (answer ?? "").Split('←', StringSplitOptions.TrimEntries);
        var complete = steps.Length == expectedItems.Length && steps.ToHashSet(StringComparer.Ordinal).SetEquals(expectedItems);
        var primaryFirst = complete && steps[0] == "تأكيد الدفع";
        return primaryFirst
            ? new ReviewContent([], [], "وضعت الإجراء الأساسي أولًا وأبقيت الإجراءات الثانوية ظاهرة.", true)
            : Reject(!complete ? "رتّب الإجراءات الأربعة مرة واحدة، من دون حذف أو تكرار." : "ترتيب الإجراءات لا يخدم هدف الشاشة بعد. راجع الأولويات التي اخترتها.");
    }

    private static bool PlazaLayout(string? answer)
    {
        var match = System.Text.RegularExpressions.Regex.Match(answer ?? "",
            @"^مقعد ([أبجد][1-4])، مظلة ([أبجد][1-4])، لوحة إرشاد ([أبجد][1-4])$");
        if (!match.Success) return false;
        var cells = match.Groups.Cast<System.Text.RegularExpressions.Group>().Skip(1).Select(group => group.Value).ToArray();
        return cells.Distinct(StringComparer.Ordinal).Count() == 3 && cells.All(cell => !cell.EndsWith('2'));
    }

    private static ReviewContent ReviewRoom(string? answer)
    {
        var match = System.Text.RegularExpressions.Regex.Match(answer ?? "",
            @"^سرير ([أبجد][1-4])، مكتب ([أبجد][1-4])، خزانة ([أبجد][1-4])$");
        if (!match.Success)
            return Reject("وزّع السرير والمكتب والخزانة على المخطط.");
        var cells = match.Groups.Cast<System.Text.RegularExpressions.Group>().Skip(1).Select(group => group.Value).ToArray();
        return cells.Distinct().Count() == 3 && !cells.Contains("أ4") && cells[1].EndsWith('1')
            ? new ReviewContent([], [], "المكتب بجوار النافذة والمدخل مفتوح.", true)
            : Reject("ضع المكتب بمحاذاة النافذة في الصف الأول، واترك المدخل أ4 مفتوحًا، وخصص مكانًا منفصلًا لكل قطعة.");
    }

    private static ReviewContent Reject(string hint) => new([], [hint], "", false);
}
