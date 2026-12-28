import {load} from 'cheerio';
import {z} from 'zod';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean,pdfText,stableId} from './shared';

export const MORENTIN_HOME='https://www.morentin.es/';
export const MORENTIN_POSTS_API='https://www.morentin.es/index.php?rest_route=/wp/v2/posts';
const postSchema=z.object({
  id:z.number().int().positive(),
  date:z.string(),
  link:z.url(),
  title:z.object({rendered:z.string()}),
  content:z.object({rendered:z.string(),protected:z.literal(false)}),
});
function words(value:string):string{return normalize(value).replace(/[^a-z0-9]+/g,' ').replace(/\s+/g,' ').trim();}

function blockText(html:string):string{
  const withBreaks=html.replace(/<br\s*\/?>/gi,'\n').replace(/<\/(?:p|li|div|h[1-6]|tr|ul|ol)>/gi,'\n').replace(/<[^>]+>/g,' ');
  return load(`<div>${withBreaks}</div>`)('div').text();
}

function ownNoticeUrl(value:string):string{
  const url=new URL(value,MORENTIN_HOME);
  if(url.origin!==new URL(MORENTIN_HOME).origin||url.username||url.password||url.port||url.hash||url.pathname!=='/'||!/^\?p=\d+$/.test(url.search))
    throw new Error('Unexpected Morentin publication URL');
  return url.href;
}

function isEmploymentTitle(title:string):boolean{
  const text=words(title);
  if(/^(?:resultados?|acta|resolucion|nombramiento|lista|relacion|prueba|correccion|propuesta|admitid|excluid|calificacion)\b/.test(text))return false;
  if(/^publicada\s+(?:resolucion|lista|relacion|calificacion|prueba|admitid|excluid|propuesta|nombramiento)\b/.test(text))return false;
  if(/\b(?:licitacion|subasta|concesion|subvencion\w*|ayudas?|arrendamiento|ordenanza|consulta publica|elecciones|accesibilidad|cementerio|fiestas|horario|horarios|pleno|presupuesto|plantilla organica|calendario laboral|consumidor|pastos comunales|parejas estables|distritos ganaderos|taller de formacion|impuesto|pago voluntario|contribuciones|bonos?|corresponsabilidad|pree|paisaje|abastecimiento de agua|telefonia)\b/.test(text))return false;
  if(/\b(?:oposicion|concurso-oposicion|concurso oposicion|contratacion temporal|contratacion extraordinaria|contratacion de|oferta de empleo|oferta de trabajo|bolsa de trabajo|seleccion de personal|proceso selectivo|relacion de aspirantes|constitucion de una relacion de aspirantes)\b/.test(text))return true;
  if(/\b(?:plaza|plazas|puesto)\s+(?:temporal|de\s+(?:secretari|interven|administrativ|peon|conserj|limpieza|oficial|tecnico|auxiliar|cuidador|monitor|operari|profesor|agente|policia|chofer))/.test(text))return true;
  return /\b(?:convocatoria|bando|contratacion)\b/.test(text)&&/\b(?:contratacion|empleo|trabajo|puesto|plaza|plazas|personal|seleccion|aspirantes|limpieza|conserje|peon|peones|profesor|profesores|agente|oficial|mantenimiento|servicios multiples)\b/.test(text);
}

function isOwnMorentinCall(title:string,body:string):boolean{
  const combined=words(`${title} ${body}`);
  if(/\b(?:mancomunidad|mankomunitatea|agrupacion de ayuntamientos|concejo de|junta general|aberin|arellano|izaga)\b/.test(combined))return false;
  const ownExplicit=/\bayuntamiento de (?:la villa de )?morentin\b/.test(combined);
  const otherExplicit=/\bayuntamiento de\s+(?!la villa de morentin\b|morentin\b)[a-z]/.test(combined);
  return !(otherExplicit&&!ownExplicit);
}

function officialDocument(raw:string,base:string):URL|null{
  try{
    const url=new URL(raw,base);
    url.hash='';
    if(!['www.morentin.es','morentin.es'].includes(url.hostname.toLowerCase())||url.username||url.password||url.port)return null;
    if(!/^\/wp-content\/uploads\/.+\.(?:pdf|png|jpe?g)$/i.test(url.pathname))return null;
    url.protocol='https:';
    return url;
  }catch{return null;}
}

