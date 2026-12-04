using System.Text.Json;
internal static class KhudhaGraphicSelfTests
{
    internal static void Run(KhudhaCatalog catalog)
    {
        TaskContent Task(int number) => catalog.FindExperience("graphic")!.Templates.Single(t=>t.Difficulty==number).Content;
        StructuredTaskReview Review(int number,string text) => KhudhaStructuredChecks.Evaluate("graphic",number,Task(number),text)!;
        void Check(bool value,string label){if(!value)throw new InvalidOperationException("FAIL: "+label);Console.WriteLine("PASS: "+label);}
        var audit = "العنصر الذي يحتاج إصلاحًا · الموعد\nما المشكلة وما التعديل الذي تقترحه؟ · الموعد صغير ولونه فاتح؛ أكبر حجم التاريخ وأستخدم لونًا داكنًا ليظهر بوضوح.";
        Check(Review(1,audit).NeedsReasoning,"poster diagnosis still requires semantic review of the proposed fix");
        Check(Review(1,audit.Replace(" · الموعد\n"," · العنوان\n")).NeedsReasoning,"valid target choices are checked semantically rather than being an answer key");
        var contextual="العنصر الذي يحتاج إصلاحًا · الموعد\nما المشكلة وما التعديل الذي تقترحه؟ · فقد وضوحه بسبب صغر حجمه وضعف تباينه. مشكلته انه لونه ضعيف ومكانه تحت فما ينتبه له القاري، التعديل انه يكون بلون غامق وبخط اكبر";
        var contextualReview=Review(1,contextual);
        Check(contextualReview.NeedsReasoning && contextualReview.Results.Length==1,
            "the reported contextual explanation is not rejected for omitting the selected element name");
        var semanticAccepted=new ReviewContent([],[],"",true,[new CriterionResult(2,Task(1).Criteria[1],"met",["شرح الملاحظة والتعديل"],"الشرح مرتبط بالعنصر المختار.")]);
        Check(contextualReview.Finish(Task(1),semanticAccepted).Completed,
            "a positive semantic review is retained without a keyword veto");
        Check(!Review(1,"العنصر الذي يحتاج إصلاحًا · الموعد\nما المشكلة وما التعديل الذي تقترحه؟ · ").Finish(Task(1)).Completed,
            "empty explanations still require completion");
        foreach(var selected in new[]{"wordmark","symbol"})
        {
            var choice=JsonSerializer.Serialize(new{selected,small=true,mono=true});
            var note="أوصي بهذا الاتجاه للكوب لأن الاسم مقروء عند التصغير والرمز واضح، لكن التفاصيل الصغيرة تحتاج تبسيطًا. سأزيد المسافة حول الاسم وأختبره بلون واحد.";
            Check(Review(2,"نتيجة اختبار الشعار · "+choice+"\nتوصيتي والدليل والتنازل والتحسين · "+note).NeedsReasoning,"both logo directions require justified evidence: "+selected);
            Check(!Review(2,"نتيجة اختبار الشعار · "+choice+"\nتوصيتي والدليل والتنازل والتحسين · جميل جدًا").Finish(Task(2)).Completed,"generic praise cannot pass logo review");
        }
        var parts=new[]{new{name="الصورة",x=220,y=308,size=252},new{name="أسرار الحديقة",x=220,y=84,size=44},new{name="حكايات من عالم النبات",x=220,y=139,size=21},new{name="زخرفة",x=356,y=435,size=43},new{name="نور سالم",x=220,y=484,size=23},new{name="الطبعة الأولى 2026",x=220,y=525,size=16}};
        Check(KhudhaGraphicChecks.CoverValid(JsonSerializer.Serialize(new{layout=parts,thumbnail=true,grayscale=true})),"valid cover layout and both proof modes");
        Check(!KhudhaGraphicChecks.CoverValid(JsonSerializer.Serialize(new{layout=parts,thumbnail=true,grayscale=false})),"missing grayscale test blocks cover acceptance");
        Check(!KhudhaGraphicChecks.CoverValid("{}")&&!KhudhaGraphicChecks.CoverValid("null"),"malformed cover reports are rejected");
        var wrong=parts.Select((p,i)=>new{p.name,p.x,p.y,size=i==1?12:p.size}).ToArray();
        Check(!KhudhaGraphicChecks.CoverValid(JsonSerializer.Serialize(new{layout=wrong,thumbnail=true,grayscale=true})),"title smaller than secondary text is rejected");
    }
}
