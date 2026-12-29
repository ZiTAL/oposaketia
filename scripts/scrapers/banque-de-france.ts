import {z} from 'zod';
import municipalities from '../../docs/inventory/municipalities.json';
import {callSchema, normalize, type Call} from '../../src/lib/catalogue';
import {iparraldeProvince, iparraldeWorkplaceTown} from '../iparralde-geography';
import {OfficialClient, hash} from './http';
import {baseCall, categoryFor, clean, htmlText} from './shared';

export const BDF_LISTING='https://bdf.wd103.myworkdayjobs.com/wday/cxs/bdf/recrutement-banque-de-france/jobs';
export const BDF_SITE='https://bdf.wd103.myworkdayjobs.com/fr-FR/recrutement-banque-de-france';
const origin=new URL(BDF_LISTING).origin;
const apiBase='/wday/cxs/bdf/recrutement-banque-de-france';
const pageSize=20;
const words=(value:string)=>normalize(value).replace(/[^a-z0-9]+/g,' ').trim();
const iparraldeTownTokens=municipalities.filter(item=>item.territory==='País Vasco francés').map(item=>words(item.name));

const listingItemSchema=z.object({
  title:z.string().min(1),
  externalPath:z.string().min(1),
  locationsText:z.string().min(1),
  postedOn:z.string().optional(),
  bulletFields:z.array(z.string()).optional(),
});
const listingPageSchema=z.object({
  total:z.number().int().nonnegative(),
  jobPostings:z.array(listingItemSchema),
});
const detailSchema=z.object({
  jobPostingInfo:z.object({
    title:z.string().min(1),
    location:z.string().min(1),
    additionalLocations:z.array(z.string()).optional(),
    jobDescription:z.string(),
    jobReqId:z.string().optional(),
    externalUrl:z.string().optional(),
  }),
});

export type BdfListing={title:string;externalPath:string;location:string;requisitionId:string|null};
export type BdfListingPage={total:number;jobs:BdfListing[]};

function parseExternalPath(value:string):string{
  const url=new URL(value,origin);
  if(url.origin!==origin||!/^\/job\/[^/]+\/[^/?#]+$/.test(url.pathname))throw new Error('Unexpected Banque de France job URL');
  return url.pathname;
}

export function parseBdfListingPage(value:unknown):BdfListingPage{
  const page=listingPageSchema.parse(value);
  const seen=new Set<string>(),jobs:BdfListing[]=[];
  for(const item of page.jobPostings){
    const externalPath=parseExternalPath(item.externalPath);
    if(seen.has(externalPath))throw new Error('Banque de France listing repeats a job');
    seen.add(externalPath);
    const title=clean(item.title),location=clean(item.locationsText);
    if(!title||!location)throw new Error('Banque de France job title or location missing');
    jobs.push({title,externalPath,location,requisitionId:item.bulletFields?.find(field=>/^JR\d+$/.test(field))??null});
  }
  return {total:page.total,jobs};
}

// Workday labels postings with several workplaces as "2 Locations" (French
// responses use "2 sites"), so those are checked in detail. A mention of an
// Iparralde commune is also checked so alternate spellings or multi-town
// labels are not discarded from the list.
export function bdfNeedsDetail(location:string):boolean{
  if(iparraldeWorkplaceTown(location))return true;
  const value=` ${words(location)} `;
  return /\b\d+\s+(?:locations?|sites?|lieux)\b/.test(value)||iparraldeTownTokens.some(town=>value.includes(` ${town} `));
}

export function bdfDetailUrl(externalPath:string):string{
  return `${origin}${apiBase}${parseExternalPath(externalPath)}`;
}

export function parseBdfDetail(value:unknown,listing:BdfListing,now:string):Call|null{
  const {jobPostingInfo:info}=detailSchema.parse(value);
  const title=clean(info.title);
  if(normalize(title)!==normalize(listing.title))throw new Error('Banque de France job title mismatch');
  const locations=[info.location,...(info.additionalLocations??[])].map(clean).filter(Boolean);
  if(!locations.length)return null;
  const towns=locations.map(iparraldeWorkplaceTown),uniqueTowns=new Set(towns);
  if(uniqueTowns.size!==1)return null;
  const town=towns[0];
  if(!town)return null;
  if(info.externalUrl){
    const externalUrl=new URL(info.externalUrl);
    if(externalUrl.origin!==origin||externalUrl.pathname!==`/recrutement-banque-de-france${listing.externalPath}`||externalUrl.search||externalUrl.hash)throw new Error('Unexpected Banque de France job URL');
  }
  const sourceUrl=`${BDF_SITE}${listing.externalPath}`;
  const description=htmlText(info.jobDescription);
  const call=baseCall('banque-de-france',sourceUrl,now,'País Vasco francés');
  call.title=title;call.organization='Banque de France';
  call.location=town;call.province=iparraldeProvince(town);call.category=categoryFor(title);
  call.deadline=null;call.status='Pendiente de confirmar';
  call.description=description||`Offre publiée sur le portail officiel de recrutement de la Banque de France${listing.requisitionId?` (${listing.requisitionId})`:''}. Consulter la fiche officielle pour les conditions et la candidature.`;
  call.requirements=['Consulter l’offre officielle de la Banque de France pour les conditions, le profil et les modalités de candidature.'];
  call.sourceHash=hash(JSON.stringify({title,locations,jobReqId:info.jobReqId??null,description}));
  return callSchema.parse(call);
}

export async function scrapeBanqueDeFrance(client:Pick<OfficialClient,'postJson'|'json'>,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const listings:BdfListing[]=[],seen=new Set<string>();
  let total=-1;
  for(let offset=0;offset<10000;offset+=pageSize){
    const page=parseBdfListingPage(await client.postJson(BDF_LISTING,{appliedFacets:{},limit:pageSize,offset,searchText:''}));
    if(offset===0)total=page.total;
    if(page.jobs.length===0)break;
    for(const job of page.jobs){
      if(seen.has(job.externalPath))throw new Error('Banque de France listing repeated a job during pagination');
      seen.add(job.externalPath);listings.push(job);
    }
    if(listings.length>=total)break;
  }
  if(total<0||listings.length!==total)throw new Error('Banque de France listing pagination incomplete');
  const calls:Call[]=[];
  for(const listing of listings.filter(job=>bdfNeedsDetail(job.location))){
    try{
      const call=parseBdfDetail(await client.json(bdfDetailUrl(listing.externalPath)),listing,now);
      if(call)calls.push(call);
    }catch(error){warn(`${BDF_SITE}${listing.externalPath}: ${error instanceof Error?error.message:'Offre Banque de France indisponible'}`);}
  }
  return calls;
}
