// Turns the "Liahona - Impressions Corpus" sheet (downloaded as CSV) into Liahona notes.
// Pure functions only, so the same code runs in the app and in node tests.
// The corpus itself is private and is never committed to this public repo.

export function parseCSV(text){
  const rows=[];let row=[],field='',quoted=false;
  text=text.replace(/^﻿/,'');
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){
      if(c==='"'){if(text[i+1]==='"'){field+='"';i++}else quoted=false}
      else field+=c;
    }else if(c==='"')quoted=true;
    else if(c===','){row.push(field);field=''}
    else if(c==='\n'||c==='\r'){
      if(c==='\r'&&text[i+1]==='\n')i++;
      row.push(field);rows.push(row);row=[];field='';
    }else field+=c;
  }
  if(field!==''||row.length){row.push(field);rows.push(row)}
  return rows;
}

const REQUIRED=['entry_id','text','status'];
const STATUSES=['Raw impression','Finished impression'];
// Theme labels match the app's own filing style: "Family", "Jesus Christ".
const title=s=>(s||'').trim().replace(/(^|\s)\S/g,m=>m.toUpperCase());
const list=s=>(s||'').split(/;\s*/).map(x=>x.trim()).filter(Boolean);

// Returns {notes, skippedBlank, duplicates, errors}. Throws if the header is not the corpus header.
export function corpusToNotes(text,sync){
  const [header,...body]=parseCSV(text);
  const missing=REQUIRED.filter(k=>!header||!header.includes(k));
  if(missing.length)throw Error('This is not the Liahona corpus CSV (missing column: '+missing.join(', ')+').');
  const seen=new Set(),notes=[],duplicates=[],errors=[];let skippedBlank=0;
  for(const cells of body){
    const r=Object.fromEntries(header.map((k,i)=>[k,cells[i]??'']));
    const id=r.entry_id.trim();
    if(!id&&!r.text.trim()){skippedBlank++;continue}
    if(!id||!r.text.trim()){errors.push('Row '+(r.sheet_row||'?')+': missing id or text');continue}
    if(seen.has(id)){duplicates.push(id);continue}
    if(!STATUSES.includes(r.status)){errors.push(id+': unknown status "'+r.status+'"');continue}
    seen.add(id);
    notes.push({
      id,
      created:r.date_text.trim()||r.era.trim()||'Date not recorded',
      text:r.text,
      mode:r.filed_via==='texted impression'?'Text':'Legacy import',
      status:r.status,
      themes:[...new Set([r.theme_primary,r.theme_secondary_1,r.theme_secondary_2].map(title).filter(Boolean))],
      tags:list(r.theme_tags),
      people:list(r.people),
      context:r.source_type&&r.source_type!=='not recorded'?r.source_type:'',
      reference:list(r.scripture_refs_normalized).join('; '),
      legacy:r.filed_via==='bulk migration',
      era:r.era||'',
      entryNumber:Number(r.entry_number)||null,
      sync,
      reflections:[]
    });
  }
  notes.sort((a,b)=>(b.entryNumber||0)-(a.entryNumber||0));
  return {notes,skippedBlank,duplicates,errors};
}
