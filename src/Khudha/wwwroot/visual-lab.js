window.renderVisualLab=function(slug,step,session,taskTitle){
 const id=({'business-foundations':'business','web-development':'web','data-analysis':'data'})[slug] || slug;
 const lab=document.getElementById('visual-lab');
 const interactiveTitles={"business": ["اكتشف ما يحتاجه الزبائن", "جهّز متجرًا بميزانية محدودة", "حسّن العرض"], "web": ["سمِّ زر الحجز", "اضبط التحقق من الاسم", "اختبر رحلة الحجز"], "data": ["افحص السجل المكرر", "نظّف جدول الزيارات", "اختر البوابة التي تحتاج دعمًا"], "marketing": ["اكتب دعوة للحجز", "اختبر قناة الإعلان", "خطّط لحملة الافتتاح"], "operations": ["راقب محطة الاختناق", "انقل موظفًا", "شغّل وردية الذروة"]};
 const originalVisual=['graphic','identity','editorial','arch','interiors','urban'].includes(id);
 lab.hidden=!originalVisual && interactiveTitles[id]?.[step-1]!==taskTitle;
 if(lab.hidden)return;
 const key='khudha.visual.'+session+'.'+id;
 let state={};try{state=JSON.parse(localStorage.getItem(key))||{};}catch{}
 const photo='/assets/khudha/flower.jpg';
 const input=lab.querySelector('.lab-input'),preview=lab.querySelector('.lab-preview');
 input.oninput=null;preview.onclick=null;
 const put=html=>input.innerHTML=html;
 const feedback=(ok,message)=>{lab.querySelector('[role=status]').textContent=message;try{localStorage.setItem(key,JSON.stringify(state));}catch{}};
 lab.querySelector('[role=status]').textContent='';
 if(id==='graphic' && step===1 && taskTitle==='صمّم إعلان المعرض'){
   put('<h3>التحدي</h3><p>معرض مشاريع المدرسة يوم الخميس. صمّم إعلانًا يساعد الطلاب على ملاحظة اسم المعرض وموعده بسرعة.</p>'+"<div class=\"editor\"><div class=\"field\"><label for=\"titleText\">عنوان الإعلان</label><select id=\"titleText\"><option>معرض الأفكار</option><option>يوم الابتكار</option><option>مشاريعنا تكبر</option></select></div><div class=\"field\"><label for=\"palette\">لون الملصق</label><select id=\"palette\"><option value=\"purple\">بنفسجي وأصفر</option><option value=\"blue\">أزرق وبرتقالي</option><option value=\"green\">أخضر ووردي</option></select></div></div><div class=\"control\"><div class=\"sliderlabel\"><label for=\"size\">حجم العنوان</label><span id=\"sizeLabel\">واضح</span></div><input id=\"size\" type=\"range\" min=\"24\" max=\"42\" value=\"32\"></div>");
   preview.innerHTML='<h3>معاينة الملصق</h3>'+"<div class=\"poster-stage\"><div class=\"liveposter\"><small>KHODHA · SCHOOL</small><h2 id=\"posterTitle\">معرض الأفكار</h2><p>مشاريع طلابية تلهم المستقبل</p><div class=\"orb\" id=\"orb\"></div><div class=\"orb2\" id=\"orb2\"></div><div class=\"when\">الخميس · ٤ مساءً</div></div>";
   const title=input.querySelector('#titleText');
   const palette=input.querySelector('#palette');
   const size=input.querySelector('#size');
   if(state.poster){
     title.value=state.poster.title;
     palette.value=state.poster.palette;
     size.value=state.poster.size;
   }
   const colors={purple:['#8062dd','#ffd05b'],blue:['#4385e8','#ff9c52'],green:['#279c79','#ff8fbd']};
   function paint(){
     const font=Number(size.value);
     const [main,accent]=colors[palette.value];
     const heading=preview.querySelector('#posterTitle');
     heading.textContent=title.value;
     heading.style.fontSize=font+'px';
     preview.querySelector('#orb').style.background=main;
     preview.querySelector('#orb2').style.background=accent;
     input.querySelector('#sizeLabel').textContent=font+' بكسل';
     state.poster={title:title.value,palette:palette.value,size:size.value};
     state.title=title.value;
     state.size=font;
     feedback(true,font<29?'جرّب تكبير العنوان لتسهيل قراءته من بعيد.':font>37?'راجع بروز العنوان وتأكد أن الموعد ما زال واضحًا.':'قارن وضوح العنوان والموعد بعد تعديل اللون والحجم.');
   }
   input.oninput=paint;
   paint();
   return;
 }
 if(['graphic','identity','editorial'].includes(id)){
   const brand=id==='identity',book=id==='editorial';
   state.title??=brand?'نبتة':book?'دليل الزهور':'معرض الزهور'; state.size??=23;state.hue??=0;state.shape??=[71,64];state.image??=[4,8];
   const brief=['','هذه صورة الإعلان. حرّك مؤشر درجة اللون حتى تختار معالجة تناسب الفكرة.','حرّر الكلمات واضبط حجمها. اجعل العنوان مقروءًا من دون أن يطغى على الموعد.','حرّك الصورة والشكل داخل التصميم. اترك الشريط السفلي للموعد، ثم افحص النسخة المصغّرة.'];
   put('<p>'+brief[step]+'</p>'+(step===1?'<label>درجة اللون <input id="tone" type="range" min="-160" max="160" value="'+state.hue+'"></label>':step===2?'<label>العنوان <input id="titleField" maxlength="24"></label><label>حجم الخط <input id="font" type="range" min="16" max="42" value="'+state.size+'"></label>':'<p>اسحب العنصر، أو اختره ثم انقر مكانه داخل اللوحة.</p><button id="chooseImage">تحريك الصورة</button> <button id="chooseShape">تحريك الشكل</button> <button id="proof">معاينة مصغّرة</button>'));
   preview.innerHTML='<div class="art '+(book?'book':'')+'" id="art"><img draggable="false" alt="زهرة برتقالية" id="artImage" src="'+photo+'"><i id="artShape"></i><b id="artTitle"></b><footer>'+(brand?'مشتل نبتة · فرع الحديقة':book?'دليل الحديقة　/　٠١':'الخميس　·　٤ مساءً')+'</footer></div>';
   const art=preview.querySelector('#art'),img=art.querySelector('img'),shape=art.querySelector('i'),title=art.querySelector('b');
   if(brand||book){preview.insertAdjacentHTML('beforeend','<section class="companion"><small>'+(brand?'معاينة لافتة المشتل':'رأس الصفحة الداخلية')+'</small><div><i></i><b></b></div></section>');}
   function paint(){if(brand||book){const companion=preview.querySelector('.companion');companion.querySelector('i').style.background='hsl('+(275+state.hue)+' 42% 48%)';companion.querySelector('b').textContent=state.title;companion.querySelector('b').style.fontSize=Math.round(state.size*.8)+'px';}title.textContent=state.title;title.style.fontSize=state.size+'px';img.style.filter='hue-rotate('+state.hue+'deg)';shape.style.background='hsl('+(275+state.hue)+' 42% 48%)';for(const [el,pos] of [[img,state.image],[shape,state.shape]]){el.style.left=pos[0]+'%';el.style.top=pos[1]+'%';}}
   paint();
   if(!step){const demo=document.createElement('button');demo.textContent='جرّب تغيير درجة اللون';preview.append(demo);demo.onclick=()=>{state.hue=state.hue===90?0:90;paint();};return;}
   if(step===1)input.querySelector('input').oninput=e=>{state.hue=+e.target.value;paint();feedback(true,'تغيّرت درجة اللون في معاينة التصميم.');};
   if(step===2){const field=input.querySelector('#titleField');field.value=state.title;input.oninput=()=>{state.title=field.value;state.size=+input.querySelector('#font').value;paint();const ok=state.title.trim().length>1&&state.size>=22&&title.scrollWidth<=title.clientWidth;feedback(ok,ok?'العنوان ظاهر في المساحة المخصصة.':'جرّب عنوانًا أقصر أو اضبط حجم الخط.');};}
   if(step===3){
     let selected='image',drag=false,moved=false;
     function select(key){selected=key;input.querySelector('#chooseImage').setAttribute('aria-pressed',key==='image');input.querySelector('#chooseShape').setAttribute('aria-pressed',key==='shape');}
     select(selected);input.querySelector('#chooseImage').onclick=()=>select('image');input.querySelector('#chooseShape').onclick=()=>select('shape');
     function place(e){const box=art.getBoundingClientRect();const wide=selected==='image'?52:17;state[selected]=[Math.max(0,Math.min(100-wide,(e.clientX-box.left)/box.width*100-wide/2)),Math.max(0,Math.min(80,(e.clientY-box.top)/box.height*100-10))];moved=true;paint();feedback(false,'راجع التصميم بحجم صغير بعد آخر تعديل.');}
     art.onpointerdown=e=>{if(e.target===img)select('image');if(e.target===shape)select('shape');drag=true;art.setPointerCapture(e.pointerId);place(e);};art.onpointermove=e=>{if(drag)place(e);};art.onpointerup=art.onpointercancel=()=>drag=false;
     art.tabIndex=0;art.setAttribute('aria-label','حرّك العنصر المختار بمفاتيح الأسهم');art.onkeydown=e=>{const delta={ArrowLeft:[-3,0],ArrowRight:[3,0],ArrowUp:[0,-3],ArrowDown:[0,3]}[e.key];if(!delta)return;e.preventDefault();state[selected]=state[selected].map((v,i)=>Math.max(0,Math.min(i?80:selected==='image'?48:83,v+delta[i])));paint();moved=true;feedback(false,'افحص النسخة المصغّرة.');};
     input.querySelector('#proof').onclick=()=>{art.classList.toggle('proof');const ok=moved&&state.image[1]+45<=83&&state.shape[1]+14<=83;feedback(ok,ok?'يظل شريط المعلومات خاليًا بعد تحريك العناصر.':'حرّك العناصر بعيدًا عن الشريط السفلي ثم أعد الفحص.');};
   }return;
 }
 if(['arch','interiors','urban'].includes(id)){
   const labels=id==='arch'?['استقبال','عرض']:id==='urban'?['دراجات','مقعد']:['مقعد','رف'];
   state.pieces??=[20,12];let path=[];
   const brief=['','اختر خلية لوضع '+labels[0]+'. اترك خلية الدخول مفتوحة.'+(id==='interiors'?' الضوء الطبيعي يصل إلى العمود الأيمن.':''),'ضع '+labels[1]+' بجوار '+labels[0]+' مع إبقاء المدخل والوجهة متاحين.','ابدأ من المدخل وانقر خلايا متجاورة حتى تصل إلى الوجهة. تجنّب الأثاث والجدار.'];
   put('<p>'+brief[step]+'</p>'+(step===3?'<button id="restart">أعد رسم المسار</button>':''));
   preview.innerHTML='<h2>المخطط</h2><div class="floor"></div><small>■ جدار　·　'+(id==='interiors'?'النافذة على اليمين':'كل مربع خطوة واحدة')+'</small>';
   if(step===3&&state.pieces.includes(20))state.pieces=[11,12];
   const adjacent=(a,b)=>Math.abs(a%5-b%5)+Math.abs(Math.floor(a/5)-Math.floor(b/5))===1;
   function paint(){preview.querySelector('.floor').innerHTML=Array.from({length:25},(_,i)=>{const j=state.pieces.indexOf(i);return '<button data-i="'+i+'" class="'+(i===7?'wall':path.includes(i)?'trail':j>=0?'furniture':'')+'" aria-label="خانة '+(i+1)+'">'+(j>=0?labels[j]:i===20?'دخول':i===4?'وجهة':i===7?'■':path.includes(i)?'●':'·')+'</button>';}).join('');}
   paint();
   if(!step){const demo=document.createElement('button');demo.textContent='انقل العنصر وشاهد المخطط';preview.append(demo);demo.onclick=()=>{state.pieces[0]=state.pieces[0]===20?18:20;paint();};return;}
   preview.onclick=e=>{const button=e.target.closest('[data-i]');if(!button)return;const n=+button.dataset.i;
     if(step<3){if([4,7,state.pieces[step===1?1:0]].includes(n)){feedback(false,'هذا الموضع مشغول. اختر خلية فارغة.');return;}state.pieces[step-1]=n;paint();const ok=n!==20&&(step===2?adjacent(...state.pieces):id!=='interiors'||n%5===4);feedback(ok,ok?'الموضع يحقق المطلوب.':step===2?'قرّب العنصرين خطوة واحدة مع ترك المدخل مفتوحًا.':'راجع موقع العنصر بالنسبة إلى المدخل والنافذة.');}
     else {if(state.pieces.includes(n)||n===7||(!path.length?n!==20:!adjacent(path.at(-1),n))){feedback(false,'اتبع خلايا فارغة متجاورة، بدءًا بالمدخل.');return;}path.push(n);paint();feedback(n===4,n===4?'وصل الزائر في '+(path.length-1)+' خطوات.':'تابع رسم الطريق نحو الوجهة.');}
   };if(step===3)input.querySelector('button').onclick=()=>{path=[];paint();feedback(false,'ابدأ من المدخل.');};return;
 }
 if(id==='business'){
   if(step===1){
     put('<p>استمع إلى ثلاثة زوار للمعرض، ثم ضع المنتج الذي يعالج احتياجهم على الرف.</p><div id="customers"></div><label>المنتج <select><option value="">اختر منتجًا</option><option>قارورة قابلة لإعادة التعبئة</option><option>دفتر فاخر</option><option>علبة هدايا</option></select></label><button id="stock">ضعه على الرف</button>');
     const voices=['الطابور بعيد عن نافورة الماء.','أريد أن أعيد تعبئة الماء أثناء التجوّل.','أحضرت دفتري معي من البيت.'];
     let heard=new Set();
     input.querySelector('#customers').innerHTML=voices.map((_,i)=>'<button data-customer="'+i+'">الزائر '+(i+1)+'</button>').join('');
     input.querySelector('#customers').onclick=e=>{const button=e.target.closest('[data-customer]');if(!button)return;const i=+button.dataset.customer;heard.add(i);preview.textContent=voices[i];};
     input.querySelector('#stock').onclick=()=>{const chosen=input.querySelector('select');if(!chosen.value||heard.size<3){feedback(false,'استمع إلى الزوار الثلاثة واختر منتجًا.');return;}preview.textContent='على الرف الآن · '+chosen.value;feedback(chosen.selectedIndex===1,chosen.selectedIndex===1?'القارورة تناسب من يحتاج الماء وإعادة التعبئة.':'قارن فائدة المنتج بالاحتياج الذي تكرر.');};
   }else if(step===2){
     put('<p>لديك 100 وحدة. جهّز المتجر بمخزون ونقطة دفع، ثم قرّر إن كانت الميزانية تسمح بإضافة لوحة للأسعار.</p>');
     const equipment=[['مخزون',45],['نقطة دفع',20],['لوحة أسعار',15],['تغليف فاخر',50]];
     const cart=new Set();
     function paint(){
       const cost=[...cart].reduce((sum,i)=>sum+equipment[i][1],0);
       preview.innerHTML='<h3>رفوف وتجهيزات المتجر</h3><p>المتبقي '+(100-cost)+' من 100</p><meter min="0" max="100" value="'+Math.max(0,100-cost)+'"></meter><ul>'+[...cart].map(i=>'<li>'+equipment[i][0]+'</li>').join('')+'</ul>';
       input.querySelectorAll('[data-stock]').forEach((button,i)=>button.setAttribute('aria-pressed',cart.has(i)));
       feedback(cart.has(0)&&cart.has(1)&&cost<=100,cost>100?'تجاوزت الميزانية بمقدار '+(cost-100):'تكلفة التجهيز '+cost+' وحدة.');
     }
     input.insertAdjacentHTML('beforeend',equipment.map(([name,cost],i)=>'<button data-stock="'+i+'">'+name+' · '+cost+'</button>').join(''));
     input.querySelectorAll('[data-stock]').forEach((button,i)=>button.onclick=()=>{if(cart.has(i))cart.delete(i);else cart.add(i);paint();});paint();
   }else{
     put('<p>قسّم مخزون 20 عبوة بين العرض الاقتصادي والمعتاد. تكلفة كل عبوة 3، والسعر المعتاد 8. يبحث 12 زائرًا عن سعر لا يتجاوز 5، و8 يفضّلون العرض المعتاد.</p><label>كمية العرض الاقتصادي <input id="stockCount" type="range" min="0" max="20" value="0"></label><label>سعر العرض الاقتصادي <input id="stockPrice" type="range" min="1" max="8" value="5"></label><button id="simulateSales">حاكِ المبيعات</button>');
     const quantity=input.querySelector('#stockCount'),price=input.querySelector('#stockPrice');
     const show=()=>{preview.textContent='اقتصادي '+quantity.value+' عبوة بسعر '+price.value+' · معتاد '+(20-quantity.value)+' عبوة بسعر 8';};
     input.oninput=show;show();
     input.querySelector('#simulateSales').onclick=()=>{
       const low=+price.value<=5?Math.min(12,+quantity.value):0;
       const standard=Math.min(8,20-quantity.value);
       const profit=low*price.value+standard*8-60;
       preview.innerHTML='<label>الاقتصادي '+low+' من 12 <meter max="12" value="'+low+'"></meter></label><label>المعتاد '+standard+' من 8 <meter max="8" value="'+standard+'"></meter></label><p>الربح بعد تكلفة المخزون '+profit+'</p>';
       feedback(low===12&&standard===8&&profit>0,'قارن عدد الحجوزات الملبّاة والربح قبل تعديل السعر أو الكمية.');
     };
   }
   return;
 }
 if(id==='web'){
   state.label??='إرسال';state.min??=1;
   put('<p>'+['','الزائر يحجز مقعدًا. غيّر نص الزر ليعرف ما الذي سيحدث عند الضغط.','جرّب اسمًا من حرف واحد ثم اسمًا من حرفين. اضبط الحد بحيث يقبل الثاني ويرفض الأول.','اختبر النموذج كزائر: أرسل مرة باسم فارغ، ثم احجز مقعدًا باسم صالح.'][step]+'</p>'+(step===1?'<label>نص الزر <input id="caption" maxlength="24"></label>':step===2?'<label>أقل عدد أحرف <input id="minimum" type="range" min="1" max="5" value="'+state.min+'"></label>':''));
   preview.innerHTML='<div class="ticket"><small>ورشة زراعة</small><h2>حجز مقعد</h2><label>اسم الزائر <input id="guest"></label><button id="send"></button><p role="status" id="response"></p></div>';
   const send=preview.querySelector('#send');send.textContent=state.label;let rejected=false;
   if(step===1){const field=input.querySelector('input');field.value=state.label;field.oninput=()=>{state.label=field.value;send.textContent=state.label;feedback(/حجز|احجز|سجل|تسجيل/.test(state.label),'سمِّ الإجراء مثل «احجز مقعدي».');};}
   if(step===2)input.querySelector('input').oninput=e=>{state.min=+e.target.value;feedback(false,'الحد الآن '+state.min+' أحرف. اختبر الحقل.');};
   send.onclick=()=>{const name=preview.querySelector('#guest').value.trim();const valid=name.length>=state.min;preview.querySelector('#response').textContent=valid?'✓ تم حجز المقعد.':'أدخل اسمًا من '+state.min+' أحرف على الأقل.';if(step===2){if(name.length===1&&!valid)rejected=true;feedback(state.min===2&&name.length===2&&valid&&rejected,'اختبر حرفًا واحدًا أولًا ثم حرفين مع الحد المناسب.');}if(step===3){if(!name)rejected=true;feedback(rejected&&valid,rejected&&valid?'عالج النموذج الحالتين بنجاح.':'اختبر الإرسال الفارغ ثم أعد المحاولة باسم صالح.');}};return;
 }
 if(id==='data'){
   const rows=[['A01','الشرق',14],['B02','الغرب',19],['A01','الشرق',14],['A03','الشرق',3]];state.removed??=-1;
   put('<p>'+['','انقر السجل الذي ظهر مرة ثانية بنفس المعرّف. التشابه في اسم البوابة وحده لا يعني التكرار.','احذف النسخة الزائدة وشاهد كيف يتغير إجمالي الحضور لكل بوابة.','استخدم الرسم بعد التنظيف. اختر البوابة الأعلى حضورًا وأدخل العدد الذي يدعم توصيتك.'][step]+'</p>'+(step===3?'<label>بوابة الدعم <select><option>الشرق</option><option>الغرب</option></select></label><label>عدد الزوار <input type="number" min="0"></label><button>قدّم التوصية</button>':''));
   function paint(){const totals=[0,0];preview.innerHTML='<h2>سجل الزيارات</h2>'+rows.map(([code,gate,count],i)=>{if(i===state.removed)return '';totals[gate==='الشرق'?0:1]+=count;return '<button class="row" data-row="'+i+'"><bdi>'+code+'</bdi><span>'+gate+'</span><b>'+count+'</b></button>';}).join('')+totals.map((v,i)=>'<label>'+['الشرق','الغرب'][i]+' · '+v+' <meter min="0" max="35" value="'+v+'"></meter></label>').join('');}
   if(step<=2)state.removed=-1;else state.removed=2;paint();
   preview.onclick=e=>{const b=e.target.closest('[data-row]');if(!b||!step||step>2)return;const ok=+b.dataset.row===2;if(ok&&step===2){state.removed=2;paint();}else b.setAttribute('aria-pressed',ok);feedback(ok,ok?(step===2?'هبط إجمالي الشرق من 31 إلى 17.':'تكرّر المعرّف A01 بنفس العدد والبوابة.'):'راجع ترتيب ظهور المعرّفات.');};
   if(step===3)input.querySelector('button').onclick=()=>{const ok=input.querySelector('select').selectedIndex===1&&+input.querySelector('input').value===19;feedback(ok,ok?'توصيتك مدعومة بالسجل المنظّف.':'اقرأ القيمة المكتوبة عند الشريط الأطول.');};return;
 }
 if(id==='marketing'){
   state.copy??='ورشة الحديقة';state.budget??=30;
   put('<p>'+['','يدوم اللقاء ساعة ويخرج المشارك بشتلة. اكتب دعوة تذكر الفائدة ووسيلة الحجز.','حوّل جزءًا من ميزانية 100 إلى قناة الطلاب. راقب الحجوزات المتوقعة من القناتين.','تحتاج الورشة إلى 8 حجوزات طلاب و4 حجوزات أسر. اختبر توزيعًا يغطي الجمهورين ضمن الميزانية.'][step]+'</p>'+(step===1?'<label>رسالة الإعلان <textarea maxlength="100"></textarea></label>':step?'<label>حصة قناة الطلاب من 100 <input type="range" min="0" max="100" step="5" value="'+state.budget+'"></label>':''));
   function paint(){const a=Math.floor(state.budget/6),b=Math.floor((100-state.budget)/10);preview.innerHTML='<div class="ticket"><small>دعوة الورشة</small><h2 id="copy"></h2></div><p>قناة الطلاب · '+state.budget+' وحدة · '+a+' حجوزات</p><meter max="100" value="'+state.budget+'"></meter><p>قناة الأسر · '+(100-state.budget)+' وحدة · '+b+' حجوزات</p><meter max="100" value="'+(100-state.budget)+'"></meter>';preview.querySelector('#copy').textContent=state.copy;return [a,b];}
   paint();if(step===1){const area=input.querySelector('textarea');area.value=state.copy;area.oninput=()=>{state.copy=area.value;paint();feedback(/شتل|زرع|زراع/.test(state.copy)&&/حجز|احجز|سجّل|سجل|تسجيل/.test(state.copy),'ابحث في دعوتك عن فائدة الزراعة وفعل واضح للحجز.');};}
   if(step>1)input.querySelector('input').oninput=e=>{const prev=state.budget;state.budget=+e.target.value;const [a,b]=paint();const ok=step===2?prev!==state.budget:a>=8&&b>=4;feedback(ok,step===2?'لكل 6 وحدات حجز طلابي، ولكل 10 وحدات حجز أسري في هذه المحاكاة.':ok?'حققت الحملة هدفي الحجز.':'راجع القناة التي ينقصها عدد الحجوزات.');};return;
 }
 state.staff??=[2,1,1];let ran=false;
 const stations=['الاستقبال','التحقق','الدخول'];const rates=[5,3,6];
 put('<p>'+['','شغّل دفعة من 8 زوار. حدّد المحطة ذات أكبر طابور بعد مرور الدفعة.','انقل موظفًا من الاستقبال إلى التحقق وشغّل الدفعة ثانية. قارن سعة التحقق قبل النقل وبعده.','معك 5 موظفين في وردية الذروة. وزّعهم ليمر 6 زوار على الأقل عبر المحطات الثلاث في الدورة.'][step]+'</p>'+(step?'<button class="primary" id="shift">شغّل الدفعة</button>':''));
 if(step<3)state.staff=[2,1,1];else state.staff=[2,1,2];
 function paint(simulated=false){let incoming=step===3?10:8;const queues=[];preview.innerHTML=stations.map((name,i)=>{const capacity=rates[i]*state.staff[i];const waiting=Math.max(0,incoming-capacity);incoming-=waiting;queues.push(waiting);return '<div class="station"><b>'+name+'</b><span>'+state.staff[i]+' موظف · سعة '+capacity+'</span>'+(simulated?'<span>ينتظر '+waiting+'　'+('●'.repeat(waiting))+'</span>':'')+(step===1?'<button data-pick="'+i+'">حدّد المحطة</button>':step>1?'<span><button data-st="'+i+'" data-d="-1">−</button> <button data-st="'+i+'" data-d="1">+</button></span>':'')+'</div>';}).join('');return incoming;}
 paint();
 preview.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.pick!==undefined){const correct=ran&&+b.dataset.pick===1;feedback(correct,!ran?'شغّل الدفعة أولًا.':correct?'التحقق هو عنق الزجاجة. ينتظر أمامه خمسة زوار.':'قارن أعداد المنتظرين بعد الدفعة.');return;}const i=+b.dataset.st,d=+b.dataset.d;if(state.staff[i]+d<1||state.staff.reduce((a,b)=>a+b,0)+d>(step===3?5:4)){feedback(false,'احتفظ بموظف في كل محطة. حرّر موظفًا قبل إضافته إلى محطة أخرى.');return;}state.staff[i]+=d;paint();feedback(false,'شغّل الدفعة لرؤية أثر التوزيع.');};
 if(step)input.querySelector('#shift').onclick=()=>{ran=true;const throughput=paint(true);const ok=step===2?state.staff[1]>1:step===3&&throughput>=6;feedback(ok,'عبر '+throughput+' زوار جميع المحطات. '+(step===1?'حدّد المحطة ذات أكبر طابور.':''));};
};
