import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient} from './http';
import {baseCall,canonical,clean,parseDate,pdfText,stableId} from './shared';

export const BOS_AUDITIONS='https://www.bilbaorkestra.eus/la-orquesta/audiciones/';
type Listing={code:string;title:string;pdfUrl:string};
const months=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

export function parseBosAuditions(html:string):Listing[]{
 const $=load(html);
 if(!clean($('h1').first().text()).includes('Personal Músico')||!clean($('h2').first().text()).includes('Procesos selectivos en curso'))throw new Error('No se reconoce el portal de audiciones de la BOS');
 const rows=$('h2').filter((_,node)=>/^Procesos selectivos en curso$/i.test(clean($(node).text()))).first().nextUntil('h2').filter('.row.audiciones');
 const listings=rows.toArray().map(node=>{
  const heading=clean($(node).find('h3').first().text());
  const match=heading.match(/^(.+?)\s*\((ENT\d{6})\)$/i);
  if(!match)throw new Error(`Audición BOS sin código reconocible: ${heading}`);
  const title=clean(match[1]).replace(/[.\s]+$/,'');const code=match[2].toUpperCase();
  const href=$(node).find('a.btn').filter((_,link)=>/Convocatoria en PDF/i.test(clean($(link).text()))).first().attr('href');
  const pdfUrl=href?canonical(href,BOS_AUDITIONS):null;
  if(!pdfUrl||!/^https:\/\/(?:www\.)?bilbaorkestra\.eus\/wp-content\/uploads\/20\d\d\/\d\d\/[^?#]+\.pdf$/i.test(pdfUrl)||!pdfUrl.includes(code))throw new Error(`Bases PDF de ${code} no reconocidas`);
  return {code,title,pdfUrl};
 });
 if(new Set(listings.map(item=>item.code)).size!==listings.length)throw new Error('Audiciones BOS duplicadas');
 return listings;
}

export function parseBosBases(listing:Listing,text:string,sha256:string,now:string):Call{
 const normalized=clean(text);
 if(!normalized.includes(listing.code)||!/Fundación Juan Crisóstomo de Arriaga-Orquesta/i.test(normalized)||!/Sinfónica de Bilbao/i.test(normalized))throw new Error('Las bases de la BOS no corresponden al proceso');
 const places=normalized.match(/Número de vacantes\s*:\s*(\d+)/i);
 if(!places||Number(places[1])<1)throw new Error('Las plazas de la BOS no se reconocen');
 const degree=normalized.match(/Título exigido\s*:\s*([^.]*)\./i)?.[1];
 const spanishDeadline=normalized.match(/El plazo de inscripci[oó]n,?\s*finalizar[aá] el d[ií]a\s+(\d{1,2})\s+de\s+([a-záéíóú]+)\s+de\s+(20\d{2})/i);
 const basqueDeadline=normalized.match(/Izena emateko epea\s+(20\d{2})eko\s+(\w+)\s+(\d{1,2})(?:e)?an\b/i);
 const basqueMonths:Record<string,number>={urtarrilaren:1,otsailaren:2,martxoaren:3,apirilaren:4,maiatzaren:5,ekainaren:6,uztailaren:7,abuztuaren:8,irailaren:9,urriaren:10,azaroaren:11,abenduaren:12};
 const month=spanishDeadline?months.indexOf(spanishDeadline[2].toLowerCase())+1:basqueDeadline?basqueMonths[basqueDeadline[2].toLowerCase()]:0;
 const deadline=spanishDeadline&&month?parseDate(`${spanishDeadline[1]}/${month}/${spanishDeadline[3]}`):basqueDeadline&&month?parseDate(`${basqueDeadline[3]}/${month}/${basqueDeadline[1]}`):null;
 if(!/II\. Eranskina\s+Anexo II|Anexo II\s+Annex II/i.test(normalized))throw new Error('El repertorio de la BOS no se reconoce');
 const call=baseCall('bos',BOS_AUDITIONS,now,'Euskadi');
 call.id=stableId('bos',listing.code);call.title=listing.title;call.organization='Bilbao Orkestra Sinfonikoa';
 call.location='Bilbao';call.province='Bizkaia';call.category='Servicios';call.places=Number(places[1]);
 if(degree)call.educationText=clean(degree)+'.';
 call.requirements=[...(degree?[call.educationText]:[]),'Consulta las condiciones de admisión y el repertorio de los anexos oficiales.'];
 call.deadline=deadline;call.status=deadline?deadline>=now.slice(0,10)?'Abierta':'En curso':'Pendiente de confirmar';
 call.description='Audición de personal músico publicada por la BOS. El anexo II de las bases contiene el repertorio; consulta el documento para confirmar las condiciones.';
 call.syllabusUrl=listing.pdfUrl;call.sourceHash=sha256;
 call.documents=[{title:`Convocatoria ${listing.code}, bases y repertorio`,url:listing.pdfUrl,kind:'bases',checkedAt:now,sha256}];
 return callSchema.parse(call);
}

export async function scrapeBos(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
 const listings=parseBosAuditions(await client.text(BOS_AUDITIONS)),calls:Call[]=[];
 for(const listing of listings){
  try{const pdf=await pdfText(client,listing.pdfUrl);calls.push(parseBosBases(listing,pdf.text,pdf.sha256,now));}
  catch(error){warn(`${listing.pdfUrl}: ${error instanceof Error?error.message:'Bases no disponibles'}`);}
 }
 return calls;
}
