import {load,type CheerioAPI} from 'cheerio';
import {normalize} from '../../src/lib/catalogue';
import {clean,parseDate} from './shared';

export const BOPV_DATOS='https://www.euskadi.eus/web01-bopv/es/bopv2/datos/';
export const BOPV_SUMMARY_INDEX='https://www.euskadi.eus/web01-bopv/es/bopv2/datos/Ultimo.shtml';

export type BopvBulletin={url:string;year:number;month:number;number:number;publishedAt:string};
export type BopvNoticeRef={title:string;url:string;section:string;subsection:string;organism:string;bulletin:BopvBulletin};

const MONTHS:Record<string,number>={enero:1,febrero:2,marzo:3,abril:4,mayo:5,junio:6,julio:7,agosto:8,septiembre:9,setiembre:9,octubre:10,noviembre:11,diciembre:12};
const monthPad=(month:number)=>String(month).padStart(2,'0');
export const bopvCalendarUrl=(year:number,month:number)=>`${BOPV_DATOS}${monthPad(month)}${year}.shtml`;

function parseLongDate(text:string):string|null{
 const match=normalize(clean(text)).match(/(\d{1,2})\s+de\s+([a-z]+)\s+de\s+(\d{4})/);
 if(!match)return null;
 const month=MONTHS[match[2]];
 if(!month)return null;
 return parseDate(`${match[1]}/${month}/${match[3]}`);
}

function parseBulletinHeading(text:string):{number:number;date:string}|null{
 const value=clean(text);
 const number=value.match(/n\.?\s*[º°o]\.?\s*(\d+)/i)?.[1];
 const date=parseLongDate(value);
 return number&&date?{number:Number(number),date}:null;
}

export function bulletinHeading($:CheerioAPI):ReturnType<typeof parseBulletinHeading>{
 const text=$('.tituGeneral').filter((_,node)=>/n\.?\s*[º°o]\.?\s*\d+/i.test($(node).text())).first().text();
 return parseBulletinHeading(text);
}

export function isBopvArticleUrl(raw:string,base:string,year:number,month:number):string{
 const url=new URL(raw,base);
 if(url.origin!=='https://www.euskadi.eus'||url.username||url.password||url.search||url.hash)throw new Error('URL de artículo del BOPV no canónica');
 const match=url.pathname.match(/^\/web01-bopv\/es\/bopv2\/datos\/(\d{4})\/(\d{2})\/(\d+[ae])\.shtml$/);
 if(!match||Number(match[1])!==year||Number(match[2])!==month)throw new Error('El artículo no corresponde al año y mes del boletín');
 return url.href;
}

export function parseBopvMonthCalendar(html:string,year:number,month:number):BopvBulletin[]{
 if(year<2000||year>2100||month<1||month>12)throw new Error('Mes del calendario del BOPV fuera de rango');
 const daysMatch=html.match(/var\s+diasHabilitados\s*=\s*(\[[^\]]*\]);/);
 const linksMatch=html.match(/var\s+enlaces\s*=\s*(\[[\s\S]*?\]);/);
 if(!daysMatch||!linksMatch)throw new Error('El calendario oficial del BOPV no publica días y enlaces reconocibles');
 const days=JSON.parse(daysMatch[1].replace(/'/g,'"')) as unknown;
 const links=JSON.parse(linksMatch[1].replace(/'/g,'"')) as unknown;
 if(!Array.isArray(days)||!Array.isArray(links)||days.length!==links.length)throw new Error('El calendario del BOPV no empareja días y boletines');
 const expectedPrefix=`${year}${monthPad(month)}`;
 const bulletins:BopvBulletin[]=[];
 for(let index=0;index<days.length;index++){
  const day=days[index];
  if(typeof day!=='string'||!/^\d{8}$/.test(day)||!day.startsWith(expectedPrefix))throw new Error('El calendario del BOPV contiene un día de otro mes');
  const publishedAt=parseDate(`${day.slice(6,8)}/${day.slice(4,6)}/${day.slice(0,4)}`);
  if(!publishedAt)throw new Error('Fecha inválida en el calendario del BOPV');
  const rawLinks=links[index];
  const files=Array.isArray(rawLinks)?rawLinks:[rawLinks];
  for(const file of files){
   if(typeof file!=='string')throw new Error('Enlace de boletín inválido en el calendario del BOPV');
   const match=file.match(/^s(\d{2})_(\d{4})\.shtml$/);
   if(!match||Number(match[1])!==year%100)throw new Error('El calendario del BOPV contiene un sumario de otro año');
   bulletins.push({url:`${BOPV_DATOS}${year}/${monthPad(month)}/${file}`,year,month,number:Number(match[2]),publishedAt});
  }
 }
 return [...new Map(bulletins.map(item=>[item.url,item])).values()];
}

export function parseBopvSummary(html:string,bulletin:BopvBulletin,acceptTitle:(title:string,organism?:string)=>boolean):BopvNoticeRef[]{
 const $=load(html);
 const heading=bulletinHeading($);
 if(!heading||heading.number!==bulletin.number||heading.date!==bulletin.publishedAt)throw new Error('El sumario del BOPV no coincide con el boletín del calendario');
 const container=$('.colCentral');
 if(container.length!==1)throw new Error('Estructura del sumario oficial del BOPV no reconocida');
 const notices:BopvNoticeRef[]=[];
 let section='',subsection='',organism='';
 container.children().each((_,node)=>{
  const element=$(node);
  if(element.hasClass('BOPVSumarioSeccion')||element.hasClass('BOPVSumarioSubSeccion')||element.hasClass('BOPVSumarioOrganismo')){
   const text=clean(element.text());
   if(!text)return;
   if(element.hasClass('BOPVSumarioSeccion')){section=text;subsection='';organism='';}
   else if(element.hasClass('BOPVSumarioSubSeccion'))subsection=text;
   else organism=text;
   return;
  }
  if(!element.hasClass('txtBloque'))return;
  const anchors=element.find('a[href]');
  if(anchors.length!==1)throw new Error('El bloque del sumario del BOPV no tiene un enlace único');
  const title=clean(anchors.first().text());
  if(!title)throw new Error('El bloque del sumario del BOPV no publica título');
  if(normalize(section)!=='autoridades y personal'||!acceptTitle(title,organism))return;
  const url=isBopvArticleUrl(anchors.first().attr('href')??'',bulletin.url,bulletin.year,bulletin.month);
  notices.push({title,url,section,subsection,organism,bulletin});
 });
 return [...new Map(notices.map(item=>[item.url,item])).values()];
}

export function recentBopvMonths(cutoff:string,today:string):{year:number;month:number}[]{
 const start=new Date(`${cutoff}T00:00:00Z`),end=new Date(`${today}T00:00:00Z`);
 const months:{year:number;month:number}[]=[];
 let year=start.getUTCFullYear(),month=start.getUTCMonth()+1;
 const endKey=end.getUTCFullYear()*12+end.getUTCMonth()+1;
 while(year*12+month<=endKey&&months.length<6){months.push({year,month});month++;if(month>12){month=1;year++;}}
 return months;
}
