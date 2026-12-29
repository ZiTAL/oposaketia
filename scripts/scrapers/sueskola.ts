import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean,pdfText,stableId} from './shared';

export const SOURCE='sueskola';
export const SUESKOLA_LIST='https://www.sueskola.eus/eu/lan-eskaintzak';
const OFFICIAL_HOST='www.sueskola.eus';

export type SueskolaDocument={
  title:string;
  url:string;
};

export type SueskolaListing={
  identity:string;
  htmlHash:string;
  title:string;
  description:string;
  documents:SueskolaDocument[];
  externalUrls:string[];
};

const BASQUE_MONTHS:Record<string,number>={
  urtarrilaren:1,otsailaren:2,martxoaren:3,apirilaren:4,maiatzaren:5,ekainaren:6,
  uztailaren:7,abuztuaren:8,irailaren:9,urriaren:10,azaroaren:11,abenduaren:12,
};
const SPANISH_MONTHS:Record<string,number>={
  enero:1,febrero:2,marzo:3,abril:4,mayo:5,junio:6,julio:7,agosto:8,
  septiembre:9,setiembre:9,octubre:10,noviembre:11,diciembre:12,
};

function validDate(year:number,month:number,day:number):string|null {
  const value=`${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
  const date=new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===value?value:null;
}

function pickRange(dates:string[]):string|null {
  if(!dates.length)return null;
  if(dates.length===1)return dates[0];
  const first=dates[0],last=dates[dates.length-1];
  return last>=first?last:null;
}

export function parseSueskolaDeadline(text:string):string|null {
  const value=normalize(clean(text));
  const ymd=[...value.matchAll(/(?<!\d)(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})(?!\d)/g)]
    .map(match=>validDate(Number(match[1]),Number(match[2]),Number(match[3])))
    .filter((date):date is string=>Boolean(date));
  if(ymd.length)return pickRange(ymd);

  const dmy=[...value.matchAll(/(?<!\d)(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})(?!\d)/g)]
    .map(match=>validDate(Number(match[3]),Number(match[2]),Number(match[1])))
    .filter((date):date is string=>Boolean(date));
  if(dmy.length)return pickRange(dmy);

  const basque=Object.keys(BASQUE_MONTHS).join('|');
  const basqueRange=value.match(new RegExp(
    `(\\d{4})(?:e)?ko\\s+(${basque})\\s+(\\d{1,2})\\s*(?:etik|tik)\\s+(?:(\\d{4})(?:e)?ko\\s+)?(?:(${basque})\\s+)?(\\d{1,2})`,
    'i',
  ));
  if(basqueRange){
    const start=validDate(Number(basqueRange[1]),BASQUE_MONTHS[basqueRange[2].toLowerCase()],Number(basqueRange[3]));
    const end=validDate(
      Number(basqueRange[4]??basqueRange[1]),
      basqueRange[5]?BASQUE_MONTHS[basqueRange[5].toLowerCase()]:BASQUE_MONTHS[basqueRange[2].toLowerCase()],
      Number(basqueRange[6]),
    );
    if(start&&end&&end>=start)return end;
  }

  const basqueDates=[...value.matchAll(new RegExp(
    `(?<!\\d)(\\d{4})(?:e)?ko\\s+(${basque})\\s+(\\d{1,2})(?:(?:an|ean|ra|era|tik|ko))?`,
    'gi',
  ))].map(match=>validDate(Number(match[1]),BASQUE_MONTHS[match[2].toLowerCase()],Number(match[3])))
    .filter((date):date is string=>Boolean(date));
  if(basqueDates.length)return pickRange(basqueDates);

  const spanish=Object.keys(SPANISH_MONTHS).join('|');
  const sameMonth=value.match(new RegExp(
    `del?\\s+(\\d{1,2})\\s+al\\s+(\\d{1,2})\\s+de\\s+(${spanish})\\s+de\\s+(\\d{4})`,
    'i',
  ));
  if(sameMonth){
    const start=validDate(Number(sameMonth[4]),SPANISH_MONTHS[sameMonth[3].toLowerCase()],Number(sameMonth[1]));
    const end=validDate(Number(sameMonth[4]),SPANISH_MONTHS[sameMonth[3].toLowerCase()],Number(sameMonth[2]));
    if(start&&end&&end>=start)return end;
  }
  const fullRange=value.match(new RegExp(
    `(\\d{1,2})\\s+de\\s+(${spanish})\\s+(?:de\\s+)?(\\d{4})\\s+(?:al?|hasta\\s+el?|-|–)\\s+(\\d{1,2})\\s+de\\s+(${spanish})\\s+(?:de\\s+)?(\\d{4})`,
    'i',
  ));
  if(fullRange){
    const start=validDate(Number(fullRange[3]),SPANISH_MONTHS[fullRange[2].toLowerCase()],Number(fullRange[1]));
    const end=validDate(Number(fullRange[6]),SPANISH_MONTHS[fullRange[5].toLowerCase()],Number(fullRange[4]));
    if(start&&end&&end>=start)return end;
  }
  const singleEnd=value.match(new RegExp(
    `(?:hasta\\s+el?|hasta|antes\\s+del?|fecha\\s+l[ií]mite[^0-9]*|plazo[^0-9]*hasta\\s+el?|epea[^0-9]*)\\s*(\\d{1,2})\\s+de\\s+(${spanish})\\s+(?:de\\s+)?(\\d{4})`,
    'i',
  ));
  if(singleEnd)return validDate(Number(singleEnd[3]),SPANISH_MONTHS[singleEnd[2].toLowerCase()],Number(singleEnd[1]));

  const spanishDates=[...value.matchAll(new RegExp(
    `(\\d{1,2})\\s+de\\s+(${spanish})\\s+(?:de\\s+)?(\\d{4})`,
    'gi',
  ))].map(match=>validDate(Number(match[3]),SPANISH_MONTHS[match[2].toLowerCase()],Number(match[1])))
    .filter((date):date is string=>Boolean(date));
  if(spanishDates.length)return pickRange(spanishDates);
  return null;
}

export function extractSueskolaDocumentDeadline(text:string):string|null {
  const value=clean(text);
  const match=value.match(/(?:eskaerak\s+aurkezteko\s+epea|aurkezteko\s+epea|plazo\s+de\s+(?:presentaci[oó]n|recepci[oó]n)(?:\s+de\s+(?:solicitudes|candidaturas))?|candidaturas)[^.]{0,260}/i);
  return match?parseSueskolaDeadline(match[0]):null;
}

function normalizeOfficialHost(url:URL):boolean {
  if(url.protocol!=='https:'||url.username||url.password||url.port)return false;
  const host=url.hostname.toLowerCase();
  if(host==='sueskola.eus')url.hostname=OFFICIAL_HOST;
  return url.hostname.toLowerCase()===OFFICIAL_HOST;
}

function officialDocumentUrl(raw:string):string|null {
  try{
    const url=new URL(raw,SUESKOLA_LIST);url.hash='';
    if(!normalizeOfficialHost(url))return null;
    if(!url.pathname.startsWith('/documents/')||!/\.pdf(?:\/|$)/i.test(url.pathname))return null;
    return url.href;
  }catch{return null;}
}

function externalLink(raw:string):string|null {
  try{
    const url=new URL(raw,SUESKOLA_LIST);url.hash='';
    if(url.protocol!=='https:')return null;
    if(normalizeOfficialHost(url))return null;
    return url.href;
  }catch{return null;}
}

function documentTitle(url:string,fallback:string):string {
  try{
    const path=new URL(url).pathname.split('/').find(segment=>/\.pdf/i.test(segment));
    if(path){
      const decoded=clean(decodeURIComponent(path));
      if(decoded)return decoded;
    }
    return new URL(url).pathname.split('/').filter(Boolean).at(-1)||fallback;
  }catch{return fallback;}
}

function documentKind(title:string):'bases'|'temario'|'guia' {
  const value=normalize(title);
  if(/\b(?:temario|programa|gaitegia|gaiak|azterketa)\b/.test(value))return 'temario';
  if(/\b(?:bases|oinarriak|oinarri|deialdi|convocatoria|kontratazio|contratacion|iragarkia|anuncio)\b/.test(value))return 'bases';
  return 'bases';
}

const RESULT_TITLE=/\b(?:zerrenda\w*|lista(?:do)?\w*|puntuazi\w*|puntuaci[oó]n\w*|onartu\w*|baztertu\w*|admitid\w*|excluid\w*|resultado\w*|emaitza\w*|kalifikazi\w*|calificaci\w*|nombramiento\w*|izendapen\w*)\b/i;
const RESULT_ACTION=/\b(?:onartzea|baztertzea|puntuazioa|puntuaci[oó]n|emaitzak|resultados)\b/i;
const CALL_HINT=/\b(?:deialdi\w*|convocatoria\w*|kontrata\w*|contrataci\w*|contrat\w*|lanpostu\w*|puesto\w*|plaza\w*|oferta\w*|oposizio\w*|oposici\w*|lehiaketa\w*|concurso\w*|selecci\w*|hautaketa\w*|lan[\s-]?poltsa\w*|bolsa\w*)\b/i;

export function isSueskolaCall(title:string,description:string):boolean {
  const titleValue=normalize(title);
  if(RESULT_TITLE.test(titleValue))return false;
  if(RESULT_ACTION.test(titleValue)&&!/\b(?:deialdi\w*|convocatoria\w*)\b/.test(titleValue))return false;
  return CALL_HINT.test(normalize(`${title} ${description}`));
}

function cardDescription(card:any, $:any):string {
  const marker=card.find('p.se-news__text').first();
  if(marker.length){
    const chunks:string[]=[];
    let node=marker.next();
    while(node.length){
      if(node.is('p')&&node.find('a.se-lineBtn').length)break;
      const text=clean(node.text());
      if(text)chunks.push(text);
      node=node.next();
    }
    if(chunks.length)return clean(chunks.join(' '));
  }
  const clone=card.clone();
  clone.find('.se-news__title, a.se-lineBtn').remove();
  return clean(clone.text());
}

function locationFor(text:string):{location:string;province:Call['province']} {
  if(/\bOrdizia/i.test(text))return {location:'Ordizia',province:'Gipuzkoa'};
  if(/\bIspaster/i.test(text))return {location:'Ispaster',province:'Bizkaia'};
  const explicit=text.match(/\b([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’.-]+)\s*\((Gipuzkoa|Bizkaia|Araba|Álava|Navarra)\)/i);
  if(explicit){
    const raw=explicit[1];
    const name=/^[A-ZÀ-Ý]{3,}$/.test(raw)?raw[0]+raw.slice(1).toLowerCase():raw;
    const province=explicit[2].toLowerCase()==='alava'||explicit[2].toLowerCase()==='álava'?'Araba / Álava':explicit[2][0].toUpperCase()+explicit[2].slice(1).toLowerCase() as Call['province'];
    return {location:name,province};
  }
  return {location:'Ordizia',province:'Gipuzkoa'};
}

export function parseSueskolaList(html:string):SueskolaListing[] {
  const $=load(html);
  const portlet=$('.portlet-asset-publisher').first();
  if(!portlet.length||!portlet.find('.se-news').length||!portlet.find('.se-news__card').length)
    throw new Error('El listado oficial de empleo de Sueskola no se reconoce');
  const listings:SueskolaListing[]=[];
  const seen=new Map<string,SueskolaListing>();
  portlet.find('.se-news__card').each((_,node)=>{
    const card=$(node);
    const title=clean(card.find('.se-news__title').first().text());
    if(!title)throw new Error('Entrada sin título en el listado de Sueskola');
    const description=cardDescription(card,$);
    if(!isSueskolaCall(title,description))return;
    const documents:SueskolaDocument[]=[];
    const externalUrls:string[]=[];
    card.find('a[href]').each((__,anchor)=>{
      const href=$(anchor).attr('href')??'';
      const official=officialDocumentUrl(href);
      if(official){
        if(!documents.some(document=>document.url===official))
          documents.push({title:documentTitle(official,title),url:official});
        return;
      }
      const external=externalLink(href);
      if(external&&!externalUrls.includes(external))externalUrls.push(external);
    });
    const primary=documents[0]?.url??externalUrls[0]??'';
    const key=`${normalize(title)}|${primary}`;
    const existing=seen.get(key);
    if(existing){
      if(description.length>existing.description.length)existing.description=description;
      return;
    }
    const listing:SueskolaListing={
      identity:key,
      htmlHash:hash(card.html()??title),
      title,
      description,
      documents,
      externalUrls,
    };
    seen.set(key,listing);
    listings.push(listing);
  });
  return listings;
}

export function applySueskolaDocument(call:Call,text:string):Call {
  if(!call.deadline){
    const deadline=extractSueskolaDocumentDeadline(text);
    if(deadline){
      call.deadline=deadline;
      const today=(call.scrapedAt??'').slice(0,10);
      call.status=deadline<today?'Cerrada':'Abierta';
    }
  }
  if(call.documents.some(document=>document.checkedAt&&document.sha256)){
    call.description=`${call.description} Documento oficial enlazado verificado por SHA-256; consulta el PDF para confirmar requisitos, plazas y condiciones.`;
  }
  return callSchema.parse(call);
}

export function parseSueskolaCall(listing:SueskolaListing,now:string):Call {
  const deadline=parseSueskolaDeadline(`${listing.title} ${listing.description}`);
  const today=now.slice(0,10);
  const location=locationFor(`${listing.title} ${listing.description}`);
  const call=baseCall(SOURCE,SUESKOLA_LIST,now,'Euskadi');
  call.id=stableId(SOURCE,listing.identity);
  call.title=listing.title;
  call.organization='Sueskola Gipuzkoa Fundazioa';
  call.province=location.province;
  call.location=location.location;
  call.category=categoryFor(listing.title);
  call.deadline=deadline;
  call.status=deadline?(deadline<today?'Cerrada':'Abierta'):'Pendiente de confirmar';
  call.educationText='Consulta las bases y documentos oficiales enlazados para confirmar la titulación, los requisitos y las condiciones del puesto.';
  call.requirements=['Consulta las bases y documentos oficiales enlazados para confirmar requisitos, titulación, idioma y condiciones.'];
  call.description=`${listing.description||listing.title} Publicado en el listado oficial «Lan eskaintzak» de Sueskola Gipuzkoa.${deadline?` El plazo de presentación finaliza o finalizó el ${deadline}.`:''}`;
  call.documents=listing.documents.map(document=>({
    title:document.title,
    url:document.url,
    kind:documentKind(`${document.title} ${listing.title}`),
    checkedAt:null,
    sha256:null,
  }));
  call.sourceHash=hash(`${listing.htmlHash}|${listing.documents.map(document=>document.url).join('|')}`);
  return callSchema.parse(call);
}

export async function scrapeSueskola(
  client:OfficialClient,
  now:string,
  warn:(message:string)=>void=()=>{},
):Promise<Call[]> {
  const html=await client.text(SUESKOLA_LIST);
  const listings=parseSueskolaList(html);
  const calls:Call[]=[];
  for(const listing of listings){
    let call=parseSueskolaCall(listing,now);
    for(const document of call.documents){
      try{
        const pdf=await pdfText(client,document.url,true);
        document.checkedAt=now;
        document.sha256=pdf.sha256;
        call=applySueskolaDocument(call,pdf.text);
      }catch(error){
        warn(`${document.url}: ${error instanceof Error?error.message:'Documento oficial no accesible'}`);
      }
    }
    calls.push(callSchema.parse(call));
  }
  return calls;
}
