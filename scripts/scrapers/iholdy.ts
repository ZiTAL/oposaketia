import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean} from './shared';

export const IHOLDY_SEARCH='https://www.iholdy.fr/recherche/emploi';
export const IHOLDY_ORIGIN='https://www.iholdy.fr';
export const IHOLDY_SEARCH_TERMS=[
  'emploi','recrutement','recrute','candidature','candidatures','poste','postes',
  'stage','stagiaire','saisonnier','saisonniers','recenseur','recenseurs',
  'vacation','vacataire','atsem','secretaire','animation','animateur','animatrice',
  'contrat','agent','agents','enplegu','deialdi','kontratazio','hautagaitza',
] as const;

const recruitmentTitle=/\b(?:emplois?|recrut\w*|recrute(?:nt|e|es)?|candidatur\w*|postes?|stages?|stagiaires?|saisonni\w*|recenseur\w*|vacation\w*|vacataire\w*|atsem|secretaire\w*|animation|animateur\w*|animatrice\w*|contrats?|agents?|enplegu\w*|deialdi\w*|kontratazio\w*|hautagaitza\w*|lan[\s-]*eskaintza\w*|errekruta\w*|langile\w*)\b/i;
const recruitmentBody=/\b(?:recrut\w*|recrute(?:nt|e|es)?|recruter|recherche(?:nt)?|cherche(?:nt)?|offres?\s+d['’]emploi|appels?\s+[àa]\s+candidatures?|candidatures?|postes?\s+[àa]\s+(?:pourvoir|pouvoir)|emplois?\s+saisonniers?|saisonniers?|recenseurs?|stagiaires?|vacations?|vacataires?|atsem|xekatzen|bilatzen|kontratatzen|errekrutatzen|enplegu\w*|deialdi\w*|hautagaitza\w*|kontratazio\w*)\b/i;
const municipalRecruiter=/(?:(?:commune|mairie|ville|municipalit[ée])\s+(?:de\s+|d['’]\s*)?iholdy|iholdyko\s+herriko\s+etxea|iholdi(?:ko)?\s+udal(?:a|ak)?)[^.]{0,220}\b(?:recrute(?:nt|e|es)?|recruter|recherche(?:nt)?|cherche(?:nt)?|propose(?:nt)?|proposer|offre|lance|xekatzen|bilatzen|kontratatzen)\b/i;
const otherRecruiter=/(?:communaut[ée]\s+d['’]?agglom[ée]ration\s+pays\s+basque|euskal\s+hirigune\s+elkargoa|communaute-paysbasque\.fr|\bcapb\b|\bcias\b|\bccas\b|\bsivom\b|\bsivu\b|\bsyndicat\b|\bephad\b)/i;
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
  return dates.size===1?[...dates][0]:null;
}

function officialUrl(value:string,base:string):URL{
  const url=new URL(value,base);
  if(url.origin!==IHOLDY_ORIGIN||url.username||url.password||url.port||url.protocol!=='https:')throw new Error('Unexpected Iholdy URL');
  return url;
}

function officialPdf(raw:string,base:string):URL|null{
  try{
    const url=officialUrl(raw,base);
    url.hash='';
    if(url.search||!/^\/media\/iholdy\/.+\.pdf$/i.test(url.pathname))return null;
    return url;
  }catch{return null;}
}

export function parseIholdySearch(html:string,term:string,page:number):{urls:string[];pages:number}{
  const $=load(html);
  if(clean($('h1').first().text())!=='Recherche'||!/\d+\s+résultats?/.test(clean($('main').text())))throw new Error('Iholdy search structure changed');
  const urls:string[]=[];
  $('main article h2 a[href]').each((_,anchor)=>{
    const a=$(anchor);
    if(!recruitmentTitle.test(normalize(clean(a.text()))))return;
    const url=new URL(a.attr('href')!,IHOLDY_ORIGIN);
    if(url.origin!==IHOLDY_ORIGIN||url.search||url.hash||!/^\/[a-z0-9-]+$/.test(url.pathname))throw new Error('Unexpected Iholdy notice URL');
    urls.push(url.href);
  });
  let pages=page;
  $('nav[aria-label="Pagination"] a[href]').each((_,anchor)=>{
    const link=new URL($(anchor).attr('href')!,IHOLDY_ORIGIN);
    if(link.origin!==IHOLDY_ORIGIN||!link.pathname.startsWith(`/recherche/${term}`))throw new Error('Unexpected Iholdy pagination');
    const match=link.pathname.match(new RegExp(`^/recherche/${term}(?:/page_(\\d+))?$`));
    if(!match)throw new Error('Unexpected Iholdy pagination');
    const value=match[1]?Number(match[1]):1;
    if(!Number.isInteger(value)||value<1)throw new Error('Invalid Iholdy pagination');
    pages=Math.max(pages,value);
  });
  if(pages>50)throw new Error('Iholdy search pagination too large');
  return {urls,pages};
}

export function parseIholdyNotice(html:string,url:string,now:string):Call|null{
  const $=load(html);
  if(!$('main').first().hasClass('tpl-article'))return null;
  const title=clean($('h1').first().text());
  const body=clean($('#description,#texte').text());
  if(!title||!body)return null;
  const text=normalize(`${title} ${body}`);
  const municipal=municipalRecruiter.test(text)||/mairie\.iholdy@orange\.fr/i.test(body);
  if(!recruitmentTitle.test(normalize(title))||!recruitmentBody.test(text)||!municipal)return null;
  if(otherRecruiter.test(text)&&!municipalRecruiter.test(text))return null;
  if($('main a[href*="emploi-territorial.fr/offre/"]').length)return null;
  const source=officialUrl(url,url);
  source.hash='';
  if(source.search)throw new Error('Unexpected Iholdy notice URL');
  const deadline=deadlineFrom(body);
  const call=baseCall('iholdy',source.href,now,'País Vasco francés');
  call.title=title;
  call.organization='Commune d’Iholdy';
  call.location='Iholdy';
  call.province='Baja Navarra';
  call.category=categoryFor(title);
  call.places=null;
  call.deadline=deadline;
  call.status=deadline?(deadline<now.slice(0,10)?'Cerrada':'Abierta'):'Pendiente de confirmar';
  call.educationText='Consulter l’annonce municipale pour les conditions de candidature.';
  call.requirements=[];
  call.description='Annonce de recrutement publiée sur le site officiel de la commune d’Iholdy. Vérifier les conditions, la procédure et l’échéance sur la page et les documents officiels liés. Aucun programme d’examen distinct n’a été vérifié.';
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

export async function scrapeIholdy(client:Pick<OfficialClient,'text'|'get'>,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const urls=new Set<string>();
  for(const term of IHOLDY_SEARCH_TERMS){
    let page=1,pages=1;
    do{
      const url=`${IHOLDY_ORIGIN}/recherche/${term}${page>1?`/page_${page}`:''}`;
      const result=parseIholdySearch(await client.text(url),term,page);
      for(const item of result.urls)urls.add(item);
      pages=result.pages;
      page++;
    }while(page<=pages);
  }
  const calls:Call[]=[];
  for(const url of urls){
    const call=parseIholdyNotice(await client.text(url),url,now);
    if(!call)continue;
    for(const doc of call.documents){
      if(doc.sha256!==null)continue;
      try{
        const result=await client.get(doc.url);
        if(!/pdf/i.test(result.type)||!result.body.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Iholdy notice PDF changed');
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
