import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean} from './shared';

export const BRISCOUS_CATEGORY='https://www.briscous.fr/categorie/actualites/offres-demploi';
export const BRISCOUS_SEARCH='https://www.briscous.fr/search/emploi';
export const BRISCOUS_SEARCH_TERMS=[
  'emploi','recrutement','recrute','candidature','candidatures','poste',
  'saisonnier','saisonniers','recensement','animateur',
] as const;
const origin='https://www.briscous.fr';
const recruitmentTitle=/\b(?:emplois?|recrutement|recrute(?:nt|e|es)?|recruter|candidatur\w*|postes?|recenseurs?|saisonniers?|vacation\w*|apprenti\w*|alternan\w*|stages?|stagiaires?|animateurs?)\b/i;
const recruitmentBody=/\b(?:recrute(?:nt|e|es)?|recruter|recherche(?:nt)?|candidatures?|postes?\s+(?:a|à)\s+(?:pourvoir|pouvoir)|appel\s+(?:a|à)\s+candidatures?|offres?\s+d['’]emploi|recrutement|recrutons)\b/i;
const municipalRecruiter=/(?:commune|mairie|ville|municipalite)\s+(?:de\s+|d['’]\s*)?briscous\b[^.]{0,220}\b(?:recrute(?:nt|e|es)?|recruter|recherche(?:nt)?|recrutement|candidatures?|pourvoir)\b/i;
const briscousRecruit=/\bbriscous\s+(?:recrute(?:nt|e|es)?|recherche(?:nt)?)\b/i;
const municipalName=/(?:commune|mairie|ville|municipalite)\s+(?:de\s+|d['’]\s*)?briscous\b/i;
const genericRecruiter=/\b(?:la\s+)?(?:commune|mairie|ville|municipalite)\s+(?:recrute(?:nt|e|es)?|recherche(?:nt)?|lance\s+(?:un\s+)?recrutement)\b/i;
const otherRecruiter=/\b(?:communaute\s+d['’]?agglomeration\s+pays\s+basque|euskal\s+hirigune\s+elkargoa|communaute-paysbasque\.fr|\bcapb\b|bil\s+ta\s+garbi|laguntza\s+etxerat)\b/i;
const months:Record<string,string>={
  janvier:'01',fevrier:'02',mars:'03',avril:'04',mai:'05',juin:'06',
  juillet:'07',aout:'08',septembre:'09',octobre:'10',novembre:'11',decembre:'12',
};

function validDate(year:string,month:string,day:string):string|null{
  const date=`${year}-${month}-${day.padStart(2,'0')}`;
  const parsed=new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime())&&parsed.toISOString().slice(0,10)===date?date:null;
}

export function deadlineFrom(body:string):string|null{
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

function ownUrl(value:string,base=origin):URL{
  const url=new URL(value,base);
  if(url.origin!==origin||url.username||url.password||url.port||url.protocol!=='https:')throw new Error('Unexpected Briscous URL');
  return url;
}

function articleUrl(value:string,base=origin):URL{
  const url=ownUrl(value,base);
  if(url.search||url.hash||!url.pathname.startsWith('/actualites/'))throw new Error('Unexpected Briscous article URL');
  return url;
}

function officialPdf(raw:string,base:string):URL|null{
  try{
    const url=ownUrl(raw,base);
    url.hash='';
    if(!/\.pdf$/i.test(url.pathname))return null;
    return url;
  }catch{return null;}
}

function nextPage(html:string,selector:string,expected:(url:URL)=>boolean,label:string):{urls:string[];next:string|null}{
  const $=load(html);
  if(!$('#content').length)throw new Error('Briscous listing structure changed');
  const urls:string[]=[];
  $(selector).each((_,anchor)=>{
    const raw=$(anchor).attr('href');
    if(!raw)return;
    const url=articleUrl(raw);
    urls.push(url.href);
  });
  const nextHref=$('link[rel="next"][href], #content a.next.page-numbers[href], #content a[rel="next"][href]').first().attr('href');
  let next:string|null=null;
  if(nextHref){
    const url=ownUrl(nextHref);
    if(url.search||url.hash||!expected(url))throw new Error(`Unexpected Briscous ${label} pagination`);
    next=url.href;
  }
  return {urls:[...new Set(urls)],next};
}

export function parseBriscousCategory(html:string):{urls:string[];next:string|null}{
  const $=load(html);
  const heading=clean($('#content h1.entry-title').first().text());
  if(!/^offres d['’]emploi$/i.test(heading))throw new Error('Briscous employment category changed');
  return nextPage(html,'#content .latest-news a.suite[href]',url=>/^\/categorie\/actualites\/offres-demploi\/page\/\d+\/?$/.test(url.pathname),'category');
}

export function parseBriscousSearch(html:string,term:string):{urls:string[];next:string|null}{
  const $=load(html);
  const heading=normalize(clean($('#content h1.entry-title').first().text()));
  if(!/^rien de trouve(?:\.\.\.|…)?$/.test(heading)&&!heading.startsWith('resultats pour'))throw new Error('Briscous search structure changed');
  const urls:string[]=[];
  $('#content h2.sous-titre a[href]').each((_,anchor)=>{
    const title=clean($(anchor).text());
    if(!recruitmentTitle.test(normalize(title)))return;
    const raw=$(anchor).attr('href')!;
    const parsed=ownUrl(raw);
    if(!parsed.pathname.startsWith('/actualites/'))return;
    const url=articleUrl(raw);
    urls.push(url.href);
  });
  const nextHref=$('link[rel="next"][href], #content a.next.page-numbers[href], #content a[rel="next"][href]').first().attr('href');
  let next:string|null=null;
  if(nextHref){
    const url=ownUrl(nextHref);
    const pathPrefix=`/search/${encodeURIComponent(term)}/page/`;
    if(url.search||url.hash||!url.pathname.startsWith(pathPrefix)||!/^\d+$/.test(url.pathname.slice(pathPrefix.length)))throw new Error('Unexpected Briscous search pagination');
    next=url.href;
  }
  return {urls:[...new Set(urls)],next};
}

export function parseBriscousNotice(html:string,url:string,now:string):Call|null{
  const $=load(html);
  if(!$('body').hasClass('single-post'))return null;
  const title=clean($('#content h1.entry-title').first().text());
  const body=clean($('#content .entry-content').first().text());
  if(!title||!body)return null;
  const text=normalize(`${title} ${body}`).replace(/[’']/g,"'");
  if(!recruitmentTitle.test(normalize(title))||!recruitmentBody.test(text))return null;
  if($('#content a[href*="emploi-territorial.fr/offre/"]').length)return null;
  const explicit=municipalRecruiter.test(text)||briscousRecruit.test(text);
  const municipal=explicit||(genericRecruiter.test(text)&&(municipalName.test(text)||/@briscous\.fr\b/.test(text)));
  if(!municipal||(otherRecruiter.test(text)&&!explicit))return null;
  const source=articleUrl(url);
  const deadline=deadlineFrom(body);
  const call=baseCall('briscous',source.href,now,'País Vasco francés');
  call.title=title;
  call.organization='Commune de Briscous';
  call.location='Briscous';
  call.province='Lapurdi';
  call.category=categoryFor(title);
  call.places=null;
  call.deadline=deadline;
  call.status=deadline?(deadline<now.slice(0,10)?'Cerrada':'Abierta'):'Pendiente de confirmar';
  call.educationText='Consulter l’annonce municipale pour les conditions de candidature.';
  call.requirements=[];
  call.description='Annonce de recrutement publiée sur le site officiel de la commune de Briscous. Vérifier les conditions, la procédure et l’échéance sur la page et les documents officiels liés. Aucun programme d’examen distinct n’a été vérifié.';
  call.documents=[{title:'Annonce municipale',url:source.href,kind:'guia',checkedAt:now,sha256:hash(html)}];
  $('#content .entry-content a[href]').each((_,anchor)=>{
    const a=$(anchor);
    const pdf=officialPdf(a.attr('href')??'',source.href);
    if(!pdf||call.documents.some(item=>item.url===pdf.href))return;
    call.documents.push({title:clean(a.text())||'Document officiel',url:pdf.href,kind:'guia',checkedAt:null,sha256:null});
  });
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeBriscous(client:Pick<OfficialClient,'text'|'get'>,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const urls=new Set<string>();
  const seen=new Set<string>();
  let page:string|null=BRISCOUS_CATEGORY;
  while(page){
    if(seen.has(page)||seen.size>=50)throw new Error('Briscous category pagination loop or limit');
    seen.add(page);
    const result=parseBriscousCategory(await client.text(page));
    for(const url of result.urls)urls.add(url);
    page=result.next;
  }
  for(const term of BRISCOUS_SEARCH_TERMS){
    let next:string|null=`${origin}/search/${term}`;
    const searchSeen=new Set<string>();
    while(next){
      if(searchSeen.has(next)||searchSeen.size>=50)throw new Error('Briscous search pagination loop or limit');
      searchSeen.add(next);
      const result=parseBriscousSearch(await client.text(next),term);
      for(const url of result.urls)urls.add(url);
      next=result.next;
    }
  }
  const calls:Call[]=[];
  for(const url of urls){
    const call=parseBriscousNotice(await client.text(url),url,now);
    if(!call)continue;
    for(const doc of call.documents){
      if(doc.sha256!==null)continue;
      try{
        const result=await client.get(doc.url);
        if(!/pdf/i.test(result.type)||!result.body.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Briscous notice PDF changed');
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
