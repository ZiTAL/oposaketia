import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean,pdfText,stableId} from './shared';
import {
  MPTMD_PROCESSES_INDEX,
  parseMptmdProcessDocuments,
  parseMptmdProcessLinks,
  type MptmdPdfDocument,
} from './mptmd-navarra';

export {MPTMD_PROCESSES_INDEX};

const MAX_PAGES=80;

type PaisVascoProvince='Araba / Álava'|'Bizkaia'|'Gipuzkoa';

export type MptmdPaisVascoPost={
  code:string;
  destination:'delegacion'|'subdelegacion';
  center:string;
  province:PaisVascoProvince;
  locality:string;
};

export type MptmdPaisVascoAssignments={
  count:number;
  codes:string[];
  posts:MptmdPaisVascoPost[];
};

function localityFor(chunk:string):{locality:string;province:PaisVascoProvince}|null{
  const candidates:Array<[number,string,PaisVascoProvince]>=[
    [chunk.search(/\bVITORIA\s*-\s*GASTEIZ\b/),'Vitoria-Gasteiz','Araba / Álava'],
    [chunk.search(/\bBILBAO\b/),'Bilbao','Bizkaia'],
    [chunk.search(/\bDONOSTIA\s*-\s*SAN\s+SEBASTIAN\b/),'Donostia-San Sebastián','Gipuzkoa'],
  ];
  const present=candidates.filter(([index])=>index>=0).toSorted((a,b)=>a[0]-b[0]);
  if(!present.length)return null;
  const [,locality,province]=present[0];
  return {locality,province};
}

function provinceFromDestination(match:string):PaisVascoProvince|null{
  if(/ARABA|ALAVA/.test(match))return 'Araba / Álava';
  if(/BIZKAIA/.test(match))return 'Bizkaia';
  if(/GIPUZKOA|GUIPUZCOA/.test(match))return 'Gipuzkoa';
  return null;
}

export function findPaisVascoDelegationAssignments(text:string):MptmdPaisVascoAssignments{
  const flat=normalize(text).toUpperCase().replace(/\s+/g,' ');
  const destination=/\b(?:DEL|SUBDEL)\.?\s*GOB\.?\s*EN\s+(?:EL\s+PAIS\s+VASCO|ARABA\s*\/\s*ALAVA|ALAVA|ARABA|BIZKAIA|GIPUZKOA|GUIPUZCOA)(?:\s*[-–]\s*S\.?\s*GRAL\.?)?/g;
  const matches=[...flat.matchAll(destination)];
  const posts:MptmdPaisVascoPost[]=[];
  for(const [index,match] of matches.entries()){
    const end=matches[index+1]?.index??flat.length;
    const chunk=flat.slice(match.index,Math.min(end,match.index+260));
    const code=chunk.match(/\bMPT\s*\d+\b/)?.[0]?.replace(/\s+/g,'')??'';
    const place=localityFor(chunk);
    if(!code||!place)continue;
    const destinationType=match[0].startsWith('SUBDEL')?'subdelegacion':'delegacion';
    const expectedProvince=provinceFromDestination(match[0]);
    if(expectedProvince&&expectedProvince!==place.province)continue;
    const center=destinationType==='delegacion'
      ?'DEL.GOB. EN EL PAIS VASCO - S.GRAL.'
      :`SUBDEL.GOB. EN ${place.province==='Araba / Álava'?'ARABA/ALAVA':place.province.toUpperCase()} - S.GRAL.`;
    posts.push({code,destination:destinationType,center,province:place.province,locality:place.locality});
  }
  return {count:posts.length,codes:[...new Set(posts.map(post=>post.code).filter(Boolean))],posts};
}

function extractGroups(text:string):string{
  const flat=normalize(text).toUpperCase().replace(/\s+/g,' ');
  const match=flat.match(/GRUPOS PROFESIONALES\s+((?:M3|M2|M1|E2|E1|E0)(?:\s*(?:,|Y)\s*(?:M3|M2|M1|E2|E1|E0))*)/);
  if(!match)return 'Sin clasificar';
  return match[1].replace(/\s*,\s*/g,', ').replace(/\s+Y\s+/g,' y ').replace(/\s+/g,' ');
}

function joinSpanish(items:string[]):string{
  if(items.length<=1)return items[0]??'';
  return `${items.slice(0,-1).join(', ')} y ${items.at(-1)}`;
}

function centerSummary(posts:MptmdPaisVascoPost[]):string{
  const groups=new Map<string,{count:number;label:string;province:PaisVascoProvince}>();
  for(const post of posts){
    const key=`${post.destination}:${post.province}:${post.locality}`;
    const label=post.destination==='delegacion'
      ?`${post.locality} (Delegación del Gobierno en el País Vasco)`
      :`${post.locality} (Subdelegación del Gobierno en ${post.province})`;
    const existing=groups.get(key);
    groups.set(key,{count:(existing?.count??0)+1,label,province:post.province});
  }
  const order:Record<PaisVascoProvince,number>={'Araba / Álava':0,'Bizkaia':1,'Gipuzkoa':2};
  return joinSpanish([...groups.values()]
    .toSorted((a,b)=>order[a.province]-order[b.province])
    .map(group=>`${group.count} en ${group.label}`));
}

function canonicalLocalities(posts:MptmdPaisVascoPost[]):string{
  const order:Record<PaisVascoProvince,number>={'Araba / Álava':0,'Bizkaia':1,'Gipuzkoa':2};
  const localities=[...new Map(posts
    .toSorted((a,b)=>order[a.province]-order[b.province])
    .map(post=>[post.locality,post.province] as const)).entries()];
  return localities.map(([locality])=>locality).join(' / ');
}

