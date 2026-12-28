import {load} from 'cheerio';
import {z} from 'zod';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean,pdfText,stableId} from './shared';

export const SOURAIDE_HOME='https://commune-souraide.fr/';
export const SOURAIDE_MEDIA='https://commune-souraide.fr/wp-json/wp/v2/media?per_page=100&orderby=date&order=desc';
const origin='https://commune-souraide.fr';

const mediaSchema=z.object({
  id:z.number().int().positive(),
  date:z.string(),
  slug:z.string(),
  link:z.url(),
  source_url:z.url(),
  title:z.object({rendered:z.string()}),
  media_type:z.string(),
  mime_type:z.string(),
  media_details:z.object({
    width:z.number().int().positive().optional(),
    height:z.number().int().positive().optional(),
  }).passthrough().optional(),
});
export type SouraideMedia=z.infer<typeof mediaSchema>;

const recruitmentTitle=/\b(?:recrut\w*|cdd|cdi|candidat\w*|concours|stagiaires?|saisonni\w*|vacation\w*|apprenti\w*|alternan\w*|offres?\s+d['’]emploi|postes?\s+[àa]\s+(?:pourvoir|pouvoir))\b/i;
const municipalRecruiter=/\b(?:(?:la\s+)?(?:commune|mairie|ville)\s+(?:de\s+|d['’]\s*)souraide(?:\s*\([^)]*\))?\s*(?:,|\.)?\s*(?:recrute(?:nt|e|es)?|recherche(?:nt)?)|(?:le\s+)?maire\s+de\s+souraide\s+(?:recrute(?:nt|e|es)?|recherche(?:nt)?))\b/i;
const otherRecruiter=/\b(?:communaute\s+d['’]?\s*agglomeration\s+pays\s+basque|euskal\s+hirigune\s+elkargoa|communaute-paysbasque\.fr)\b/i;
const months:Record<string,string>={
  janvier:'01',fevrier:'02',mars:'03',avril:'04',mai:'05',juin:'06',
  juillet:'07',aout:'08',septembre:'09',octobre:'10',novembre:'11',decembre:'12',
};

export function souraideMediaUrl(page:number):string{
  const url=new URL('wp-json/wp/v2/media',SOURAIDE_HOME);
  url.search=new URLSearchParams({
    per_page:'100',page:String(page),orderby:'date',order:'desc',
    _fields:'id,date,slug,link,source_url,title,media_type,mime_type,media_details',
  }).toString();
  return url.href;
}

function validDate(year:string,month:string,day:string):string|null{
  const date=`${year}-${month}-${day.padStart(2,'0')}`;
  const parsed=new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime())&&parsed.toISOString().slice(0,10)===date?date:null;
}

function deadlineFrom(text:string):string|null{
  const normalized=normalize(text).replace(/\s+/g,' ');
  const named=normalized.match(/(?:date\s+limite(?:[^.:\d]{0,100})?[:.]?\s*(?:le\s+)?|au\s+plus\s+tard\s+le\s+|avant\s+le\s+)(\d{1,2})\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\s+(20\d{2})/i);
  if(named){const date=validDate(named[3],months[named[2].toLowerCase()],named[1]);if(date)return date;}
  const numeric=normalized.match(/(?:date\s+limite(?:[^.:\d]{0,100})?[:.]?\s*(?:le\s+)?|au\s+plus\s+tard\s+le\s+|avant\s+le\s+)(\d{1,2})\/(\d{1,2})\/(20\d{2})/i);
  if(numeric)return validDate(numeric[3],numeric[2].padStart(2,'0'),numeric[1]);
  return null;
}

function officialUpload(raw:string):URL{
  const url=new URL(raw);
  if(url.origin!==origin||url.username||url.password||url.port||url.protocol!=='https:')throw new Error('Unexpected Souraide document URL');
  if(!url.pathname.startsWith('/wp-content/uploads/')||url.search)throw new Error('Unexpected Souraide document URL');
  url.hash='';
  return url;
}

function mediaTitle(item:SouraideMedia):string{
  return clean(load(item.title.rendered).text());
}

function cleanTitle(value:string):string{
  let title=clean(value).replace(/^(?:un(?:e)?|le|la)\s+/i,'');
  if(/[A-ZÀ-ÖØ-Þ]/.test(title)&&!/[a-zà-öø-ÿ]/.test(title)){
    const lower=title.toLowerCase();
    title=lower.charAt(0).toUpperCase()+lower.slice(1);
  }
  return title.replace(/\(\s*([hf])\s*\/\s*([hf])\s*\)/gi,(_,left,right)=>`(${left.toUpperCase()}/${right.toUpperCase()})`);
}

function pdfTitle(text:string,fallback:string):string{
  const lines=text.split(/\r?\n/).map(clean).filter(Boolean);
  const index=lines.findIndex(line=>/^recrute(?:z)?$/i.test(line));
  if(index>=0){
    const next=lines[index+1];
    if(next&&next.length>=3&&next.length<=140&&/\b(?:agent|charg|directeur|secr|technic|animat|assistant|responsable|cuisin|entretien|restaur|service|polic|biblioth|infirm|m[eé]decin|stagiaire|apprenti)/i.test(next))
      return cleanTitle(next);
  }
  return fallback;
}

function buildCall(item:SouraideMedia,title:string,sha256:string,deadline:string|null,now:string):Call{
  const source=officialUpload(item.source_url);
  const call=baseCall('souraide',source.href,now,'País Vasco francés');
  call.id=stableId('souraide',sha256);
  call.title=title;
  call.organization='Commune de Souraïde';
  call.location='Souraïde';
  call.province='Lapurdi';
  call.category=categoryFor(title);
  call.places=null;
  call.deadline=deadline;
  call.status=deadline?(deadline<now.slice(0,10)?'Cerrada':'Abierta'):'Pendiente de confirmar';
  call.educationText='Consulter l’avis officiel de la commune de Souraïde pour les conditions de candidature.';
  call.requirements=[];
  call.description='Avis de recrutement publié dans la bibliothèque média officielle de la commune de Souraïde (site WordPress). Vérifier les conditions, la procédure et l’échéance sur le document officiel lié. Aucun programme d’examen distinct n’a été vérifié.';
  call.documents=[{title:`Avis officiel · ${title}`,url:source.href,kind:'guia',checkedAt:now,sha256}];
  call.sourceHash=hash(`${source.href}:${sha256}`);
  return callSchema.parse(call);
}

export function parseSouraidePdf(item:SouraideMedia,pdf:{text:string;sha256:string},now:string):Call|null{
  if(item.media_type!=='file'||!/pdf/i.test(item.mime_type))return null;
  const normalized=normalize(pdf.text);
  if(!normalized.trim()||!municipalRecruiter.test(normalized)||otherRecruiter.test(normalized))return null;
  const title=pdfTitle(pdf.text,mediaTitle(item));
  if(!title)return null;
  return buildCall(item,title,pdf.sha256,deadlineFrom(pdf.text),now);
}

export function parseSouraideImage(item:SouraideMedia,sha256:string,now:string):Call|null{
  if(item.media_type!=='image'||!/^image\/(?:jpeg|png)$/i.test(item.mime_type))return null;
  const title=mediaTitle(item);
  if(!title||!recruitmentTitle.test(normalize(`${title} ${item.slug}`)))return null;
  const width=item.media_details?.width??0,height=item.media_details?.height??0;
  if(width<500||height<500)return null;
  return buildCall(item,title,sha256,null,now);
}

function imageSha(item:SouraideMedia,body:Buffer):string{
  const jpeg=body.subarray(0,3).equals(Buffer.from([0xff,0xd8,0xff]));
  const png=body.subarray(0,8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]));
  if(/jpeg/i.test(item.mime_type)&&!jpeg)throw new Error('Souraide notice image changed');
  if(/png/i.test(item.mime_type)&&!png)throw new Error('Souraide notice image changed');
  if(!/jpeg|png/i.test(item.mime_type))throw new Error('Unexpected Souraide image type');
  return hash(body);
}

export async function scrapeSouraide(
  client:OfficialClient,
  now:string,
  warn:(message:string)=>void,
  readPdf:(url:string)=>Promise<{text:string;sha256:string}>=url=>pdfText(client,url),
):Promise<Call[]>{
  const items:SouraideMedia[]=[];
  for(let page=1;page<=10;page++){
    const listed=z.array(mediaSchema).max(100).parse(JSON.parse(await client.text(souraideMediaUrl(page))));
    if(!listed.length)break;
    items.push(...listed);
    if(listed.length<100)break;
    if(page===10)throw new Error('Souraide media feed has more than 1000 items; narrow discovery window');
  }
  const calls:Call[]=[];
  const seen=new Set<string>();
  for(const item of items){
    const title=mediaTitle(item);
    if(!title&&!item.slug)continue;
    if(!recruitmentTitle.test(normalize(`${title} ${item.slug}`)))continue;
    let source:URL;
    try{source=officialUpload(item.source_url);}catch(error){warn(`${item.source_url}: ${error instanceof Error?error.message:'Unexpected Souraide document URL'}`);continue;}
    try{
      let call:Call|null=null;
      if(item.media_type==='file'&&/pdf/i.test(item.mime_type)){
        call=parseSouraidePdf(item,await readPdf(source.href),now);
      }else if(item.media_type==='image'&&/^image\/(?:jpeg|png)$/i.test(item.mime_type)){
        const result=await client.get(source.href);
        call=parseSouraideImage(item,imageSha(item,result.body),now);
      }
      if(call&&!seen.has(call.id)){seen.add(call.id);calls.push(call);}
    }catch(error){
      warn(`${source.href}: ${error instanceof Error?error.message:'Avis de Souraïde no disponible'}`);
    }
  }
  return calls;
}
