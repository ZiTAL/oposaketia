import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean} from './shared';

export const ARANCOU_HOME='https://www.arancou.fr/';
export const ARANCOU_POST_SITEMAP='https://www.arancou.fr/post-sitemap.xml';
const origin='https://www.arancou.fr';
const MAX_POSTS=1000;

const recruitmentTitle=/\b(?:emplois?|recrut\w*|recrute(?:nt|e|es)?|recruter|offres?\s+d['’]emploi|appels?\s+[àa]\s+candidatures?|candidatures?|postes?|stages?|stagiaires?|saisonni\w*|recenseur\w*|vacation\w*|vacataire\w*|atsem|secr[ée]taire\w*|animat\w*|contrats?)\b/i;
const recruitmentBody=/\b(?:recrute(?:nt|e|es)?|recrutement\w*|recruter|embauche\w*|offres?\s+d['’]emploi|postes?\s+(?:[àa]\s+pourvoir|de\s+[a-zéèêàâîôûç'-]+|d['’][a-zéèêàâîôûç'-]+|ouverts?|vacants?)|emplois?\s+(?:saisonni\w*|temporaire\w*|permanent\w*|contractuel\w*|[àa]\s+temps)|saisonni(?:er|ers|ère|ères)|recenseur\w*|stagiaires?|stages?|vacations?|vacataires?|atsem|agents?\s+(?:technique\w*|d['’]entretien|d['’]accueil|administratif\w*|de\s+ma[iî]trise|de\s+service|polyvalent\w*|sportif\w*|de\s+surveillance|d['’]animation)|secr[ée]taire\s+(?:de\s+mairie|g[ée]n[ée]ral\w*)|xekatzen|bilatzen|kontratatzen|enplegu\w*|lan[\s-]*eskaintza\w*)\b/i;
const municipal=/(?:commune|mairie|ville|municipalit[ée])\s+(?:de\s+|d['’]\s*)arancou\b|\barancou(?:ko)?\s+udal(?:a|ak)?\b/i;
const municipalRecruiter=/(?:(?:commune|mairie|ville|municipalit[ée])\s+(?:de\s+|d['’]\s*)arancou\b|\barancou(?:ko)?\s+udal(?:a|ak)?\b)[^.]{0,220}\b(?:recrute(?:nt|e|es)?|recruter|recherche(?:nt)?|propose(?:nt)?|proposer|lance|organise|xekatzen|bilatzen|kontratatzen)\b/i;
const otherRecruiter=/(?:communaut[ée]\s+d['’]?agglom[ée]ration\s+pays\s+basque|euskal\s+hirigune\s+elkargoa|communaute-paysbasque\.fr|\bcapb\b)/i;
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
  const text=normalize(body).replace(/[’']/g,"'").replace(/\s+/g,' ');
  const prefix="(?:date\\s+limite[^.:\\d]{0,80}?[:.]?\\s*(?:le\\s+)?|date\\s+de\\s+cloture[^.:\\d]{0,60}?[:.]?\\s*(?:le\\s+)?|au\\s+plus\\s+tard\\s+le\\s+|avant\\s+le\\s+|jusqu['’]?au\\s+|candidatures?\\s+(?:jusqu['’]?au|avant\\s+le)\\s+)";
  const weekday='(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\\s+';
  const named=new RegExp(`${prefix}(?:${weekday})?(\\d{1,2})\\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\\s+(20\\d{2})`,'gi');
  const numeric=new RegExp(`${prefix}(\\d{1,2})\\/(\\d{1,2})\\/(20\\d{2})`,'gi');
  const dates=new Set<string>();
  for(const match of text.matchAll(named)){
    const date=validDate(match[3],months[match[2].toLowerCase()],match[1]);
    if(date)dates.add(date);
  }
  for(const match of text.matchAll(numeric)){
    const date=validDate(match[3],match[2].padStart(2,'0'),match[1]);
    if(date)dates.add(date);
  }
  return dates.size===1?[...dates][0]:null;
}

function ownUrl(value:string,base=ARANCOU_HOME):URL{
  const url=new URL(value,base);
  if(url.origin!==origin||url.username||url.password||url.port||url.protocol!=='https:')throw new Error('Unexpected Arancou URL');
  return url;
}

function officialPdf(raw:string,base:string):URL|null{
  try{
    const url=ownUrl(raw,base);
    url.hash='';
    if(url.search||!/^\/(?:01-medias|wp-content\/uploads)\/.+\.pdf$/i.test(url.pathname))return null;
    return url;
  }catch{return null;}
}

function linksTerritorial(html:string):boolean{
  const $=load(html);
  return $('a[href]').toArray().some(node=>{
    const raw=$(node).attr('href')??'';
    try{return /emploi-territorial\.fr\/offre\//i.test(decodeURIComponent(raw));}catch{return /emploi-territorial\.fr\/offre\//i.test(raw);}
  });
}

export function parseArancouSitemap(xml:string):string[]{
  const $=load(xml,{xmlMode:true});
  if(!$('urlset').length)throw new Error('Arancou sitemap structure changed');
  const urls=$('urlset > url > loc').map((_,node)=>{
    const raw=$(node).text().trim();
    if(!raw)throw new Error('Arancou sitemap has an empty entry');
    const url=ownUrl(raw);
    url.hash='';
    if(url.search)throw new Error('Unexpected Arancou sitemap URL');
    if(!/^\/\d{6}\/[^/]+\/$/.test(url.pathname))throw new Error('Unexpected Arancou post path');
    return url.href;
  }).get();
  if(!urls.length)throw new Error('Arancou sitemap has no posts');
  if(urls.length>MAX_POSTS)throw new Error('Arancou sitemap has too many posts');
  if(new Set(urls).size!==urls.length)throw new Error('Arancou sitemap repeats a post');
  return urls;
}

export function parseArancouPost(html:string,url:string,now:string):Call|null{
  const $=load(html);
  const article=$('.article-full').first();
  if(!article.length)throw new Error('Arancou post structure changed');
  const title=clean(article.find('h1').first().text());
  if(!title)throw new Error('Arancou post has no title');
  const content=article.clone();
  content.find('h1,.meta-nav').remove();
  const body=clean(content.text());
  const text=normalize(`${title} ${body}`);
  if(!recruitmentTitle.test(normalize(title))||!recruitmentBody.test(text)||!municipal.test(text))return null;
  if(!municipalRecruiter.test(text)&&!/mairie@arancou\.fr/i.test(body))return null;
  if(otherRecruiter.test(text)&&!municipalRecruiter.test(text))return null;
  if(linksTerritorial(html))return null;
  const source=ownUrl(url);
  source.hash='';
  if(source.search)throw new Error('Unexpected Arancou post URL');
  const deadline=deadlineFrom(body);
  const call=baseCall('arancou',source.href,now,'País Vasco francés');
  call.title=title;
  call.organization='Commune d’Arancou';
  call.location='Arancou';
  call.province='Baja Navarra';
  call.category=categoryFor(title);
  call.places=null;
  call.deadline=deadline;
  call.status=deadline?(deadline<now.slice(0,10)?'Cerrada':'Abierta'):'Pendiente de confirmar';
  call.educationText='Consulter l’annonce municipale pour les conditions de candidature.';
  call.requirements=[];
  call.description='Annonce de recrutement publiée dans les actualités municipales officielles d’Arancou. Vérifier les conditions, la procédure et l’échéance sur la page et les documents officiels liés. Aucun programme d’examen distinct n’a été vérifié.';
  call.documents=[{title:'Annonce municipale',url:source.href,kind:'guia',checkedAt:now,sha256:hash(html)}];
  article.find('a[href]').each((_,node)=>{
    const anchor=$(node);
    const pdf=officialPdf(anchor.attr('href')??'',source.href);
    if(!pdf||call.documents.some(item=>item.url===pdf.href))return;
    const caption=clean(anchor.text());
    if(!caption)return;
    call.documents.push({title:caption,url:pdf.href,kind:'guia',checkedAt:null,sha256:null});
  });
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeArancou(client:Pick<OfficialClient,'text'|'get'>,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const urls=parseArancouSitemap(await client.text(ARANCOU_POST_SITEMAP));
  const calls:Call[]=[];
  for(const url of urls){
    const call=parseArancouPost(await client.text(url),url,now);
    if(!call)continue;
    for(const doc of call.documents){
      if(doc.sha256!==null)continue;
      try{
        const result=await client.get(doc.url);
        if(!/pdf/i.test(result.type)||!result.body.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Arancou notice PDF changed');
        doc.checkedAt=now;
        doc.sha256=hash(result.body);
      }catch(error){
        warn(`${doc.url}: ${error instanceof Error?error.message:'PDF unavailable'}`);
        doc.checkedAt=now;
      }
    }
    call.documents=call.documents.filter(doc=>doc.sha256!==null);
    call.sourceHash=hash(`${call.sourceHash}:${call.documents.map(doc=>`${doc.url}:${doc.sha256??''}`).join(',')}`);
    calls.push(callSchema.parse(call));
  }
  return calls;
}
