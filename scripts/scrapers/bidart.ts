import {load} from 'cheerio';
import {callSchema, type Call} from '../../src/lib/catalogue';
import {OfficialClient, hash} from './http';
import {baseCall, categoryFor, clean, stableId} from './shared';
import {frenchDate} from './capb';

export const BIDART_LIST='https://www.bidart.fr/annuaires/offres-demploi';
const origin='https://www.bidart.fr';

export function parseBidartList(html:string):string[]{
  const $=load(html);
  if(!$('h1').toArray().some(e=>clean($(e).text())==="Offres d'emploi"))throw new Error('Bidart offers listing structure changed');
  if(!$('.list_item.offres').length){if(/0 résultat/i.test(clean($('body').text())))return [];throw new Error('Bidart offers listing has no cards');}
  const urls=new Set<string>();
  $('.list_item.offres h2 a[data-href]').each((_,a)=>{
    const url=new URL($(a).attr('data-href')!,origin);
    if(url.origin!==origin||url.search||url.hash||!/^\/annuaires\/offres-demploi\/detail\/[a-z0-9-]+\/?$/.test(url.pathname))throw new Error('Unexpected Bidart offer URL');
    urls.add(url.href);
  });
  if(!urls.size)throw new Error('Bidart offers listing has no detail links');
  return [...urls];
}

export function parseBidartOffer(html:string,url:string,now:string):Call{
  const $=load(html),title=clean($('#titre_page h1').text());
  if(!title||!$('.boxInfoOffre .dateLimiteDeCandidature').length)throw new Error('Bidart offer structure changed');
  const deadline=frenchDate(clean($('.boxInfoOffre .dateLimiteDeCandidature').text()));
  const call=baseCall('bidart',url,now,'País Vasco francés');
  call.id=stableId('bidart',url);call.title=title;call.organization='Commune de Bidart';
  call.location='Bidart';call.province='Lapurdi';call.category=categoryFor(title);
  call.group=clean($('.boxInfoOffre .categorieDemploi').text().replace(/Catégorie\s*:/i,''))||'Sin clasificar';
  call.places=null;call.deadline=deadline;
  call.status=deadline?(deadline<now.slice(0,10)?'Cerrada':'Abierta'):'Pendiente de confirmar';
  call.educationText='Consulter la fiche municipale pour les conditions de candidature.';
  call.requirements=[];
  call.description='Offre publiée sur le portail officiel de la commune de Bidart. La fiche municipale indique les modalités de recrutement et de candidature; aucun programme d’examen distinct n’a été vérifié.';
  call.documents=[{title:'Fiche de l’offre municipale',url,kind:'guia',checkedAt:now,sha256:hash(html)}];
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeBidart(client:OfficialClient,now:string):Promise<Call[]>{
  const urls=parseBidartList(await client.text(BIDART_LIST));
  const calls:Call[]=[];
  for(const url of urls)calls.push(parseBidartOffer(await client.text(url),url,now));
  return calls;
}
