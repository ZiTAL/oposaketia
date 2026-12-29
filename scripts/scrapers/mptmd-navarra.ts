import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean,pdfText,stableId} from './shared';

export const MPTMD_PROCESSES_INDEX='https://mptmd.gob.es/portal/ministerio/procesos-selectivos';
const MPTMD_ORIGIN='https://mptmd.gob.es';
const MPTMD_PROCESSES_PREFIX='/portal/ministerio/procesos-selectivos/';
const MAX_PAGES=80;
const MAX_DOCUMENTS_PER_PAGE=3;

const POSITIVE_DOCUMENT=/convoc|bases|proceso selectivo|resena/;
const EXCLUDED_DOCUMENT=/corrig|correcci|admitid|excluid|resultado|listado|relacion|calendario|instrucci|cuestionario|plantilla|valoraci|nombramiento|tribunal|designaci|adaptaci|puntuaci|examen|nota informativa|ampli|modificaci|declara|redistribuci|reclamaci|alegaci|recurso|desist|renuncia|impugnaci|baremo|criterios|solicitud|formulario/;

function internalProcessUrl(raw:string,base:string):string|null{
  try{
    const url=new URL(raw,base);url.hash='';
    if(url.protocol!=='https:'||url.origin!==MPTMD_ORIGIN||url.search)return null;
    const allowed=url.pathname===MPTMD_PROCESSES_INDEX||url.pathname.startsWith(MPTMD_PROCESSES_PREFIX);
    if(!allowed||/\.(?:pdf|docx?|xlsx?|zip|jpe?g|png)$/i.test(url.pathname))return null;
    return url.href;
  }catch{return null;}
}

function officialPdfUrl(raw:string,base:string):string|null{
  try{
    const url=new URL(raw,base);url.hash='';
    if(url.protocol!=='https:')return null;
    const host=url.hostname.toLowerCase();
    if(host==='mptmd.gob.es'&&url.pathname.startsWith('/content/dam/mpt/')&&/\.pdf$/i.test(url.pathname))return url.href;
    if((host==='www.boe.es'||host==='boe.es')&&/\.pdf$/i.test(url.pathname)&&/BOE-A-\d{4}-\d+/.test(url.pathname))return url.href;
    return null;
  }catch{return null;}
}

export function parseMptmdProcessLinks(html:string,base=MPTMD_PROCESSES_INDEX):string[]{
  const $=load(html),urls=new Set<string>();
  $('a[href]').each((_,anchor)=>{
    const url=internalProcessUrl($(anchor).attr('href')??'',base);
    if(url)urls.add(url);
  });
  return [...urls];
}

export function parseMptmdProcessDocuments(html:string,pageUrl=MPTMD_PROCESSES_INDEX):{title:string;url:string}[]{
  const $=load(html),seen=new Set<string>(),documents:{title:string;url:string}[]=[];
  $('a[href]').each((_,anchor)=>{
    const title=clean($(anchor).text());
    if(!title)return;
    const url=officialPdfUrl($(anchor).attr('href')??'',pageUrl);
    if(!url||seen.has(url))return;
    const value=normalize(title);
    if(!POSITIVE_DOCUMENT.test(value)||EXCLUDED_DOCUMENT.test(value))return;
    seen.add(url);
    documents.push({title,url});
  });
  return documents.slice(0,MAX_DOCUMENTS_PER_PAGE);
}

export type MptmdNavarraAssignments={count:number;codes:string[]};

