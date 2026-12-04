using System.Globalization;
using System.Text.RegularExpressions;

internal sealed record StructuredTaskReview(CriterionResult[] Results, int? ReasoningCriterion = null, string? Reasoning = null)
{
    internal bool NeedsReasoning => ReasoningCriterion.HasValue &&
        !string.IsNullOrWhiteSpace(Reasoning) && Results.All(result => result.Status == "met");

    internal ReviewContent Finish(TaskContent task, ReviewContent? reasoning = null)
    {
        var results = Results.Concat(reasoning?.CriteriaResults ?? []).ToList();
        if (ReasoningCriterion is int number && reasoning is null)
        {
            var hasReasoning = !string.IsNullOrWhiteSpace(Reasoning);
            results.Add(new CriterionResult(number, task.Criteria[number - 1],
                hasReasoning ? "pending" : "missing", hasReasoning ? [Reasoning!] : [],
                hasReasoning ? "أصلح نتيجة الحساب أو الاختيار قبل مراجعة التبرير."
                    : "أضف تبريرك في الحقل المخصص في الاستوديو."));
        }
        return new ReviewContent([], [], reasoning?.Hint ?? "",
            results.All(result => result.Status == "met"), results.OrderBy(result => result.Number).ToArray());
    }
}

internal static class KhudhaStructuredChecks
{
    private static bool ValidVisitCleanup(string removed, string text)
    {
        if (removed == "3" && text == "حُذفت النسخة المكررة للصف 3 مع إبقاء سجل واحد") return true;
        try {
            using var doc = System.Text.Json.JsonDocument.Parse(text);
            if (doc.RootElement.GetProperty("removed").GetString() != removed) return false;
            string[][] rows = [["1","A12","9:00"],["2","A15","10:00"],["3","A12","9:00"],["4","A21","11:00"]];
            var expected = System.Text.Json.JsonSerializer.SerializeToElement(rows.Where(r => r[0] != removed));
            return System.Text.Json.JsonElement.DeepEquals(expected, doc.RootElement.GetProperty("remaining"));
        } catch (Exception e) when (e is System.Text.Json.JsonException or InvalidOperationException or KeyNotFoundException) { return false; }
    }

    internal static StructuredTaskReview? Evaluate(string slug, int number, TaskContent task, string submission)
    {
        if (KhudhaSoftwareConcepts.Evaluate(slug, number, task, submission) is { } concepts) return concepts;
        if (KhudhaSoftwareLab.Evaluate(slug, number, task, submission) is { } software) return software;
        if (KhudhaRoomChecks.Evaluate(slug, number, task, submission) is { } roomReview) return roomReview;
        if (KhudhaGraphicChecks.Evaluate(slug, number, task, submission) is { } graphic) return graphic;
        if (KhudhaArchitectureChecks.Evaluate(slug, number, task, submission) is { } architecture) return architecture;
        if (slug is not ("operations" or "data-analysis" or "web-development" or "arch" or "interiors") || task.Criteria.Length != 2) return null;
        var fields = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var line in submission.Split('\n'))
        {
            var split = line.IndexOf(" · ", StringComparison.Ordinal);
            if (split > 0) fields.TryAdd(line[..split].Trim(), line[(split + 3)..].Trim());
        }
        string Get(string key) => fields.GetValueOrDefault(key) ?? "";
        CriterionResult Check(int criterion, bool pass, string evidence, string feedback) =>
            new(criterion, task.Criteria[criterion - 1], pass ? "met" : evidence.Length == 0 ? "missing" : "needs-improvement",
                evidence.Length == 0 ? [] : [evidence], feedback);
        bool Numeric(string value, int expected) => decimal.TryParse(value, NumberStyles.AllowDecimalPoint,
            CultureInfo.InvariantCulture, out var parsed) && parsed == expected;
        Dictionary<string, int> Series(string value)
        {
            var values = new Dictionary<string, int>(StringComparer.Ordinal);
            foreach (Match match in Regex.Matches(value, @"(9:00|10:00|11:00)\s*=\s*(\d{1,3})"))
                values[match.Groups[1].Value] = int.Parse(match.Groups[2].Value, CultureInfo.InvariantCulture);
            return values;
        }

