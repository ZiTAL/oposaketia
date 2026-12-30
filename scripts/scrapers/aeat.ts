import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

export const AEAT_HOME='https://sede.agenciatributaria.gob.es/Sede/trabajar-agencia-tributaria.html';
export const AEAT_LABOUR='https://sede.agenciatributaria.gob.es/Sede/trabajar-agencia-tributaria/personal-laboral-convenio-colectivo-aeat.html';

export function parseAeatListing(html:string):string[]{
  const $=load(html);
  if(!/Personal laboral\. Convenio colectivo AEAT/i.test($('h1').text()))throw new Error('AEAT labour listing is not recognized');
  return [...new Set($('a[href]').toArray().filter(a=>/^(?:Turno libre|Turno libre y Promoci[oó]n interna)/i.test(clean($(a).text()))).map(a=>new URL($(a).attr('href')!,AEAT_LABOUR)).filter(u=>u.hostname==='sede.agenciatributaria.gob.es'&&u.pathname.includes('/personal-laboral-convenio-colectivo-aeat/')).map(u=>u.href))];
}

export function parseAeatDetail(html:string,detailUrl:string):{title:string;boeUrl:string;pdfUrl:string|null}|null{
  const $=load(html),title=clean($('h1').first().text());
  if(!/Turno libre/i.test(title))return null;
  const boe=$('a[href]').toArray().map(a=>new URL($(a).attr('href')!,detailUrl)).find(u=>u.hostname==='www.boe.es'&&/^BOE-A-\d{4}-\d+$/.test(u.searchParams.get('id')??''));
  const pdf=$('a[href]').toArray().filter(a=>/Convocatoria\./i.test(clean($(a).text()))).map(a=>new URL($(a).attr('href')!,detailUrl)).find(u=>u.hostname==='sede.agenciatributaria.gob.es'&&u.pathname.endsWith('.pdf'));
  return boe?{title,boeUrl:boe.href,pdfUrl:pdf?.href??null}:null;
}

export function parseAeatOepYears(html:string,limit=2):string[]{
  const $=load(html);
  if(!/Trabajar en la Agencia Tributaria/i.test($('h1').text()))throw new Error('AEAT employment portal is not recognized');
  const years=[...new Set($('a[href]').toArray().map(a=>new URL($(a).attr('href')!,AEAT_HOME)).filter(u=>u.hostname==='sede.agenciatributaria.gob.es'&&/^\/Sede\/trabajar-agencia-tributaria\/convocatorias-ofertas-empleo-publico-\d{4}\.html$/.test(u.pathname)).map(u=>u.href))];
  return years.sort((a,b)=>Number(b.match(/(\d{4})\.html$/)![1])-Number(a.match(/(\d{4})\.html$/)![1])).slice(0,limit);
}

export function parseAeatOepListing(html:string,yearUrl:string):string[]{
  const $=load(html),year=new URL(yearUrl);
  if(!/^Convocatorias Ofertas de Empleo Público \d{4}$/i.test(clean($('h1').first().text())))throw new Error('AEAT OEP listing is not recognized');
  const prefix=year.pathname.replace(/\.html$/,'/');
  return [...new Set($('a[href]').toArray().map(a=>new URL($(a).attr('href')!,yearUrl)).filter(u=>u.hostname===year.hostname&&u.pathname.startsWith(prefix)&&/\.html$/.test(u.pathname)&&u.pathname.slice(prefix.length).split('/').length===1).map(u=>u.href))];
}

export function parseAeatOepDetail(html:string,detailUrl:string):{title:string;boeUrl:string;pdfUrl:string|null}|null{
  const $=load(html),title=clean($('h1').first().text());
  if(!title)return null;
  const boe=$('a[href]').toArray().map(a=>({text:clean($(a).text()),url:new URL($(a).attr('href')!,detailUrl)})).filter(({text,url})=>/^Convocatoria\b/i.test(text)&&url.hostname==='www.boe.es'&&/^BOE-A-\d{4}-\d+$/.test(url.searchParams.get('id')??''));
  if(!boe.length)return null;
  const pdf=$('a[href]').toArray().filter(a=>/Convocatoria\./i.test(clean($(a).text()))).map(a=>new URL($(a).attr('href')!,detailUrl)).find(u=>u.hostname==='sede.agenciatributaria.gob.es'&&u.pathname.endsWith('.pdf'));
  return {title,boeUrl:boe[0].url.href,pdfUrl:pdf?.href??null};
}

