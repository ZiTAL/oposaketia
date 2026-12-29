import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean} from './shared';

export const BAIGORRY_SEARCH='https://www.baigorry.fr/recherche/emploi';
export const BAIGORRY_BASQUE_SEARCH='https://www.baigorrikoherria.eus/recherche/enplegu';
const BAIGORRY_ORIGINS=['https://www.baigorry.fr','https://www.baigorrikoherria.eus'] as const;
export const BAIGORRY_SEARCHES=[
  {origin:'https://www.baigorry.fr',terms:['emploi','recrutement','recrute','candidature','candidatures','poste','saisonnier','saisonniers','stage','recenseur','secret']},
  {origin:'https://www.baigorrikoherria.eus',terms:['enplegu','eskaintza','deialdi','hautagaitza','errekruta','kontratazio','sasoiko','langile']},
] as const;
const recruitmentTitle=/\b(?:emplois?|recrut\w*|recrute(?:nt|e|es)?|recherche(?:nt)?\s+(?:un(?:e)?\s+)?(?:agent|secretaire|personne|anima\w*|stagiaire|technicien\w*|charge\w*|responsable|directeur\w*|assistant\w*|cuisin\w*|medecin|ouvrier\w*)|candidatur\w*|postes?|stages?|stagiaires?|saisonni\w*|recenseur\w*|appels?\s+[aà]\s+candidatures?|lan[\s-]*eskaintza\w*|enplegu\w*|deialdi\w*|kontratazio\w*|lanpostu\w*|hautagaitza\w*|errekruta\w*|langile\w*)\b/i;
const recruitmentBody=/\b(?:recrut\w*|recrute(?:nt|e|es)?|recherche(?:nt)?|cherche(?:nt)?|offres?\s+d['’]?\s*emploi|appels?\s+(?:a|à)\s+candidatures?|candidatures?|postes?\s+(?:a|à)\s+(?:pourvoir|pouvoir)|stages?|stagiaires?|saisonniers?|recenseurs?|xekatzen|bilatzen\s+(?:ari\s+da|du|ditu)|kontratatzen\s+(?:du|ditu)|lan[\s-]*eskaintza\w*|enplegu[\s-]*eskaintza\w*|deialdi\w*|lanpostu\w*|hautagaitza\w*|errekruta\w*)\b/i;
const municipalRecruiter=/(?:(?:commune|mairie|ville|municipalite)\s+(?:de\s+|d['’]\s*)?(?:baigorr[yi]|saint-etienne-de-baigorr[yi])|\bbaigorriko\s+herriko\s+etxea(?:k|n|ren|ri)?|\bbaigorr[yi](?:ko)?\s+udal(?:a|ak|an)?)[^.]{0,220}\b(?:recrute(?:nt|e|es)?|recruter|recherche(?:nt)?|cherche(?:nt)?|xekatzen|bilatzen|kontratatzen|errekrutatzen|propose(?:nt)?|proposer|lance)\b/i;
const otherRecruiter=/(?:communaut[eé]\s+d['’]?agglomeration\s+pays\s+basque|euskal\s+hirigune\s+elkargoa|communaute-paysbasque\.fr|\bcapb\b|\bcias\b|\bccas\b|\bsivom\b|\bsivu\b|\bsyndicat\b)/i;
const months:Record<string,string>={
  janvier:'01',fevrier:'02',mars:'03',avril:'04',mai:'05',juin:'06',
  juillet:'07',aout:'08',septembre:'09',octobre:'10',novembre:'11',decembre:'12',
};
const basqueMonths:Record<string,string>={
  urtarrila:'01',otsaila:'02',martxoa:'03',apirila:'04',maiatza:'05',ekaina:'06',
  uztaila:'07',abuztua:'08',iraila:'09',urria:'10',azaroa:'11',abendua:'12',
};

function validDate(year:string,month:string,day:string):string|null{
  const date=`${year}-${month}-${day.padStart(2,'0')}`;
  const parsed=new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime())&&parsed.toISOString().slice(0,10)===date?date:null;
}

function deadlineFrom(body:string):string|null{
  const text=normalize(body).replace(/[’']/g,"'").replace(/\s+/g,' ');
  const prefix="(?:date\\s+limite[^.:\\d]{0,80}?[:.]?\\s*(?:le\\s+)?|au\\s+plus\\s+tard\\s+le\\s+|avant\\s+le\\s+|jusqu['’]?au\\s+|candidatures?\\s+(?:jusqu['’]?au|avant\\s+le)\\s+)";
  const named=new RegExp(`${prefix}(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)?\\s*(\\d{1,2})\\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\\s+(20\\d{2})`,'gi');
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
  for(const match of text.matchAll(/(20\d{2})ko\s+(urtarrila|otsaila|martxoa|apirila|maiatza|ekaina|uztaila|abuztua|iraila|urria|azaroa|abendua)[a-z]*\s+(\d{1,2})/gi)){
    const context=text.slice(Math.max(0,match.index!-80),match.index!+match[0].length+40);
    if(/\b(?:epea|epemuga|arte|aitzin|baino\s+lehen)\b/i.test(context)){
      const date=validDate(match[1],basqueMonths[match[2].toLowerCase()],match[3]);
      if(date)dates.add(date);
    }
  }
  return dates.size===1?[...dates][0]:null;
}

function officialUrl(value:string,base:string):URL{
  const url=new URL(value,base);
  if(!BAIGORRY_ORIGINS.includes(url.origin as typeof BAIGORRY_ORIGINS[number])||url.username||url.password||url.port||url.protocol!=='https:')throw new Error('Unexpected Baigorri URL');
  return url;
}

function officialPdf(raw:string,base:string):URL|null{
  try{
    const url=officialUrl(raw,base);
    url.hash='';
    if(url.search||!/\.pdf$/i.test(url.pathname))return null;
    return url;
  }catch{return null;}
}

export function parseBaigorrySearch(html:string,origin:string,term:string,page:number):{urls:string[];pages:number}{
  if(!BAIGORRY_ORIGINS.includes(origin as typeof BAIGORRY_ORIGINS[number]))throw new Error('Unexpected Baigorri origin');
  const $=load(html);
  const expectedHeading=origin==='https://www.baigorry.fr'?'Recherche':'Bilatu';
  if(clean($('h1').first().text())!==expectedHeading||!/\d+\s+(?:resultats?|emaitz\w*)/i.test(normalize(clean($('main').text()))))throw new Error('Baigorri search structure changed');
  const urls:string[]=[];
  $('main article h2 a[href]').each((_,anchor)=>{
    const a=$(anchor);
    if(!recruitmentTitle.test(normalize(clean(a.text()))))return;
    const url=new URL(a.attr('href')!,origin);
    if(url.origin!==origin||url.search||url.hash||!/^\/[a-z0-9-]+$/.test(url.pathname))throw new Error('Unexpected Baigorri notice URL');
    urls.push(url.href);
  });
  let pages=page;
  $('main nav a[href]').each((_,anchor)=>{
    const href=$(anchor).attr('href');
    if(!href)return;
    const url=new URL(href,origin);
    if(!url.pathname.startsWith(`/recherche/${term}`))return;
    if(url.origin!==origin)throw new Error('Unexpected Baigorri pagination');
    const match=url.pathname.match(new RegExp(`^/recherche/${term}(?:/page_(\\d+))?$`));
    if(!match)throw new Error('Unexpected Baigorri pagination');
    const value=match[1]?Number(match[1]):1;
    if(!Number.isInteger(value)||value<1)throw new Error('Invalid Baigorri pagination');
    pages=Math.max(pages,value);
  });
  if(pages>50)throw new Error('Baigorri search pagination too large');
  return {urls,pages};
}

export function parseBaigorryNotice(html:string,url:string,now:string):Call|null{
  if(!/\btype\s*=\s*["']article["']/i.test(html))return null;
  const $=load(html);
  const title=clean($('h1').first().text());
  const body=clean($('#description,#texte').text());
  if(!title||!body)return null;
  const text=normalize(`${title} ${body}`);
  if(!recruitmentTitle.test(normalize(title))||!recruitmentBody.test(text)||!municipalRecruiter.test(text))return null;
  if(otherRecruiter.test(text))return null;
  if($('main a[href*="emploi-territorial.fr/offre/"]').length)return null;
  const source=officialUrl(url,url);
  source.hash='';
  if(source.search)throw new Error('Unexpected Baigorri notice URL');
  const deadline=deadlineFrom(body);
  const end=$('input#aaaa-mm-jj-fin').attr('value');
  const call=baseCall('baigorry',source.href,now,'País Vasco francés');
  call.title=title;
  call.organization='Commune de Saint-Étienne-de-Baïgorry';
  call.location='Saint-Étienne-de-Baïgorry';
  call.province='Baja Navarra';
  call.category=categoryFor(title);
  call.places=null;
  call.deadline=deadline;
  call.status=deadline?(deadline<now.slice(0,10)?'Cerrada':'Abierta'):(end&&/^20\d{2}-\d{2}-\d{2}$/.test(end)&&end<now.slice(0,10)?'Cerrada':'Pendiente de confirmar');
  call.educationText='Consulter l’annonce municipale pour les conditions de candidature.';
  call.requirements=[];
  call.description='Annonce de recrutement publiée sur le site officiel de la commune de Saint-Étienne-de-Baïgorry / Baigorri (version française ou basque). Vérifier les conditions, la procédure et l’échéance sur la page et les documents officiels liés. Aucun programme d’examen distinct n’a été vérifié.';
  call.documents=[{title:'Annonce municipale',url:source.href,kind:'guia',checkedAt:now,sha256:hash(html)}];
  $('main a[href]').each((_,anchor)=>{
    const a=$(anchor);
    const pdf=officialPdf(a.attr('href')??'',source.href);
    if(!pdf||call.documents.some(item=>item.url===pdf.href))return;
    call.documents.push({title:clean(a.text())||'Document officiel',url:pdf.href,kind:'guia',checkedAt:null,sha256:null});
  });
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeBaigorry(client:Pick<OfficialClient,'text'|'get'>,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const urls=new Set<string>();
  for(const site of BAIGORRY_SEARCHES){
    for(const term of site.terms){
      let page=1,pages=1;
      do{
        const url=`${site.origin}/recherche/${term}${page>1?`/page_${page}`:''}`;
        const result=parseBaigorrySearch(await client.text(url),site.origin,term,page);
        for(const item of result.urls)urls.add(item);
        pages=result.pages;
        page++;
      }while(page<=pages);
    }
  }
  const calls:Call[]=[];
  for(const url of urls){
    const call=parseBaigorryNotice(await client.text(url),url,now);
    if(!call)continue;
    for(const doc of call.documents){
      if(doc.sha256!==null)continue;
      try{
        const result=await client.get(doc.url);
        if(!/pdf/i.test(result.type)||!result.body.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Baigorri notice PDF changed');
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
