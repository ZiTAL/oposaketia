import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean,stableId} from './shared';

export const MOUGUERRE_SEARCH='https://mouguerre.fr/recherche/emploi';
const origin='https://mouguerre.fr';
const terms=['emploi','recrutement','recrute','candidature','candidatures','poste','recenseur'];
const recruitmentTitle=/\b(?:emplois?|recrutement|recrute(?:nt|e|es)?|recruter|candidatur\w*|postes?|recenseurs?|saisonniers?|vacation\w*|apprenti\w*|alternan\w*|stages?|stagiaires?)\b/i;
const recruitmentBody=/\b(?:recrute(?:nt|e|es)?|recruter|recherche(?:nt)?|candidatures?|postes?\s+(?:a|à)\s+(?:pourvoir|pouvoir)|appel\s+(?:a|à)\s+candidatures?|offres?\s+d[’']emploi|recrutement|recrutons)\b/i;
const municipalRecruiter=/\b(?:commune|mairie|ville|municipalite)\s+(?:de\s+|d[’']\s*)?mouguerre\b[^.]{0,220}\b(?:recrute(?:nt|e|es)?|recruter|recherche(?:nt)?|recrutement|candidature|pourvoir)\b/i;
const municipalName=/\b(?:commune|mairie|ville|municipalite)\s+(?:de\s+|d[’']\s*)?mouguerre\b/i;
const mouguerreRecruit=/\bmouguerre\s+(?:recrute(?:nt|e|es)?|recherche(?:nt)?)\b/i;
const genericRecruiter=/\b(?:la\s+)?(?:commune|mairie|ville)\s+(?:recrute(?:nt|e|es)?|recherche(?:nt)?|lance\s+(?:un\s+)?recrutement)\b/i;
const otherRecruiter=/\b(?:communaute\s+d[’']?agglomeration\s+pays\s+basque|euskal\s+hirigune\s+elkargoa|communaute-paysbasque\.fr|\bcapb\b)\b/i;
const months:Record<string,string>={
  janvier:'01',fevrier:'02',mars:'03',avril:'04',mai:'05',juin:'06',
  juillet:'07',aout:'08',septembre:'09',octobre:'10',novembre:'11',decembre:'12',
};

export function parseMouguerreSearch(html:string,term:string,page:number):{urls:string[];pages:number}{
  const $=load(html);
  if(clean($('h1').first().text())!=='Recherche'||!/\d+\s+r[ée]sultats?/i.test(clean($('main').text())))throw new Error('Mouguerre search structure changed');
  const urls:string[]=[];
  $('main article h2 a[href]').each((_,anchor)=>{
    if(!recruitmentTitle.test(clean($(anchor).text())))return;
    const url=new URL($(anchor).attr('href')!,origin);
    if(url.origin!==origin||url.search||url.hash||!/^\/[a-z0-9-]+$/.test(url.pathname))throw new Error('Unexpected Mouguerre notice URL');
    urls.push(url.href);
  });
  let pages=page;
  $('nav[aria-label="Pagination"] a[href]').each((_,anchor)=>{
    const link=new URL($(anchor).attr('href')!,origin);
    if(link.origin!==origin||!link.pathname.startsWith(`/recherche/${term}`))throw new Error('Unexpected Mouguerre pagination');
    pages=Math.max(pages,Number(link.pathname.match(/page_(\d+)$/)?.[1]||1));
  });
  if(pages>50)throw new Error('Mouguerre search pagination too large');
  return {urls,pages};
}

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

function offerTitle(title:string,body:string):string{
  const fromRecruitment=body.match(/(?:commune|mairie|ville)\s+(?:de\s+|d[’']\s*)?mouguerre\s+(?:recrute|recherche)\s+(?:un(?:e)?\s+)?(.{3,120}?)(?=\s*[,.;]|\s+charg[ée]\b|\s+pour\b|$)/i);
  if(!fromRecruitment)return clean(title);
  const suffix=fromRecruitment[1].trim()
    .replace(/\(\s*([hf])\s*\/\s*([hf])\s*\)/gi,(_,left,right)=>`(${left.toUpperCase()}/${right.toUpperCase()})`)
    .replace(/\(\s+/g,'(')
    .replace(/\s+\)/g,')');
  return suffix.charAt(0).toUpperCase()+suffix.slice(1);
}

function ownUrl(value:string,base=origin):URL{
  const url=new URL(value,base);
  if(url.origin!==origin||url.username||url.password||url.port||url.protocol!=='https:')throw new Error('Unexpected Mouguerre URL');
  return url;
}

export function parseMouguerreNotice(html:string,url:string,now:string):Call|null{
  const $=load(html);
  const title=clean($('h1').first().text());
  const body=clean($('#description,#texte').text());
  if(!title||!recruitmentTitle.test(normalize(title))||!recruitmentBody.test(normalize(body)))return null;
  if($('main a[href*="emploi-territorial.fr/offre/"]').length)return null;
  const text=normalize(body);
  const explicit=municipalRecruiter.test(text)||mouguerreRecruit.test(text);
  const municipal=explicit||(genericRecruiter.test(text)&&(municipalName.test(text)||/@mouguerre\.fr\b/.test(text)));
  if(!municipal||(otherRecruiter.test(text)&&!explicit))return null;
  const source=ownUrl(url);
  if(source.search||source.hash)throw new Error('Unexpected Mouguerre notice URL');
  const deadline=deadlineFrom(body);
  const call=baseCall('mouguerre',source.href,now,'País Vasco francés');
  call.id=stableId('mouguerre',source.href);
  call.title=offerTitle(title,body);
  call.organization='Commune de Mouguerre';
  call.location='Mouguerre';
  call.province='Lapurdi';
  call.category=categoryFor(call.title);
  call.places=null;
  call.deadline=deadline;
  call.status=deadline?(deadline<now.slice(0,10)?'Cerrada':'Abierta'):'Pendiente de confirmar';
  const end=$('input#aaaa-mm-jj-fin').attr('value');
  if(!deadline&&end&&/^20\d{2}-\d{2}-\d{2}$/.test(end)&&end<now.slice(0,10))call.status='Cerrada';
  call.educationText='Consulter l’annonce municipale pour les conditions de candidature.';
  call.requirements=[];
  call.description='Annonce de recrutement publiée sur le site officiel de la commune de Mouguerre. Vérifier les conditions, la procédure et l’échéance sur la page et les documents officiels liés. Aucun programme d’examen distinct n’a été vérifié.';
  call.documents=[{title:'Annonce municipale',url:source.href,kind:'guia',checkedAt:now,sha256:hash(html)}];
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeMouguerre(client:OfficialClient,now:string):Promise<Call[]>{
  const urls=new Set<string>();
  for(const term of terms){
    let page=1,pages=1;
    do{
      const url=`${origin}/recherche/${term}${page>1?`/page_${page}`:''}`;
      const result=parseMouguerreSearch(await client.text(url),term,page);
      for(const item of result.urls)urls.add(item);
      pages=result.pages;
      page++;
    }while(page<=pages);
  }
  const calls:Call[]=[];
  for(const url of urls){
    const html=await client.text(url);
    const call=parseMouguerreNotice(html,url,now);
    if(!call)continue;
    const $=load(html);
    for(const anchor of $('main a[href]').toArray()){
      const raw=$(anchor).attr('href');
      if(!raw)continue;
      let documentUrl:URL;
      try{documentUrl=ownUrl(raw,url);}catch{continue;}
      if(documentUrl.search||documentUrl.hash)continue;
      if(!/^\/media\/mouguerre\/.+\.pdf$/i.test(documentUrl.pathname))continue;
      if(call.documents.some(item=>item.url===documentUrl.href))continue;
      const result=await client.get(documentUrl.href);
      if(!/pdf/i.test(result.type)||!result.body.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Mouguerre notice PDF changed');
      call.documents.push({
        title:clean($(anchor).text())||'Document officiel',
        url:documentUrl.href,
        kind:'guia',
        checkedAt:now,
        sha256:hash(result.body),
      });
    }
    if(call.documents.length>1)call.sourceHash=hash(`${call.sourceHash}:${call.documents.slice(1).map(doc=>`${doc.url}:${doc.sha256??''}`).join(',')}`);
    calls.push(callSchema.parse(call));
  }
  return calls;
}
