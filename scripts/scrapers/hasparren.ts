import {load} from 'cheerio';
import {z} from 'zod';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean,stableId} from './shared';

export const HASPARREN_HOME='https://hasparren.fr/';
export const HASPARREN_POSTS='https://hasparren.fr/wp-json/wp/v2/posts';
export const HASPARREN_BASQUE_POSTS='https://hasparren.fr/wp-json/wp/v2/posts?lang=eu';
const origin='https://hasparren.fr';
const postSchema=z.object({
  id:z.number().int().positive(),
  date:z.string(),
  link:z.url(),
  title:z.object({rendered:z.string()}),
  content:z.object({rendered:z.string(),protected:z.literal(false)}),
});
const recruitmentTitle=/\b(?:emplois?|recrut\w*|recrute(?:nt|e|es)?|recruter|postes?|stages?|stagiaires?|saisonni\w*|recenseur\w*|lan[\s-]*eskaintza\w*|enplegu[\s-]*eskaintza\w*|deialdi\w*|lanpostu\w*|langile\w*|sasoiko\s+lan\w*)\b/i;
const recruitmentBody=/\b(?:recrute(?:nt|e|es)?|recruter|recherche(?:nt)?|offres?\s+d[’']emploi|appel\s+[àa]\s+candidatures?|candidatures?|postes?\s+[àa]\s+(?:pourvoir|pouvoir)|stages?|stagiaires?|saisonniers?|recenseurs?|xerkatzen\s+(?:ditu|dituzte|du|da)|bilatzen\s+(?:ari\s+da|du|ditu|dituzte)|kontratatzen\s+(?:du|ditu|dituzte)|lan[\s-]*eskaintza\w*|enplegu[\s-]*eskaintza\w*|deialdi\w*|lanpostu\w*)\b/i;
const municipal=/(?:(?:commune|mairie|ville|municipalit[ée])\s+(?:de\s+|d[’']\s*)?(?:hasparren|hazparne)\b|\b(?:hasparren|hazparne)(?:ko)?\s+(?:herriko\s+etxea(?:k|n|ren|ri)?|udal(?:a|ak|an)?)\b|\bherriko\s+etxea(?:k|n|ren|ri)?\b)/i;
const municipalRecruiter=/(?:(?:commune|mairie|ville|municipalit[ée])\s+(?:de\s+|d[’']\s*)?(?:hasparren|hazparne)\b|\b(?:hasparren|hazparne)(?:ko)?\s+(?:herriko\s+etxea(?:k|n|ren|ri)?|udal(?:a|ak|an)?)\b|\bherriko\s+etxea(?:k|n|ren|ri)?\b)[^.]{0,180}\b(?:recrute(?:nt|e|es)?|recruter|recherche(?:nt)?|xerkatzen|bilatzen|kontratatzen)\b/i;
const otherRecruiter=/(?:communaut[ée]\s+d[’']agglom[ée]ration\s+pays\s+basque|communaute-paysbasque\.fr|\bcapb\b|euskal\s+hirigune\s+elkargoa)/i;
const months:Record<string,string>={
  janvier:'01',fevrier:'02',mars:'03',avril:'04',mai:'05',juin:'06',
  juillet:'07',aout:'08',septembre:'09',octobre:'10',novembre:'11',decembre:'12',
};
const basqueMonths:Record<string,string>={
  urtarrila:'01',otsaila:'02',martxoa:'03',apirila:'04',maiatza:'05',ekaina:'06',
  uztaila:'07',abuztua:'08',iraila:'09',urria:'10',azaroa:'11',abendua:'12',
};

export function hasparrenPostsUrl(page:number,lang:string|null=null):string{
  const url=new URL('wp-json/wp/v2/posts',HASPARREN_HOME);
  const params:Record<string,string>={};
  if(lang)params.lang=lang;
  params.per_page='100';
  params.page=String(page);
  params.orderby='date';
  params.order='desc';
  params._fields='id,date,link,title,content';
  url.search=new URLSearchParams(params).toString();
  return url.href;
}

function validDate(year:string,month:string,day:string):string|null{
  const date=`${year}-${month}-${day.padStart(2,'0')}`;
  const parsed=new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime())&&parsed.toISOString().slice(0,10)===date?date:null;
}

function deadlineFrom(body:string):string|null{
  const normalized=normalize(body).replace(/\s+/g,' ');
  const weekday='(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\\s+';
  const named=normalized.match(new RegExp(`(?:date\\s+limite(?:[^.:\\d]{0,80})?[:.]?\\s*(?:le\\s+)?|au\\s+plus\\s+tard\\s+le\\s+|avant\\s+le\\s+)(?:${weekday})?(\\d{1,2})\\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\\s+(20\\d{2})`,'i'));
  if(named){
    const month=months[named[2].toLowerCase()];
    const date=validDate(named[3],month,named[1]);
    if(date)return date;
  }
  const numeric=normalized.match(/(?:date\s+limite(?:[^.:\d]{0,80})?[:.]?\s*(?:le\s+)?|au\s+plus\s+tard\s+le\s+|avant\s+le\s+)(\d{1,2})\/(\d{1,2})\/(20\d{2})/i);
  if(numeric){
    const date=validDate(numeric[3],numeric[2].padStart(2,'0'),numeric[1]);
    if(date)return date;
  }
  const basque=normalized.match(/(20\d{2})ko\s+(urtarrila|otsaila|martxoa|apirila|maiatza|ekaina|uztaila|abuztua|iraila|urria|azaroa|abendua)[a-z]*\s+(\d{1,2})/i);
  if(basque){
    const context=normalized.slice(Math.max(0,basque.index!-80),basque.index!+basque[0].length+40);
    if(/\b(?:epea|epemuga|arte|baino\s+lehen|lehen\s+baino)\b/i.test(context))return validDate(basque[1],basqueMonths[basque[2].toLowerCase()],basque[3]);
  }
  return null;
}

function ownUrl(value:string,base=HASPARREN_HOME):URL{
  const url=new URL(value,base);
  if(url.origin!==origin||url.username||url.password||url.port||url.protocol!=='https:')throw new Error('Unexpected Hasparren URL');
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

export function parseHasparrenPosts(value:unknown,now:string):Call[]{
  const posts=z.array(postSchema).max(1000).parse(value);
  if(new Set(posts.map(post=>post.id)).size!==posts.length)throw new Error('Hasparren repeats a published post');
  const calls:Call[]=[];
  for(const post of posts){
    if(!/^\d{4}-\d{2}-\d{2}T/.test(post.date)||Number.isNaN(Date.parse(post.date)))throw new Error('Invalid Hasparren publication date');
    const title=clean(load(post.title.rendered).text());
    if(!title||!recruitmentTitle.test(normalize(title)))continue;
    const $=load(post.content.rendered);
    const body=clean($.text());
    const text=`${title} ${body}`;
    if(!municipal.test(text)||!recruitmentBody.test(text))continue;
    if(!municipalRecruiter.test(text)&&!/(?:offres?\s+d[’']emploi|recrutement|lan[\s-]*eskaintza\w*)/i.test(title))continue;
    if(otherRecruiter.test(text)&&!municipalRecruiter.test(text))continue;
    if($('a[href*="emploi-territorial.fr/"]').length)continue;
    const source=ownUrl(post.link);
    source.hash='';
    if(source.search)throw new Error('Unexpected Hasparren publication URL');
    const publishedAt=post.date.slice(0,10);
    if(publishedAt>now.slice(0,10))continue;
    const call=baseCall('hasparren',source.href,now,'País Vasco francés');
    call.id=stableId('hasparren',String(post.id));
    call.title=title;
    call.organization='Commune de Hasparren';
    call.location='Hasparren';
    call.province='Lapurdi';
    call.category=categoryFor(title);
    call.places=null;
    call.deadline=deadlineFrom(body);
    call.status=call.deadline?(call.deadline<now.slice(0,10)?'Cerrada':'Abierta'):'Pendiente de confirmar';
    call.educationText='Consulter l’annonce municipale pour les conditions de candidature.';
    call.requirements=[];
    call.description='Annonce de recrutement publiée dans les actualités municipales officielles de Hasparren (version française ou basque). Vérifier les conditions, la procédure et l’échéance sur la page et les documents officiels liés. Aucun programme d’examen distinct n’a été vérifié.';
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

export async function scrapeHasparren(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const posts:unknown[]=[];
  for(const lang of [null,'eu'] as const){
    for(let page=1;page<=10;page++){
      const listed=z.array(postSchema).max(100).parse(JSON.parse(await client.text(hasparrenPostsUrl(page,lang))));
      if(!listed.length)break;
      posts.push(...listed);
      if(listed.length<100)break;
      if(page===10)throw new Error('Hasparren WordPress feed has more than 1000 posts; narrow the discovery window');
    }
  }
  const calls=parseHasparrenPosts(posts,now);
  for(const call of calls){
    for(const doc of call.documents){
      if(doc.sha256!==null)continue;
      try{
        const result=await client.get(doc.url);
        if(!/pdf/i.test(result.type)||!result.body.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Hasparren notice PDF changed');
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
