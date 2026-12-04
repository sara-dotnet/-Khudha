using System.Text.Json;
internal static class KhudhaConceptSelfTests
{
    internal static void Run(KhudhaCatalog catalog,Action<bool,string> check)
    {
        var tasks=catalog.FindExperience("web-development")!.Templates;
        bool Pass(int n,object data)=>KhudhaStructuredChecks.Evaluate("web-development",n,tasks[n-1].Content,"تقرير مفاهيم البرمجيات · "+JsonSerializer.Serialize(data,KhudhaAi.Json))!.Finish(tasks[n-1].Content).Completed;
        var choices=new Dictionary<string,string>{{"seats","function"},{"confirm","function"},{"duplicate","function"},{"speed","quality"},{"mobile","quality"},{"vague","clarify"}};
        check(Pass(1,new{version=3,choices}),"software concepts: requirements classification passes without any code");
        choices["vague"]="function";check(!Pass(1,new{version=3,choices}),"software concepts: vague requirement is not silently accepted");
        foreach(var policy in new[]{"existing","independent"})foreach(var count in new[]{"new","every"}){
            var tests=new{normal=policy+"|"+count,retry=policy+"|"+count};
            check(Pass(2,new{version=3,policy,count,tests})==(policy=="existing"&&count=="new"),"software concepts: replay verifies distinct students and seat accounting");
        }
        check(!Pass(2,new{version=3,policy="existing",count="new",tests=new{normal="independent|new",retry="independent|new"}}),"software concepts: stale trial signatures are rejected");
        var cases=new[]{new{seats=1,auth=true,repeat=false,result="accepted",remaining=0},new{seats=0,auth=true,repeat=false,result="refused",remaining=0},new{seats=1,auth=true,repeat=true,result="existing",remaining=1},new{seats=1,auth=false,repeat=false,result="refused",remaining=1}};
        check(Pass(3,new{version=3,cases}),"software concepts: a complete manual test plan passes");
        check(!Pass(3,new{version=3,cases=new[]{cases[0],cases[0],cases[0],cases[0]}}),"software concepts: repeated happy-path cases do not cover risks");
        check(!Pass(3,new{version=3,cases=cases.Select((c,i)=>i==2?new{c.seats,c.auth,c.repeat,result="accepted",remaining=0}:c).ToArray()}),"software concepts: wrong retry expectation is rejected");
        check(!Pass(2,new{version=3,passed=true}),"software concepts: browser success flags cannot bypass review");
    }
}