export function findNavarraDelegationAssignments(text:string):MptmdNavarraAssignments{
  const flat=normalize(text).toUpperCase().replace(/\s+/g,' ');
  const destination=/(?:DEL\.?\s*GOB\.?|DELEGACION\s+DEL\s+GOBIERNO)\s+(?:EN\s+)?(?:LA\s+)?(?:(?:COMUNIDAD\s+FORAL|C\.?\s*FORAL)\s+DE\s+)?NAVARRA(?:\s*[-–]\s*S\.?\s*GRAL\.?)?/g;
  const codes:string[]=[];
  let count=0,match:RegExpExecArray|null;
  while((match=destination.exec(flat))){
    const chunk=flat.slice(match.index,match.index+220);
    const code=chunk.match(/\bMPT\s*\d+\b/)?.[0]?.replace(/\s+/g,'');
    const pamplona=/\bPAMPLONA\s*\/\s*IRUNA\b/.test(chunk);
    if(!code&&!pamplona)continue;
    count++;
    if(code&&!codes.includes(code))codes.push(code);
  }
  return {count,codes};
}

function extractGroups(text:string):string{
  const flat=normalize(text).toUpperCase().replace(/\s+/g,' ');
  const match=flat.match(/GRUPOS PROFESIONALES\s+((?:M3|M2|M1|E2|E1|E0)(?:\s*(?:,|Y)\s*(?:M3|M2|M1|E2|E1|E0))*)/);
  if(!match)return 'Sin clasificar';
  return match[1].replace(/\s*,\s*/g,', ').replace(/\s+Y\s+/g,' y ').replace(/\s+/g,' ');
}

export type MptmdPdfDocument={title:string;url:string;text:string;sha256:string};

export function parseMptmdNavarraCall(html:string,pageUrl:string,now:string,documents:MptmdPdfDocument[]):Call|null{
  const matches=documents
    .map(document=>({document,assignments:findNavarraDelegationAssignments(document.text)}))
    .filter(item=>item.assignments.count>0);
  if(!matches.length)return null;
  const primary=matches[0].assignments,primaryDocument=matches[0].document;
  const $=load(html),heading=clean($('h1').first().text());
  if(!heading)throw new Error('La página de procesos selectivos del MPTMD no tiene título identificable');
  const body=normalize(clean($('body').text()));
  const call=baseCall('mptmd-navarra',pageUrl,now,'Navarra');
  call.id=stableId('mptmd-navarra',primaryDocument.url);
  call.title=heading;
  call.organization='Ministerio de Política Territorial y Memoria Democrática';
  call.province='Navarra';
  call.location='Pamplona/Iruña';
  call.category=categoryFor(heading);
  call.group=extractGroups(primaryDocument.text);
  call.places=primary.count;
  call.acceptedQualifications=[];
  call.educationText='Las bases reguladoras publican la titulación y la formación específica exigidas para cada grupo profesional y especialidad; consulta el anexo correspondiente.';
  const codeText=primary.codes.length?` (${primary.codes.join(', ')})`:'';
  call.requirements=[
    'Consulta en las bases oficiales los requisitos de titulación, formación específica, turnos y acreditaciones de cada grupo profesional y especialidad.',
    `Las bases identifican ${primary.count} puesto(s) con destino en la Delegación del Gobierno en la Comunidad Foral de Navarra, Pamplona/Iruña${codeText}.`,
  ];
  call.deadline=null;
  call.topics=[];
  call.syllabusUrl=null;
  call.language=null;
  call.languageStatus='unknown';
  call.description=`Convocatoria del Ministerio de Política Territorial y Memoria Democrática publicada en su listado oficial de procesos selectivos. Esta ficha recoge únicamente los puestos con destino en la Delegación del Gobierno en la Comunidad Foral de Navarra (Pamplona/Iruña)${codeText}; no atribuye a la delegación las demás plazas de la convocatoria ni los procesos de otras delegaciones. El plazo, los requisitos y el temario deben consultarse en las bases oficiales; no se deduce una fecha absoluta de cierre.`;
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

export async function scrapeMptmdNavarra(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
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
    const call=parseMptmdNavarraCall(html,pageUrl,now,prepared);
    if(call)calls.set(call.id,call);
  }
  if(!candidateCount)throw new Error('No se reconocen documentos oficiales de convocatoria en el listado de procesos selectivos del MPTMD');
  if(!readCount)throw new Error('No se ha podido leer ningún PDF oficial del listado de procesos selectivos del MPTMD');
  return [...calls.values()];
}