export function parseMptmdPaisVascoCall(html:string,pageUrl:string,now:string,documents:MptmdPdfDocument[]):Call|null{
  const matches=documents
    .map(document=>({document,assignments:findPaisVascoDelegationAssignments(document.text)}))
    .filter(item=>item.assignments.count>0);
  if(!matches.length)return null;
  const primary=matches[0].assignments,primaryDocument=matches[0].document;
  const $=load(html),heading=clean($('h1').first().text());
  if(!heading)throw new Error('La página de procesos selectivos del MPTMD no tiene título identificable');
  const body=normalize(clean($('body').text()));
  const provinces=[...new Set(primary.posts.map(post=>post.province))];
  const call=baseCall('mptmd-pais-vasco',pageUrl,now,'Euskadi');
  call.id=stableId('mptmd-pais-vasco',primaryDocument.url);
  call.title=heading;
  call.organization='Ministerio de Política Territorial y Memoria Democrática';
  call.province=provinces.length===1?provinces[0]:null;
  call.location=canonicalLocalities(primary.posts);
  call.category=categoryFor(heading);
  call.group=extractGroups(primaryDocument.text);
  call.places=primary.count;
  call.acceptedQualifications=[];
  call.educationText='Las bases reguladoras publican la titulación y la formación específica exigidas para cada grupo profesional y especialidad; consulta el anexo correspondiente.';
  const codeText=primary.codes.length?` (${primary.codes.join(', ')})`:'';
  const summary=centerSummary(primary.posts);
  call.requirements=[
    'Consulta en las bases oficiales los requisitos de titulación, formación específica, turnos y acreditaciones de cada grupo profesional y especialidad.',
    `Las bases identifican ${primary.count} puesto(s) con destino en la Delegación del Gobierno en el País Vasco o en sus subdelegaciones${codeText}: ${summary}.`,
  ];
  call.deadline=null;
  call.topics=[];
  call.syllabusUrl=null;
  call.language=null;
  call.languageStatus='unknown';
  call.description=`Convocatoria del Ministerio de Política Territorial y Memoria Democrática publicada en su listado oficial de procesos selectivos. Esta ficha recoge únicamente los puestos con destino en la Delegación del Gobierno en el País Vasco o en sus subdelegaciones (${primary.count} puestos${codeText}): ${summary}. No atribuye a esta delegación las demás plazas de la convocatoria ni los procesos de otras delegaciones. El plazo, los requisitos y el temario deben consultarse en las bases oficiales; no se deduce una fecha absoluta de cierre.`;
  if(/finalizado|resuelto/.test(body))call.status='Cerrada';
  else if(/cuestionario|primer ejercicio|ejercicio unico|relaciones definitivas|listados? definitiv|plantilla provisional|instrucciones para los aspirantes/.test(body))call.status='En curso';
  else call.status='Pendiente de confirmar';
  call.documents=documents.map(document=>({
    title:document.title,
    url:document.url,
    kind:/temario|programa/.test(normalize(document.title))?'temario' as const:'bases' as const,
    checkedAt:now,
    sha256:document.sha256,
  }));
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeMptmdPaisVasco(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const queue=[MPTMD_PROCESSES_INDEX],visited=new Set<string>(),pages:[string,string][]=[];
  let recognized=false;
  while(queue.length){
    const url=queue.shift()!;
    if(visited.has(url))continue;
    if(visited.size>=MAX_PAGES){
      warn(`El árbol de procesos selectivos del MPTMD supera ${MAX_PAGES} páginas; se omite el resto.`);
      break;
    }
    visited.add(url);
    let html:string;
    try{html=await client.text(url);}
    catch(error){
      if(url===MPTMD_PROCESSES_INDEX)throw error;
      warn(`${url}: ${error instanceof Error?error.message:'Página no accesible'}`);
      continue;
    }
    const $=load(html),heading=clean($('h1').first().text());
    if(/procesos selectivos/i.test(heading)||/personal laboral|personal funcionario/i.test(html))recognized=true;
    pages.push([url,html]);
    for(const link of parseMptmdProcessLinks(html,url))
      if(!visited.has(link)&&queue.length+visited.size<MAX_PAGES)queue.push(link);
  }
  if(!recognized)throw new Error('El listado oficial de procesos selectivos del MPTMD no está reconocido');
  const pdfCache=new Map<string,{text:string;sha256:string}|null>();
  let candidateCount=0,readCount=0;
  const calls=new Map<string,Call>();
  for(const [pageUrl,html] of pages){
    const documents=parseMptmdProcessDocuments(html,pageUrl);
    if(!documents.length)continue;
    candidateCount+=documents.length;
    const prepared:MptmdPdfDocument[]=[];
    for(const document of documents){
      let pdf=pdfCache.get(document.url);
      if(pdf===undefined){
        try{
          const result=await pdfText(client,document.url,false);
          pdf={text:result.text,sha256:result.sha256};
          readCount++;
        }catch(error){
          warn(`${document.url}: ${error instanceof Error?error.message:'PDF oficial no accesible'}`);
          pdf=null;
        }
        pdfCache.set(document.url,pdf);
      }
      if(pdf)prepared.push({title:document.title,url:document.url,text:pdf.text,sha256:pdf.sha256});
    }
    if(!prepared.length)continue;
    const call=parseMptmdPaisVascoCall(html,pageUrl,now,prepared);
    if(call)calls.set(call.id,call);
  }
  if(!candidateCount)throw new Error('No se reconocen documentos oficiales de convocatoria en el listado de procesos selectivos del MPTMD');
  if(!readCount)throw new Error('No se ha podido leer ningún PDF oficial del listado de procesos selectivos del MPTMD');
  return [...calls.values()];
}
