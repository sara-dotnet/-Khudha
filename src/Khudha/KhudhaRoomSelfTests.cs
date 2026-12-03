using System.Text.Json.Nodes;
internal static class KhudhaRoomSelfTests
{
    internal static void Run(KhudhaCatalog catalog)
    {
        const string Valid = """[{"name": "سرير", "x": 85, "y": 115, "size": 90, "rotation": 0}, {"name": "مكتب", "x": 290, "y": 70, "size": 45, "rotation": 0}, {"name": "خزانة", "x": 350, "y": 245, "size": 55, "rotation": 180}, {"name": "باب", "x": 420, "y": 155, "size": 80, "rotation": 0, "wall": "east"}, {"name": "نافذة", "x": 290, "y": 10, "size": 40, "rotation": 0, "wall": "north"}]""";
        const string Alternative = """[{"name": "سرير", "x": 120, "y": 65, "size": 90, "rotation": 90}, {"name": "مكتب", "x": 320, "y": 65, "size": 45, "rotation": 0}, {"name": "خزانة", "x": 90, "y": 245, "size": 55, "rotation": 180}, {"name": "باب", "x": 420, "y": 215, "size": 80, "rotation": 0, "wall": "east"}, {"name": "نافذة", "x": 320, "y": 10, "size": 40, "rotation": 0, "wall": "north"}]""";
        void Check(bool pass,string name){if(!pass)throw new InvalidOperationException("FAIL: "+name);Console.WriteLine("PASS: "+name);}
        string Alter(int index,string key,object value){var a=JsonNode.Parse(Valid)!.AsArray();a[index]![key]=JsonValue.Create(value);return a.ToJsonString();}
        var audit=KhudhaRoomChecks.Inspect(Valid);
        Check(audit.Valid,"valid room with rotated wardrobe and functional circulation");
        Check(KhudhaRoomChecks.Inspect(Alternative).Valid,"different layout with rotated bed also accepted");
        Check(!KhudhaRoomChecks.Inspect(Alter(0,"size",20)).Valid,"altered sizes cannot bypass fixed furniture geometry");
        Check(!KhudhaRoomChecks.Inspect(Alter(0,"size",120)).Valid,"enlarged furniture requires refreshing the old editor");
        Check(!KhudhaRoomChecks.Inspect(Alter(0,"x",430)).Valid,"furniture outside the room is rejected");
        Check(!KhudhaRoomChecks.Inspect(Alter(2,"rotation",0)).Valid,"wardrobe facing the wall is rejected");
        var facingWall=KhudhaRoomChecks.Inspect(Alter(2,"rotation",0));
        Check(facingWall.Errors.Count(e=>e.Contains("الخزانة"))==1,"wardrobe facing a wall produces one clear cause without a duplicate route error");
        Check(!KhudhaRoomChecks.Inspect(Alter(3,"size",32)).Valid,"door too narrow for the exercise is rejected");
        var crossing=JsonNode.Parse(Valid)!.AsArray();crossing[4]!["x"]=420;crossing[4]!["y"]=115;crossing[4]!["wall"]="east";
        Check(KhudhaRoomChecks.Inspect(crossing.ToJsonString()).Errors.Any(e=>e.Contains("فتحتا الباب")),"door and window cannot occupy the same wall opening");
        var far=JsonNode.Parse(Valid)!.AsArray();far[4]!["x"]=65;far[4]!["y"]=290;far[4]!["wall"]="south";
        Check(!KhudhaRoomChecks.Inspect(far.ToJsonString()).Valid,"desk far from window is rejected");
        var blocked=JsonNode.Parse(Valid)!.AsArray();blocked[2]!["x"]=390;blocked[2]!["y"]=125;blocked[2]!["rotation"]=0;
        Check(KhudhaRoomChecks.Inspect(blocked.ToJsonString()).Errors.Any(e=>e.Contains("يصطدم")),"door swing obstruction is identified");
        foreach(var slug in new[]{"arch","interiors"})
        {
            var task=catalog.FindExperience(slug)!.Templates.Single(t=>t.Difficulty==3).Content;
            string Submission(string doorSide,string doorReason,string windowSide,string windowReason)=>"بيانات الغرفة · "+Valid+"\nجهة الباب · "+doorSide+"\nسبب اختيار موضع الباب · "+doorReason+"\nجهة النافذة · "+windowSide+"\nسبب اختيار موضع النافذة · "+windowReason;
            StructuredTaskReview Review(string text)=>KhudhaStructuredChecks.Evaluate(slug,3,task,text)!;
            var missing=Review(Submission("الجدار الشرقي","","الجدار الشمالي",""));
            Check(!missing.Finish(task).Completed&&missing.Results[1].Feedback.Contains("غير مكتوب"),slug+": both reasons are mandatory");
            Check(missing.Results[0].Evidence.Length==0,slug+": internal geometry report does not repeat the learner feedback");
            var mismatch=Review(Submission("الجدار الغربي","لتسهيل الوصول للمكتب.","الجدار الجنوبي","للتهوية وإضاءة المكتب."));
            Check(!mismatch.Finish(task).Completed&&mismatch.Results[1].Feedback.Contains("رسمك يظهره"),slug+": stated wall must match actual geometry");
            Check(!Review(Submission("الجدار الشرقي","يمين","الجدار الشمالي","فوق")).Finish(task).Completed,slug+": locations alone are not reasons");
            var reasoned=Review(Submission("الجدار الشرقي","يتيح الوصول للمكتب والسرير من دون اصطدام بالأثاث.","الجدار الشمالي","حتى يكون المكتب قريبًا من الضوء مع بقاء الخزانة بعيدة عن الفتحة."));
            Check(reasoned.NeedsReasoning&&!reasoned.Finish(task).Completed,slug+": geometry alone never completes the task; image and reasons still require review");
        }
    }
}