        switch (slug, number, task.Title)
        {
            case ("arch", 1, "أي غرفة تريد أن تعيش فيها؟"):
                var room = Get("الغرفة");
                var reason = Get("سبب اختياري");
                var windowRoom = room == "غرفة بنافذة كبيرة";
                var closedRoom = room == "غرفة بجدار مغلق";
                var validReason = windowRoom && (reason is "نور القراءة" or "رؤية الخارج")
                    || closedRoom && reason == "الخصوصية";
                return new([
                    Check(1, windowRoom || closedRoom, room,
                        windowRoom || closedRoom ? "اخترت إحدى الغرفتين المعروضتين." : "اختر إحدى الغرفتين المعروضتين."),
                    Check(2, validReason, reason,
                        validReason ? "السبب يتوافق مع خصائص الغرفة المختارة."
                            : closedRoom ? "الغرفة ذات الجدار المغلق لا تسمح بضوء النهار أو رؤية الخارج؛ اختر سبب الخصوصية أو بدّل إلى الغرفة ذات النافذة."
                            : windowRoom ? "اربط السبب بالنافذة: اختر نور القراءة أو رؤية الخارج."
                            : "اختر غرفة أولًا، ثم سببًا يطابق ما يظهر فيها.")
                ]);
            case ("interiors", 1, "اقرأ ضوء الغرفة"):
                var selectedRoom = Get("الغرفة");
                var comfortReason = Get("سبب الراحة");
                var hasWindow = selectedRoom == "غرفة بنافذة كبيرة";
                var hasClosedWall = selectedRoom == "غرفة بجدار مغلق";
                var reasonMatches = (hasWindow && (comfortReason is "ضوء النهار" or "توزيع الأثاث"))
                    || (hasClosedWall && (comfortReason is "خصوصية الجدار" or "توزيع الأثاث"));
                return new([
                    Check(1, hasWindow || hasClosedWall, selectedRoom,
                        hasWindow || hasClosedWall ? "اخترت إحدى الغرفتين المعروضتين." : "اختر إحدى الغرفتين المعروضتين."),
                    Check(2, reasonMatches, comfortReason,
                        reasonMatches ? "العنصر الذي اخترته ظاهر ومتوافق مع خصائص الغرفة."
                            : hasClosedWall ? "لا يصل ضوء النهار عبر الجدار المغلق؛ اختر خصوصية الجدار أو توزيع الأثاث."
                            : hasWindow ? "اربط السبب بما يظهر في الغرفة: ضوء النهار أو توزيع الأثاث."
                            : "اختر غرفة أولًا، ثم سببًا يطابق ما يظهر فيها.")
                ]);
            case ("operations", 1, "حدد محطة الاختناق"):
                var station = Get("المحطة");
                return new([
                    Check(1, station is "التحضير" or "التسليم" or "الطلب", station, "اختر محطة من المحطات الثلاث."),
                    Check(2, station == "التحضير", station.Length == 0 ? "" : $"اخترت {station}. التحضير يعالج 12 طلبًا في الساعة.",
                        station == "التحضير" ? "اخترت المحطة الأقل سعة." : "قارن سعة التحضير بسعة المحطتين الأخريين.")
                ]);
            case ("operations", 2, "رتب وردية التجهيز"):
                var order = Get("خطوات الطلب");
                string[] expected = ["تأكيد الأصناف", "طباعة ملصق الطلب", "مطابقة العبوة بالملصق", "تسليم الطلب"];
                var steps = order.Split('←', StringSplitOptions.TrimEntries);
                var validOrder = steps.Length == expected.Length && steps.ToHashSet().SetEquals(expected);
                return new([
                    Check(1, validOrder, order, validOrder ? "الخطوات الأربع موجودة." : "استخدم الخطوات الأربع مرة واحدة."),
                    Check(2, steps.SequenceEqual(expected), order, steps.SequenceEqual(expected)
                        ? "التأكيد يسبق الطباعة، والمطابقة تسبق التسليم."
                        : "راجع موضع الطباعة والمطابقة قبل التسليم.")
                ]);
            case ("operations", 3, "خطط لساعة الذروة"):
                var allocation = Get("موظفو المحطات");
                var match = Regex.Match(allocation, @"^الطلب\s+([0-4])\s*،\s*التحضير\s+([0-4])\s*،\s*التسليم\s+([0-4])$");
                if (!match.Success)
                    return new([Check(1, false, allocation, "أرسل عدد الموظفين لكل محطة بين 0 و4.")], 2,
                        Get("ما الذي ستراقبه أثناء الوردية؟"));
                var request = int.Parse(match.Groups[1].Value);
                var prep = int.Parse(match.Groups[2].Value);
                var delivery = int.Parse(match.Groups[3].Value);
                var capacities = new[] { request * 30, prep * 12, delivery * 24 };
                var bottleneck = capacities.Min();
                var names = new[] { "الطلب", "التحضير", "التسليم" };
                var limitingStations = string.Join("، ", names.Where((_, i) => capacities[i] == bottleneck));
                var total = request + prep + delivery;
                var passed = total == 4 && bottleneck >= 24;
                var feedback = total != 4 ? $"وزّعت {total} موظفين. أعد توزيع 4 موظفين."
                    : bottleneck == 0 ? $"توقفت الخدمة عند {limitingStations} لأن السعة صفر. خصص موظفًا لكل محطة أولًا."
                    : bottleneck < 24 ? $"محطة {limitingStations} تحد السعة إلى {bottleneck} طلبًا. ارفع سعتها إلى 24 على الأقل."
                    : $"تستوعب الوردية {bottleneck} طلبًا في الساعة.";
                return new([Check(1, passed, $"وزّعت {allocation}. السعة بالساعة: الطلب {capacities[0]}، التحضير {capacities[1]}، التسليم {capacities[2]}.", feedback)],
                    2, Get("ما الذي ستراقبه أثناء الوردية؟"));
            case ("data-analysis", 1, "اكتشف السجل المكرر"):
                var row = Get("الصف المكرر");
                var cleanup = Get("تنظيف التكرار");
                var selectedDuplicate = row is "1" or "3";
                var cleanedCorrectly = selectedDuplicate && ValidVisitCleanup(row, cleanup);
                return new([
                    Check(1, selectedDuplicate, row, selectedDuplicate ? "اخترت إحدى النسختين المتطابقتين." : "الصف المحدد لا يحقق معيار السجل المكرر."),
                    Check(2, cleanedCorrectly, cleanup,
                        cleanedCorrectly ? "بقيت الزيارات المختلفة ونسخة واحدة من الزيارة المتكررة."
                            : "الجدول المنقح لا يحقق معيار التنظيف. راجع الصف الذي حذفته والزيارات المتبقية.")
                ]);
            case ("data-analysis", 2, "قارن ضغط الفترتين"):
                var morning = Get("الزوار في الساعة صباحًا");
                var evening = Get("الزوار في الساعة مساءً");
                var period = Get("الفترة الأعلى ضغطًا");
                var morningCorrect = Numeric(morning, 20);
                var eveningCorrect = Numeric(evening, 24);
                return new([
                    Check(1, morningCorrect && eveningCorrect,
                        morning.Length + evening.Length == 0 ? "" : $"الصباح {morning}، المساء {evening}.",
                        morningCorrect && eveningCorrect ? "حساب المعدلين صحيح." :
                        $"راجع المعدل الذي حسبته لـ {(morningCorrect ? "المساء" : eveningCorrect ? "الصباح" : "الفترتين")}."),
                    Check(2, period == "المساء", period, period == "المساء" ? "اختيارك يتفق مع المقارنة بين المعدلين." : "الفترة المختارة لا تتفق مع المقارنة بين المعدلين.")
                ]);
            case ("data-analysis", 3, "ابنِ لوحة لقرار التوظيف"):
                var chart = Get("نوع الرسم");
                var start = Get("بداية الوردية");
                var series = Series(Get("الزيارات حسب الساعة"));
                var expectedHours = new[] { "9:00", "10:00", "11:00" };
                var completeSeries = expectedHours.All(series.ContainsKey) && series.Count == expectedHours.Length;
                var maximum = completeSeries ? series.Values.Max() : -1;
                var peakHours = completeSeries ? expectedHours.Where(hour => series[hour] == maximum).ToArray() : Array.Empty<string>();
                var recommendation = Get("توصيتي والدليل العددي");
                var recommendationEvidence = peakHours.Any(hour => recommendation.Contains(hour, StringComparison.Ordinal))
                    && recommendation.Contains(maximum.ToString(CultureInfo.InvariantCulture), StringComparison.Ordinal);
                return new([
                    Check(1, (chart is "أعمدة" or "خط زمني") && completeSeries,
                        $"الرسم {chart}؛ بيانات الساعات: {Get("الزيارات حسب الساعة")}",
                        completeSeries && (chart is "أعمدة" or "خط زمني") ? "الرسم يعرض قيم الساعات الثلاث التي أدخلتها." : "أكمل قيم الساعات الثلاث واختر الأعمدة أو الخط الزمني."),
                    Check(2, completeSeries && peakHours.Contains(start, StringComparer.Ordinal) && recommendationEvidence,
                        recommendation,
                        !completeSeries ? "أكمل البيانات أولًا لتحديد الساعة الأعلى." :
                            "وقت الوردية أو الدليل العددي في التوصية لا يتفق مع القيم التي أدخلتها.")
                ]);
            case ("web-development", 3, "ابنِ تذكيرًا قابلًا للاختبار"):
                var title = Get("اسم الموعد");
                var timeText = Get("وقت الموعد");
                var leadText = Get("المهلة بالدقائق");
                var rule = Get("شرط تشغيل التنبيه");
                var tests = Get("اختبارات المنطق");
                var sendTime = Get("وقت التنبيه");
                var validTime = TimeOnly.TryParseExact(timeText, "H:mm", CultureInfo.InvariantCulture,
                    DateTimeStyles.None, out var dueTime) || TimeOnly.TryParseExact(timeText, "HH:mm", CultureInfo.InvariantCulture,
                    DateTimeStyles.None, out dueTime);
                var validLead = int.TryParse(leadText, NumberStyles.None, CultureInfo.InvariantCulture, out var lead)
                    && lead is 5 or 10 or 30;
                var expectedSend = validTime && validLead ? dueTime.AddMinutes(-lead).ToString("HH:mm", CultureInfo.InvariantCulture) : "";
                var actualSend = sendTime.Split('·', StringSplitOptions.TrimEntries).LastOrDefault() ?? "";
                return new([
                    Check(1, title.Length > 0 && validTime && validLead && actualSend == expectedSend,
                        $"الموعد {title}، وقته {timeText}، المهلة {leadText}، وقت الإرسال {actualSend}.",
                        title.Length > 0 && validTime && validLead && actualSend == expectedSend
                            ? "وقت الإرسال يسبق الموعد بالمهلة المختارة." : "راجع اسم الموعد ووقت الإرسال المحسوب من المهلة."),
                    Check(2, rule == "بعد حفظ الموعد فقط" && tests.Contains("موعد عادي", StringComparison.Ordinal)
                            && tests.Contains("قبل منتصف الليل", StringComparison.Ordinal),
                        $"الشرط: {rule}؛ الاختبارات: {tests}.",
                        rule == "بعد حفظ الموعد فقط" && tests.Contains("موعد عادي", StringComparison.Ordinal)
                            && tests.Contains("قبل منتصف الليل", StringComparison.Ordinal)
                            ? "اختبرت الموعد العادي وحالة اليوم السابق، ومنعت الإرسال قبل الحفظ."
                            : "اختر الإرسال بعد الحفظ، ثم شغّل الاختبارين العادي وقبل منتصف الليل.")
                ]);
            default: return null;
        }
    }
}
