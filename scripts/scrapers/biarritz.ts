import {load} from 'cheerio';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean,parseDate,pdfText,stableId} from './shared';

export const BIARRITZ_EMPLOYMENT='https://www.biarritz.fr/mairie-/-herriko-etxea/vie-municipale/emploi-stage';
export type BiarritzListing={title:string;url:string;deadline:string};

export function parseBiarritzListings(html:string):BiarritzListing[]{
 const $=load(html);
 if(clean($('h1').first().text())!=='Emploi / Stage')throw new Error('Biarritz employment page changed');
 const heading=$('h2').filter((_,node)=>clean($(node).text())==="Offres d'emploi").first();
 if(!heading.length)throw new Error('Biarritz offers heading missing');
 const links=$('a[href]').filter((_,node)=>($(node).attr('href')??'').includes('/fileadmin/mediatheque/'));
 const listings:BiarritzListing[]=[];
 for(const node of links.toArray()){
  const a=$(node),paragraph=a.closest('p'),title=clean(a.text()),raw=a.attr('href')??'';
  if(/interne/i.test(raw)||/\binterne\b/i.test(title))continue;
  const url=new URL(raw,BIARRITZ_EMPLOYMENT);
  if(url.hostname!=='www.biarritz.fr'||!/^\/fileadmin\/mediatheque\/[^?#]+\.(?:pdf|docx)$/i.test(url.pathname))continue;
  const date=clean(paragraph.text()).match(/\b(\d{1,2}\/\d{1,2}\/\d{4})\b/);
  const deadline=date&&parseDate(date[1]);
  if(!deadline)continue;
  listings.push({title,url:url.href,deadline});
 }
 return listings;
}

async function documentText(client:OfficialClient,url:string){
 if(/\.pdf$/i.test(url))return pdfText(client,url);
 const response=await client.get(url);
 if(!response.body.subarray(0,4).equals(Buffer.from([0x50,0x4b,0x03,0x04])))throw new Error('Not a DOCX');
 const dir=await mkdtemp(join(tmpdir(),'oposaketia-biarritz-'));
 try{
  const file=join(dir,'notice.docx');await writeFile(file,response.body);
  const {stdout}=await promisify(execFile)('unzip',['-p',file,'word/document.xml'],{timeout:20000,maxBuffer:2_000_000});
  const $=load(stdout,{xmlMode:true});
  return {text:$('w\\:p').map((_,p)=>$(p).find('w\\:t').map((_,t)=>$(t).text()).get().join('')).get().join('\n'),sha256:hash(response.body)};
 }finally{await rm(dir,{recursive:true,force:true});}
}

export function parseBiarritzCall(listing:BiarritzListing,document:{text:string;sha256:string},now:string):Call{
 if(!/\bBiarritz\b/i.test(document.text)||clean(document.text).length<300)throw new Error('Biarritz document identity cannot be verified');
 const call=baseCall('biarritz',BIARRITZ_EMPLOYMENT,now,'País Vasco francés');
 call.id=stableId('biarritz',listing.url);call.title=listing.title;call.organization='Ville de Biarritz';
 call.location='Biarritz';call.province='Lapurdi';call.category=categoryFor(listing.title);
 call.deadline=listing.deadline;call.status=now.slice(0,10)<=listing.deadline?'Abierta':'Cerrada';
 call.educationText='Consulter le document officiel pour les conditions de formation.';
 call.requirements=[];call.description='Offre publiée sur la page emploi de la Ville. Les conditions de candidature figurent dans le document officiel; aucun programme de concours n’a été extrait.';
 call.sourceHash=hash(listing.url+document.sha256);
 call.documents=[{title:`Ville de Biarritz · ${listing.title}`,url:listing.url,kind:'guia',checkedAt:now,sha256:document.sha256}];
 return callSchema.parse(call);
}

export async function scrapeBiarritz(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
 const listings=parseBiarritzListings(await client.text(BIARRITZ_EMPLOYMENT)),calls:Call[]=[];
 for(const listing of listings){
  if(listing.deadline<now.slice(0,10))continue;
  try{calls.push(parseBiarritzCall(listing,await documentText(client,listing.url),now));}
  catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Document unavailable'}`);}
 }
 return calls;
}
