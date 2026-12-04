window.KhudhaSoftware = (() => {
  const titles = ['طوّر منطق حجز المقاعد','أصلح إلغاء الحجز','اكتب اختبارات تكشف العيوب'];
  const starters = [
`function createBooking(input) {
  // نفّذ عقد الدالة الموضح أعلاه.
  return { status: 0, remaining: input.available };
}`,
`function cancelBooking(input) {
  // هذه نسخة معيبة من بلاغ العميل. افحص سلوكها ثم أصلحها.
  const available = input.available + input.reservedSeats;
  if (input.cancelled) {
    return { status: 200, available, cancelled: true };
  }
  return { status: 200, available, cancelled: true };
}`,
`[
  {
    "name": "اكتب وصف الحالة",
    "input": { "authenticated": true, "available": 4, "requested": 1, "activeBooking": false },
    "expected": { "status": null, "remaining": null }
  }
]`
  ];
  const contract = [
    'input كائن يحتوي: authenticated (قيمة منطقية)، available (عدد المقاعد المتاحة)، requested (القيمة التي أدخلها الطالب)، activeBooking (هل لديه حجز نشط).',
    'أعد دائمًا كائنًا يحتوي status وremaining. لا تعدّل input. السعة الأصلية عدد صحيح غير سالب في هذه المحاكاة.',
    'إذا لم يكن الطالب مسجلًا، أعد 401 بصرف النظر عن بيانات الطلب. يجب أن يكون requested من نوع number وعددًا صحيحًا أكبر من 0؛ الطلب المخالف يعيد 400.',
    'الحجز النشط السابق أو عدم كفاية المقاعد يعيد 409. في كل طلب مرفوض يبقى remaining مساويًا للسعة الأصلية.',
    'الحجز الصحيح يعيد 201 وremaining بعد خصم المقاعد المطلوبة. يمكن حجز جميع المقاعد المتاحة، بما فيها المقعد الأخير.'
  ];
  const cancelContract = [
    'input يحتوي ownerId وactorId (معرفا صاحب الحجز والطالب الحالي)، available وreservedSeats (عددان صحيحان غير سالبين)، cancelled (قيمة منطقية).',
    'أعد كائنًا جديدًا بالحقول status وavailable وcancelled. لا تغيّر input.',
    'لا يملك طالب آخر صلاحية إلغاء الحجز: يعاد 403 دون تغيير الحالة أو المقاعد، حتى لو كان الحجز ملغى.',
    'محاولة صاحب الحجز إلغاء حجز ملغى تعيد 409، دون زيادة المقاعد مرة أخرى.',
    'إذا نجح الإلغاء، أعد 200 واجعل cancelled=true وأرجع reservedSeats إلى available.'
  ];
  function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
  function mount(host,step,taskId,onChange,locked,savedSubmission) {
    const key='khudha.software.v2.'+taskId;
    let code=starters[step-1],runCode=null,busy=false,controller,rendered=[];
    try {const old=JSON.parse(localStorage.getItem(key));if(typeof old?.code==='string')code=old.code;}catch{}
    if(savedSubmission){try{const line=savedSubmission.split('\n').find(x=>x.startsWith('تقرير البرمجيات · '));if(line)code=JSON.parse(line.slice('تقرير البرمجيات · '.length)).code;}catch{}}
    host.replaceChildren();host.hidden=false;host.className='card studio-lab software-lab';
    host.append(el('p','مشروع المسار: خدمة حجز ورش الجامعة','eyebrow'),el('h3',titles[step-1]));
    const specs=el('details');specs.open=true;specs.append(el('summary',step===2?'عقد إلغاء الحجز':'عقد خدمة الحجز'));
    const list=el('ul');(step===2?cancelContract:contract).forEach(s=>list.append(el('li',s)));specs.append(list);host.append(specs);
    if(step===3)host.append(el('p','اكتب من 6 إلى 16 حالة بصيغة JSON. لكل حالة name وinput وexpected. يشغّل المختبر حالاتك على خدمة مرجعية ونسخ تحتوي عيوبًا؛ النجاح يتطلب توقعات صحيحة واكتشاف جميع أنواع الخلل المعروضة بعد التشغيل.'));
    const guide=el('details');guide.append(el('summary','مرجع سريع للأداة'));
    guide.append(el('p',step===3?'null في القالب موضع يحتاج إلى استبدال، وليس نتيجة متوقعة. expected يحتوي status وremaining. كرر كائن الحالة داخل المصفوفة وغيّر المدخلات والتوقعات.':'تستخدم هذه المهمة JavaScript عاديًا: الدالة تستقبل input وتعيد كائنًا. Number.isInteger(value) يتحقق من كون القيمة عددًا صحيحًا. لا توجد مكتبات أو قواعد بيانات داخل المحاكاة.'));
    guide.append(el('p','أرقام status تمثل نتائج الخدمة: 200 نجاح، 201 إنشاء حجز، 400 طلب غير صالح، 401 غياب التوثيق، 403 عدم وجود صلاحية، 409 تعارض مع حالة الحجز.'));host.append(guide);
    const label=el('label',step===3?'حالات الاختبار JSON':'الكود JavaScript');label.htmlFor='software-code';
    const editor=el('textarea',code,'software-code');editor.id='software-code';editor.dir='ltr';editor.rows=15;editor.maxLength=12000;editor.spellcheck=false;editor.autocapitalize='off';editor.disabled=locked;host.append(label,editor);
    const actions=el('div',undefined,'software-actions'),run=el('button','شغّل الاختبارات','button primary'),download=el('button','تنزيل محاولتي','button secondary');run.type=download.type='button';run.disabled=locked;actions.append(run,download);host.append(actions);
    const status=el('p',locked?'هذه محاولتك المحفوظة.':'عدّل الكود، ثم شغّل الاختبارات.','software-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    const results=el('div',undefined,'software-results');host.append(status,results);
    function summary(){return 'تقرير البرمجيات · '+JSON.stringify({version:2,step,code:editor.value});}
    function changed(){runCode=null;rendered=[];results.replaceChildren();status.textContent='تغيّرت المحاولة. أعد تشغيل الاختبارات قبل المراجعة.';try{localStorage.setItem(key,JSON.stringify({code:editor.value}));}catch{}onChange(summary());}
    editor.addEventListener('input',changed);
    run.onclick=async()=>{
      if(busy||locked)return;const source=editor.value;
      if(!source.trim()){status.textContent='أكمل المحاولة أولًا.';return;}
      if(source.length>12000){status.textContent='حد المختبر 12000 حرف.';return;}
      busy=true;run.disabled=true;editor.disabled=true;status.textContent='جارٍ تشغيل المحاولة على الخادم…';results.replaceChildren();controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),15000);
      try {
        const response=await fetch('/api/software-lab/run',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Khudha-Request':'software-lab'},body:JSON.stringify({step,code:source}),signal:controller.signal});
        const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(response.status===429?'طلبات متقاربة. انتظر دقيقة ثم أعد التشغيل.':data.error||'تعذّر تشغيل المختبر الآن. أعد المحاولة.');
        if(!Array.isArray(data.cases))throw new Error('لم تصل نتائج قابلة للعرض. أعد التشغيل.');
        if(!editor.isConnected)return;
        runCode=source;rendered=data.cases;
        status.textContent=data.passed?'نجحت جميع الاختبارات. يمكنك الآن إرسال المحاولة للمراجعة.':'نجح '+rendered.filter(c=>c.passed).length+' من '+rendered.length+'. افتح الحالات التي تحتاج تعديلًا.';
        for(const test of rendered){const row=el('details',undefined,'software-case');row.dataset.passed=String(test.passed);row.open=!test.passed;row.append(el('summary',(test.passed?'ناجح: ':'يحتاج تعديلًا: ')+test.name),el('p',test.feedback));for(const [key,name] of [['input','المدخلات'],['expected','المتوقع'],['actual','الفعلي']])if(test[key]){row.append(el('strong',name),el('pre',test[key]));}results.append(row);}
        onChange(summary());
      }catch(error){runCode=null;if(editor.isConnected)status.textContent=error.name==='AbortError'?'انتهت مهلة المختبر. أعد التشغيل.':error instanceof TypeError?'تعذّر الاتصال بالموقع. محاولتك محفوظة.':error.message;}
      finally{clearTimeout(timeout);busy=false;run.disabled=locked;editor.disabled=locked;}
    };
    download.onclick=()=>{const a=document.createElement('a'),url=URL.createObjectURL(new Blob([editor.value],{type:'text/plain;charset=utf-8'}));a.href=url;a.download='booking-task-'+step+(step===3?'.json':'.js');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
    function valid(silent){const okay=!busy&&editor.value.trim()&&runCode===editor.value&&rendered.length>0;if(!okay&&!silent)status.textContent='شغّل الاختبارات بعد آخر تعديل، ثم راجع المحاولة. لا يلزم نجاحها كلها لطلب ملاحظات المراجعة.';return !!okay;}
    onChange(summary());
    return {summary,image:()=>undefined,validate:()=>valid(false),validateSilent:()=>valid(true),setLocked:v=>{locked=v;editor.disabled=v;run.disabled=v||busy;}};
  }
  return {titles,mount};
})();
