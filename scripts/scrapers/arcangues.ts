import {load} from 'cheerio';
import {z} from 'zod';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean,stableId} from './shared';

export const ARCANGUES_HOME='https://www.arcangues.fr/';
export const ARCANGUES_LISTING='https://www.arcangues.fr/wp-json/wp/v2/posts?categories=50';
export const ARCANGUES_EMPLOYMENT='https://www.arcangues.fr/emplois-et-stages/';
const origin='https://www.arcangues.fr';
const ACTUALITES_CATEGORY='50';
const postSchema=z.object({
  id:z.number().int().positive(),
  date:z.string(),
  link:z.url(),
  title:z.object({rendered:z.string()}),
  content:z.object({rendered:z.string(),protected:z.literal(false)}),
});
const recruitmentTitle=/\b(?:emplois?|recrutement|recrute(?:nt|e|es)?|recruter|candidatures?|stages?|stagiaires?|postes?)\b/i;
const recruitmentBody=/\b(?:recrute(?:nt|e|es)?|recruter|recherche(?:nt)?|offres?\s+d[’']emploi|appel\s+[àa]\s+candidatures?|candidatures?|postes?\s+[àa]\s+(?:pourvoir|pouvoir)|stages?|stagiaires?)\b/i;
const municipal=/(?:commune|mairie|ville|municipalit[ée])\s+d[’']?\s*arcangues\b/i;
const municipalRecruiter=/(?:commune|mairie|ville|municipalit[ée])\s+d[’']?\s*arcangues\b[^.]{0,160}\b(?:recrute(?:nt|e|es)?|recruter|recherche(?:nt)?)\b/i;
const otherRecruiter=/(?:communaut[ée]\s+d[’']agglom[ée]ration\s+pays\s+basque|communaute-paysbasque\.fr|\bcapb\b)[^.]{0,180}\b(?:recrute(?:nt|e|es)?|recherche(?:nt)?)\b/i;
const months:Record<string,string>={
  janvier:'01',fevrier:'02',mars:'03',avril:'04',mai:'05',juin:'06',
  juillet:'07',aout:'08',septembre:'09',octobre:'10',novembre:'11',decembre:'12',
};

function deadlineFrom(body:string):string|null{
  const normalized=normalize(body).replace(/\s+/g,' ');
  const named=normalized.match(/(?:date\s+limite(?:[^.:\d]{0,80})?[:.]?\s*(?:le\s+)?|au\s+plus\s+tard\s+le\s+|avant\s+le\s+)(\d{1,2})\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\s+(20\d{2})/i);
  if(named){
    const month=months[named[2].toLowerCase()];
    const date=`${named[3]}-${month}-${named[1].padStart(2,'0')}`;
    const parsed=new Date(`${date}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime())&&parsed.toISOString().slice(0,10)===date?date:null;
  }
  const numeric=normalized.match(/(?:date\s+limite(?:[^.:\d]{0,80})?[:.]?\s*(?:le\s+)?|au\s+plus\s+tard\s+le\s+|avant\s+le\s+)(\d{1,2})\/(\d{1,2})\/(20\d{2})/i);
  if(!numeric)return null;
  const date=`${numeric[3]}-${numeric[2].padStart(2,'0')}-${numeric[1].padStart(2,'0')}`;
  const parsed=new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime())&&parsed.toISOString().slice(0,10)===date?date:null;
}

function ownUrl(value:string,base=ARCANGUES_HOME):URL{
  const url=new URL(value,base);
  if(url.origin!==origin||url.username||url.password||url.port||url.protocol!=='https:')throw new Error('Unexpected Arcangues URL');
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

export function parseArcanguesPosts(value:unknown,now:string):Call[]{
  const posts=z.array(postSchema).max(1000).parse(value);
  if(new Set(posts.map(post=>post.id)).size!==posts.length)throw new Error('Arcangues repeats a published post');
  const calls:Call[]=[];
  for(const post of posts){
    if(!/^\d{4}-\d{2}-\d{2}T/.test(post.date)||Number.isNaN(Date.parse(post.date)))throw new Error('Invalid Arcangues publication date');
    const title=clean(load(post.title.rendered).text());
    if(!title||!recruitmentTitle.test(normalize(title)))continue;
    const $=load(post.content.rendered);
    const body=clean($.text());
    if(!municipal.test(body)||!recruitmentBody.test(body))continue;
    if(!municipalRecruiter.test(body)&&!/(?:offre\s+d[’']emploi|recrutement)/i.test(`${title} ${body}`))continue;
    if(otherRecruiter.test(body)&&!municipalRecruiter.test(body))continue;
    if($('a[href*="emploi-territorial.fr/offre/"]').length)continue;
    const source=ownUrl(post.link);
    source.hash='';
    if(source.search)throw new Error('Unexpected Arcangues publication URL');
    const publishedAt=post.date.slice(0,10);
    if(publishedAt>now.slice(0,10))continue;
    const call=baseCall('arcangues',source.href,now,'País Vasco francés');
    call.id=stableId('arcangues',String(post.id));
    call.title=title;
    call.organization='Commune d’Arcangues';
    call.location='Arcangues';
    call.province='Lapurdi';
    call.category=categoryFor(title);
    call.places=null;
    call.deadline=deadlineFrom(body);
    call.status=call.deadline?(call.deadline<now.slice(0,10)?'Cerrada':'Abierta'):'Pendiente de confirmar';
    call.educationText='Consulter l’annonce municipale pour les conditions de candidature.';
    call.requirements=[];
    call.description='Annonce de recrutement publiée dans les actualités du site officiel de la commune d’Arcangues. Vérifier les conditions, la procédure et l’échéance sur la page et les documents officiels liés. Aucun programme d’examen distinct n’a été vérifié.';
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

export async function scrapeArcangues(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const posts:unknown[]=[];
  for(let page=1;page<=10;page++){
    const url=new URL('wp-json/wp/v2/posts',ARCANGUES_HOME);
    url.search=new URLSearchParams({categories:ACTUALITES_CATEGORY,per_page:'100',page:String(page),orderby:'date',order:'desc',_fields:'id,date,link,title,content'}).toString();
    const listed=z.array(postSchema).max(100).parse(JSON.parse(await client.text(url.href)));
    if(!listed.length)break;
    posts.push(...listed);
    if(listed.length<100)break;
    if(page===10)throw new Error('Arcangues actualités feed has more than 1000 posts; narrow the discovery window');
  }
  const calls=parseArcanguesPosts(posts,now);
  for(const call of calls){
    for(const doc of call.documents){
      if(doc.sha256!==null)continue;
      try{
        const result=await client.get(doc.url);
        if(!/pdf/i.test(result.type)||!result.body.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Arcangues notice PDF changed');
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
