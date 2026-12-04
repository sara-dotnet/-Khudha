window.KhudhaStudio = (() => {
  const { majors, tracks, tasks } = window.KhudhaContent;
  const element = (tag, value, cls) => {
    const node = document.createElement(tag);
    if (value != null) node.textContent = value;
    if (cls) node.className = cls;
    return node;
  };
  const add = (parent, tag, value, cls) => parent.appendChild(element(tag,value,cls));
  function button(parent, label, action) {
    const b = add(parent,'button',label); b.type='button'; b.onclick=action; return b;
  }
  function read(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }
  function save(key,data) { try { localStorage.setItem(key,JSON.stringify(data)); return true; } catch { return false; } }
  function introduction(host, slug, session, start) {
    const m=majors[slug]; host.removeAttribute('aria-labelledby');host.setAttribute('aria-label','تعريف التخصص');host.replaceChildren(); host.className='studio-intro';
    const art = {
      arch: ['studio/architecture-building.svg', 'مبنى وموقعه ومداخله في رسم معماري'],
      graphic: ['studio/13399u.jpg', 'ملصق سياحي من مجموعة مكتبة الكونغرس'],
      'computer-science': ['khudha/web-development.svg', 'رسم لواجهة تطوير البرمجيات'],
      'business-administration': ['khudha/marketing.svg', 'رسم يوضح أدوات التسويق']
    };
    const hero=add(host,'section',null,'major-feature');
    const copy=add(hero,'div',null,'major-feature-copy');
    add(copy,'h2',m.sentence);
    if(m.intro)add(copy,'p',m.intro,'architecture-intro-summary');
    if(m.scope){const scope=add(host,'section',null,'architecture-scope');add(scope,'h2','ماذا يشمل التخصص؟');const list=add(scope,'div',null,'architecture-scope-grid');m.scope.forEach(([title,detail])=>{const item=add(list,'article');add(item,'h3',title);add(item,'p',detail);});}
    const cover=add(hero,'figure');
    const photo=add(cover,'img');
    if(art[slug]){photo.src='/assets/'+art[slug][0];photo.alt=art[slug][1];}
    const day=add(host,'section',null,'major-workday');
    add(day,'h2','يوم في حياة المتخصص');
    const phases=add(day,'div',null,'major-phases');
    const story=add(day,'div',null,'major-story');
    story.setAttribute('aria-live','polite');
    const scene=add(story,'p'), action=add(story,'p');
    const stages=['الصباح','الظهر','آخر اليوم'];
    const phaseButtons=stages.map((name,i)=>button(phases,name,()=>selectPhase(i)));
    function selectPhase(index){
      scene.textContent=m.day[index]||'';
      action.textContent=m.steps[index]||'';
      phaseButtons.forEach((control,i)=>control.setAttribute('aria-pressed',String(i===index)));
    }
    selectPhase(0);
    const fit=add(host,'section',null,'major-fit studio-card');
    add(fit,'h2','هل يناسبك التخصص؟');
    const key='khudha.fit.'+session+'.'+slug, choices=read(key)||{};
    const status=element('p',null,'studio-feedback'); status.setAttribute('role','status');
    const update=()=>{const n=Object.keys(choices).length,yes=Object.values(choices).filter(Boolean).length;
      status.textContent=n<3?'أجبت عن '+n+' من 3':yes===3?'اهتماماتك تلتقي مع جوانب التخصص الثلاثة. جرّب المهام لترى كيف تشعر أثناء العمل.':yes?'بعض جوانب العمل قريبة منك. لاحظ أي مهمة تستمتع بها أكثر.':'قد تكتشف جانبًا جديدًا أثناء التجربة. يمكنك أيضًا مقارنة تخصص آخر.';};
    m.fit.forEach((q,i)=>{const g=add(fit,'fieldset');add(g,'legend',q);
      for(const [label,v] of [['نعم',true],['لا',false]]) {const b=button(g,label,()=>{choices[i]=v;save(key,choices);
        g.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));update();});
        b.setAttribute('aria-pressed',String(choices[i]===v));}
    });fit.append(status);update();
    const jobs=add(host,'section',null,'major-jobs');
    add(jobs,'h2','بعد التخرج، ماذا تعمل؟');
    const careers=add(jobs,'ul');
    m.jobs.forEach(([name,desc])=>{const row=add(careers,'li');add(row,'strong',name);add(row,'p',desc);});
    const c=add(host,'section',null,'studio-start');c.append(start);start.textContent='جرّب التخصص الآن';

  }
  function trackInfo(card,slug) {
    const t=tracks[slug];const list=add(card,'span',null,'studio-track');
    [['المسار في جملة',t.sentence],['طبيعة العمل',t.work],['المهارات المطلوبة',t.skills.join(' · ')],['البرامج',t.tools.join(' · ')],['مثال مشروع حقيقي',t.project]].forEach(([key,value])=>{
      const row=add(list,'span');add(row,'b',key+' '); for(const s of [].concat(value))add(row,'span',s);
    });
  }
  const posters=['13399u','13397u','3b48750u'];
  function art(parent,kind,i) {
    if(kind==='posters') {const img=add(parent,'img');img.src='/assets/studio/'+posters[i]+'.jpg';img.alt=['نافورة ماء ترتفع فوق أشجار يلوستون','منظر طبقي لوادي غراند كانيون','ملصق ترحيبي بولاية مونتانا'][i];return;}
    if(kind==='rooms') {const img=add(parent,'img');img.src='/assets/studio/'+(i?'enclosed':'window')+'.jpg';img.alt=i?'غرفة نوم ومكتب أمام جدار مغلق':'الغرفة نفسها مع ضوء نهاري يصل من نافذة واسعة';return;}
    if(kind==='logos') {const s=add(parent,'span',null,'logo-sample '+(i?'crowded':''));add(s,'b','بُن');add(s,'small',i?'قهوة · تحميص · ضيافة':'مقهى');return;}
    if(kind==='apps') {const s=add(parent,'span',null,'app-sample');add(s,'strong','طلبك · 24 ريال');
      (i?['تأكيد الطلب','تعديل']:['عروض اليوم','إضافة صنف','النقاط','تأكيد الطلب']).forEach((x,n)=>add(s,'span',x,i&&!n?'action':''));}
  }
  function table(host,rows) {
    const wrapper=add(host,'div',null,'studio-table-scroll'),t=add(wrapper,'table',null,'studio-data-table');
    const header=add(add(t,'thead'),'tr');rows[0].forEach(v=>{const th=add(header,'th',v);th.scope='col';});
    const body=add(t,'tbody');rows.slice(1).forEach(row=>{const tr=add(body,'tr');row.forEach(v=>{const td=add(tr,'td');const text=add(td,'bdi',String(v));text.dir=/^[A-Za-z0-9:.,× −-]+$/.test(String(v))?'ltr':'auto';});});
  }
  const locations=['أ','ب','ج','د'];
  function board(group,type,value,change) {
    const plaza=type==='plaza', pieces=plaza?['مقعد','مظلة','لوحة إرشاد']:['سرير','مكتب','خزانة'];
    const pos=Array.isArray(value)?value.slice():[null,null,null];let selected=0;
    add(group,'p',plaza?'المحطة والمدخل على محور الصف 2. اتركه مفتوحًا للمشاة.':'النافذة أعلى الصف 1. المدخل في أ4. كل مربع منطقة لوضع قطعة.');
    const palette=add(group,'div',null,'studio-palette'),grid=add(group,'div',null,'studio-grid');
    function place(cell){if(cell===12&&!plaza||plaza&&Math.floor(cell/4)===1)return;
      if(pos.some((v,i)=>i!==selected&&v===cell))return;
      pos[selected]=cell;selected=pos.includes(null)?pos.indexOf(null):selected;paint();change(pos.slice());}
    function paint(){palette.replaceChildren();grid.replaceChildren();pieces.forEach((p,i)=>{const b=button(palette,p,()=>{selected=i;paint();});b.draggable=true;b.ondragstart=e=>{selected=i;e.dataTransfer.setData('text/plain',p);};b.setAttribute('aria-pressed',String(i===selected));});
      for(let i=0;i<16;i++){const n=pos.indexOf(i),locked=plaza?Math.floor(i/4)===1:i===12;
        const b=button(grid,locked?(plaza?['المدخل','ممر','ممر','المحطة'][i%4]:'باب'):n>=0?pieces[n]:locations[i%4]+(1+Math.floor(i/4)),()=>place(i));
        b.disabled=locked;b.ondragover=e=>e.preventDefault();b.ondrop=e=>{e.preventDefault();place(i);};b.classList.toggle('occupied',n>=0);}
    }paint();
  }
  function sortField(group,f,value,change){
    const items=Array.isArray(value)?value.slice():f.items.slice();let dragged;
    const list=add(group,'ol',null,'studio-sort');
    function move(a,b){if(a===undefined||b<0||b>=items.length)return;items.splice(b,0,items.splice(a,1)[0]);paint();change(items.slice());}
    function paint(){list.replaceChildren();items.forEach((v,i)=>{const li=add(list,'li');add(li,'span',v);li.draggable=true;li.ondragstart=e=>{dragged=i;e.dataTransfer.setData('text/plain',v);};
      li.ondragover=e=>e.preventDefault();li.ondrop=e=>{e.preventDefault();move(dragged,i);dragged=undefined;};
      for(const [symbol,delta] of [['↑',-1],['↓',1]]){const b=button(li,symbol,()=>move(i,i+delta));b.disabled=i+delta<0||i+delta>=items.length;b.setAttribute('aria-label','نقل '+v+(delta<0?' للأعلى':' للأسفل'));}});}
    paint();
  }
  async function imageData(file) {
    if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024)throw Error('اختر صورة JPG أو PNG أو WebP أصغر من 12 ميغابايت.');
    const bitmap=await createImageBitmap(file);const ratio=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
    const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
    let encoded=canvas.toDataURL('image/jpeg',0.72);if(encoded.length>1100000)encoded=canvas.toDataURL('image/jpeg',0.48);return encoded;
  }
  function downloadReminder(name,time,lead) {
    const day=new Date();const [h,m]=time.split(':').map(Number);day.setHours(h,m,0,0);
    if(day.getTime()<=Date.now())day.setDate(day.getDate()+1);
    const stamp=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
    const title=name.replace(/[\r\n]/g,' ').replace(/([\\,;])/g,'\\$1');
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Khudha//Reminder//AR','BEGIN:VEVENT','UID:'+crypto.randomUUID()+'@khudha','DTSTAMP:'+stamp(new Date()),'DTSTART:'+stamp(day),'SUMMARY:'+title,'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+title,'TRIGGER:-PT'+lead+'M','END:VALARM','END:VEVENT','END:VCALENDAR'];
    const url=URL.createObjectURL(new Blob([lines.join('\r\n')+'\r\n'],{type:'text/calendar;charset=utf-8'}));
    const a=element('a');a.href=url;a.download='reminder.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
  }
  function minutes(t,offset){const [h,m]=t.split(':').map(Number);const time=h*60+m-offset;
    return (time<0?'اليوم السابق · ':'')+[Math.floor((time+1440)%1440/60),(time+1440)%60].map(x=>String(x).padStart(2,'0')).join(':');}
  function design(group,mode,initial,saveDesign,detailedRoom=false,advancedCover=false,recordTest=()=>{}){
    const room=mode==='غرفة',ui=mode==='شاشتان';
    const cover=mode==='غلاف',ad=mode==='إعلان';
    const labels=cover?['الصورة','أسرار الحديقة','حكايات من عالم النبات','زخرفة','نور سالم','الطبعة الأولى 2026']:room?['سرير','مكتب','خزانة','باب','نافذة']:ui?['الرئيسية','عرض الطلب','تفاصيل الطلب','تأكيد الطلب']:['الصورة','عنوان التصميم','تفاصيل','شكل'];
    const oldLayout=Array.isArray(initial)&&initial.length===labels.length;
    const width=440, height=cover?580:300, scale=2;
    const parts=oldLayout?initial:labels.map((name,i)=>({
      name,
      x:cover?[220,220,220,356,220,220][i]:[95,270,160,340,200][i],
      y:cover?[308,84,139,435,484,525][i]:[85,65,175,230,35][i],
      size:cover?[252,44,21,43,23,16][i]:i===0?80:32,
      color:cover?['#473557','#261d34','#56496b','#7953b6','#332349','#514764'][i]:
        ['#7953b6','#25222c','#695879','#a88ac8','#777777'][i]
    }));
    if(cover&&advancedCover&&!oldLayout){parts[1].size=24;parts[2].size=30;parts[4].size=28;}
    if(cover && oldLayout && !parts[0].portrait){
      for(const part of parts)part.y=Math.round(part.y*height/300);
    }
    if(room&&detailedRoom&&!oldLayout){parts[0].x=105;parts[0].y=115;parts[0].size=90;parts[1].size=45;parts[2].size=55;parts[3].size=80;}
    if(cover)parts[0].portrait=true;
    if(room&&detailedRoom)parts.forEach((part,i)=>{
      part.size=[90,45,55,80,40][i];
      part.rotation=((Number(part.rotation)||0)%360+360)%360;
      if(i<3){
        const [w,h]=window.KhudhaArchitecture.roomBounds(part,i);
        part.x=Math.max(20+w/2,Math.min(420-w/2,part.x));
        part.y=Math.max(10+h/2,Math.min(290-h/2,part.y));
      }
    });
    let active=0, drag=null, template=parts[0].template||'ورقي';
    const editor=add(group,'div',null,'design-editor');
    const stage=add(editor,'div',null,'design-stage');
    add(stage,'p',room&&detailedRoom?'الأحجام ثابتة. اسحب العنصر لتغيير مكانه، أو استخدم الدوران.':'اسحب عنصرًا على اللوحة أو اختره من القائمة.');
    const sheet=add(stage,'div',null,'design-sheet'+(cover?' design-sheet-cover':''));
    const canvas=add(sheet,'canvas');
    canvas.width=width*scale;canvas.height=height*scale;
    canvas.style.aspectRatio=width+'/'+height;
    const outline=add(sheet,'span',null,'design-selection');outline.hidden=true;
    const panel=add(editor,'div',null,'design-panel');
    function dropdown(label,values,selected,onChange){
      const field=add(panel,'label',label,'design-field');
      const select=add(field,'select',null,'design-select');
      values.forEach(([value,caption])=>{const option=add(select,'option',caption);option.value=value;});
      select.value=selected;
      select.onchange=()=>onChange(select.value);
      return select;
    }
    const sel=dropdown('العنصر',labels.map((name,i)=>[String(i),name]),'0',value=>{active=Number(value);sync();});
    const ctx=canvas.getContext('2d');
    ctx.scale(scale,scale);
    const photo=new Image();photo.onload=()=>{if(!canvas.isConnected)return;paint();if(ad)saveDesign(parts,canvas.toDataURL('image/jpeg',.82));};photo.src=ad&&parts[0].photo?parts[0].photo:'/assets/khudha/flower.jpg';
    let uploadField;
    if(ad){
      uploadField=add(panel,'label','صورة الإعلان','design-field ad-photo-field');
      const input=add(uploadField,'input');input.type='file';input.accept='image/jpeg,image/png,image/webp';input.setAttribute('aria-label','تغيير صورة الإعلان');
      const note=add(uploadField,'span',null,'small');note.setAttribute('role','status');let uploadVersion=0;
      input.onchange=async()=>{if(!input.files?.[0])return;const version=++uploadVersion;try{const value=await imageData(input.files[0]);if(version!==uploadVersion||!canvas.isConnected)return;parts[0].photo=value;note.textContent='';photo.src=value;}catch(error){if(version===uploadVersion)note.textContent=/[\u0600-\u06ff]/.test(error.message)?error.message:'تعذّر قراءة الصورة. جرّب صورة أخرى.';}finally{input.value='';}};
    }
    const controls={};let rotationValue=null;
    for(const [key,label,type,min,max] of [['name','النص','text'],['size','الحجم','range',16,cover?290:105],['x','الموضع الأفقي','range',20,width-20],['y','الموضع الرأسي','range',20,height-20],['color','اللون','color']]){
      if(room&&detailedRoom&&key==='size')continue;
      const field=add(panel,'label',label,'design-field'), input=add(field,'input');
      controls[key]=input;input.type=type;
      if(min){input.min=min;input.max=max;}
      if(room&&detailedRoom&&type==='range'&&key==='y'){input.min=10;input.max=290;}
      if(room&&detailedRoom&&type==='range'&&key==='x'){input.min=20;input.max=420;}
      input.maxLength=36;
      input.oninput=()=>{parts[active][key]=type==='range'?+input.value:input.value;commit();};
    }
    if(room&&detailedRoom){
      const field=add(panel,'label',null,'design-field');add(field,'span','الدوران');
      const slider=add(field,'input');slider.type='range';slider.min=0;slider.max=345;slider.step=15;slider.setAttribute('aria-label','زاوية دوران العنصر');
      controls.rotation=slider;rotationValue=add(field,'output');
      slider.oninput=()=>{parts[active].rotation=Number(slider.value);commit();};
      const actions=add(panel,'div',null,'architecture-rotation-actions');
      button(actions,'تدوير 90°',()=>{parts[active].rotation=(Number(parts[active].rotation||0)+90)%360;commit();});
      button(actions,'إعادة الدوران',()=>{parts[active].rotation=0;commit();});
    }
    if(cover){
      dropdown('قالب الغلاف',[['ورقي','ورقي · شريط جانبي'],['بنفسجي فاتح','بنفسجي · شريط سفلي'],['أبيض','أبيض · بسيط']],template,value=>{
        template=value;parts[0].template=value;commit();
      });
      for(const [label,key,values] of [['شكل الزخرفة','shape',['دائرة','مستطيل','مثلث']],['إطار الغلاف','frame',['بدون إطار','رفيع','عريض']]]){
        dropdown(label,values.map(value=>[value,value]),parts[3][key]||values[0],value=>{
          parts[3][key]=value;commit();
        });
      }
    }
    function bounds(v,i){
      if(room&&detailedRoom)return window.KhudhaArchitecture.roomBounds(v,i);
      if(!room&&!ui&&i===0)return [v.size*(cover?1.35:1.5),v.size*(cover?.72:1)];
      if(!room&&!ui&&i===3)return [v.size,v.size];
      if(room||ui&&i%2)return [Math.max(36,v.size*1.5),Math.max(20,v.size*.7)];
      const fontSize=room||ui?16:Math.min(v.size,cover?64:86);
      ctx.font='bold '+fontSize+'px Alexandria, Tahoma, Arial, sans-serif';
      return [Math.min(width-24,ctx.measureText(v.name).width)+10,fontSize*1.2];
    }
    function showSelection(){
      const v=parts[active], [w,h]=bounds(v,active);
      outline.hidden=false;
      Object.assign(outline.style,{left:(v.x-w/2)/width*100+'%',top:(v.y-h/2)/height*100+'%',width:w/width*100+'%',height:h/height*100+'%'});
    }
    function sync(){
      if(controls.size)controls.size.max=cover&&active===0?290:ad&&active===0?260:cover?64:105;
      for(const key in controls)controls[key].value=parts[active][key];
      if(rotationValue)rotationValue.textContent=String(parts[active].rotation||0)+'°';
      sel.value=active;
      controls.name.disabled=!room&&!ui&&(active===0||active===3);
      if(advancedCover)controls.name.closest('label').hidden=active===0||active===3;
      if(room&&detailedRoom)controls.name.closest('label').hidden=true;
      controls.color.disabled=!room&&!ui&&active===0;
      if(ad){uploadField.hidden=active!==0;controls.color.closest('label').hidden=active===0;controls.name.closest('label').hidden=active===0;}
      showSelection();
    }
    function paint(){
      const backgrounds={'ورقي':'#f7f6f5','بنفسجي فاتح':'#f1e8fa','أبيض':'#ffffff'};
      ctx.fillStyle=cover?backgrounds[template]:'#faf9fc';
      ctx.fillRect(0,0,width,height);
      if(cover && template==='ورقي'){
        ctx.fillStyle='#ded3ee';
        ctx.fillRect(0,0,18,height);
      }
      if(cover && template==='بنفسجي فاتح'){
        ctx.fillStyle='#e3d3f1';
        ctx.fillRect(0,height-104,width,104);
      }
      ctx.strokeStyle='#554e59';ctx.lineWidth=3;
      if(cover && ['رفيع','عريض'].includes(parts[3].frame)){ctx.strokeStyle=parts[3].color;ctx.lineWidth=parts[3].frame==='رفيع'?2:8;ctx.strokeRect(12,12,width-24,height-24);}
      if(room){ctx.strokeRect(20,10,400,280);ctx.fillStyle='#51495a';ctx.font='15px Alexandria, Tahoma, sans-serif';ctx.fillText('4 م × 3 م',40,30);}
      if(ui){ctx.strokeRect(5,8,206,282);ctx.strokeRect(228,8,205,282);}
      parts.forEach((v,i)=>{ctx.fillStyle=v.color;ctx.textAlign='center';
        if(room&&detailedRoom){window.KhudhaArchitecture.drawRoomPiece(ctx,v,i);return;}
        if(!room&&!ui&&i===0&&photo.complete&&photo.naturalWidth){const [w,h]=bounds(v,i);
          if(ad){const fit=Math.min(w/photo.naturalWidth,h/photo.naturalHeight);const pw=photo.naturalWidth*fit,ph=photo.naturalHeight*fit;ctx.drawImage(photo,v.x-pw/2,v.y-ph/2,pw,ph);return;}
          const ratio=Math.min(photo.naturalWidth/w,photo.naturalHeight/h);
          const sw=w*ratio,sh=h*ratio;
          ctx.drawImage(photo,(photo.naturalWidth-sw)/2,(photo.naturalHeight-sh)/2,sw,sh,v.x-w/2,v.y-h/2,w,h);return;}
        if(!room&&!ui&&i===3){ctx.beginPath();if(v.shape==='مستطيل')ctx.rect(v.x-v.size/2,v.y-v.size/3,v.size,v.size*2/3);else if(v.shape==='مثلث'){ctx.moveTo(v.x,v.y-v.size/2);ctx.lineTo(v.x+v.size/2,v.y+v.size/2);ctx.lineTo(v.x-v.size/2,v.y+v.size/2);ctx.closePath();}else ctx.arc(v.x,v.y,v.size/2,0,Math.PI*2);ctx.fill();return;}
        if(room||ui&&i%2){ctx.fillRect(v.x-v.size*.75,v.y-v.size*.35,v.size*1.5,v.size*.7);ctx.fillStyle='#fff';}
        ctx.font='bold '+(room||ui?16:Math.min(v.size,cover?64:86))+'px Alexandria, Tahoma, Arial, sans-serif';
        ctx.textBaseline='middle';
        ctx.fillText(v.name,v.x,v.y,width-30);
      });
      showSelection();
    }
    function commit(){
      const current=parts[active], [w,h]=bounds(current,active);
      const insetX=room&&detailedRoom&&active<3?20:0,insetY=room&&detailedRoom&&active<3?10:0;
      current.x=Math.round(Math.max(insetX+w/2,Math.min(width-insetX-w/2,current.x)));
      current.y=Math.round(Math.max(insetY+h/2,Math.min(height-insetY-h/2,current.y)));
      if(room&&detailedRoom&&active>=3){
        const walls=[['west',Math.abs(current.x-20)],['east',Math.abs(current.x-420)],['north',Math.abs(current.y-10)],['south',Math.abs(current.y-290)]];
        const nearest=walls.sort((a,b)=>a[1]-b[1])[0][0];current.wall=nearest;
        if(nearest==='west'||nearest==='east'){current.x=nearest==='west'?20:420;current.y=Math.max(35,Math.min(265,current.y));}
        else {current.y=nearest==='north'?10:290;current.x=Math.max(55,Math.min(385,current.x));}
      }
      sync();
      paint();
      saveDesign(parts,canvas.toDataURL('image/jpeg',.82));
    }
    function point(event){
      const box=canvas.getBoundingClientRect();
      return [(event.clientX-box.left)*width/box.width,(event.clientY-box.top)*height/box.height];
    }
    canvas.onpointerdown=event=>{
      if(canvas.closest('fieldset:disabled'))return;
      const [x,y]=point(event);
      const index=parts.findLastIndex((v,i)=>{
        const [w,h]=bounds(v,i);
        return Math.abs(x-v.x)<=w/2+7&&Math.abs(y-v.y)<=h/2+7;
      });
      if(index<0)return;
      active=index;
      drag={x:x-parts[index].x,y:y-parts[index].y};
      canvas.setPointerCapture(event.pointerId);
      sync();
    };
    canvas.onpointermove=event=>{
      if(!drag)return;
      const [x,y]=point(event), [w,h]=bounds(parts[active],active);
      parts[active].x=Math.round(Math.max(w/2,Math.min(width-w/2,x-drag.x)));
      parts[active].y=Math.round(Math.max(h/2,Math.min(height-h/2,y-drag.y)));
      sync();
      paint();
    };
    canvas.onpointerup=()=>{if(drag)commit();drag=null;};
    canvas.onpointercancel=()=>{drag=null;};
    if(advancedCover)window.KhudhaGraphic.coverTests(stage,canvas,parts,recordTest);
    sync();
    paint();
    if(room&&detailedRoom)saveDesign(parts,canvas.toDataURL('image/jpeg',.82));

    // Khudha: Alexandria canvas ready. Re-export after the local font has loaded.
    if(document.fonts?.load){
      Promise.all([document.fonts.load('400 17px Alexandria'),document.fonts.load('700 17px Alexandria')]).then(()=>{
        if(!canvas.isConnected)return;
        paint();
        saveDesign(parts,canvas.toDataURL('image/jpeg',.82));
      }).catch(()=>{});
    }

  }
  function taskFor(slug,step,title) {
    const current=tasks[slug]?.[step-1];
    if (title && current?.title !== title && current?.fields[0]?.type === 'design-project') {
      const legacy = window.KhudhaContent.legacyDesign[slug]?.[step-1];
      return legacy?.title === title ? legacy : null;
    }
    if(['arch','graphic','web-development'].includes(slug) && title && current?.title!==title) {
      const old=(slug==='arch'?window.KhudhaContent.legacyArchitecture:slug==='web-development'?(window.KhudhaContent.legacySoftwareCode?.[step-1]?.title===title?window.KhudhaContent.legacySoftwareCode:window.KhudhaContent.legacySoftware):window.KhudhaContent.legacyGraphic)?.[step-1];
      return old?.title===title?old:null;
    }
    return current;
  }
  function mount(host,slug,step,taskId,onChange,locked=false,storedImage=null,savedSubmission=null,taskTitle=null,sessionId=null) {
    if(slug==='web-development' && (!taskTitle || window.KhudhaSoftwareConcepts?.titles.includes(taskTitle))) return window.KhudhaSoftwareConcepts.mount(host,step,taskId,onChange,locked,savedSubmission);
    if(slug==='web-development' && window.KhudhaSoftware?.titles.includes(taskTitle)) return window.KhudhaSoftware.mount(host,step,taskId,onChange,locked,savedSubmission);
    const task=taskFor(slug,step,taskTitle),roomTask=step===3&&['arch','interiors'].includes(slug),oldKey='khudha.studio.v1.'+taskId,key=roomTask?'khudha.studio.room.v2.'+taskId:oldKey;
    if (task.fields[0]?.type === 'design-project' && !locked) {
      return window.KhudhaDesignProject.mount(host,task,slug,step,taskId,sessionId,onChange);
    }
    const previous=roomTask?read(oldKey):null;
    const data=read(key)||(roomTask&&previous?{layout:previous.layout,0:previous[0],2:previous[1]||'',4:previous[2]||''}:{});
    host.replaceChildren();host.className='card studio-lab';host.hidden=false;
    add(host,'p','ماذا تتعلم؟ '+task.goal);
    const controls=add(host,'fieldset',null,'studio-controls');controls.disabled=locked;
    const status=element('p',null,'studio-feedback');status.setAttribute('role','status');
    const result=element('section',null,'studio-result');result.hidden=true;
    const budgetLabels=['إنستقرام','تيك توك','إعلانات Google'],staffLabels=['الطلب','التحضير','التسليم'];
    const advancedGraphic=slug==='graphic'&&task.title==='صمّم غلافًا يقنع العميل';
    const format=(f,v)=>{if(v==null)return '';if(['design-audit','logo-lab'].includes(f.type))return window.KhudhaGraphic.format(f.type,v);if(['arch-site','arch-zones'].includes(f.type))return window.KhudhaArchitecture.format(f.type,v);if(['image','editor'].includes(f.type))return 'صورة مرفقة';
      if(f.type==='series')return f.items.map((label,i)=>label+'='+v[i]).join('، ');
      if(f.type==='test')return Array.isArray(v)?v.join('، '):'';
      if(f.type==='cleanup')return v||'';
      if(['room','plaza'].includes(f.type))return v.map((c,i)=>(f.type==='room'?['سرير','مكتب','خزانة']:['مقعد','مظلة','لوحة إرشاد'])[i]+' '+(c==null?'—':locations[c%4]+(1+Math.floor(c/4)))).join('، ');
      if(['staff','budget'].includes(f.type))return v.map((x,i)=>(f.type==='staff'?staffLabels:budgetLabels)[i]+' '+x).join('، ');
      return Array.isArray(v)?v.join(' ← '):String(v).replace(/[\r\n]+/g,' ');};
    if(locked && savedSubmission) {
      controls.remove();
      add(host,'h3','المحاولة المحفوظة');
      if(roomTask&&!savedSubmission.includes('بيانات الغرفة · '))add(host,'p','هذه المحاولة قُبلت بقواعد سابقة. ابدأ تجربة جديدة لتطبيق فحص المخطط ومطابقة الأسباب.','studio-feedback');
      savedSubmission.split('\n').filter(s=>!s.startsWith('مرجع الصورة')&&!s.startsWith('بيانات الغلاف')&&!s.startsWith('بيانات الغرفة')).forEach(s=>{
        if(s.startsWith('نتيجة اختبار الشعار · ')){try{const v=JSON.parse(s.slice(s.indexOf(' · ')+3));s='نتيجة اختبار الشعار · '+(v.selected==='wordmark'?'اتجاه الاسم':'اتجاه الرمز')+'؛ اختُبر بحجم صغير وبلون واحد.';}catch{}}
        add(host,'p',s);
      });
      if(storedImage){const img=add(host,'img',null,'studio-upload');img.src=storedImage;img.alt='الصورة المحفوظة مع المحاولة';}
      return {validate:()=>false,setLocked:()=>{},validateSilent:()=>false,summary:()=>savedSubmission,image:()=>undefined};
    }
    function check(){if(advancedGraphic&&!window.KhudhaGraphic.coverReady(data.layout,data.coverTests))return 'اختبر النسخة المصغرة والرمادية بعد آخر تعديل، ثم أضف تفسير قراراتك.';
      for(const [i,f] of task.fields.entries()){const v=data[i];
        if(['design-audit','logo-lab'].includes(f.type)&&!window.KhudhaGraphic.complete(f.type,v))return 'أكمل الاختيار واختباري الشعار قبل إرسال التوصية.';
        if(['arch-site','arch-zones'].includes(f.type)&&!window.KhudhaArchitecture.complete(f.type,v))return 'أكمل القرارات على الخريطة أو ضع الفراغات الأربعة في المخطط.';
        if(f.type==='test'&&(!Array.isArray(v)||!f.items.every(item=>v.includes(item))))return 'شغّل اختباري الموعد العادي وما قبل منتصف الليل.';
        if(f.type==='series'&&(!Array.isArray(v)||v.length!==f.items.length||v.some(x=>!Number.isInteger(+x)||+x<1||+x>999)))return 'أدخل قيمة صحيحة بين 1 و999 لكل ساعة.';
        if(f.type==='cleanup'&&!v)return 'حدّد صفًا وطبّق حذفه، ثم افحص الجدول الناتج.';
        if(v==null||typeof v==='string'&&!v.trim()||Array.isArray(v)&&v.some(x=>x==null||x===''))return 'أكمل «'+f.label+'».';
        if(f.type==='url'){try{const u=new URL(v);if(u.protocol!=='https:'||!['www.figma.com','figma.com'].includes(u.hostname)||!/^\/(design|proto|file|make)\/.+/.test(u.pathname))throw Error();}catch{return 'أضف رابط عرض من Figma.';}}
        if(f.type==='number'&&(!Number.isFinite(+v)||+v<f.min||+v>f.max))return 'أدخل قيمة بين '+f.min+' و'+f.max+'.';
        if(f.type==='budget'&&v.reduce((a,b)=>a+b,0)!==500)return 'وزع 500 ريال كاملة.';
        if(f.type==='staff'&&v.reduce((a,b)=>a+b,0)!==4)return 'وزع 4 موظفين بالضبط.';
      }return '';}
    function summary(){return task.fields.map((f,i)=>f.label+' · '+format(f,data[i])).join('\n')+(roomTask?'\nبيانات الغرفة · '+JSON.stringify(data.layout||null):'')+(advancedGraphic?'\nبيانات الغلاف · '+JSON.stringify(window.KhudhaGraphic.coverReport(data.layout,data.coverTests)):'')+(data.imageHash?'\nمرجع الصورة · '+data.imageHash:'')+(slug==='web-development'&&step===3?'\nوقت التنبيه · '+minutes(data[1],+data[2]):'');}
    function write(){const error=check();onChange(error?'':summary());return save(key,data);}
    function change(i,v){if(slug==='data-analysis'&&step===1&&i===0){delete data[1];controls.querySelector('.studio-cleanup-preview')?.replaceChildren();}data[i]=v;result.hidden=true;status.textContent=write()?'':'تعذّر حفظ المسودة محليًا. يمكنك إرسال المحاولة الآن.';}
    if(task.link){const a=add(controls,'a','افتح '+task.link,'studio-link');a.href=task.link==='Canva'?'https://www.canva.com/':'https://www.figma.com/';a.target='_blank';a.rel='noopener';}
    if(slug==='business-foundations'&&step===2){
      const box=add(controls,'fieldset');add(box,'legend','اختبر أثر السعر على الربح');
      add(box,'p','في هذه المحاكاة تكلفة الكوب 4 ريالات، والمصاريف اليومية الثابتة 100 ريال.');
      const knobs=[['سعر الكوب',8,5,14],['أكواب تتوقع بيعها',20,10,35]].map(([title,v,min,max])=>{const l=add(box,'label',title),n=add(l,'input');n.type='range';n.min=min;n.max=max;n.value=v;return n;});
      const out=add(box,'output');function simulate(){const [price,cups]=knobs.map(n=>+n.value);out.textContent='سعر '+price+' × '+cups+' كوبًا · صافي اليوم '+((price-4)*cups-100)+' ريال';}knobs.forEach(n=>n.oninput=()=>{out.textContent='';});button(box,'احسب نتيجة الإعداد الحالي',simulate);
    }
    if(slug==='data-analysis'&&step===1){
      const box=add(controls,'fieldset');add(box,'legend','افحص السجل ونظّف التكرار');table(box,task.table);
    }
    if(task.table&&!(slug==='data-analysis'&&(step===1||step===3)))table(controls,task.table);
    if(slug==='marketing'&&step===1)art(add(controls,'div',null,'studio-poster'),'posters',0);
    if(slug==='urban'&&step===1){const map=add(controls,'div',null,'urban-map');['المخزن','المدرسة','الحديقة','شارع رئيسي','مواقف','المحطة','مساكن'].forEach(s=>add(map,'span',s));}
    task.fields.forEach((f,i)=>{const group=add(controls,'fieldset');add(group,'legend',f.label);const set=v=>change(i,v);
      if(['design-audit','logo-lab'].includes(f.type)){window.KhudhaGraphic.render(group,f.type,data[i],set);}
      else if(['arch-site','arch-zones'].includes(f.type)){window.KhudhaArchitecture.render(group,f.type,data[i],set);}
      else if(f.type==='editor'){design(group,f.mode,data.layout,(parts,jpeg)=>{data.layout=parts;data.imageHash=Date.now().toString(36);set(jpeg);},roomTask,advancedGraphic,(test,signature)=>{data.coverTests??={};data.coverTests[test]=signature;write();});}
      else if(f.type==='cleanup'){const out=add(group,'div',null,'studio-cleanup-preview');const run=button(group,'طبّق حذف الصف المحدد',()=>{
        const selected=String(data[0]||'');const [head,...rows]=task.table;
        if(!rows.some(row=>String(row[0])===selected)){out.textContent='حدد صفًا أولًا.';return;}
        const remaining=rows.filter(row=>String(row[0])!==selected);
        data[i]=JSON.stringify({removed:selected,remaining});out.replaceChildren();
        add(out,'p','معاينة الجدول بعد حذف الصف '+selected+'. افحص النتيجة قبل إرسال المحاولة.');table(out,[head,...remaining]);change(i,data[i]);
      });run.setAttribute('aria-label',f.label+': طبّق الحذف وافحص الجدول الناتج');}
      else if(f.type==='test'){const done=Array.isArray(data[i])?data[i]:[];const choices=add(group,'div',null,'studio-choices');const testOut=add(group,'output');
        const cases=[['موعد عادي','09:00','normal'],['قبل منتصف الليل','00:05','midnight']];
        cases.forEach(([label,time,key])=>{const b=button(choices,'اختبر: '+label,()=>{if(!data[1]||!data[2]){testOut.textContent='حدد وقت الموعد والمهلة أولًا.';return;}
          const current=Array.isArray(data[i])?data[i]:[];if(!current.includes(label)){current.push(label);data[i]=current;}
          choices.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(current.includes(button.textContent.replace('اختبر: ','')))));
          testOut.textContent=label+' · موعد الاختبار '+time+' · الإرسال المحسوب '+minutes(time,+data[2])+' · '+(data[3]==='بعد حفظ الموعد فقط'?'بعد حفظ الموعد':'قبل الحفظ');change(i,current);});
          b.setAttribute('aria-pressed',String(done.includes(label)));});}
      else if(f.type==='series'){
        const values=Array.isArray(data[i])?data[i].slice():f.values.slice();data[i]=values;
        const wrapper=add(group,'div',null,'studio-table-scroll'),t=add(wrapper,'table',null,'studio-data-table');
        const head=add(add(t,'thead'),'tr');for(const title of ['الساعة','عدد الزيارات']){const th=add(head,'th',title);th.scope='col';}
        const body=add(t,'tbody');
        f.items.forEach((label,j)=>{const row=add(body,'tr');add(add(row,'td'),'bdi',label).dir='ltr';const cell=add(row,'td');
          const n=add(cell,'input');n.type='number';n.min=1;n.max=999;n.value=values[j];n.setAttribute('aria-label','عدد الزيارات عند '+label);
          n.oninput=()=>{values[j]=Math.max(1,Math.min(999,Math.floor(+n.value||1)));n.value=values[j];set(values.slice());};});
      }
      else if(f.type==='choice'){const cards=add(group,'div',null,'studio-choices');
        const renderChoice=(item,j)=>{const b=button(cards,'',()=>{
          set(item);
          [...cards.children].forEach(n=>n.setAttribute('aria-pressed',String(n===b)));});
          if(f.art)art(b,f.art,j);add(b,'span',item);b.setAttribute('aria-pressed',String(data[i]===item));};
        f.items.forEach((item,j)=>renderChoice(item,j));
        if(f.art==='posters'){const a=add(group,'a','مصدر الملصقات · مكتبة الكونغرس');a.href='https://www.loc.gov/free-to-use/travel-posters/';a.target='_blank';a.rel='noopener';}}
      else if(f.type==='order')sortField(group,f,data[i],set);
      else if(f.type==='room'||f.type==='plaza')board(group,f.type,data[i],set);
      else if(['image','editor'].includes(f.type)){const img=add(group,'img',null,'studio-upload');img.alt='معاينة الصورة المرفقة';img.hidden=!data[i]&&!storedImage;if(!img.hidden)img.src=data[i]||storedImage;
        const input=add(group,'input');input.type='file';input.accept='image/jpeg,image/png,image/webp';input.setAttribute('aria-label',f.label);
        let version=0;input.onchange=async()=>{const n=++version;try{const value=await imageData(input.files[0]);const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));if(n!==version)return;data.imageHash=Array.from(new Uint8Array(hash).slice(0,8),b=>b.toString(16).padStart(2,'0')).join('');set(value);img.src=value;img.hidden=false;}catch(e){status.textContent=e.message;}};}
      else if(['staff','budget'].includes(f.type)){const staff=f.type==='staff',labels=staff?staffLabels:budgetLabels,values=data[i]?.slice()||[0,0,0];
        const total=element('p');const caption=()=>total.textContent='المجموع '+values.reduce((a,b)=>a+b,0)+(staff?' من 4 موظفين · السعة '+Math.min(...values.map((x,j)=>x*[30,12,24][j]))+' طلبًا':' من 500 ريال');
        labels.forEach((s,j)=>{const l=add(group,'label',s),n=add(l,'input');n.type='number';n.min=0;n.max=staff?4:500;n.value=values[j];n.oninput=()=>{values[j]=Math.max(0,Math.min(+n.max,Math.floor(+n.value||0)));n.value=values[j];caption();set(values.slice());};});caption();group.append(total);}
      else if(f.type==='margin'){const sample=add(group,'div',null,'stamp-preview');add(sample,'b','بُن');const slider=add(group,'input');slider.type='range';slider.min=1;slider.max=16;slider.value=data[i]||1;slider.setAttribute('aria-label',f.label);const out=add(group,'output');
        const paint=()=>{out.textContent=slider.value+' ملم';sample.style.padding=slider.value*2+'px';};slider.oninput=()=>{paint();set(+slider.value);};paint();}
      else {const n=add(group,f.maxLength>150?'textarea':'input');if(f.maxLength>150)n.rows=3;else n.type=['url','number','time'].includes(f.type)?f.type:'text';n.value=data[i]??'';n.maxLength=f.maxLength||150;n.setAttribute('aria-label',f.label);if(f.min!=null){n.min=f.min;n.max=f.max;}n.oninput=()=>set(n.value);}
    });
    function project(){const err=check();if(err){status.textContent=err;return false;}
      result.replaceChildren();result.hidden=false;add(result,'h3',task.title);
      task.fields.forEach((f,i)=>{if(['image','editor'].includes(f.type)){const img=add(result,'img',null,'studio-upload');img.src=data[i]||storedImage;img.alt=f.label;}else if(f.type==='url'){const a=add(result,'a','مشاهدة نموذج Figma');a.href=data[i];a.rel='noopener';a.target='_blank';}
        else {const p=add(result,'p');add(p,'strong',f.label+' · ');p.append(format(f,data[i]));}});
      if(slug==='web-development'&&step===3){add(result,'h4','قاعدة التنبيه');
        const out=add(result,'output');out.textContent='موعد '+data[0]+' · إرسال عند '+minutes(data[1],+data[2])+' · '+data[3];
        button(result,'تنزيل التذكير للتقويم',()=>downloadReminder(data[0],data[1],data[2]));}

      if(slug==='identity'&&step===3){const samples=add(result,'div',null,'identity-proof');for(const item of ['كيس المخبز','بطاقة المخبز']){const c=add(samples,'div');add(c,'small',item);
        const brand=add(c,'strong',({'سنابل':'⋮','قوس الفرن':'∩','رغيف دائري':'○'})[data[3]]+' '+data[0]);brand.style.fontWeight=data[2]==='سميك'?'900':'500';brand.style.fontFamily=data[2]==='مزخرف'?'serif':'sans-serif';}}
      if(slug==='data-analysis'&&step===3){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 360 160');svg.setAttribute('role','img');svg.setAttribute('aria-label','رسم لعدد الزيارات الذي أدخلته');
        const values=(data[2]||[18,39,24]).map(Number),max=Math.max(...values),xs=[70,180,290],labels=['9:00','10:00','11:00'];
        if(data[0]==='أعمدة')values.forEach((v,i)=>{const h=Math.max(4,90*v/max),bar=document.createElementNS(svg.namespaceURI,'rect');bar.setAttribute('x',xs[i]-19);bar.setAttribute('y',115-h);bar.setAttribute('width',38);bar.setAttribute('height',h);bar.setAttribute('rx',5);bar.setAttribute('fill','#7654ad');svg.append(bar);});
        else{const pts=values.map((v,i)=>xs[i]+','+(115-90*v/max)).join(' '),line=document.createElementNS(svg.namespaceURI,'polyline');line.setAttribute('points',pts);line.setAttribute('fill','none');line.setAttribute('stroke','#7654ad');line.setAttribute('stroke-width','4');svg.append(line);values.forEach((v,i)=>{const dot=document.createElementNS(svg.namespaceURI,'circle');dot.setAttribute('cx',xs[i]);dot.setAttribute('cy',115-90*v/max);dot.setAttribute('r',6);dot.setAttribute('fill','#7654ad');svg.append(dot);});}
        labels.forEach((label,i)=>{const caption=document.createElementNS(svg.namespaceURI,'text');caption.setAttribute('x',xs[i]);caption.setAttribute('y','145');caption.setAttribute('text-anchor','middle');caption.textContent=label+' · '+values[i];svg.append(caption);});result.append(svg);}
      if(slug==='urban'&&step===3){const grid=add(result,'div',null,'studio-grid');for(let c=0;c<16;c++)add(grid,'span',Math.floor(c/4)===1?'ممر':['مقعد','مظلة','لوحة'][data[0].indexOf(c)]||'·');}
      if(slug==='operations'&&step===3)table(result,[['المحطة','السعة'],...staffLabels.map((s,i)=>[s,String(data[0][i]*[30,12,24][i])])]);
      if(step===3)button(result,'تنزيل المشروع',()=>{
        const doc=document.implementation.createHTMLDocument(task.title);doc.documentElement.lang='ar';doc.documentElement.dir='rtl';const copy=result.cloneNode(true);copy.querySelectorAll('button').forEach(b=>b.remove());doc.body.append(copy);const style=doc.createElement('style');style.textContent='body{font:18px/1.7 sans-serif;max-width:720px;margin:3rem auto;padding:16px}img,svg{max-width:100%}.studio-grid{display:grid;grid-template-columns:repeat(4,1fr)}.studio-grid span,td,th,.identity-proof div{padding:12px;border:1px solid #bbb}.identity-proof strong{display:block;font-size:2rem}';doc.head.append(style);
        const url=URL.createObjectURL(new Blob(['<!doctype html>'+doc.documentElement.outerHTML],{type:'text/html;charset=utf-8'}));const a=element('a');a.href=url;a.download=slug+'-project.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);});
      return true;}
    if(step===3)button(host,slug==='business-foundations'?'اعرض مشروعي':'عاين المشروع',project);
    host.append(status,result);
    return {validateSilent:()=>!check(),validate:()=>{const e=check();if(e){status.textContent=e;host.scrollIntoView({block:'center'});}return !e;},image:()=>{const i=task.fields.findIndex(f=>['image','editor'].includes(f.type));return i>=0?data[i]?.split(',')[1]:undefined;},setLocked:v=>{controls.disabled=v;},summary,project};
  }
  return {introduction,trackInfo,mount,taskFor};
})();
