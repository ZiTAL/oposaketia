import {load} from 'cheerio';
import {z} from 'zod';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean,pdfText,parseDate,stableId} from './shared';

export const LOS_ARCOS_HOME='https://www.losarcos.es/';
export const LOS_ARCOS_NOTICIAS='https://www.losarcos.es/wp-json/wp/v2/noticias';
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
  if(!match)return null;
  const month=months[match[2].toLowerCase()];
  return parseDate(`${match[1]}/${month}/${match[3]}`);
}

function deadlineFromNotice(html:string):string|null{
  const text=blockText(html);
  const match=text.match(/(?:^|\n)\s*(?:PLAZO(?:\s+PARA[^:\n]{0,100})?|FECHA\s+L[IÍ]MITE)\s*:?\s*([\s\S]{0,300})/i);
  return match?spanishDate(match[1]):null;
}

function ownNoticeUrl(value:string,base:string):string{
  const url=new URL(value,base);
  if(url.origin!==new URL(LOS_ARCOS_HOME).origin||url.username||url.password||url.port||url.search||url.hash)throw new Error('Unexpected Los Arcos publication URL');
  return url.href;
}

function isEmploymentTitle(title:string):boolean{
  const text=words(title);
  if(/^(?:resultados|acta|resolucion|nombramiento|lista|prueba|correccion|propuesta|admitid|excluid)\b/.test(text))return false;
  if(/\b(?:licitacion|concesion|subvencion\w*|ayudas?|explotacion|plantilla organica|presupuesto|calendario laboral|balconadas|bar piscinas|mancomunidad|montejurra|laseme|residencia|tragsa)\b/.test(text))return false;
  if(/\b(?:oposicion|contratacion|contrato temporal|oferta de trabajo|ofertas de trabajo|oferta de empleo|ofertas de empleo|puesto de trabajo|plazas? de|seleccion de personal|proceso selectivo|bolsa de trabajo|relacion de aspirantes|lista de aspirantes|aspirantes al desempeno)\b/.test(text))return true;
  return /\bconvocatoria\b/.test(text)&&/\b(?:oposicion|contratacion|empleo|trabajo|puesto|plaza|plazas|aspirantes|personal|seleccion|bolsa)\b/.test(text);
}

function officialPdf(raw:string,base:string):URL|null{
  try{
    const url=new URL(raw,base);
    if(url.origin!==new URL(LOS_ARCOS_HOME).origin||url.username||url.password||url.port||url.search||url.hash)return null;
    if(!/^\/wp-content\/uploads\/.+\.pdf$/i.test(url.pathname))return null;
    return url;
  }catch{return null;}
}

function extractDocuments(html:string,base:string):Call['documents']{
  const $=load(html),documents:Call['documents']=[];
  $('a[href]').each((_,node)=>{
    const anchor=$(node),caption=clean(anchor.text()),url=officialPdf(anchor.attr('href')??'',base);
    if(!url||!caption)return;
    const text=words(caption);
    if(!/\b(?:bases|bando|convocatoria|correccion|error material|temario|programa)\b/.test(text))return;
    if(/\b(?:instancia|modelo|solicitud|acta|resultado\w*|admitid\w*|excluid\w*|examen|prueba\w*|nombramiento|plica\w*|respuesta\w*|plantilla|lista|listado)\b/.test(text))return;
    if(documents.some(doc=>doc.url===url.href))return;
    const kind=/temario|error material|\btema\s*\d/.test(text)?'temario':'bases';
    documents.push({title:caption,url:url.href,kind,checkedAt:null,sha256:null});
  });
  return documents;
}

export function parseLosArcosPosts(value:unknown,now:string):Call[]{
  const posts=z.array(postSchema).max(500).parse(value);
  if(new Set(posts.map(post=>post.id)).size!==posts.length)throw new Error('Los Arcos repeats a published notice');
  const cutoff=new Date(Date.parse(now)-365*86400000).toISOString().slice(0,10),today=now.slice(0,10),calls:Call[]=[];
  for(const post of posts){
    if(!/^\d{4}-\d{2}-\d{2}T/.test(post.date)||Number.isNaN(Date.parse(post.date)))throw new Error('Invalid Los Arcos publication date');
    const published=post.date.slice(0,10);
    if(published<cutoff||published>today)continue;
    const title=clean(load(post.title.rendered).text()),body=blockText(post.content.rendered),combined=words(`${title} ${body}`);
    if(!isEmploymentTitle(title))continue;
    if(!/\bayuntamiento de los arcos\b/.test(combined)&&!/\boficina municipal de empleo\b/.test(combined))continue;
    const source=ownNoticeUrl(post.link,LOS_ARCOS_HOME),call=baseCall('los-arcos',source,now,'Navarra');
    call.id=stableId('los-arcos',String(post.id));
    call.title=title;call.organization='Ayuntamiento de Los Arcos';call.location='Los Arcos';call.province='Navarra';call.category=categoryFor(title);
    const deadline=deadlineFromNotice(post.content.rendered),full=words(`${title} ${body}`);
    call.deadline=deadline;
    if(deadline){
      call.status=deadline<today?'Cerrada':'Abierta';
    }else if(/\b(?:nombramiento definitivo|contratacion definitiva|proceso desierto|desistimiento)\b/.test(full)){
      call.status='Cerrada';
    }else if(/\b(?:acta\b|resultados?\b|lista definitiva|listado definitivo|admitid|excluid|apertura de plicas|resolucion n)/.test(full)){
      call.status='En curso';
    }else{
      call.status='Pendiente de confirmar';
    }
    call.description=`Anuncio de empleo del Ayuntamiento de Los Arcos publicado en su web municipal el ${published}. Conserva el título y los documentos oficiales enlazados; consulta las bases o el anuncio para requisitos, plazas y plazos. No se calculan plazos relativos ni se infieren condiciones no publicadas.`;
    call.documents=extractDocuments(post.content.rendered,source);
    call.sourceHash=hash(post.content.rendered);
    calls.push(callSchema.parse(call));
  }
  return calls;
}

export async function scrapeLosArcos(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const cutoff=new Date(Date.parse(now)-365*86400000).toISOString(),posts:unknown[]=[];
  for(let page=1;page<=5;page++){
    const url=new URL('wp-json/wp/v2/noticias',LOS_ARCOS_HOME);
    url.search=new URLSearchParams({after:cutoff,per_page:'100',page:String(page),orderby:'date',order:'desc',_fields:'id,date,link,title,content'}).toString();
    const listed=z.array(postSchema).max(100).parse(JSON.parse(await client.text(url.href)));
    if(!listed.length)break;
    posts.push(...listed);
    if(listed.length<100)break;
    if(page===5)throw new Error('Los Arcos listing has more than 500 recent notices; narrow the discovery window');
  }
  const calls=parseLosArcosPosts(posts,now);
  for(const call of calls){
    for(const doc of call.documents){
      try{const pdf=await pdfText(client,doc.url);doc.checkedAt=now;doc.sha256=pdf.sha256;}
      catch(error){warn(`${doc.url}: ${error instanceof Error?error.message:'PDF unavailable'}`);}
    }
    call.sourceHash=hash(`${call.sourceHash}:${call.documents.map(doc=>`${doc.url}:${doc.sha256??''}`).join(',')}`);
  }
  return calls.map(call=>callSchema.parse(call));
}
