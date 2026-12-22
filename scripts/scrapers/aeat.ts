import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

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

export function parseAeatBoe(html:string):{provinces:string[];places:number|null}|null{
  const $=load(html),text=clean($('#texto').text()||$('body').text());
  if(!/Agencia Estatal de Administraci[oó]n Tributaria/i.test(text)||!/Distribuci[oó]n geogr[aá]fica/i.test(text))return null;
  const annex=text.slice(text.lastIndexOf('Distribución geográfica'));
  const provinces=['Álava','Bizkaia','Gipuzkoa'].filter(p=>new RegExp(`Delegación Especial de País Vasco[\\s\\S]{0,35}${p}`,'i').test(annex));
  return provinces.length?{provinces,places:null}:null;
}

export async function scrapeAeat(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const urls=parseAeatListing(await client.text(AEAT_LABOUR)),calls:Call[]=[];
  for(const url of urls){
    try{
      const detail=parseAeatDetail(await client.text(url),url);if(!detail)continue;
      const boeHtml=await client.text(detail.boeUrl),allocation=parseAeatBoe(boeHtml);if(!allocation)continue;
      const call=baseCall('aeat',url,now,'Euskadi');call.id=stableId('aeat',detail.boeUrl);call.title=detail.title;call.organization='Agencia Estatal de Administración Tributaria';call.location=allocation.provinces.join(', ');call.province=allocation.provinces.length===1?allocation.provinces[0] as Call['province']:null;
      call.description='La distribución geográfica del anuncio oficial incluye plazas en Euskadi. Consulta las bases para distinguir turnos, requisitos y plazos; la distribución puede ser orientativa.';
      call.documents=[{title:'Convocatoria y bases en BOE',url:detail.boeUrl,kind:'bases',checkedAt:now,sha256:hash(boeHtml)}];if(detail.pdfUrl)call.documents.push({title:'Bases de convocatoria de AEAT',url:detail.pdfUrl,kind:'bases',checkedAt:null,sha256:null});call.sourceHash=hash(detail.title+detail.boeUrl+boeHtml);calls.push(callSchema.parse(call));
    }catch(error){warn(`${url}: ${error instanceof Error?error.message:String(error)}`);}
  }
  return calls;
}
