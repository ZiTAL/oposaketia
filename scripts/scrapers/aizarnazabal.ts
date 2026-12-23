import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean,stableId} from './shared';

const SOURCE='aizarnazabal';
export const AIZARNAZABAL_LIST='https://www.aizarnazabal.eus/eu/lan-eskaintzak';

export type AizarnazabalListing={
  title:string;
  url:string;
  publishedAt:string;
  description:string;
};

export type AizarnazabalDocument={
  title:string;
  url:string;
  publishedAt:string|null;
  description:string;
};

const EMPLOYMENT_HINT=/\b(?:lan[\s-]?eskaintza\w*|enplegu\w*|empleo\w*|contrat\w*|kontrata\w*|deialdi\w*|convocatoria\w*|lehiaketa\w*|concurso\w*|oposizio\w*|oposicion\w*|seleccion\w*|seleccio\w*|bolsa\w*|lan\s+poltsa\w*|lanpostu\w*|puesto\w*|plaza\w*|bases?|oinarri\w*|hautaketa\w*|langile\w*|trabajador\w*|operario\w*|peon\w*|tecnico\w*|teknikari\w*|administrari\w*|garbitzaile\w*|arkitekto\w*|ingeniari\w*|enfermer\w*|erizain\w*|medic\w*|mediku\w*|polic\w*|udaltzain\w*|profesor\w*|irakasle\w*|maestr\w*|educador\w*|animador\w*|bibliotec\w*|liburutegi\w*|ofizial\w*|auxiliar\w*|conserje\w*|mantentze\w*|mantenimiento\w*|zaintza\w*|sukaldar\w*|cociner\w*|limpiador\w*|limpieza\w*|jardin\w*|socorrista\w*|monitor\w*|secretari\w*|idazkari\w*|interventor\w*|tesorer\w*|conductor\w*|gidari\w*|mecanico\w*|mekaniko\w*|electricista\w*|elektrizista\w*|fontaner\w*|iturgin\w*|agente\w*|coordinador\w*|responsable\w*|director\w*|becario\w*|practicas\w*)/;
const EXCLUDED_DOCUMENT=/\b(?:ordenantza|ordenanza|arautzen duen|reglamento)\b/;

