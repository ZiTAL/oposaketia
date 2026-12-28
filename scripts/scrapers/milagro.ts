import {load} from 'cheerio';
import {z} from 'zod';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean,pdfText,parseDate,stableId} from './shared';

export const MILAGRO_HOME='https://milagro.es/';
export const MILAGRO_POSTS='https://milagro.es/wp-json/wp/v2/posts';
export const MILAGRO_NOTICE_CATEGORY_ID=17;
const postSchema=z.object({
  id:z.number().int().positive(),
  date:z.string(),
  link:z.url(),
  title:z.object({rendered:z.string()}),
  content:z.object({rendered:z.string(),protected:z.literal(false)}),
});
function words(value:string):string{return normalize(value).replace(/[^a-z0-9]+/g,' ').replace(/\s+/g,' ').trim();}

const months:Record<string,number>={enero:1,febrero:2,marzo:3,abril:4,mayo:5,junio:6,julio:7,agosto:8,septiembre:9,setiembre:9,octubre:10,noviembre:11,diciembre:12};

function blockText(html:string):string{
  const withBreaks=html.replace(/<br\s*\/?>/gi,'\n').replace(/<\/(?:p|li|div|h[1-6]|tr|ul|ol)>/gi,'\n').replace(/<[^>]+>/g,' ');
  return load(`<div>${withBreaks}</div>`)('div').text();
}

function spanishDate(text:string,published:string):string|null{
  const match=clean(text).match(/\b(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s+de\s+(\d{4}))?\b/i);
  if(!match)return null;
  const month=months[match[2].toLowerCase()];
  let year=Number(match[3]??published.slice(0,4));
  let date=parseDate(`${match[1]}/${month}/${year}`);
  if(!match[3]&&date&&date<published){
    const candidate=parseDate(`${match[1]}/${month}/${year+1}`);
    if(candidate&&Date.parse(candidate)-Date.parse(published)<=45*86400000)date=candidate;
  }
  return date;
}

function deadlineFromNotice(html:string,published:string):string|null{
  const text=clean(blockText(html));
  for(const pattern of [
    /(?:hasta|antes\s+de|antes\s+del)[^.]{0,120}?\b(\d{1,2}\s+de\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s+de\s+\d{4})?)\b/i,
    /plazo[^.]{0,120}?\b(\d{1,2}\s+de\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s+de\s+\d{4})?)\b/i,
    /\b(\d{1,2}\s+de\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s+de\s+\d{4})?)\b/i,
  ]){
    const match=text.match(pattern);
    const date=match?spanishDate(match[1],published):null;
    if(date)return date;
  }
  const numeric=text.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
  return numeric?parseDate(numeric[0]):null;
}

function ownNoticeUrl(value:string,base:string):string{
  const url=new URL(value,base);
  if(url.hostname!=='milagro.es'||url.protocol!=='https:'||url.username||url.password||url.port||url.search||url.hash)throw new Error('Unexpected Milagro publication URL');
  return url.href;
}

function isEmploymentTitle(title:string):boolean{
  const text=words(title);
  if(/^(?:resultados?|acta|resolucion|nombramiento|lista|relacion|prueba|correccion|propuesta|admitid|excluid|calificacion)\b/.test(text))return false;
  if(/^publicada\s+(?:resolucion|lista|relacion|calificacion|prueba|admitid|excluid|propuesta|nombramiento)\b/.test(text))return false;
  if(/\b(?:licitacion|subasta|concesion|subvencion\w*|ayudas?|arrendamiento|ordenanza|consulta publica|elecciones|accesibilidad|cementerio|fiestas|horario|horarios|pleno|presupuesto|plantilla organica|calendario laboral|consumidor|pastos comunales|parejas estables|distritos ganaderos|taller de formacion)\b/.test(text))return false;
  if(/\b(?:oposicion|concurso-oposicion|concurso oposicion|contratacion temporal|contratacion de|oferta de empleo|oferta de trabajo|bolsa de trabajo|seleccion de personal|proceso selectivo|relacion de aspirantes|constitucion de una relacion de aspirantes)\b/.test(text))return true;
  if(/\b(?:plaza|plazas|puesto)\s+(?:temporal|de\s+(?:secretari|interven|administrativ|peon|conserj|limpieza|oficial|tecnico|auxiliar|cuidador|monitor|operari|profesor|agente|policia|chofer))/.test(text))return true;
  return /\b(?:convocatoria|bando|bases)\b/.test(text)&&/\b(?:contratacion|empleo|trabajo|puesto|plaza|plazas|personal|seleccion|aspirantes|limpieza|conserje|peon|profesor|profesores|agente|oficial)\b/.test(text);
}

function isOwnMilagroCall(title:string,body:string):boolean{
  const combined=words(`${title} ${body}`);
  if(/\b(?:mancomunidad|mankomunitatea|agrupacion|concejo|junta general|mrsuran|residuos de la ribera|servicios sociales)\b/.test(combined))return false;
  const ownExplicit=/\bayuntamiento de (?:la villa de )?milagro\b/.test(combined);
  const otherExplicit=/\bayuntamiento de\s+(?!la villa de milagro\b|milagro\b)[a-z]/.test(combined);
  return !(otherExplicit&&!ownExplicit);
}

