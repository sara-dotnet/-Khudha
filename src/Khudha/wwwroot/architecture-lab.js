window.KhudhaArchitecture = (() => {
  const edges = {north:'الحديقة الشمالية',east:'ممر المشاة الشرقي',south:'خدمة السيارات الجنوبية',west:'الشارع الغربي المزدحم'};
  const zones = {reading:'قاعة القراءة',reception:'الاستقبال',activities:'قاعة الأنشطة',services:'الخدمات'};
  const slots = {nw:'الجناح الشمالي الغربي',ne:'الجناح الشمالي الشرقي',sw:'الجناح الجنوبي الغربي',se:'الجناح الجنوبي الشرقي'};
  const create=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
  function button(parent,text,action,cls){const b=create('button',text,cls);b.type='button';b.onclick=action;parent.append(b);return b;}
  function validSite(value){return value && Object.hasOwn(edges,value.entrance) && Object.hasOwn(edges,value.reading);}
  function validZones(value){return value && Object.keys(zones).every(k=>Object.hasOwn(slots,value[k])) && new Set(Object.keys(zones).map(k=>value[k])).size===4;}
  function siteResults(value){return [value?.entrance==='east',value?.reading==='north'];}
  function zoneResults(value){return [!!validZones(value)&&['ne','se'].includes(value.reception),!!validZones(value)&&['nw','ne'].includes(value.reading)&&['sw','se'].includes(value.activities)];}
  function format(type,value){
    if(type==='arch-site')return 'المدخل='+ (edges[value?.entrance]||'لم يحدد')+'؛ القراءة='+(edges[value?.reading]||'لم تحدد');
    return Object.entries(zones).map(([k,v])=>v+'='+(slots[value?.[k]]||'لم يحدد')).join('؛ ');
  }
  function complete(type,value){return type==='arch-site'?!!validSite(value):!!validZones(value);}
  function renderSite(group,initial,change){
    const value={entrance:initial?.entrance||null,reading:initial?.reading||null};let active='entrance';
    const brief=create('p','موقع افتراضي لمكتبة الحي. اختر نوع القرار، ثم اضغط إحدى جهات الأرض.');group.append(brief);
    const modes=create('div',null,'arch-actions');group.append(modes);
    const modesButtons={};
    for(const [key,label] of [['entrance','حدد المدخل الرئيسي'],['reading','حدد واجهة القراءة']])modesButtons[key]=button(modes,label,()=>{active=key;paint();});
    const map=create('div',null,'arch-site-map');map.setAttribute('aria-label','موقع المكتبة والطرق المحيطة');group.append(map);
    const center=create('div',null,'arch-building');center.innerHTML='<svg viewBox="0 0 240 120" aria-hidden="true"><path d="M24 98V35l74-20 112 20v63Z" fill="none" stroke="currentColor" stroke-width="3"/><path d="m24 35 112 18 74-18M136 53v45M45 55v20m25-15v20m25-15v20m70-24v21m22-26v21" fill="none" stroke="currentColor" stroke-width="3"/></svg>';
    center.append(create('strong','أرض المكتبة'));map.append(center);
    const edgeButtons={};
    for(const [key,label] of Object.entries(edges))edgeButtons[key]=button(map,label,()=>{value[active]=key;change({...value});paint();},'arch-edge arch-edge-'+key);
    const summary=create('div',null,'arch-decision-summary');group.append(summary);
    const out=create('div',null,'arch-test-feedback');out.setAttribute('role','status');group.append(out);
    function paint(){
      for(const [key,b] of Object.entries(modesButtons))b.setAttribute('aria-pressed',String(active===key));
      for(const [key,b] of Object.entries(edgeButtons)){
        b.setAttribute('aria-pressed',String(value[active]===key));b.setAttribute('aria-label',edges[key]+(value.entrance===key?'، المدخل المختار':'')+(value.reading===key?'، واجهة القراءة المختارة':''));
        b.replaceChildren(create('span',edges[key]));
        if(value.entrance===key)b.append(create('small','المدخل'));
        if(value.reading===key)b.append(create('small','القراءة'));
      }
      summary.replaceChildren(create('p','المدخل: '+(edges[value.entrance]||'اختر جهة')),create('p','واجهة القراءة: '+(edges[value.reading]||'اختر جهة')));out.replaceChildren();
    }
    button(group,'اختبر قرارات الموقع',()=>{
      out.replaceChildren();if(!validSite(value)){out.append(create('p','حدد المدخل وواجهة القراءة أولًا.'));return;}
      const results=siteResults(value);
      out.append(create('p',results[0]?'وصول الزائر: المدخل متصل بممر المشاة.':'طريق الزائر: ابحث عن طريق للمشاة لا يختلط بحركة السيارات. تتبّع الخطوط في الخريطة قبل تغيير المدخل.'));
      out.append(create('p',results[1]?'هدوء القراءة: اختيارك مناسب لأن الجهة أقل ضوضاء.':'هدوء القراءة: قارن مصادر الصوت والحركة حول اختيارك. أي جهة تساعد القارئ على التركيز؟'));
    },'arch-test-button');paint();
  }
  function renderZones(group,initial,change){
    const value={};for(const key of Object.keys(zones))value[key]=Object.hasOwn(slots,initial?.[key])?initial[key]:null;
    let selected='reading',dragged=null;
    group.append(create('p','اختر غرفة ثم اضغط مكانها في المخطط، أو اسحبها إليه. إذا كان المكان مشغولًا ستتبادل الغرفتان المكان.'));
    const palette=create('div',null,'arch-zone-palette');group.append(palette);
    const plan=create('div',null,'arch-library-plan');plan.setAttribute('aria-label','مخطط مكتبة: الحديقة شمالًا، الشارع غربًا، والمدخل شرقًا');group.append(plan);
    plan.append(create('div','الحديقة الهادئة','arch-plan-garden'),create('div','الشارع المزدحم','arch-plan-road'));
    const buttons={};
    for(const key of Object.keys(slots))buttons[key]=button(plan,'',()=>place(key),'arch-zone arch-zone-'+key);
    const corridor=create('div','الممر المشترك','arch-corridor');plan.append(corridor,create('div','مدخل الزوار','arch-entrance'));
    const route=create('div','', 'arch-visitor-route');route.setAttribute('aria-hidden','true');plan.append(route);
    const actions=create('div',null,'arch-actions');group.append(actions);
    const out=create('div',null,'arch-test-feedback');out.setAttribute('role','status');group.append(out);
    function place(key){
      const occupant=Object.keys(zones).find(k=>value[k]===key && k!==selected), old=value[selected];
      if(occupant)value[occupant]=old;
      value[selected]=key;change({...value});paint();
    }
    function paint(){
      palette.replaceChildren();out.replaceChildren();route.className='arch-visitor-route';
      for(const [key,label] of Object.entries(zones)){
        const b=button(palette,label,()=>{selected=key;paint();palette.querySelector('[data-piece="'+key+'"]')?.focus();},'arch-zone-piece');b.dataset.piece=key;b.setAttribute('aria-pressed',String(selected===key));
        b.draggable=true;b.ondragstart=e=>{dragged=key;selected=key;e.dataTransfer.setData('text/plain',key);};b.ondragend=()=>{dragged=null;};
        b.append(create('small',value[key]?slots[value[key]]:'لم يوضع بعد'));
      }
      for(const [key,b] of Object.entries(buttons)){
        const occupant=Object.keys(zones).find(k=>value[k]===key);b.replaceChildren(create('small',slots[key]),create('strong',occupant?zones[occupant]:'ضع غرفة هنا'));
        b.setAttribute('aria-label',slots[key]+'، '+(occupant?zones[occupant]:'فارغ')+'، ضع '+zones[selected]);b.classList.toggle('arch-zone-filled',!!occupant);
        b.ondragover=e=>{if(dragged)e.preventDefault();};b.ondrop=e=>{e.preventDefault();if(dragged){selected=dragged;place(key);dragged=null;}};
      }
    }
    function test(kind){
      out.replaceChildren();if(!validZones(value)){out.append(create('p','ضع الغرف الأربعة في المخطط أولًا.'));return;}
      const destination=value[kind==='reader'?'reading':'activities'];
      route.className='arch-visitor-route arch-route-active';
      const area=plan.getBoundingClientRect(), entry=plan.querySelector('.arch-entrance').getBoundingClientRect(), hall=corridor.getBoundingClientRect();
      const reception=buttons[value.reception].getBoundingClientRect(), target=buttons[destination].getBoundingClientRect();
      const center=rect=>[rect.left-area.left+rect.width/2,rect.top-area.top+rect.height/2];
      const [ex,ey]=center(entry),[rx,ry]=center(reception),[tx,ty]=center(target),hy=hall.top-area.top+hall.height/2;
      const d='M '+ex+' '+ey+' L '+rx+' '+hy+' L '+rx+' '+ry+' L '+rx+' '+hy+' L '+tx+' '+hy+' L '+tx+' '+ty;
      const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
      svg.setAttribute('viewBox','0 0 '+area.width+' '+area.height);path.setAttribute('d',d);path.setAttribute('fill','none');path.setAttribute('stroke','var(--purple)');path.setAttribute('stroke-width','4');path.setAttribute('stroke-dasharray','8 5');svg.append(path);
      if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){const dot=document.createElementNS(ns,'circle');dot.setAttribute('r','6');dot.setAttribute('fill','var(--purple)');const motion=document.createElementNS(ns,'animateMotion');motion.setAttribute('dur','3s');motion.setAttribute('repeatCount','2');motion.setAttribute('path',d);dot.append(motion);svg.append(dot);}
      route.replaceChildren(svg);
      out.append(create('p','رحلة الزائر: المدخل ← '+(['ne','se'].includes(value.reception)?'الاستقبال':'الممر؛ الاستقبال ليس بجوار المدخل')+' ← '+zones[kind==='reader'?'reading':'activities']+' في '+slots[destination]+'.'));
      const checks=zoneResults(value);
      out.append(create('p',checks[0]?'الوصول: الاستقبال قريب من المدخل ويسهل العثور عليه.':'الوصول: يحتاج الزائر إلى الوصول للاستقبال بسهولة. تتبّع خطواته من المدخل إلى الغرفة التي اخترتها.'));
      out.append(create('p',checks[1]?'الهدوء والحركة: فصلت القراءة عن الأنشطة، ويمكن الوصول إلى الغرف من الممر.':'الهدوء والحركة: راجع قرب القراءة من مصادر الصوت. الأنشطة قد تصدر ضوضاء، أما الخدمات فيهمها سهولة الوصول أكثر من الإطلالة.'));
    }
    button(actions,'اختبر رحلة قارئ',()=>test('reader'),'arch-test-button');button(actions,'اختبر رحلة مشارك في نشاط',()=>test('activity'),'arch-test-button');paint();
  }
  function render(group,type,initial,change){group.classList.add('arch-interactive');return type==='arch-site'?renderSite(group,initial,change):renderZones(group,initial,change);}
  function roomBaseBounds(v,i){
    const size=Number(v.size)||32;
    const shape=i===0?[size,size*2]:i===1?[Math.max(50,size*1.8),Math.max(38,size*1.25)]:i===2?[Math.max(55,size*1.9),Math.max(26,size*.85)]:i===3?[Math.max(36,size)*2,Math.max(36,size)*2]:[Math.max(48,size*2),12];
    return i===4&&['east','west'].includes(v.wall)?[shape[1],shape[0]]:shape;
  }
  function drawRoomPieceBase(ctx,v,i){
    const [w,h]=roomBaseBounds(v,i),x=v.x-w/2,y=v.y-h/2;
    ctx.save();ctx.lineWidth=2;ctx.strokeStyle='#342d3d';ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='top';
    const box=(a,b,c,d,fill='#fff')=>{ctx.fillStyle=fill;ctx.fillRect(a,b,c,d);ctx.strokeRect(a,b,c,d);};
    if(i===0){box(x,y,w,h);box(x+5,y+5,w/2-8,h*.18,'#eee7f6');box(x+w/2+3,y+5,w/2-8,h*.18,'#eee7f6');box(x+3,y+h*.29,w-6,h*.66,v.color);ctx.beginPath();ctx.moveTo(x+3,y+h*.41);ctx.lineTo(x+w-3,y+h*.41);ctx.stroke();}
    if(i===1){box(x,y,w,h*.65,'#eee7f6');box(x+w*.3,y+h*.08,w*.4,h*.28,v.color);ctx.beginPath();ctx.moveTo(x+w*.23,y+h*.48);ctx.lineTo(x+w*.77,y+h*.48);ctx.stroke();ctx.fillStyle='#fff';ctx.beginPath();ctx.ellipse(v.x,y+h*.87,w*.19,h*.18,0,0,Math.PI*2);ctx.fill();ctx.stroke();}
    if(i===2){box(x,y,w,h,'#eee7f6');ctx.beginPath();ctx.moveTo(v.x,y);ctx.lineTo(v.x,y+h);ctx.moveTo(v.x-6,y+h*.4);ctx.lineTo(v.x-6,y+h*.65);ctx.moveTo(v.x+6,y+h*.4);ctx.lineTo(v.x+6,y+h*.65);ctx.stroke();}
    if(i===3){
      ctx.save();ctx.translate(v.x,v.y);const rotation={north:0,east:Math.PI/2,south:Math.PI,west:-Math.PI/2};ctx.rotate(rotation[v.wall]||0);
      const radius=w/2;ctx.fillStyle='#fff';ctx.fillRect(-radius,-4,radius,8);ctx.strokeStyle=v.color;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-radius,0);ctx.lineTo(-radius,radius);ctx.stroke();
      ctx.lineWidth=1.5;ctx.setLineDash([4,3]);ctx.beginPath();ctx.arc(-radius,0,radius,0,Math.PI/2);ctx.stroke();ctx.restore();
    }
    if(i===4){box(x,y,w,h);ctx.strokeStyle=v.color;ctx.beginPath();
      if(['east','west'].includes(v.wall)){ctx.moveTo(x+w/2,y);ctx.lineTo(x+w/2,y+h);for(const a of [1,2,3]){ctx.moveTo(x,y+h*a/4);ctx.lineTo(x+w,y+h*a/4);}}
      else {ctx.moveTo(x,y+h/2);ctx.lineTo(x+w,y+h/2);for(const a of [1,2,3]){ctx.moveTo(x+w*a/4,y);ctx.lineTo(x+w*a/4,y+h);}}ctx.stroke();}

    ctx.font='12px Alexandria,Tahoma,Arial,sans-serif';ctx.fillStyle='#342d3d';if(v.name)ctx.fillText(v.name,Math.max(36,Math.min(404,v.x)),Math.min(283,y+h+4),Math.max(w,62));ctx.restore();
  }
  function roomBounds(v,i){
    const [w,h]=roomBaseBounds(v,i),angle=(Number(v.rotation)||0)*Math.PI/180;
    const c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
    return [w*c+h*s,w*s+h*c];
  }
  function drawRoomPiece(ctx,v,i){
    ctx.save();ctx.translate(v.x,v.y);ctx.rotate((Number(v.rotation)||0)*Math.PI/180);
    drawRoomPieceBase(ctx,{...v,x:0,y:0,name:''},i);ctx.restore();
    const [w,h]=roomBounds(v,i);ctx.save();ctx.font='12px Alexandria,Tahoma,Arial,sans-serif';ctx.fillStyle='#342d3d';ctx.textAlign='center';ctx.textBaseline='top';
    ctx.fillText(v.name,Math.max(36,Math.min(404,v.x)),Math.min(283,v.y+h/2+4),Math.max(w,62));ctx.restore();
  }
  return {render,format,complete,siteResults,zoneResults,roomBounds,drawRoomPiece};
})();
