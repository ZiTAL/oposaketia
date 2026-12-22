import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,parseDate} from './shared';
import {iparraldeProvince,iparraldeWorkplaceTown} from '../iparralde-geography';

export const DDFIP_LIST='https://passerelles.economie.gouv.fr/offre-de-emploi/liste-offres.aspx?facet_Region=197&lcid=1036&mode=layer';
const origin='https://passerelles.economie.gouv.fr';

export function parseDdfipList(html:string){
  const $=load(html),heading=clean($('title').text());
  const match=heading.match(/Résultat de votre recherche \((\d+) offres?, page (\d+)\) \/ Région : France-->Nouvelle-Aquitaine/i);
  if(!match)throw new Error('Passerelles regional listing or filter is not recognized');
  const total=Number(match[1]),page=Number(match[2]);
  const cards=$('.ts-offer-card');
  if(total<0||total>2000||page<1||page>200||cards.length>20||total>0&&!cards.length)throw new Error('Unexpected Passerelles result count');
  const urls:string[]=[],allUrls:string[]=[];
  cards.each((_,node)=>{
    const card=$(node),items=card.find('.ts-offer-card-content__list li').map((_,li)=>clean($(li).text())).get();
    const href=card.find('.ts-offer-card__title-link[href]').attr('href');
    if(!href)throw new Error('Passerelles result lacks a detail link');
    const url=new URL(href,origin);
    if(url.origin!==origin||!url.pathname.startsWith('/offre-de-emploi/emploi-'))throw new Error('Unexpected Passerelles detail link');
    allUrls.push(url.href);
    if(!/^DDFIP\b/.test(normalize(items[2]??'').toUpperCase())||!/(?:PYRENEES ATLANTIQUES|64)/.test(normalize(items[3]??'').toUpperCase()))return;
    urls.push(url.href);
  });
  return {total,page,perPage:cards.length,allUrls,urls};
}

export function parseDdfipDetail(html:string,url:string,now:string):Call|null{
  const $=load(html),title=clean($('#fldjobdescription_jobtitle').text());
  if(!title)throw new Error('Passerelles offer detail is unavailable');
  if(!/^Offre d'emploi DDFIP\b/i.test(clean($('meta[name="Description"]').attr('content')??'')))throw new Error('Offer employer is not DDFIP');
  const location=clean($('#fldlocation_joblocation').text());
  const town=iparraldeWorkplaceTown(location);
  if(!town)return null;
  const call=baseCall('ddfip',url,now,'País Vasco francés');
  call.title=title;call.organization='DDFIP des Pyrénées-Atlantiques';call.location=location;call.province=iparraldeProvince(town);
  const deadline=clean($('#fldoffer_date1').text());
  call.deadline=deadline?parseDate(deadline):null;
  call.status=call.deadline?call.deadline<now.slice(0,10)?'Cerrada':'Abierta':'Pendiente de confirmar';
  const education=clean($('#fldapplicantcriteria_educationlevel').text());
  if(education)call.educationText=`Niveau d'études min. souhaité : ${education}`;
  call.description='Oferta de empleo de la DDFIP publicada en Passerelles, con destino explícito en Iparralde. Consulta la ficha oficial para las condiciones de candidatura; no se presupone oposición ni temario.';
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeDdfip(client:Pick<OfficialClient,'text'>,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const first=parseDdfipList(await client.text(DDFIP_LIST));
  if(first.page!==1)throw new Error('Passerelles search did not start at page 1');
  const pages=first.total?Math.ceil(first.total/first.perPage):1;
  if(pages>100)throw new Error('Passerelles search is unexpectedly large');
  const urls=new Set(first.urls),allUrls=new Set(first.allUrls);
  for(let page=2;page<=pages;page++){
    const result=parseDdfipList(await client.text(DDFIP_LIST+`&page=${page}`));
    if(result.page!==page||result.total!==first.total||result.perPage===0)throw new Error('Passerelles pagination changed during discovery');
    for(const url of result.allUrls){if(allUrls.has(url))throw new Error('Passerelles repeated a result page');allUrls.add(url);}
    for(const url of result.urls)urls.add(url);
  }
  if(allUrls.size!==first.total)throw new Error(`Passerelles search is incomplete: ${allUrls.size}/${first.total}`);
  const calls:Call[]=[];
  for(const url of urls){
    try{const call=parseDdfipDetail(await client.text(url),url,now);if(call)calls.push(call);}
    catch(error){warn(`${url}: ${error instanceof Error?error.message:String(error)}`);}
  }
  return calls;
}
