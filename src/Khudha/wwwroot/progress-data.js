window.KhudhaProgressData = (() => {
 function normalize(value){return String(value||'').normalize('NFKC').trim().replace(/\s+/g,' ');}
 function group(records,currentId=null){
  const bySlug=new Map();
  // Older guest records have names but no slug. Match them to a unique modern name when possible.
  const aliases=new Map();for(const r of records)if(r.fieldSlug){const key=normalize(r.name),values=aliases.get(key)||new Set();values.add(r.fieldSlug);aliases.set(key,values);}
  for(const record of records){
   if(!record.tasks?.length)continue;
   const sameName=aliases.get(normalize(record.name));
   const slug=record.fieldSlug||(sameName?.size===1?[...sameName][0]:null);
   const stage=record.stage==='university'?'university':'school';
   const key=stage+'|'+(slug?'slug:'+slug:'name:'+normalize(record.name));
   const bucket=bySlug.get(key)||[];bucket.push(record);bySlug.set(key,bucket);
  }
  return [...bySlug.values()].map(records=>{
   const ordered=records.map((record,index)=>({record,index})).sort((a,b)=>{
    const left=Date.parse(a.record.linkedAt||''),right=Date.parse(b.record.linkedAt||'');
    return Number.isFinite(left)&&Number.isFinite(right)&&left!==right?right-left:a.index-b.index;
   }).map(x=>x.record);
   return {record:ordered.find(r=>r.id===currentId)||ordered[0],attempts:ordered};
  });
 }
 return {group};
})();
