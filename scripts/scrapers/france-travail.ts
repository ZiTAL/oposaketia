import {load} from 'cheerio';
import {callSchema, normalize, type Call} from '../../src/lib/catalogue';
import {iparraldeProvince, iparraldeWorkplaceTown} from '../iparralde-geography';
import {OfficialClient, hash} from './http';
import {baseCall, canonical, categoryFor, clean, educationIds, parseDate} from './shared';

export const FT_LISTING='https://recrute.francetravail.org/offre-de-emploi/liste-offres.aspx?changefacet=1&facet_JobRegion=4142&mode=layer&showSearchUrl=1';
export const FT_FEED='https://recrute.francetravail.org/handlers/offerRss.ashx?LCID=1036&Rss_JobRegion=4142';
const origin=new URL(FT_FEED).origin;

export type FranceTravailListing={url:string;reference:string;title:string};

export function parseFranceTravailFeed(xml:string):FranceTravailListing[]{
  const $=load(xml,{xmlMode:true});
  if(!/pyrenees atlantiques \(64\)/i.test(normalize(clean($('channel > title').first().text()))))throw new Error('France Travail department-64 feed changed');
  const seen=new Set<string>();
  return $('channel > item').map((_,item)=>{
    const rawLink=clean($(item).find('link').first().text());
    let url:URL;
    try{url=new URL(rawLink);}catch{throw new Error('France Travail offer URL missing');}
    if(url.origin!==origin||url.pathname!=='/Pages/Offre/detailoffre.aspx'||!url.searchParams.get('idOffre'))throw new Error('Unexpected France Travail offer URL');
    if(seen.has(url.href))throw new Error('France Travail feed repeats an offer');seen.add(url.href);
    const rawTitle=clean($(item).find('title').first().text());
    const reference=url.searchParams.get('offerReference')||rawTitle.match(/^(\d{4}-\d+)\s*-\s*/)?.[1];
    if(!reference)throw new Error('France Travail offer reference missing');
    const title=clean(rawTitle.startsWith(`${reference} - `)?rawTitle.slice(reference.length+3):rawTitle);
    if(!title)throw new Error('France Travail offer title missing');
    return {url:url.href,reference,title};
  }).get();
}

export function franceTravailWorkplaceTown(location:string):string|null{
  const value=clean(location);
  if(!value)return null;
  if((value.match(/\bAgence\b/gi)??[]).length>1)return null;
  if(/\s\/\s|\s+(?:ou|et)\s+/i.test(value))return null;
  return iparraldeWorkplaceTown(value);
}

export function parseFranceTravailDetail(html:string,listing:FranceTravailListing,now:string):Call|null{
  const $=load(html),container=$('#contenu-ficheoffre');
  const field=(id:string)=>clean($(`#${id}`).first().text());
  const title=field('fldjobdescription_jobtitle');
  if(!container.length||!title)throw new Error('France Travail offer detail structure not recognized');
  const reference=clean($('.ts-offer-page__reference').first().text()).replace(/^Référence\s*/i,'');
  if(reference&&reference!==listing.reference)throw new Error('France Travail offer reference mismatch');
  const workplace=field('fldlocation_location_geographicalareacollection');
  const town=franceTravailWorkplaceTown(workplace);
  if(!town)return null;
  const contract=field('fldjobdescription_contract'),duration=field('fldjobdescription_customcodetablevalue1');
  const jobTime=field('fldjobdescription_jobtime'),salary=field('fldjobdescription_salaryrange');
  const mission=field('fldjobdescription_description1'),profile=field('fldjobdescription_description2');
  const diploma=field('fldapplicantcriteria_treenode_diploma'),experience=field('fldapplicantcriteria_experiencelevel');
  const travel=field('fldlocation_shorttext1');
  const call=baseCall('france-travail',listing.url,now,'País Vasco francés');
  call.title=title;call.organization='France Travail';
  call.location=town;call.province=iparraldeProvince(town);call.category=categoryFor(title);
  call.deadline=parseDate(field('fldoffer_date1'));
  call.status=call.deadline?(call.deadline<now.slice(0,10)?'Cerrada':'Abierta'):'Pendiente de confirmar';
  const context=[
    `Lieu de travail publié : ${workplace}.`,
    contract?`Type de contrat : ${contract}.`:'',
    duration?`Durée du contrat : ${duration}.`:'',
    jobTime?`Temps de travail : ${jobTime}.`:'',
    salary?`Rémunération brute publiée (temps plein) : ${salary}.`:'',
  ].filter(Boolean).join('\n');
  call.description=[mission||'Offre publiée sur le portail officiel de recrutement de France Travail.',context].filter(Boolean).join('\n\n');
  const requirements=[
    profile,
    diploma?`Diplôme exigé : ${diploma}.`:'',
    experience?`Expérience professionnelle : ${experience}.`:'',
    travel?`Déplacements : ${travel}`:'',
  ].filter(Boolean);
  if(requirements.length){
    call.requirements=requirements;
    call.educationText=[diploma?`Diplôme exigé : ${diploma}.`:'',profile].filter(Boolean).join('\n\n')||call.educationText;
    call.acceptedQualifications=educationIds([diploma,profile].join('\n'));
  }
  const documents:Call['documents']=[];
  $('a.attachment__download[href]').each((_,node)=>{
    const raw=$(node).attr('href');if(!raw)return;
    const url=canonical(raw,listing.url);
    if(!url||new URL(url).origin!==origin||!/^\/Handlers\/download\.ashx$/i.test(new URL(url).pathname))throw new Error('Unexpected France Travail attachment URL');
    const row=$(node).closest('tr');
    const type=clean(row.find('.colPJTitle h3').first().text());
    const name=clean(row.find('.attachment__name').first().text());
    documents.push({title:clean([type,name].filter(Boolean).join(' · '))||'Document officiel de l’offre',url,kind:'guia',checkedAt:now,sha256:null});
  });
  call.documents=documents;call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeFranceTravail(client:Pick<OfficialClient,'text'>,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const listings=parseFranceTravailFeed(await client.text(FT_FEED)),calls:Call[]=[];
  for(const listing of listings){
    try{const call=parseFranceTravailDetail(await client.text(listing.url),listing,now);if(call)calls.push(call);}
    catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Offre France Travail indisponible'}`);}
  }
  return calls;
}
