window.KhudhaGraphic = (() => {
 const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
 const button=(host,label,fn)=>{const b=make('button',label);b.type='button';b.onclick=fn;host.append(b);return b;};
 function renderAudit(group,initial,change){
  const poster=make('div',null,'graphic-audit-poster');poster.append(make('strong','دخول مجاني','audit-promo'),make('h3','معرض الزهور'),make('p','اكتشف عالم النبات والصورة واللون'),make('p','18 ديسمبر 2026 · 5 مساءً','audit-date'),make('p','مكتبة المدرسة · الدعوة للجميع'));group.append(poster);
  group.append(make('p','افحص التصميم: أي عنصر تريد تحسينه؟ اربط اختيارك بملاحظة واضحة في الحقل التالي.'));
  const options=make('div',null,'graphic-actions');group.append(options);let selected=initial;
  const buttons=[];for(const [id,label] of [['title','العنوان'],['date','الموعد'],['promo','عبارة الدخول المجاني']]){
   const b=button(options,label,()=>{selected=id;change(id);paint();});b.dataset.option=id;buttons.push(b);
  }
  function paint(){buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.option===selected)));}paint();
 }
 function logo(host,kind){
  const node=make('div',null,'graphic-logo '+(kind==='symbol'?'graphic-logo-symbol':'graphic-logo-word'));
  if(kind==='symbol'){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 100 70');svg.setAttribute('aria-hidden','true');svg.innerHTML='<path d="M18 24h55v14c0 25-55 25-55 0Zm55 2h12c14 0 14 20-12 20" fill="none" stroke="currentColor" stroke-width="7"/><path d="M39 18C25 0 61-4 58 12c-3 10-16 10-19 6Z" fill="currentColor"/>';node.append(svg);}
  node.append(make('strong','بُن'),make('small','مقهى الحي'));host.append(node);return node;
 }
 function renderLogo(group,initial,change){
  const value={selected:initial?.selected||null,small:!!initial?.small,mono:!!initial?.mono};
  const samples=make('div',null,'graphic-logo-comparison');group.append(samples);
  for(const [key,title] of [['wordmark','اتجاه يعتمد الاسم'],['symbol','اتجاه يعتمد الرمز']]){const card=make('article');card.append(make('h4',title));logo(card,key);samples.append(card);}
  const controls=make('div',null,'graphic-actions');group.append(controls);
  const size=button(controls,'اختبر الحجم الصغير',()=>{value.small=true;samples.classList.add('is-small');change({...value});paint();});
  const mono=button(controls,'اختبر لونًا واحدًا',()=>{value.mono=true;samples.classList.add('is-mono');change({...value});paint();});
  button(controls,'اعرض الحجم الكبير',()=>samples.classList.remove('is-small'));
  const out=make('p');out.setAttribute('role','status');group.append(out);
  const choose=make('div',null,'graphic-actions');group.append(make('p','أي اتجاه توصي به للكوب؟ برّر اختيارك في الحقل التالي.'),choose);
  const selections={};for(const [key,label] of [['wordmark','اتجاه الاسم'],['symbol','اتجاه الرمز']])selections[key]=button(choose,label,()=>{value.selected=key;change({...value});paint();});
  function paint(){size.setAttribute('aria-pressed',String(value.small));mono.setAttribute('aria-pressed',String(value.mono));Object.entries(selections).forEach(([k,b])=>b.setAttribute('aria-pressed',String(value.selected===k)));out.textContent=(value.small?'تم اختبار التصغير. ':'')+(value.mono?'تم اختبار اللون الواحد.':'');}
  if(value.small)samples.classList.add('is-small');if(value.mono)samples.classList.add('is-mono');paint();
 }
 function complete(type,value){return type==='design-audit'?['title','date','promo'].includes(value):!!value&&['wordmark','symbol'].includes(value.selected)&&value.small===true&&value.mono===true;}
 function format(type,value){return type==='design-audit'?({title:'العنوان',date:'الموعد',promo:'عبارة الدخول المجاني'})[value]||'':JSON.stringify(value);}
 function coverReport(layout,tests={}){const signature=JSON.stringify(layout);return {layout,thumbnail:tests.thumbnail===signature,grayscale:tests.grayscale===signature};}
 function coverReady(layout,tests){return Array.isArray(layout)&&coverReport(layout,tests).thumbnail&&coverReport(layout,tests).grayscale;}
 function coverChecks(parts){
  if(!Array.isArray(parts)||parts.length!==6)return false;
  const expected={1:'أسرار الحديقة',2:'حكايات من عالم النبات',4:'نور سالم',5:'الطبعة الأولى 2026'};
  return Object.entries(expected).every(([i,name])=>parts[i]?.name===name)&&parts.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.size)&&p.x>=0&&p.x<=440&&p.y>=0&&p.y<=580&&p.size>0&&p.size<=300)&&parts[1].size>Math.max(parts[2].size,parts[4].size,parts[5].size);
 }
 function coverTests(stage,canvas,parts,record){
  const actions=make('div',null,'graphic-actions'),previews=make('div',null,'graphic-proof-grid');stage.append(actions,previews);
  for(const [id,label] of [['thumbnail','اختبر نسخة مصغرة'],['grayscale','اختبر التدرج الرمادي']])button(actions,label,()=>{
   let preview=previews.querySelector('[data-proof="'+id+'"]');if(!preview){preview=make('figure');preview.dataset.proof=id;previews.append(preview);}
   const image=new Image();image.src=canvas.toDataURL('image/jpeg',.82);image.alt=label;image.className='graphic-proof '+(id==='grayscale'?'graphic-grayscale':'graphic-thumbnail');
   preview.replaceChildren(image,make('figcaption',label));record(id,JSON.stringify(parts));
  });
 }
 return {render:(group,type,value,change)=>type==='design-audit'?renderAudit(group,value,change):renderLogo(group,value,change),complete,format,coverTests,coverReport,coverReady,coverChecks};
})();
