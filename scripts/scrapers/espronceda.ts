import {load} from 'cheerio';
import {z} from 'zod';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean,pdfText,parseDate,stableId} from './shared';

export const ESPRONCEDA_HOME='https://aytoespronceda.es/';
export const ESPRONCEDA_POSTS='https://aytoespronceda.es/wp-json/wp/v2/posts';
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

function spanishDate(text:string):string|null{
  const match=clean(text).match(/\b(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\s+de\s+(\d{4})\b/i);
  if(match){
    const month=months[match[2].toLowerCase()];
    return parseDate(`${match[1]}/${month}/${match[3]}`);
  }
  const numeric=clean(text).match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
  return numeric?parseDate(numeric[0]):null;
}

function deadlineFromNotice(html:string):string|null{
  const text=blockText(html);
  const match=text.match(/(?:^|\n)\s*(?:PLAZO(?:\s+PARA[^:\n]{0,100})?|FECHA\s+L[IÍ]MITE)\s*:?\s*([\s\S]{0,300})/i);
  return match?spanishDate(match[1]):null;
}

function ownNoticeUrl(value:string,base:string):string{
  const url=new URL(value,base);
  if(url.origin!==new URL(ESPRONCEDA_HOME).origin||url.username||url.password||url.port||url.search||url.hash)throw new Error('Unexpected Espronceda publication URL');
  return url.href;
}

function isEmploymentTitle(title:string):boolean{
  const text=words(title);
  if(/^(?:resultados|acta|resolucion|nombramiento|lista|prueba|correccion|propuesta|admitid|excluid|calificacion)\b/.test(text))return false;
  if(/\b(?:licitacion|subasta|concesion|subvencion\w*|ayudas?|arrendamiento|ordenanza|cementerio|fiestas|horario|horarios|pleno|presupuesto|plantilla organica|calendario laboral)\b/.test(text))return false;
  if(/\b(?:oferta de empleo|oferta de trabajo|convocatoria para la contratacion|contratacion temporal|contratacion de|plaza temporal|puesto de trabajo|bolsa de trabajo|seleccion de personal|proceso selectivo|oposicion|concurso-oposicion)\b/.test(text))return true;
  if(/\b(?:plaza|plazas|puesto)\s+(?:temporal|de\s+(?:secretari|interven|administrativ|peon|socorrist|conserj|limpieza|oficial|tecnico|auxiliar|cuidador|monitor|operari))/.test(text))return true;
  return /\b(?:convocatoria|bando)\b/.test(text)&&/\b(?:contratacion|empleo|trabajo|puesto|plaza|plazas|personal|seleccion|socorrista\w*|peon|peones)\b/.test(text);
}

function isOwnEsproncedaCall(title:string,body:string):boolean{
  const combined=words(`${title} ${body}`);
  if(/\b(?:agrupacion de ayuntamientos|agrupacion de|mancomunidad de servicios|mancomunidad de|concejo de|junta general)\b/.test(combined))return false;
  const ownExplicit=/\bayuntamiento de espronceda\b/.test(combined);
  const otherExplicit=/\bayuntamiento de\s+(?!espronceda\b)[a-z]/.test(combined);
  if(otherExplicit&&!ownExplicit)return false;
  if(ownExplicit)return true;
  return /\bespronceda\b/.test(combined);
}

function officialPdf(raw:string,base:string):URL|null{
  try{
    const url=new URL(raw,base);
    if(url.origin!==new URL(ESPRONCEDA_HOME).origin||url.username||url.password||url.port||url.search||url.hash)return null;
    if(!/^\/wp-content\/uploads\/.+\.pdf$/i.test(url.pathname))return null;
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
    if(!/\b(?:bases|bando|convocatoria|condicionado)\b/.test(labels))return;
    if(/\b(?:acta|resultado\w*|admitid\w*|excluid\w*|examen|prueba\w*|nombramiento|plica\w*|instancia|modelo|solicitud)\b/.test(text))return;
    if(documents.some(doc=>doc.url===url.href))return;
    const kind=/temario|error material|\btema\s*\d/.test(text)?'temario':'bases';
    documents.push({title:caption,url:url.href,kind,checkedAt:null,sha256:null});
  });
  return documents;
}

export function parseEsproncedaPosts(value:unknown,now:string):Call[]{
  const posts=z.array(postSchema).max(500).parse(value);
  if(new Set(posts.map(post=>post.id)).size!==posts.length)throw new Error('Espronceda repeats a published notice');
  const cutoff=new Date(Date.parse(now)-365*86400000).toISOString().slice(0,10),today=now.slice(0,10),calls:Call[]=[];
  for(const post of posts){
    if(!/^\d{4}-\d{2}-\d{2}T/.test(post.date)||Number.isNaN(Date.parse(post.date)))throw new Error('Invalid Espronceda publication date');
    const published=post.date.slice(0,10);
    if(published<cutoff||published>today)continue;
    const title=clean(load(post.title.rendered).text()),body=blockText(post.content.rendered);
    if(!isEmploymentTitle(title)||!isOwnEsproncedaCall(title,body))continue;
    const source=ownNoticeUrl(post.link,ESPRONCEDA_HOME),call=baseCall('espronceda',source,now,'Navarra');
    call.id=stableId('espronceda',String(post.id));
    call.title=title;call.organization='Ayuntamiento de Espronceda';call.location='Espronceda';call.province='Navarra';call.category=categoryFor(title);
    const deadline=deadlineFromNotice(post.content.rendered);
    call.deadline=deadline;
    call.status=deadline?(deadline<today?'Cerrada':'Abierta'):'Pendiente de confirmar';
    call.description=`Anuncio de empleo del Ayuntamiento de Espronceda publicado en su web municipal el ${published}. Conserva el título y los documentos oficiales enlazados; consulta las bases o el anuncio para requisitos, plazas y plazos. No se calculan plazos relativos ni se infieren condiciones no publicadas. No cubre convocatorias exclusivas de otras entidades, el tablón electrónico, el BON, el IVAP ni el BOE.`;
    call.documents=extractDocuments(post.content.rendered,source);
    call.sourceHash=hash(post.content.rendered);
    calls.push(callSchema.parse(call));
  }
  return calls;
}

export async function scrapeEspronceda(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const cutoff=new Date(Date.parse(now)-365*86400000).toISOString(),posts:unknown[]=[];
  for(let page=1;page<=5;page++){
    const url=new URL('wp-json/wp/v2/posts',ESPRONCEDA_HOME);
    url.search=new URLSearchParams({after:cutoff,per_page:'100',page:String(page),orderby:'date',order:'desc',_fields:'id,date,link,title,content'}).toString();
    const listed=z.array(postSchema).max(100).parse(JSON.parse(await client.text(url.href)));
    if(!listed.length)break;
    posts.push(...listed);
    if(listed.length<100)break;
    if(page===5)throw new Error('Espronceda listing has more than 500 recent notices; narrow the discovery window');
  }
  const calls=parseEsproncedaPosts(posts,now);
  for(const call of calls){
    for(const doc of call.documents){
      try{const pdf=await pdfText(client,doc.url);doc.checkedAt=now;doc.sha256=pdf.sha256;}
      catch(error){warn(`${doc.url}: ${error instanceof Error?error.message:'PDF unavailable'}`);}
    }
    call.sourceHash=hash(`${call.sourceHash}:${call.documents.map(doc=>`${doc.url}:${doc.sha256??''}`).join(',')}`);
  }
  return calls.map(call=>callSchema.parse(call));
}
