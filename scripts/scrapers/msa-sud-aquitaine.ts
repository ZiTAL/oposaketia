import {load} from 'cheerio';
import {callSchema, type Call} from '../../src/lib/catalogue';
import {iparraldeProvince, iparraldeWorkplaceTown} from '../iparralde-geography';
import {OfficialClient, hash} from './http';
import {baseCall, categoryFor, clean, educationIds} from './shared';

export const MSA_LISTING='https://recrutement.msa.fr/nos-offres-demploi/?q=&checkOrgas%5B%5D=MSA+Sud+Aquitaine';
const origin=new URL(MSA_LISTING).origin;
const organization='MSA Sud Aquitaine';

export type MsaListing={id:string;url:string;title:string;location:string};

export function parseMsaListing(html:string):MsaListing[]{
  const $=load(html);
  const rawCount=clean($('.nbResult strong').first().text());
  const declared=Number(rawCount);
  if(!rawCount||!Number.isInteger(declared)||declared<0)throw new Error('MSA listing count missing');
  const seen=new Set<string>(),offers:MsaListing[]=[];
  $('#ListeOffres .list_item').each((_,item)=>{
    const link=$(item).find('a.titreOffre[href]').first();
    const title=clean(link.text()),href=link.attr('href');
    const location=clean($(item).find('.location').first().text()).replace(/^Lieu\s*:\s*/i,'');
    if(!title||!href||!location)throw new Error('MSA listing card malformed');
    const url=new URL(href,origin);
    const id=url.searchParams.get('offre')??'';
    if(url.origin!==origin||!/^\/nos-offres-demploi\/?$/.test(url.pathname)||url.searchParams.getAll('offre').length!==1||!/^\d+$/.test(id))throw new Error('Unexpected MSA offer URL');
    if(seen.has(id))throw new Error('MSA listing repeats an offer');
    if(!location.startsWith(organization))throw new Error('MSA listing is not filtered to Sud Aquitaine');
    seen.add(id);
    offers.push({id,url:`${origin}/nos-offres-demploi/?offre=${id}`,title,location});
  });
  if(offers.length!==declared)throw new Error('MSA listing count mismatch');
  return offers;
}

export function parseMsaDetail(html:string,listing:MsaListing,now:string):Call|null{
  const $=load(html),container=$('#singleOffre');
  const title=clean(container.find('h2.offre-titre').first().text());
  if(!container.length||!title)throw new Error('MSA offer detail structure not recognized');
  const reference=clean(container.find('.offre-meta__titre').first().text()).match(/^Offre\s*n°\s*(\d+)$/i)?.[1];
  if(!reference||reference!==listing.id)throw new Error('MSA offer reference mismatch');
  const metaLocation=clean(container.find('.offre-meta__lieu').first().text()).replace(/^Localisation\s*:\s*/i,'');
  const workplace=metaLocation||listing.location;
  const town=iparraldeWorkplaceTown(workplace);
  if(!town)return null;
  const contract=clean(container.find('.offre-meta__contrat').first().text()).replace(/^Type de contrat\s*:\s*/i,'');
  const sections=new Map<string,string>();
  container.find('.offre-section').each((_,section)=>{
    const heading=clean($(section).find('h3').first().text()).toLowerCase();
    const body=$(section).find('.offre-description').first();
    if(heading&&body.length)sections.set(heading,clean(body.text()));
  });
  const mission=sections.get('descriptif du poste')??'';
  const profile=sections.get('descriptif du profil')??'';
  const call=baseCall('msa-sud-aquitaine',listing.url,now,'País Vasco francés');
  call.title=title;call.organization=organization;
  call.location=town;call.province=iparraldeProvince(town);call.category=categoryFor(title);
  call.deadline=null;call.status='Pendiente de confirmar';
  const context=[`Localisation publiée : ${workplace}.`,contract?`Type de contrat : ${contract}.`:''].filter(Boolean).join('\n');
  call.description=[mission||'Offre publiée sur le portail officiel de recrutement MSA, filtré sur MSA Sud Aquitaine.',context].filter(Boolean).join('\n\n');
  if(profile){call.educationText=profile;call.acceptedQualifications=educationIds(profile);call.requirements=[profile];}
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeMsaSudAquitaine(client:Pick<OfficialClient,'text'>,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const listings=parseMsaListing(await client.text(MSA_LISTING)),calls:Call[]=[];
  for(const listing of listings){
    try{const call=parseMsaDetail(await client.text(listing.url),listing,now);if(call)calls.push(call);}
    catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Offre MSA indisponible'}`);}
  }
  return calls;
}
