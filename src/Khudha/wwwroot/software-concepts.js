window.KhudhaSoftwareConcepts=(()=>{
 const titles=['فرّق بين متطلبات التطبيق','تتبّع خلل تكرار الحجز','جهّز خطة اختبار قبل الإطلاق'];
 const cards=[['seats','يعرض التطبيق المقاعد المتاحة لكل ورشة.'],['speed','تظهر صفحة الحجز خلال 3 ثوانٍ في ظروف الاستخدام المتفق عليها.'],['confirm','يخبر التطبيق الطالب بنتيجة طلب الحجز.'],['vague','تكون الواجهة رائعة وسريعة.'],['mobile','يمكن إتمام الحجز على شاشة جوال بعرض 360 بكسل دون تمرير أفقي.'],['duplicate','يمنع التطبيق حجز الطالب الورشة نفسها أكثر من مرة.']];
 const categories=[['function','وظيفة يؤديها التطبيق'],['quality','جودة يمكن قياسها'],['clarify','يحتاج إلى توضيح']];
 const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x;};
 function table(host,heads,rows){const box=el('div',null,'studio-table-scroll'),t=el('table',null,'studio-data-table');const head=el('tr');for(const title of heads){const th=el('th',title);th.scope='col';head.append(th);}const thead=el('thead');thead.append(head);t.append(thead);const body=el('tbody');for(const row of rows){const tr=el('tr');row.forEach(v=>{const td=el('td');if(v instanceof Node)td.append(v);else td.append(el('bdi',String(v)));tr.append(td);});body.append(tr);}t.append(body);box.append(t);host.append(box);return t;}
 function select(parent,label,options,value,change){const wrap=el('label',label,'concept-field'),input=el('select');input.setAttribute('aria-label',label);const placeholder=el('option','اختر');placeholder.value='';input.append(placeholder);for(const [v,text] of options){const o=el('option',text);o.value=v;input.append(o);}input.value=value||'';input.onchange=()=>change(input.value);wrap.append(input);parent.append(wrap);return input;}
 function mount(host,step,taskId,onChange,locked,saved){
  const key='khudha.software-concepts.v3.'+taskId;let data={version:3,choices:{},policy:'',count:'',tests:{},cases:[]};
  try{const old=JSON.parse(localStorage.getItem(key));if(old?.version===3)data={...data,...old};}catch{}
  if(saved)try{const line=saved.split('\n').find(x=>x.startsWith('تقرير مفاهيم البرمجيات · '));if(line)data=JSON.parse(line.slice('تقرير مفاهيم البرمجيات · '.length));}catch{}
  host.replaceChildren();host.className='card studio-lab software-concepts';host.hidden=false;
  host.append(el('p','تجربة مفاهيم تطوير البرمجيات · دون كتابة كود','eyebrow'),el('h3',titles[step-1]));
  const controls=el('fieldset',null,'concept-controls');controls.disabled=locked;host.append(controls);const status=el('p',locked?'هذه محاولتك المحفوظة.':'','concept-status');status.setAttribute('role','status');host.append(status);
  function summary(){return 'تقرير مفاهيم البرمجيات · '+JSON.stringify(data);}
  function complete(){if(step===1)return cards.every(([k])=>data.choices[k]);if(step===2){const sig=data.policy+'|'+data.count;return data.policy&&data.count&&data.tests.normal===sig&&data.tests.retry===sig;}return data.cases.length>=4;}
  function save(){try{localStorage.setItem(key,JSON.stringify(data));}catch{status.textContent='تعذّر حفظ المسودة محليًا. يمكنك إرسال المحاولة الآن.';}onChange(complete()?summary():'');}
  if(step===1){
   controls.append(el('p','الوظيفة تصف ما يفعله التطبيق. متطلب الجودة يحدد كيف تقاس جودة استخدامه. العبارة الغامضة تحتاج إلى سؤال قبل اعتمادها.'));
   const grid=el('div',null,'concept-cards');controls.append(grid);
   cards.forEach(([id,text])=>{const item=el('article',null,'concept-card');item.append(el('p',text));select(item,'تصنيف المتطلب',categories,data.choices[id],v=>{data.choices[id]=v;status.textContent='';save();});grid.append(item);});
  }
  if(step===2){
   controls.append(el('h4','سجل البلاغ'),el('p','كانت هناك مقاعد تكفي طالبين. افحص ما حدث عند إعادة الطالب الطلب نفسه بعد تأخر الرد.'));
   table(controls,['الطلب','ما حدث','المقاعد المتبقية'],[['طلب أحمد حجز مقعد','تأكد الحجز',1],['أعاد أحمد الطلب نفسه','أُنشئ حجز آخر',0],['طلبت ليان مقعدًا','لم تجد مقعدًا',0]]);
   controls.append(el('h4','جرّب سلوك الخدمة'));
   const output=el('div',null,'concept-simulation');
   const changed=()=>{data.tests={};output.replaceChildren();status.textContent='تغيّرت القواعد. أعد التجربتين لتفحص أثرها.';save();};
   select(controls,'عند وصول الطلب نفسه مرة أخرى',[['existing','اربطه بالحجز الموجود'],['independent','عامله كطلب مستقل']],data.policy,v=>{data.policy=v;changed();});
   select(controls,'متى يخصم التطبيق مقعدًا؟',[['new','عند إنشاء حجز جديد'],['every','عند وصول كل طلب']],data.count,v=>{data.count=v;changed();});
   const actions=el('div',null,'concept-actions');controls.append(actions,output);
   for(const [id,label] of [['normal','جرّب طلبات طلاب مختلفين'],['retry','جرّب إعادة الطلب نفسه']]){
    const button=el('button',label,'button secondary');button.type='button';button.onclick=()=>{if(!data.policy||!data.count){status.textContent='حدد القاعدتين قبل التجربة.';return;}
     let seats=2;const booked=new Set();const people=id==='normal'?['أحمد','ليان','نور']:['أحمد','أحمد','ليان'];const rows=[];
     for(const person of people){let response;if(data.policy==='existing'&&booked.has(person)){response='أُعيد الحجز الموجود';if(data.count==='every'&&seats>0)seats--;}else if(seats<=0)response='لم يجد مقعدًا';else{response='أُنشئ حجز';booked.add(person);seats--;}rows.push([person,response,seats]);}
     output.replaceChildren(el('h4',label));table(output,['الطالب','نتيجة الطلب','المقاعد المتبقية'],rows);data.tests[id]=data.policy+'|'+data.count;status.textContent='عُرض سجل التجربة. قارن أثر القواعد في الحجوزات والمقاعد.';save();};actions.append(button);
   }
  }
  if(step===3){
   controls.append(el('p','كل طلب جديد يحجز مقعدًا واحدًا. يجب تسجيل الدخول، وألا يتجاوز الحجز المقاعد المتاحة. إعادة الطلب نفسه تعني أنه عولج سابقًا، فلا ينبغي أن ينشئ حجزًا آخر أو يخصم مقعدًا جديدًا.'));
   controls.append(el('p','كوّن من 4 إلى 8 حالات، ثم توقع النتيجة والمقاعد المتبقية لكل حالة.'));
   const fields=el('div',null,'concept-case-fields');controls.append(fields);const controlsMap={};
   for(const [key,label,values] of [['seats','المقاعد المتاحة قبل الطلب',[['0','0'],['1','1'],['2','2']]],['auth','هل الطالب مسجل الدخول؟',[['yes','نعم'],['no','لا']]],['repeat','هل هذا إعادة للطلب نفسه؟',[['yes','نعم'],['no','لا']]],['result','ما النتيجة التي تتوقعها؟',[['accepted','حجز جديد'],['existing','إعادة الحجز الموجود'],['refused','رفض الطلب']]],['remaining','المقاعد التي تتوقع بقاءها',[['0','0'],['1','1'],['2','2']]]])controlsMap[key]=select(fields,label,values,'',()=>{});
   const add=el('button','أضف الحالة إلى خطتي','button secondary');add.type='button';controls.append(add);const plan=el('div',null,'concept-plan');controls.append(plan);
   function paint(){plan.replaceChildren();if(!data.cases.length){plan.append(el('p','لم تضف حالات بعد.'));return;}
    const names={accepted:'حجز جديد',existing:'إعادة الحجز الموجود',refused:'رفض الطلب'};
    table(plan,['الحالة','قبل الطلب','توقعي','إجراء'],data.cases.map((c,i)=>{const remove=el('button','حذف','button secondary');remove.type='button';remove.setAttribute('aria-label','حذف حالة '+(i+1));remove.onclick=()=>{data.cases.splice(i,1);paint();status.textContent='';save();};return ['حالة '+(i+1),'المقاعد '+c.seats+' · '+(c.auth?'مسجل':'غير مسجل')+' · '+(c.repeat?'طلب معاد':'طلب جديد'),names[c.result]+' · تبقى '+c.remaining,remove];}));
   }
   add.onclick=()=>{if(data.cases.length>=8){status.textContent='الحد الأقصى 8 حالات. يمكنك حذف حالة لتعديل الخطة.';return;}if(Object.values(controlsMap).some(x=>!x.value)){status.textContent='أكمل مدخلات الحالة وتوقعك قبل إضافتها.';return;}
    data.cases.push({seats:Number(controlsMap.seats.value),auth:controlsMap.auth.value==='yes',repeat:controlsMap.repeat.value==='yes',result:controlsMap.result.value,remaining:Number(controlsMap.remaining.value)});paint();Object.values(controlsMap).forEach(n=>n.value='');status.textContent='أضيفت الحالة دون تصحيح توقعك. يمكنك مراجعة الخطة بعد اكتمالها.';save();};paint();
  }
  save();return{summary,image:()=>undefined,validateSilent:()=>!!complete(),validate:()=>{if(complete())return true;status.textContent=step===1?'صنّف البطاقات الست أولًا.':step===2?'شغّل التجربتين بعد آخر تعديل على القواعد.':'أضف أربع حالات اختبار على الأقل.';return false;},setLocked:v=>{locked=v;controls.disabled=v;}};
 }
 return{titles,mount};
})();