function validDate(year:number,month:number,day:number):string|null {
  const value=`${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
  const date=new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===value?value:null;
}

function parseDateRangeDate(value:string):string|null {
  const match=value.match(/^(\d{4})·(\d{2})·(\d{2})$/);
  if(!match)return null;
  return validDate(Number(match[1]),Number(match[2]),Number(match[3]));
}

const BASQUE_MONTHS:Record<string,number>={
  urtarrilaren:1,otsailaren:2,martxoaren:3,apirilaren:4,maiatzaren:5,ekainaren:6,
  uztailaren:7,abuztuaren:8,irailaren:9,urriaren:10,azaroaren:11,abenduaren:12,
};
const SPANISH_MONTHS:Record<string,number>={
  enero:1,febrero:2,marzo:3,abril:4,mayo:5,junio:6,julio:7,agosto:8,
  septiembre:9,setiembre:9,octubre:10,noviembre:11,diciembre:12,
};

export function parseAizarnazabalDeadline(text:string):string|null {
  const value=normalize(clean(text));
  const basque=Object.keys(BASQUE_MONTHS).join('|');
  const basqueRange=value.match(new RegExp(
    `(\\d{4})(?:e)?ko\\s+(${basque})\\s+(\\d{1,2})(?:etik|tik)?\\s+(?:(\\d{4})(?:e)?ko\\s+)?(${basque})\\s+(\\d{1,2})`,
    'i',
  ));
  if(basqueRange){
    const startYear=Number(basqueRange[1]),endYear=Number(basqueRange[4]??basqueRange[1]);
    const startMonth=BASQUE_MONTHS[basqueRange[2]],endMonth=BASQUE_MONTHS[basqueRange[5]];
    const start=validDate(startYear,startMonth,Number(basqueRange[3]));
    const end=validDate(endYear,endMonth,Number(basqueRange[6]));
    if(start&&end&&end>=start)return end;
  }
  const spanish=Object.keys(SPANISH_MONTHS).join('|');
  const sameMonth=value.match(new RegExp(
    `del?\\s+(\\d{1,2})\\s+al\\s+(\\d{1,2})\\s+de\\s+(${spanish})\\s+de\\s+(\\d{4})`,
    'i',
  ));
  if(sameMonth){
    const month=SPANISH_MONTHS[sameMonth[3]],year=Number(sameMonth[4]);
    const start=validDate(year,month,Number(sameMonth[1]));
    const end=validDate(year,month,Number(sameMonth[2]));
    if(start&&end&&end>=start)return end;
  }
  const fullRange=value.match(new RegExp(
    `(\\d{1,2})\\s+de\\s+(${spanish})\\s+(?:de\\s+)?(\\d{4})\\s+(?:al?|hasta\\s+el?|-|–)\\s+(\\d{1,2})\\s+de\\s+(${spanish})\\s+(?:de\\s+)?(\\d{4})`,
    'i',
  ));
  if(fullRange){
    const start=validDate(Number(fullRange[3]),SPANISH_MONTHS[fullRange[2]],Number(fullRange[1]));
    const end=validDate(Number(fullRange[6]),SPANISH_MONTHS[fullRange[5]],Number(fullRange[4]));
    if(start&&end&&end>=start)return end;
  }
  const singleEnd=value.match(new RegExp(
    `(?:hasta\\s+el?|hasta|antes\\s+del?|fecha\\s+l[ií]mite[^0-9]*|plazo[^0-9]*hasta\\s+el?)\\s*(\\d{1,2})\\s+de\\s+(${spanish})\\s+(?:de\\s+)?(\\d{4})`,
    'i',
  ));
  if(singleEnd)return validDate(Number(singleEnd[3]),SPANISH_MONTHS[singleEnd[2]],Number(singleEnd[1]));
  return null;
}

function normalizeOfficialHost(url:URL):boolean {
  if(url.protocol!=='https:'||url.username||url.password||url.port)return false;
  const host=url.hostname.toLowerCase();
  if(host==='aizarnazabal.eus')url.hostname='www.aizarnazabal.eus';
  return url.hostname.toLowerCase()==='www.aizarnazabal.eus';
}

function canonicalDetailUrl(raw:string,base:string):string|null {
  try{
    const url=new URL(raw,base);url.hash='';
    if(!normalizeOfficialHost(url)||url.search)return null;
    if(!/^\/eu\/-\/[a-z0-9-]+$/i.test(url.pathname))return null;
    return url.href;
  }catch{return null;}
}

function officialDocumentUrl(raw:string,base:string):string|null {
  try{
    const url=new URL(raw,base);url.hash='';
    if(url.protocol==='http:')url.protocol='https:';
    if(!normalizeOfficialHost(url))return null;
    if(!/^\/documents\//i.test(url.pathname)||!/\.pdf(?:\/|$)/i.test(url.pathname))return null;
    return url.href;
  }catch{return null;}
}

function documentKind(title:string):'bases'|'temario'|'guia' {
  const value=normalize(title);
  if(/\b(?:temario|programa|gaitegia|gaiak|azterketa)\b/.test(value))return 'temario';
  if(/\b(?:bases|oinarriak|oinarri|deialdi|convocatoria|eranskina|eranskin|anexo|anuncio|iragarkia)\b/.test(value))return 'bases';
  return 'guia';
}

export function isAizarnazabalEmployment(title:string,description:string):boolean {
  const value=normalize(`${title} ${description}`);
  if(EXCLUDED_DOCUMENT.test(value))return false;
  return EMPLOYMENT_HINT.test(value);
}

export function parseAizarnazabalList(html:string):AizarnazabalListing[] {
  const $=load(html);
  if(!/aizarnazabal/.test(normalize(clean($('title').first().text())))||!$('.grupos_documentales').length)
    throw new Error('El listado municipal de Aizarnazabal no se reconoce');
  const listings:AizarnazabalListing[]=[];
  $('.grupos_documentales .documento_padre').each((_,node)=>{
    const card=$(node);
    const title=clean(card.find('.titulo a[href]').first().text());
    const url=canonicalDetailUrl(card.find('.titulo a[href]').first().attr('href')??'',AIZARNAZABAL_LIST);
    const publishedAt=parseDateRangeDate(clean(card.find('.fecha').first().text()));
    const description=clean(card.find('.descripcion').first().text());
    if(!title||!url||!publishedAt)throw new Error('Entrada incompleta en el listado de Aizarnazabal');
    if(!isAizarnazabalEmployment(title,description))return;
    if(listings.some(item=>item.url===url))throw new Error('Entrada repetida en el listado de Aizarnazabal');
    listings.push({title,url,publishedAt,description});
  });
  return listings;
}

export function parseAizarnazabalDetail(html:string,listing:AizarnazabalListing,now:string):Call {
  const $=load(html);
  const heading=clean($('.asset-title').first().text());
  const group=$('.journal-content-article .grupo_documental').first();
  if(!group.length||!heading||normalize(heading)!==normalize(listing.title))
    throw new Error('La ficha municipal de Aizarnazabal no coincide con el listado');
  const parent=group.find('.documento_padre').first();
  const publishedAt=parseDateRangeDate(clean(parent.find('.fecha').first().text()));
  if(!publishedAt||publishedAt!==listing.publishedAt)
    throw new Error('La fecha de la ficha municipal no coincide con el listado');
  const description=clean(parent.find('.descripcion').first().text())||listing.description;
  if(!description)throw new Error('La ficha municipal de Aizarnazabal no contiene descripción');

  const documents:AizarnazabalDocument[]=[];
  group.find('ol > li').each((_,node)=>{
    const item=$(node);
    const title=clean(item.find('.titulo a[href]').first().text());
    const url=officialDocumentUrl(item.find('.titulo a[href]').first().attr('href')??'',listing.url);
    if(!title||!url)return;
    if(documents.some(document=>document.url===url))return;
    documents.push({
      title,
      url,
      publishedAt:parseDateRangeDate(clean(item.find('.fecha').first().text())),
      description:clean(item.find('.descripcion').first().text()),
    });
  });

  const deadline=parseAizarnazabalDeadline(description);
  const today=now.slice(0,10);
  const call=baseCall(SOURCE,listing.url,now,'Euskadi');
  call.id=stableId(SOURCE,listing.url);
  call.title=listing.title;
  call.organization='Ayuntamiento de Aizarnazabal';
  call.location='Aizarnazabal';
  call.province='Gipuzkoa';
  call.category=categoryFor(listing.title);
  call.deadline=deadline;
  call.status=deadline?(deadline<today?'Cerrada':'Abierta'):'Pendiente de confirmar';
  call.educationText='Consulta las bases y documentos oficiales enlazados para confirmar la titulación, los requisitos y las condiciones del puesto.';
  call.requirements=['Consulta las bases municipales para requisitos, turnos, méritos y condiciones de la contratación.'];
  call.description=`${description} Publicado en el listado municipal «Lan eskaintzak» de Aizarnazabal el ${listing.publishedAt}. La ficha enlaza la documentación oficial; no se extraen automáticamente requisitos, plazas ni temario de los PDF.`;
  call.documents=documents.map(document=>({
    title:document.title,
    url:document.url,
    kind:documentKind(document.title),
    checkedAt:null,
    sha256:null,
  }));
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeAizarnazabal(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]> {
  const listingHtml=await client.text(AIZARNAZABAL_LIST);
  const listings=parseAizarnazabalList(listingHtml);
  if(!listings.length)return [];
  const calls:Call[]=[];
  for(const listing of listings){
    try{
      const detailHtml=await client.text(listing.url);
      const call=parseAizarnazabalDetail(detailHtml,listing,now);
      call.sourceHash=hash(listingHtml+detailHtml);
      calls.push(callSchema.parse(call));
    }catch(error){
      warn(`${listing.url}: ${error instanceof Error?error.message:'Ficha municipal de Aizarnazabal no accesible'}`);
    }
  }
  if(!calls.length)throw new Error('No se ha podido leer ninguna convocatoria municipal de Aizarnazabal');
  return calls;
}