function officialPdf(raw:string,base:string):URL|null{
  try{
    const url=new URL(raw,base);
    if(!['milagro.es','www.milagro.es'].includes(url.hostname)||url.username||url.password||url.port||url.search||url.hash)return null;
    if(!/^\/wp-content\/uploads\/.+\.pdf$/i.test(url.pathname))return null;
    url.protocol='https:';
    url.hostname='milagro.es';
    return url;
  }catch{return null;}
}

function extractDocuments(html:string,base:string):Call['documents']{
  const $=load(html),documents:Call['documents']=[];
  $('a[href]').each((_,node)=>{
    const anchor=$(node),caption=clean(anchor.text()),url=officialPdf(anchor.attr('href')??'',base);
    if(!url||!caption)return;
    const text=words(caption),filename=words(decodeURIComponent(url.pathname));
    const labels=`${text} ${filename}`;
    if(!/\b(?:bases|bando|convocatoria|anuncio|manual|temario|programa)\b/.test(labels))return;
    if(/\b(?:acta|resultado\w*|admitid\w*|excluid\w*|examen|prueba\w*|nombramiento|plica\w*|instancia|modelo|solicitud)\b/.test(text))return;
    if(documents.some(doc=>doc.url===url.href))return;
    const kind=/manual|guia/i.test(text)?'guia':/temario|programa/i.test(text)?'temario':'bases';
    documents.push({title:caption,url:url.href,kind,checkedAt:null,sha256:null});
  });
  return documents;
}

export function parseMilagroPosts(value:unknown,now:string):Call[]{
  const posts=z.array(postSchema).max(500).parse(value);
  if(new Set(posts.map(post=>post.id)).size!==posts.length)throw new Error('Milagro repeats a published notice');
  const cutoff=new Date(Date.parse(now)-365*86400000).toISOString().slice(0,10),today=now.slice(0,10),calls:Call[]=[];
  for(const post of posts){
    if(!/^\d{4}-\d{2}-\d{2}T/.test(post.date)||Number.isNaN(Date.parse(post.date)))throw new Error('Invalid Milagro publication date');
    const published=post.date.slice(0,10);
    if(published<cutoff||published>today)continue;
    const title=clean(load(post.title.rendered).text()),body=blockText(post.content.rendered);
    if(!isEmploymentTitle(title)||!isOwnMilagroCall(title,body))continue;
    const source=ownNoticeUrl(post.link,MILAGRO_HOME),call=baseCall('milagro',source,now,'Navarra');
    call.id=stableId('milagro',String(post.id));
    call.title=title;call.organization='Ayuntamiento de Milagro';call.location='Milagro';call.province='Navarra';call.category=categoryFor(title);
    const deadline=deadlineFromNotice(post.content.rendered,published);
    call.deadline=deadline;
    call.status=deadline?(deadline<today?'Cerrada':'Abierta'):'Pendiente de confirmar';
    call.description=`Anuncio de empleo del Ayuntamiento de Milagro publicado en su tablón oficial el ${published}. Conserva el título y los documentos oficiales enlazados; consulta las bases o el anuncio para requisitos, plazas y plazos. No se calculan plazos relativos ni se infieren condiciones no publicadas. No cubre convocatorias exclusivas de otras entidades, el tablón electrónico, el BON, el IVAP ni el BOE.`;
    call.documents=extractDocuments(post.content.rendered,source);
    call.sourceHash=hash(post.content.rendered);
    calls.push(callSchema.parse(call));
  }
  return calls;
}

export async function scrapeMilagro(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const cutoff=new Date(Date.parse(now)-365*86400000).toISOString(),posts:unknown[]=[];
  for(let page=1;page<=5;page++){
    const url=new URL('wp-json/wp/v2/posts',MILAGRO_HOME);
    url.search=new URLSearchParams({categories:String(MILAGRO_NOTICE_CATEGORY_ID),after:cutoff,per_page:'100',page:String(page),orderby:'date',order:'desc',_fields:'id,date,link,title,content'}).toString();
    const listed=z.array(postSchema).max(100).parse(JSON.parse(await client.text(url.href)));
    if(!listed.length)break;
    posts.push(...listed);
    if(listed.length<100)break;
    if(page===5)throw new Error('Milagro notice feed has more than 500 recent notices; narrow the discovery window');
  }
  const calls=parseMilagroPosts(posts,now);
  for(const call of calls){
    for(const doc of call.documents){
      try{const pdf=await pdfText(client,doc.url);doc.checkedAt=now;doc.sha256=pdf.sha256;}
      catch(error){warn(`${doc.url}: ${error instanceof Error?error.message:'PDF unavailable'}`);}
    }
    call.sourceHash=hash(`${call.sourceHash}:${call.documents.map(doc=>`${doc.url}:${doc.sha256??''}`).join(',')}`);
  }
  return calls.map(call=>callSchema.parse(call));
}
