internal static class KhudhaSoftwareSelfTests
{
    internal static void Run(KhudhaCatalog catalog, Action<bool,string> check)
    {
        const string create = """
            function createBooking(i) {
              if (!i.authenticated) return {status:401,remaining:i.available};
              if (!Number.isInteger(i.requested)||i.requested<=0) return {status:400,remaining:i.available};
              if (i.activeBooking||i.requested>i.available) return {status:409,remaining:i.available};
              return {status:201,remaining:i.available-i.requested};
            }
            """;
        const string cancel = """
            function cancelBooking(i) {
              if(i.actorId!==i.ownerId) return {status:403,available:i.available,cancelled:i.cancelled};
              if(i.cancelled) return {status:409,available:i.available,cancelled:i.cancelled};
              return {status:200,available:i.available+i.reservedSeats,cancelled:true};
            }
            """;
        const string cases = """
            [
            {"name":"authentication","input":{"authenticated":false,"available":4,"requested":1,"activeBooking":false},"expected":{"status":401,"remaining":4}},
            {"name":"zero","input":{"authenticated":true,"available":4,"requested":0,"activeBooking":false},"expected":{"status":400,"remaining":4}},
            {"name":"string","input":{"authenticated":true,"available":4,"requested":"1","activeBooking":false},"expected":{"status":400,"remaining":4}},
            {"name":"duplicate","input":{"authenticated":true,"available":4,"requested":1,"activeBooking":true},"expected":{"status":409,"remaining":4}},
            {"name":"over","input":{"authenticated":true,"available":4,"requested":5,"activeBooking":false},"expected":{"status":409,"remaining":4}},
            {"name":"exact","input":{"authenticated":true,"available":4,"requested":4,"activeBooking":false},"expected":{"status":201,"remaining":0}}
            ]
            """;
        check(KhudhaSoftwareLab.Run(1,create).Passed,"software: valid booking logic passes all server tests");
        check(!KhudhaSoftwareLab.Run(1,create.Replace("i.requested>i.available","i.requested>=i.available")).Passed,"software: off-by-one at exact capacity is rejected");
        check(!KhudhaSoftwareLab.Run(1,create.Replace("i.activeBooking||","")).Passed,"software: duplicate booking cannot pass");
        check(!KhudhaSoftwareLab.Run(1,"function createBooking(i){i.available=0; return {status:201,remaining:0};}").Passed,"software: mutating input cannot pass");
        check(KhudhaSoftwareLab.Run(2,cancel).Passed,"software: valid cancellation preserves authorization and state");
        check(!KhudhaSoftwareLab.Run(2,cancel.Replace("i.actorId!==i.ownerId","false")).Passed,"software: ownership bypass is rejected");
        check(!KhudhaSoftwareLab.Run(2,cancel.Replace("if(i.cancelled)","if(false)")).Passed,"software: repeated seat refund is rejected");
        check(KhudhaSoftwareLab.Run(3,cases).Passed,"software: correct six-case suite detects all seven defect variants");
        check(!KhudhaSoftwareLab.Run(3,cases.Replace("\"requested\":0","\"requested\":-1")).Passed,"software: superficial negative case cannot replace zero-boundary coverage");
        check(!KhudhaSoftwareLab.Run(3,cases.Replace("\"status\":401","\"status\":201")).Passed,"software: wrong test oracle is rejected even when it detects a mutant");
        check(KhudhaSoftwareLab.Run(3,cases.Replace("\"requested\":5", "\"requested\":3000000000")).Passed,"software: valid large JavaScript integer is handled as capacity conflict, not invalid type");
        check(!KhudhaSoftwareLab.Run(3,"[]").Passed,"software: empty suite cannot pass");
        foreach(var source in new[]{"while(true){}", "function createBooking(i){return createBooking(i);}", "function createBooking(i){return importNamespace('System').Environment.MachineName;}", "function createBooking("})
            check(!KhudhaSoftwareLab.Run(1,source).Passed,"software: bounded runtime rejects unsafe or invalid execution");
        var task=new TaskContent(KhudhaSoftwareLab.Titles[0], ["Legacy code task"], "Code report", ["Validation", "Capacity"], "Hint");
        var report="تقرير البرمجيات · "+System.Text.Json.JsonSerializer.Serialize(new{code=create},KhudhaAi.Json);
        check(KhudhaStructuredChecks.Evaluate("web-development",1,task,report)!.Finish(task).Completed,"software: saved code is independently re-executed at review");
        check(!KhudhaStructuredChecks.Evaluate("web-development",1,task,"تقرير البرمجيات · {\"passed\":true}")!.Finish(task).Completed,"software: forged browser pass report cannot complete task");
        check(KhudhaSoftwareLab.Evaluate("computer-science",1,task,report) is null,"software: introductory computer-science tasks are unaffected");
    }
}
