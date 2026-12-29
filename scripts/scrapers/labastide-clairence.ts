import {load} from 'cheerio';
import {z} from 'zod';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean,stableId} from './shared';

export const LABASTIDE_HOME='https://www.labastideclairence.com/';
export const LABASTIDE_POSTS='https://www.labastideclairence.com/wp-json/wp/v2/posts';
export const LABASTIDE_LISTING='https://www.labastideclairence.com/wp-json/wp/v2/posts?categories=2';
const origin='https://www.labastideclairence.com';
const ACTUS_CATEGORY='2';
const postSchema=z.object({
  id:z.number().int().positive(),
  date:z.string(),
  link:z.url(),
  title:z.object({rendered:z.string()}),
  content:z.object({rendered:z.string(),protected:z.literal(false)}),
});
const recruitmentTitle=/\b(?:emplois?|recrut\w*|recrute(?:nt|e|es)?|recruter|recherche(?:nt)?|candidatures?|stag(?:e|es|iaires?)|postes?|recenseurs?|saisonni\w*)\b/i;
const recruitmentBody=/\b(?:recrute(?:nt|e|es)?|recruter|recherche(?:nt)?|propose(?:nt)?|proposer|offres?\s+d[’']emploi|appel\s+[àa]\s+candidatures?|candidatures?|postes?\s+[àa]\s+(?:pourvoir|pouvoir)|emplois?\s+saisonniers?|saisonniers?|recenseurs?|stagiaires?)\b/i;
const municipal=/(?:commune|mairie|ville|municipalit[ée])\s+(?:de\s+|d[’']\s*)?(?:la\s+)?bastide[\s-]*clairence\b|\blabastideclairence\.com\b/i;
const municipalRecruiter=/(?:(?:commune|mairie|ville|municipalit[ée])\s+(?:de\s+|d[’']\s*)?(?:la\s+)?bastide[\s-]*clairence|\bla\s+(?:mairie|commune))[^.]{0,180}\b(?:recrute(?:nt|e|es)?|recruter|recherche(?:nt)?|propose(?:nt)?|proposer|offre)\b/i;
const otherRecruiter=/(?:communaut[ée]\s+d[’']agglom[ée]ration\s+pays\s+basque|communaute-paysbasque\.fr|\bcapb\b|euskal\s+hirigune\s+elkargoa|syndicat\s+des\s+mobilit[ée]s)/i;
const months:Record<string,string>={
  janvier:'01',fevrier:'02',mars:'03',avril:'04',mai:'05',juin:'06',
  juillet:'07',aout:'08',septembre:'09',octobre:'10',novembre:'11',decembre:'12',
};

export function labastidePostsUrl(page:number):string{
  const url=new URL('wp-json/wp/v2/posts',LABASTIDE_HOME);
  url.search=new URLSearchParams({
    categories:ACTUS_CATEGORY,per_page:'100',page:String(page),orderby:'date',order:'desc',
    _fields:'id,date,link,title,content',
  }).toString();
  return url.href;
}

function validDate(year:string,month:string,day:string):string|null{
  const date=`${year}-${month}-${day.padStart(2,'0')}`;
  const parsed=new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime())&&parsed.toISOString().slice(0,10)===date?date:null;
}

function deadlineFrom(body:string):string|null{
  const normalized=normalize(body).replace(/\s+/g,' ');
  const named=normalized.match(/(?:date\s+limite(?:[^.:\d]{0,100})?[:.]?\s*(?:le\s+)?|au\s+plus\s+tard\s+le\s+|avant\s+le\s+)(\d{1,2})\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\s+(20\d{2})/i);
  if(named){
    const month=months[named[2].toLowerCase()];
    const date=validDate(named[3],month,named[1]);
    if(date)return date;
  }
  const numeric=normalized.match(/(?:date\s+limite(?:[^.:\d]{0,100})?[:.]?\s*(?:le\s+)?|au\s+plus\s+tard\s+le\s+|avant\s+le\s+)(\d{1,2})\/(\d{1,2})\/(20\d{2})/i);
  if(!numeric)return null;
  return validDate(numeric[3],numeric[2].padStart(2,'0'),numeric[1]);
}

function ownUrl(value:string,base=LABASTIDE_HOME):URL{
  const url=new URL(value,base);
  if(url.origin!==origin||url.username||url.password||url.port||url.protocol!=='https:')throw new Error('Unexpected La Bastide-Clairence URL');
  return url;
}

function officialPdf(raw:string,base:string):URL|null{
  try{
    const url=ownUrl(raw,base);
    url.hash='';
    if(url.search||!/^\/wp-content\/uploads\/.+\.pdf$/i.test(url.pathname))return null;
    return url;
  }catch{return null;}
}

function linksTerritorial(content:string,$:ReturnType<typeof load>):boolean{
  if(/emploi-territorial\.fr/i.test(content))return true;
  return $('a[href]').toArray().some(node=>{
    const raw=$(node).attr('href')??'';
    try{return /emploi-territorial\.fr/i.test(decodeURIComponent(raw));}catch{return /emploi-territorial\.fr/i.test(raw);}
  });
}

export function parseLabastidePosts(value:unknown,now:string):Call[]{
  const posts=z.array(postSchema).max(1000).parse(value);
  if(new Set(posts.map(post=>post.id)).size!==posts.length)throw new Error('La Bastide-Clairence repeats a published post');
  const calls:Call[]=[];
  for(const post of posts){
    if(!/^\d{4}-\d{2}-\d{2}T/.test(post.date)||Number.isNaN(Date.parse(post.date)))throw new Error('Invalid La Bastide-Clairence publication date');
    const title=clean(load(post.title.rendered).text());
    if(!title||!recruitmentTitle.test(normalize(title)))continue;
    const $=load(post.content.rendered);
    const body=clean($.text());
    const text=`${title} ${body}`;
    if(!municipal.test(body)||!recruitmentBody.test(body))continue;
    if(!municipalRecruiter.test(text)&&!/(?:offres?\s+d[’']emploi|recrutement)/i.test(title))continue;
    if(otherRecruiter.test(text)&&!municipalRecruiter.test(text))continue;
    if(linksTerritorial(post.content.rendered,$))continue;
    const source=ownUrl(post.link);
    source.hash='';
    if(source.search)throw new Error('Unexpected La Bastide-Clairence publication URL');
    const publishedAt=post.date.slice(0,10);
    if(publishedAt>now.slice(0,10))continue;
    const call=baseCall('labastide-clairence',source.href,now,'País Vasco francés');
    call.id=stableId('labastide-clairence',String(post.id));
    call.title=title;
    call.organization='Commune de La Bastide-Clairence';
    call.location='La Bastide-Clairence';
    call.province='Baja Navarra';
    call.category=categoryFor(title);
    call.places=null;
    call.deadline=deadlineFrom(body);
    call.status=call.deadline?(call.deadline<now.slice(0,10)?'Cerrada':'Abierta'):'Pendiente de confirmar';
    call.educationText='Consulter l’annonce municipale pour les conditions de candidature.';
    call.requirements=[];
    call.description='Annonce de recrutement publiée dans les actualités officielles de la commune de La Bastide-Clairence. Vérifier les conditions, la procédure et l’échéance sur la page et les documents officiels liés. Aucun programme d’examen distinct n’a été vérifié.';
    call.documents=[{title:'Annonce municipale',url:source.href,kind:'guia',checkedAt:now,sha256:hash(post.content.rendered)}];
    $('a[href]').each((_,node)=>{
      const anchor=$(node);
      const url=officialPdf(anchor.attr('href')??'',source.href);
      if(!url||call.documents.some(item=>item.url===url.href))return;
      const caption=clean(anchor.text());
      if(!caption)return;
      call.documents.push({title:caption,url:url.href,kind:'guia',checkedAt:null,sha256:null});
    });
    call.sourceHash=hash(post.content.rendered);
    calls.push(callSchema.parse(call));
  }
  return calls;
}

export async function scrapeLabastide(client:Pick<OfficialClient,'text'|'get'>,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const posts:unknown[]=[];
  for(let page=1;page<=10;page++){
    const listed=z.array(postSchema).max(100).parse(JSON.parse(await client.text(labastidePostsUrl(page))));
    if(!listed.length)break;
    posts.push(...listed);
    if(listed.length<100)break;
    if(page===10)throw new Error('La Bastide-Clairence Actus feed has more than 1000 posts; narrow the discovery window');
  }
  const calls=parseLabastidePosts(posts,now);
  for(const call of calls){
    for(const doc of call.documents){
      if(doc.sha256!==null)continue;
      try{
        const result=await client.get(doc.url);
        if(!/pdf/i.test(result.type)||!result.body.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('La Bastide-Clairence notice PDF changed');
        doc.checkedAt=now;
        doc.sha256=hash(result.body);
      }catch(error){
        warn(`${doc.url}: ${error instanceof Error?error.message:'PDF unavailable'}`);
        doc.checkedAt=now;
      }
    }
    call.documents=call.documents.filter(doc=>doc.sha256!==null);
    call.sourceHash=hash(`${call.sourceHash}:${call.documents.map(doc=>`${doc.url}:${doc.sha256??''}`).join(',')}`);
  }
  return calls.map(call=>callSchema.parse(call));
}
