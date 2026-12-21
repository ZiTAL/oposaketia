import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

export const SAINT_PALAIS_FEED='https://www.saint-palais.fr/feed/';
const origin='https://www.saint-palais.fr';
const recruitment=/\b(?:recrut\w*|emploi\w*|poste\w*|candidatur\w*)\b/i;

export function parseSaintPalaisFeed(xml:string):string[]{
  const $=load(xml,{xmlMode:true});
  if($('channel > link').first().text().trim()!=='https://www.saint-palais.fr'||!$('channel > item').length)throw new Error('Saint-Palais feed changed');
  return $('channel > item').map((_,item)=>{
    const title=clean($(item).find('title').first().text());
    if(!recruitment.test(title))return null;
    const url=new URL($(item).find('link').first().text().trim());
    if(url.origin!==origin||url.search||url.hash||!/^\/[a-z0-9-]+\/$/.test(url.pathname))throw new Error('Unexpected Saint-Palais notice URL');
    return url.href;
  }).get();
}

export function parseSaintPalaisNotice(html:string,url:string,now:string):Call|null{
  const $=load(html),article=$('article').first();
  const title=clean(article.find('h1.entry-title').first().text());
  const body=clean(article.find('.entry-content').text());
  if(!recruitment.test(title)||!/(?:commune de Saint-Palais|mairie de Saint-Palais)/i.test(`${title} ${body}`))return null;
  if(article.find('a[href*="emploi-territorial.fr/offre/"]').length)return null;
  const call=baseCall('saint-palais',url,now,'País Vasco francés');
  call.id=stableId('saint-palais',url);call.title=title;call.organization='Commune de Saint-Palais';
  call.location='Saint-Palais';call.province='Baja Navarra';call.places=null;
  const match=body.match(/(?:au plus tard le|avant le|date limite de candidature\s*:?\s*)\s*(\d{1,2})\s+(janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[ée]cembre)\s+(20\d{2})/i);
  const months=['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'];
  const month=match?months.indexOf(match[2].normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()):-1;
  call.deadline=match&&month>=0?`${match[3]}-${String(month+1).padStart(2,'0')}-${match[1].padStart(2,'0')}`:null;
  call.status=call.deadline?(call.deadline<now.slice(0,10)?'Cerrada':'Abierta'):'Pendiente de confirmar';
  call.educationText='Consulter l’annonce municipale pour les conditions de candidature.';call.requirements=[];
  call.description='Annonce de recrutement publiée dans les actualités municipales. Aucun programme d’examen distinct vérifié.';
  call.documents=[{title:'Annonce municipale',url,kind:'guia',checkedAt:now,sha256:hash(html)}];call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeSaintPalais(client:Pick<OfficialClient,'text'>,now:string):Promise<Call[]>{
  const urls=parseSaintPalaisFeed(await client.text(SAINT_PALAIS_FEED));
  const calls:Call[]=[];
  for(const url of urls){const call=parseSaintPalaisNotice(await client.text(url),url,now);if(call)calls.push(call);}
  return calls;
}
