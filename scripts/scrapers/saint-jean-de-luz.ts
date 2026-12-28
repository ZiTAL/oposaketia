import {load} from 'cheerio';
import {z} from 'zod';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean,stableId} from './shared';

export const SAINT_JEAN_DE_LUZ_HOME='https://www.saintjeandeluz.fr/';
export const SAINT_JEAN_DE_LUZ_POSTS='https://www.saintjeandeluz.fr/wp-json/wp/v2/posts';
const origin='https://www.saintjeandeluz.fr';
const WINDOW_DAYS=365;

const postSchema=z.object({
  id:z.number().int().positive(),
  date:z.string(),
  link:z.url(),
  title:z.object({rendered:z.string()}),
  content:z.object({rendered:z.string(),protected:z.literal(false)}),
});
const recruitmentTitle=/\b(?:emplois?|recrut\w*|recrute(?:nt|e|es)?|recruter|candidatur\w*|postes?|stages?|stagiaires?|saisonni\w*|recenseur\w*|mns|jobs?|vacation\w*|apprenti\w*|alternan\w*)\b/i;
const recruitmentBody=/\b(?:recrut\w*|recherche(?:nt)?|offres?\s+d[’']emploi|appel\s+[àa]\s+candidatures?|candidatures?|postes?\s+[àa]\s+(?:pourvoir|pouvoir)|stages?|stagiaires?|saisonniers?|recenseurs?)\b/i;
const explicitMunicipalRecruiter=/(?:(?:commune|mairie|ville|municipalite)\s+(?:de\s+|d[’']?\s*)saint[\s-]+jean[\s-]+de[\s-]+luz)\b[^.]{0,200}\b(?:recrut\w*|recherche(?:nt)?)\b/i;
const genericMunicipalRecruiter=/(?:(?:la\s+)?(?:commune|mairie|ville|municipalite)\b[^.]{0,120}\b(?:recrut\w*|recherche(?:nt)?)\b)/i;
const municipalCity=/\bsaint[\s-]+jean[\s-]+de[\s-]+luz\b/i;
const otherRecruiter=/(?:communaut[ée]\s+d[’']?\s*agglom[ée]ration\s+pays\s+basque|euskal\s+hirigune\s+elkargoa|communaute-paysbasque\.fr|\bcapb\b|saint[\s-]+jean[\s-]+de[\s-]+luz\s+animations[,\s]+commerces)/i;
const months:Record<string,string>={
  janvier:'01',fevrier:'02',mars:'03',avril:'04',mai:'05',juin:'06',
  juillet:'07',aout:'08',septembre:'09',octobre:'10',novembre:'11',decembre:'12',
};

function validDate(year:string,month:string,day:string):string|null{
  const date=`${year}-${month}-${day.padStart(2,'0')}`;
  const parsed=new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime())&&parsed.toISOString().slice(0,10)===date?date:null;
}

function deadlineFrom(body:string):string|null{
  const normalized=normalize(body).replace(/[’']/g,"'").replace(/\s+/g,' ');
  const weekday='(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\\s+';
  const prefix="(?:date\\s+limite[^.:\\d]{0,80}?[:.]?\\s*(?:le\\s+)?|au\\s+plus\\s+tard\\s+le\\s+|avant\\s+le\\s+|jusqu['’]?au\\s+|candidatures?\\s+(?:jusqu['’]?au|avant\\s+le)\\s+)";
  const named=new RegExp(`${prefix}(?:${weekday})?(\\d{1,2})\\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\\s+(20\\d{2})`,'gi');
  const numeric=new RegExp(`${prefix}(\\d{1,2})\\/(\\d{1,2})\\/(20\\d{2})`,'gi');
  const dates=new Set<string>();
  for(const match of normalized.matchAll(named)){
    const date=validDate(match[3],months[match[2].toLowerCase()],match[1]);
    if(date)dates.add(date);
  }
  for(const match of normalized.matchAll(numeric)){
    const date=validDate(match[3],match[2].padStart(2,'0'),match[1]);
    if(date)dates.add(date);
  }
  return dates.size===1?[...dates][0]:null;
}

function ownUrl(value:string,base=SAINT_JEAN_DE_LUZ_HOME):URL{
  const url=new URL(value,base);
  if(url.origin!==origin||url.username||url.password||url.port||url.protocol!=='https:')throw new Error('Unexpected Saint-Jean-de-Luz URL');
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

export function saintJeanDeLuzPostsUrl(page:number,after:string):string{
  const url=new URL('wp-json/wp/v2/posts',SAINT_JEAN_DE_LUZ_HOME);
  url.search=new URLSearchParams({
    after,per_page:'100',page:String(page),orderby:'date',order:'desc',
    _fields:'id,date,link,title,content',
  }).toString();
  return url.href;
}

export function parseSaintJeanDeLuzPosts(value:unknown,now:string):Call[]{
  const posts=z.array(postSchema).max(500).parse(value);
  if(new Set(posts.map(post=>post.id)).size!==posts.length)throw new Error('Saint-Jean-de-Luz repeats a published post');
  const cutoff=new Date(Date.parse(now)-WINDOW_DAYS*86400000).toISOString().slice(0,10);
  const today=now.slice(0,10);
  const calls:Call[]=[];
  for(const post of posts){
    if(!/^\d{4}-\d{2}-\d{2}T/.test(post.date)||Number.isNaN(Date.parse(post.date)))throw new Error('Invalid Saint-Jean-de-Luz publication date');
    const published=post.date.slice(0,10);
    if(published<cutoff||published>today)continue;
    const title=clean(load(post.title.rendered).text());
    if(!title||!recruitmentTitle.test(normalize(title)))continue;
    const $=load(post.content.rendered);
    const body=clean($.text());
    const text=normalize(`${title} ${body}`);
    if(!recruitmentBody.test(text))continue;
    const explicit=explicitMunicipalRecruiter.test(text);
    if(!explicit&&!(municipalCity.test(text)&&genericMunicipalRecruiter.test(text)))continue;
    if(otherRecruiter.test(text)&&!explicit)continue;
    if($('a[href*="emploi-territorial.fr/offre/"]').length)continue;
    const source=ownUrl(post.link);
    source.hash='';
    if(source.search)throw new Error('Unexpected Saint-Jean-de-Luz publication URL');
    const deadline=deadlineFrom(body);
    const call=baseCall('saint-jean-de-luz',source.href,now,'País Vasco francés');
    call.id=stableId('saint-jean-de-luz',String(post.id));
    call.title=title;
    call.organization='Commune de Saint-Jean-de-Luz';
    call.location='Saint-Jean-de-Luz';
    call.province='Lapurdi';
    call.category=categoryFor(title);
    call.places=null;
    call.deadline=deadline;
    call.status=deadline?(deadline<today?'Cerrada':'Abierta'):'Pendiente de confirmar';
    call.educationText='Consulter l’annonce municipale pour les conditions de candidature.';
    call.requirements=[];
    call.description='Annonce de recrutement publiée dans les actualités municipales officielles de Saint-Jean-de-Luz (site WordPress). Vérifier les conditions, la procédure et l’échéance sur la page et les documents officiels liés. Les dates distinctes multiples ne sont pas fusionnées en une seule échéance. Aucun programme d’examen distinct n’a été vérifié.';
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

export async function scrapeSaintJeanDeLuz(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const after=new Date(Date.parse(now)-WINDOW_DAYS*86400000).toISOString();
  const posts:unknown[]=[];
  for(let page=1;page<=5;page++){
    const listed=z.array(postSchema).max(100).parse(JSON.parse(await client.text(saintJeanDeLuzPostsUrl(page,after))));
    if(!listed.length)break;
    posts.push(...listed);
    if(listed.length<100)break;
    if(page===5)throw new Error('Saint-Jean-de-Luz posts feed has more than 500 recent posts; narrow the discovery window');
  }
  const calls=parseSaintJeanDeLuzPosts(posts,now);
  for(const call of calls){
    for(const doc of call.documents){
      if(doc.sha256!==null)continue;
      try{
        const result=await client.get(doc.url);
        if(!/pdf/i.test(result.type)||!result.body.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Saint-Jean-de-Luz notice PDF changed');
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
