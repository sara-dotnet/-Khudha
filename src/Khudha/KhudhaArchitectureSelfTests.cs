internal static class KhudhaArchitectureSelfTests
{
    internal static void Run(KhudhaCatalog catalog)
    {
        var site = catalog.FindExperience("arch")!.Templates.Single(t => t.Difficulty == 1).Content;
        var zoning = catalog.FindExperience("arch")!.Templates.Single(t => t.Difficulty == 2).Content;
        void Check(bool condition, string label)
        {
            if (!condition) throw new InvalidOperationException("FAIL: " + label);
            Console.WriteLine("PASS: " + label);
        }
        string[] edges = ["الحديقة الشمالية", "ممر المشاة الشرقي", "خدمة السيارات الجنوبية", "الشارع الغربي المزدحم"];
        foreach (var entrance in edges)
            foreach (var reading in edges)
            {
                var input = $"قرارات الموقع · المدخل={entrance}؛ القراءة={reading}";
                var review = KhudhaStructuredChecks.Evaluate("arch", 1, site, input)!.Finish(site);
                Check(review.Completed == (entrance == edges[1] && reading == edges[0]),
                    "site entrance and reading facade: " + entrance + " / " + reading);
            }
        Check(!KhudhaStructuredChecks.Evaluate("arch", 1, site, "كلام خارج الموضوع")!.Finish(site).Completed,
            "unrelated architecture text cannot pass");
        Check(!KhudhaStructuredChecks.Evaluate("arch", 1, site,
            "قرارات الموقع · المدخل=ممر المشاة الشرقي؛ القراءة=الحديقة الشمالية\nقرارات الموقع · المدخل=الحديقة الشمالية؛ القراءة=الحديقة الشمالية")!.Finish(site).Completed,
            "contradictory duplicate fields cannot pass");
        string[] slots = ["الجناح الشمالي الغربي", "الجناح الشمالي الشرقي", "الجناح الجنوبي الغربي", "بجوار المدخل"];
        var accepted = 0;
        foreach (var reading in slots)
            foreach (var reception in slots)
                foreach (var activities in slots)
                    foreach (var services in slots)
                    {
                        var positions = new[] { reading, reception, activities, services };
                        var complete = positions.Distinct().Count() == 4;
                        var expected = complete && (reception == slots[3] || reception == slots[1]) && (reading == slots[0] || reading == slots[1]) && (activities == slots[2] || activities == slots[3]);
                        var input = $"توزيع المكتبة · قاعة القراءة={reading}؛ الاستقبال={reception}؛ قاعة الأنشطة={activities}؛ الخدمات={services}";
                        var review = KhudhaStructuredChecks.Evaluate("arch", 2, zoning, input)!.Finish(zoning);
                        if (review.Completed != expected) throw new InvalidOperationException("FAIL: architecture zoning combination " + input);
                        if (review.Completed) accepted++;
                    }
        Check(accepted == 4, "all 256 zoning combinations checked; four valid alternatives accepted");
        foreach (var (number,title) in new[] {(1,KhudhaArchitectureChecks.SiteTitle),(2,KhudhaArchitectureChecks.ZonesTitle)})
        {
            var hint=KhudhaArchitectureChecks.Hint(number,title,"أين أضع الخدمات؟")!;
            Check(!hint.Contains("الشمالي") && !hint.Contains("الشرقي") && !hint.Contains("الغربي") && !hint.Contains("الجنوبي"), "architecture hints explain reasoning without naming a destination");
        }
        Check(!KhudhaStructuredChecks.Evaluate("arch", 2, zoning,
            "توزيع المكتبة · قاعة القراءة=الجناح الشمالي الغربي؛ الاستقبال=بجوار المدخل؛ قاعة الأنشطة=الجناح الجنوبي الغربي")!.Finish(zoning).Completed,
            "missing services cannot pass the zoning review");
    }
}