function extractDocuments(html:string,base:string,postTitle:string):Call['documents']{
  const $=load(html),documents:Call['documents']=[];
  $('a[href],img[src]').each((_,node)=>{
    const element=$(node),isImage=node.tagName==='img';
    const raw=isImage?element.attr('src')??'':element.attr('href')??'';
    const caption=clean(isImage?(element.attr('alt')??''):element.text());
    const url=officialDocument(raw,base);
    if(!url)return;
    const filename=decodeURIComponent(url.pathname.split('/').pop()??'');
    const labels=words(`${caption} ${filename}`);
    if(!/\b(?:bases|bando|convocatoria|anuncio|oferta|contrato|contratacion|empleo|peon|peones|mantenimiento|servicios multiples|temario|programa|manual)\b/.test(labels))return;
    if(caption&&/\b(?:acta|resultado\w*|admitid\w*|excluid\w*|examen|prueba\w*|nombramiento|plica\w*|instancia|modelo|solicitud)\b/.test(words(caption)))return;
    if(documents.some(doc=>doc.url===url.href))return;
    const kind=/temario|programa/i.test(labels)?'temario':/\.pdf$/i.test(url.pathname)&&/\bbases\b/i.test(labels)?'bases':'guia';
    documents.push({title:caption||filename||postTitle,url:url.href,kind,checkedAt:null,sha256:null});
  });
  return documents;
}

export function parseMorentinPosts(value:unknown,now:string):Call[]{
  const posts=z.array(postSchema).max(500).parse(value);
  if(new Set(posts.map(post=>post.id)).size!==posts.length)throw new Error('Morentin repeats a published notice');
  const cutoff=new Date(Date.parse(now)-365*86400000).toISOString().slice(0,10),today=now.slice(0,10),calls:Call[]=[];
  for(const post of posts){
    if(!/^\d{4}-\d{2}-\d{2}T/.test(post.date)||Number.isNaN(Date.parse(post.date)))throw new Error('Invalid Morentin publication date');
    const published=post.date.slice(0,10);
    if(published<cutoff||published>today)continue;
    const title=clean(load(post.title.rendered).text()),body=blockText(post.content.rendered);
    if(!isEmploymentTitle(title)||!isOwnMorentinCall(title,body))continue;
    const source=ownNoticeUrl(post.link),call=baseCall('morentin',source,now,'Navarra');
    call.id=stableId('morentin',String(post.id));
    call.title=title;call.organization='Ayuntamiento de Morentin';call.location='Morentin';call.province='Navarra';call.category=categoryFor(title);
    call.educationText='Consulta el bando o las bases oficiales para confirmar la titulación y requisitos del puesto.';
    call.acceptedQualifications=[];call.requirements=['Consulta el bando o las bases oficiales para confirmar los requisitos y los plazos.'];call.language=null;call.languageStatus='unknown';
    call.deadline=null;call.status='Pendiente de confirmar';
    call.description=`Anuncio de empleo del Ayuntamiento de Morentin publicado en su web municipal el ${published}. Conserva el título y los documentos oficiales enlazados o incrustados; consulta el bando o las bases para requisitos, plazas y plazos. No se calculan plazos relativos ni se infieren condiciones no publicadas, tampoco fechas de inscripción en el Servicio Navarro de Empleo como si fueran plazos de solicitud. No cubre convocatorias exclusivas de otras entidades como la Mancomunidad de Ayuntamientos de Aberin, Arellano y Morentin o la Mancomunidad de Personal de Aberin-Arellano-Morentin, el tablón electrónico, el BON, el IVAP ni el BOE.`;
    call.documents=extractDocuments(post.content.rendered,source,title);
    call.sourceHash=hash(post.content.rendered);
    calls.push(callSchema.parse(call));
  }
  return calls;
}

export async function scrapeMorentin(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const cutoff=new Date(Date.parse(now)-365*86400000).toISOString(),posts:unknown[]=[];
  for(let page=1;page<=5;page++){
    const url=new URL(MORENTIN_HOME);
    url.pathname='/index.php';
    url.search=new URLSearchParams({rest_route:'/wp/v2/posts',after:cutoff,per_page:'100',page:String(page),orderby:'date',order:'desc',_fields:'id,date,link,title,content'}).toString();
    const listed=z.array(postSchema).max(100).parse(JSON.parse(await client.text(url.href)));
    if(!listed.length)break;
    posts.push(...listed);
    if(listed.length<100)break;
    if(page===5)throw new Error('Morentin notice feed has more than 500 recent notices; narrow the discovery window');
  }
  const calls=parseMorentinPosts(posts,now);
  for(const call of calls){
    for(const doc of call.documents){
      try{
        if(/\.pdf$/i.test(new URL(doc.url).pathname)){
          const pdf=await pdfText(client,doc.url);
          doc.checkedAt=now;doc.sha256=pdf.sha256;
        }else{
          const document=await client.get(doc.url);
          const png=document.body.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
          const jpeg=document.body.subarray(0,3).equals(Buffer.from([0xff,0xd8,0xff]));
          if(!png&&!jpeg)throw new Error('Notice document is not a PNG or JPEG image');
          doc.checkedAt=now;doc.sha256=hash(document.body);
        }
      }catch(error){warn(`${doc.url}: ${error instanceof Error?error.message:'Official notice unavailable'}`);}
    }
    call.sourceHash=hash(`${call.sourceHash}:${call.documents.map(doc=>`${doc.url}:${doc.sha256??''}`).join(',')}`);
  }
  return calls.map(call=>callSchema.parse(call));
}
