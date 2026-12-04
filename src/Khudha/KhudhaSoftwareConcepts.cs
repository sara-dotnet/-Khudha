using System.Text.Json;

internal static class KhudhaSoftwareConcepts
{
    internal static readonly string[] Titles = ["فرّق بين متطلبات التطبيق", "تتبّع خلل تكرار الحجز", "جهّز خطة اختبار قبل الإطلاق"];
    internal static StructuredTaskReview? Evaluate(string slug, int step, TaskContent task, string submission)
    {
        if (slug != "web-development" || step is < 1 or > 3 || task.Title != Titles[step-1]) return null;
        CriterionResult Row(int n,bool pass,string evidence,string note) => new(n,task.Criteria[n-1],pass?"met":"needs-improvement",pass?[evidence]:[],note);
        try
        {
            var line=submission.Split('\n').SingleOrDefault(l=>l.StartsWith("تقرير مفاهيم البرمجيات · ",StringComparison.Ordinal));
            if(line is null)throw new JsonException();
            using var doc=JsonDocument.Parse(line["تقرير مفاهيم البرمجيات · ".Length..]);var root=doc.RootElement;
            if(root.GetProperty("version").GetInt32()!=3)throw new JsonException();
            if(step==1)
            {
                var choices=root.GetProperty("choices");string Get(string k)=>choices.TryGetProperty(k,out var x)&&x.ValueKind==JsonValueKind.String?x.GetString()!:"";
                var expected=new Dictionary<string,string>{{"seats","function"},{"confirm","function"},{"duplicate","function"},{"speed","quality"},{"mobile","quality"},{"vague","clarify"}};
                var complete=choices.ValueKind==JsonValueKind.Object&&choices.EnumerateObject().Count()==6&&expected.Keys.All(k=>new[]{"function","quality","clarify"}.Contains(Get(k)));
                var matched=complete&&expected.All(kv=>Get(kv.Key)==kv.Value);
                return new([Row(1,complete,"توزيع المتطلبات الستة",complete?"صنّفت المتطلبات كلها.":"وزّع كل بطاقة على إحدى الفئات."),Row(2,matched,"تمييز الوظائف والجودة والصياغة الغامضة",matched?"التصنيف يميز نوع المتطلب ووضوحه.":"بعض البطاقات لا تتفق مع تعريف الفئة التي اخترتها. راجع ماذا يصف المتطلب وهل يمكن التحقق منه.")]);
            }
            if(step==2)
            {
                var policy=root.GetProperty("policy").GetString();var count=root.GetProperty("count").GetString();
                var signature=policy+"|"+count;var tests=root.GetProperty("tests");
                var tested=tests.TryGetProperty("normal",out var normal)&&normal.GetString()==signature&&tests.TryGetProperty("retry",out var retry)&&retry.GetString()==signature;
                var valid=new[]{"existing","independent"}.Contains(policy)&&new[]{"new","every"}.Contains(count);
                // Replay the student's selected rules; never trust a client success flag.
                var ordinary=Replay(policy,count,false);var repeated=Replay(policy,count,true);
                return new([Row(1,valid&&tested&&ordinary=="2:2:0", "محاكاة طلبات مختلفة",valid&&tested&&ordinary=="2:2:0"?"حجز طالبان مقعدين دون تجاوز السعة.":"شغّل الحالتين بعد آخر تعديل، وتحقق من ثبات السعة في الطلبات المختلفة."),Row(2,valid&&tested&&repeated=="2:2:0", "محاكاة إعادة الطلب",valid&&tested&&repeated=="2:2:0"?"لم تنتج إعادة الطلب حجزًا إضافيًا أو خصمًا زائدًا.":"ما زالت إعادة الطلب تؤثر في الحجوزات أو المقاعد. قارن السجل قبل الإعادة وبعدها.")]);
            }
            var cases=root.GetProperty("cases");if(cases.ValueKind!=JsonValueKind.Array||cases.GetArrayLength() is <4 or >8)throw new JsonException();
            var caseIndex=0;var all=true;var covered=new HashSet<string>();var wrong=new List<string>();
            foreach(var c in cases.EnumerateArray())
            {
                caseIndex++;var seats=c.GetProperty("seats").GetInt32();var auth=c.GetProperty("auth").GetBoolean();var repeat=c.GetProperty("repeat").GetBoolean();var result=c.GetProperty("result").GetString();var remaining=c.GetProperty("remaining").GetInt32();
                if(seats is <0 or >2||remaining is <0 or >2||result is not ("accepted" or "existing" or "refused"))throw new JsonException();
                var wanted=!auth?"refused":repeat?"existing":seats==0?"refused":"accepted";
                var expected= wanted=="accepted"?seats-1:seats;var pass=result==wanted&&remaining==expected;all &= pass;
                if(!pass)wrong.Add("حالة "+caseIndex);
                if(pass){if(!auth)covered.Add("auth");else if(repeat)covered.Add("retry");else if(seats==0)covered.Add("full");else if(seats==1)covered.Add("last");}
            }
            return new([Row(1,all,"توقعات حالات الاختبار",all?"توقعاتك تتفق مع سلوك الحجز الموصوف.":"راجع النتيجة والمقاعد المتبقية في: "+string.Join("، ",wrong)),Row(2,covered.Count==4,"تغطية المخاطر الأساسية",covered.Count==4?"تغطي الخطة المقعد الأخير والامتلاء وإعادة الطلب وغياب التوثيق.":"الخطة لا تختبر كل المخاطر المطلوبة بعد. راجع تنوع الحالات بدل تكرار حالة النجاح.")]);
        }
        catch(Exception e)when(e is JsonException or InvalidOperationException or KeyNotFoundException or FormatException or OverflowException)
        {return new([Row(1,false,"","أكمل النشاط من لوحة المهمة."),Row(2,false,"","راجع مدخلاتك ثم أرسل المحاولة.")]);}
    }
    internal static string Replay(string? policy,string? count,bool retry)
    {
        var seats=2;var booked=new HashSet<string>();var requests=retry?new[]{"أحمد","أحمد","ليان"}:new[]{"أحمد","ليان","نور"};var records=0;
        foreach(var student in requests)
        {
            if(policy=="existing"&&booked.Contains(student)){if(count=="every"&&seats>0)seats--;continue;}
            if(seats<=0)continue;records++;booked.Add(student);seats--;
        }
        return booked.Count+":"+records+":"+seats;
    }
}