export function parseAeatBoe(html:string):{provinces:string[];places:number|null}|null{
  const $=load(html),text=clean($('#texto').text()||$('body').text());
  if(!/Agencia Estatal de Administraci[oó]n Tributaria/i.test(text)||!/Distribuci[oó]n (?:geogr[aá]fica|territorial)/i.test(text))return null;
  const markers=[...text.matchAll(/Distribuci[oó]n (?:geogr[aá]fica|territorial)/gi)];
  const annex=text.slice(markers[markers.length-1].index!);
  const patterns:[string,RegExp][]=[['Araba / Álava',/(?:Araba(?:\s*\/\s*Álava)?|Álava)/i],['Bizkaia',/(?:Bizkaia|Vizcaya)/i],['Gipuzkoa',/(?:Gipuzkoa|Guipúzcoa)/i]];
  const provinces=patterns.filter(([,pattern])=>new RegExp(`Delegaci[oó]n Especial (?:de|del) Pa[ií]s Vasco[\\s\\S]{0,60}${pattern.source}`,'i').test(annex)).map(([province])=>province);
  return provinces.length?{provinces,places:null}:null;
}

function buildAeatCall(sourceUrl:string,title:string,boeUrl:string,boeHtml:string,pdfUrl:string|null,provinces:string[],now:string):Call{
  const call=baseCall('aeat',sourceUrl,now,'Euskadi');call.id=stableId('aeat',boeUrl);call.title=title;call.organization='Agencia Estatal de Administración Tributaria';call.location=provinces.join(', ');call.province=provinces.length===1?provinces[0] as Call['province']:null;
  call.description='La distribución geográfica del anuncio oficial incluye plazas en Euskadi. Consulta las bases para distinguir turnos, requisitos y plazos; la distribución puede ser orientativa.';
  call.documents=[{title:'Convocatoria y bases en BOE',url:boeUrl,kind:'bases',checkedAt:now,sha256:hash(boeHtml)}];if(pdfUrl)call.documents.push({title:'Bases de convocatoria de AEAT',url:pdfUrl,kind:'bases',checkedAt:null,sha256:null});call.sourceHash=hash(title+boeUrl+boeHtml);
  return callSchema.parse(call);
}

export async function scrapeAeat(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const calls:Call[]=[],seen=new Set<string>();
  const add=async(sourceUrl:string,detail:{title:string;boeUrl:string;pdfUrl:string|null})=>{
    if(seen.has(detail.boeUrl))return;
    seen.add(detail.boeUrl);
    const boeHtml=await client.text(detail.boeUrl),allocation=parseAeatBoe(boeHtml);if(!allocation)return;
    calls.push(buildAeatCall(sourceUrl,detail.title,detail.boeUrl,boeHtml,detail.pdfUrl,allocation.provinces,now));
  };
  for(const url of parseAeatListing(await client.text(AEAT_LABOUR))){
    try{
      const detail=parseAeatDetail(await client.text(url),url);if(detail)await add(url,detail);
    }catch(error){warn(`${url}: ${error instanceof Error?error.message:String(error)}`);}
  }
  try{
    for(const yearUrl of parseAeatOepYears(await client.text(AEAT_HOME))){
      try{
        for(const pageUrl of parseAeatOepListing(await client.text(yearUrl),yearUrl)){
          try{
            const detail=parseAeatOepDetail(await client.text(pageUrl),pageUrl);if(detail)await add(pageUrl,detail);
          }catch(error){warn(`${pageUrl}: ${error instanceof Error?error.message:String(error)}`);}
        }
      }catch(error){warn(`${yearUrl}: ${error instanceof Error?error.message:String(error)}`);}
    }
  }catch(error){warn(`${AEAT_HOME}: ${error instanceof Error?error.message:String(error)}`);}
  return calls;
}
