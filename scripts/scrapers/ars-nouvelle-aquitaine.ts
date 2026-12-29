import {load} from 'cheerio';
import {callSchema, normalize, type Call} from '../../src/lib/catalogue';
import {iparraldeProvince, iparraldeWorkplaceTown} from '../iparralde-geography';
import {OfficialClient, hash} from './http';
import {baseCall, canonical, categoryFor, clean, educationIds, parseDate} from './shared';

export const ARS_OFFERS='https://ars-nouvelle-aquitaine-recrute.talent-soft.com/offre-de-emploi/liste-offres.aspx';
export const ARS_FEED='https://ars-nouvelle-aquitaine-recrute.talent-soft.com/handlers/offerRss.ashx?LCID=1036&Rss_JobDepartment=242';
const origin=new URL(ARS_FEED).origin;

export type ArsListing={url:string;reference:string;title:string};

export function parseArsFeed(xml:string):ArsListing[]{
  const $=load(xml,{xmlMode:true});
  if(!/pyrenees atlantiques \(64\)/i.test(normalize(clean($('channel > title').first().text()))))throw new Error('ARS department-64 feed changed');
  const seen=new Set<string>();
  return $('channel > item').map((_,item)=>{
    const rawLink=clean($(item).find('link').first().text());
    let url:URL;
    try{url=new URL(rawLink);}catch{throw new Error('ARS offer URL missing');}
    if(url.origin!==origin||url.pathname!=='/Pages/Offre/detailoffre.aspx'||!url.searchParams.get('idOffre'))throw new Error('Unexpected ARS offer URL');
    if(seen.has(url.href))throw new Error('ARS feed repeats an offer');seen.add(url.href);
    const rawTitle=clean($(item).find('title').first().text());
    const reference=url.searchParams.get('offerReference')||rawTitle.match(/^(\d{4}-\d+)\s*-\s*/)?.[1];
    if(!reference)throw new Error('ARS offer reference missing');
    const title=clean(rawTitle.startsWith(`${reference} - `)?rawTitle.slice(reference.length+3):rawTitle);
    if(!title)throw new Error('ARS offer title missing');
    return {url:url.href,reference,title};
  }).get();
}

export function parseArsDetail(html:string,listing:ArsListing,now:string):Call|null{
  const $=load(html),container=$('#contenu-ficheoffre');
  const field=(id:string)=>clean($(`#${id}`).first().text());
  const title=field('fldjobdescription_jobtitle');
  if(!container.length||!title)throw new Error('ARS offer detail structure not recognized');
  const town=iparraldeWorkplaceTown(field('fldlocation_joblocation'));
  if(!town)return null;
  const reference=clean($('.ts-offer-page__reference').first().text()).replace(/^Référence\s*/i,'');
  if(reference&&reference!==listing.reference)throw new Error('ARS offer reference mismatch');
  const call=baseCall('ars-nouvelle-aquitaine',listing.url,now,'País Vasco francés');
  call.title=title;call.organization='Agence régionale de santé Nouvelle-Aquitaine';
  call.location=town;call.province=iparraldeProvince(town);call.category=categoryFor(title);
  call.deadline=parseDate(field('fldoffer_date1'));
  call.status=call.deadline?(call.deadline<now.slice(0,10)?'Cerrada':'Abierta'):'Pendiente de confirmar';
  const mission=field('fldjobdescription_description1'),profile=field('fldjobdescription_description2');
  const nature=field('fldjobdescription_contract'),documentsToSend=field('fldapplicantcriteria_customcodetablevalue1');
  call.description=[mission,nature?`Nature de l’emploi : ${nature}.`:''].filter(Boolean).join('\n\n')||'Offre publiée sur le portail officiel de recrutement de l’ARS Nouvelle-Aquitaine. Consulter la fiche officielle pour les conditions et la candidature.';
  if(profile){call.educationText=profile;call.acceptedQualifications=educationIds(profile);call.requirements=[profile];}
  if(documentsToSend)call.requirements.push(`Documents à transmettre : ${documentsToSend}`);
  const documents:Call['documents']=[];
  $('a.attachment__download[href]').each((_,node)=>{
    const raw=$(node).attr('href');if(!raw)return;
    const url=canonical(raw,listing.url);
    if(!url||new URL(url).origin!==origin||!/^\/Handlers\/download\.ashx$/i.test(new URL(url).pathname))throw new Error('Unexpected ARS attachment URL');
    const row=$(node).closest('tr');
    const type=clean(row.find('.colPJTitle h3').first().text());
    const name=clean(row.find('.attachment__name').first().text());
    documents.push({title:clean([type,name].filter(Boolean).join(' · '))||'Document officiel de l’offre',url,kind:'guia',checkedAt:now,sha256:null});
  });
  call.documents=documents;call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeArsNouvelleAquitaine(client:Pick<OfficialClient,'text'>,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const listings=parseArsFeed(await client.text(ARS_FEED)),calls:Call[]=[];
  for(const listing of listings){
    try{const call=parseArsDetail(await client.text(listing.url),listing,now);if(call)calls.push(call);}
    catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Offre ARS indisponible'}`);}
  }
  return calls;
}
