import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,pdfText,stableId} from './shared';
import {
  INCLUSION_LABORAL_LISTING,
  inclusionLaboralStatus,
  inclusionListingPageUrl,
  parseInclusionLaboralDetail,
  parseInclusionLaboralListing,
  type InclusionLaboralDetail,
  type InclusionLaboralPdfDocument,
} from './inclusion-laboral';

export const TGSS_LISTING=INCLUSION_LABORAL_LISTING;
const MAX_LISTING_PAGES=12;

export type TgssEuskadiPost={
  order:string;
  code:string|null;
  group:string;
  specialty:string;
  province:'Araba / Álava'|'Bizkaia'|'Gipuzkoa';
  locality:string;
};

const GROUP_PATTERN='(?:M3|M2|M1|E2|E1|E0|1G|2G|3G|4G)';
const BASQUE_PROVINCE_PATTERN='(?:ARABA|ÁLAVA|ALAVA|BIZKAIA|VIZCAYA|GIPUZKOA|GUIPUZCOA)(?:\\s*\\/\\s*(?:ARABA|ÁLAVA|ALAVA|BIZKAIA|VIZCAYA|GIPUZKOA|GUIPUZCOA))?';
const PROVINCE_ORDER={'Araba / Álava':0,'Bizkaia':1,'Gipuzkoa':2} as const;

function provinceName(raw:string):TgssEuskadiPost['province']|null{
  const value=normalize(raw);
  if(/alava|araba/.test(value))return 'Araba / Álava';
  if(/bizkaia|vizcaya/.test(value))return 'Bizkaia';
  if(/gipuzkoa|guipuzcoa/.test(value))return 'Gipuzkoa';
  return null;
}

function localityName(raw:string):string{
  const value=normalize(raw);
  if(/bilbao/.test(value))return 'Bilbao';
  if(/donosti|san sebastian/.test(value))return 'Donostia-San Sebastián';
  if(/vitoria/.test(value))return 'Vitoria-Gasteiz';
  if(/bizkaia|vizcaya/.test(value))return 'Bizkaia';
  if(/gipuzkoa|guipuzcoa/.test(value))return 'Gipuzkoa';
  if(/alava|araba/.test(value))return 'Araba / Álava';
  return raw.replace(/\b(?:BOLET[IÍ]N|CSV|ANEXO|DIRECCI[OÓ]N|FIRMANTE|INFORME|https?:\/\/).*$/i,'').replace(/[.,;]+$/,'').replace(/\s+/g,' ').trim().slice(0,80);
}

function rowStartBefore(flat:string,index:number):{index:number;order:string;group:string}|null{
  const before=flat.slice(Math.max(0,index-500),index);
  const matches=[...before.matchAll(new RegExp(`(\\d{1,3})\\s+(${GROUP_PATTERN})\\b`,'gi'))];
  const last=matches.at(-1);
  if(!last||last.index===undefined)return null;
  return {index:last.index+last[0].length,order:last[1],group:last[2]};
}

function cleanSpecialty(value:string):string{
  return value
    .replace(/\bMINISTERIO\b[^/]*\/\s*$/i,'')
    .replace(/\b(?:DIRECCI[OÓ]N\s+PROVINCIAL(?:\s+DEL)?|C\.)\s*$/i,'')
    .replace(/^[-–\s]+|[-–\s]+$/g,'')
    .replace(/[.,;]+$/,'')
    .replace(/\s+/g,' ')
    .trim();
}

export function findTgssEuskadiPosts(text:string):TgssEuskadiPost[]{
  const flat=text.replace(/\s+/g,' ').trim();
  const posts:TgssEuskadiPost[]=[];
  const add=(post:TgssEuskadiPost)=>{
    const key=`${post.order}|${post.group}|${post.province}|${post.locality}`;
    if(!posts.some(existing=>`${existing.order}|${existing.group}|${existing.province}|${existing.locality}`===key))posts.push(post);
  };
  const destinationRe=new RegExp(
    `TESORER[IÍ]A\\s+GENERAL\\s+DE\\s+LA\\s+SEGURIDAD\\s+SOCIAL\\.?\\s+((?:ISSM|ISM)\\s*\\.?\\s*\\d+)\\.?\\s+(${BASQUE_PROVINCE_PATTERN})\\.?\\s+([^.]+?)\\.?(?=\\s+\\d{1,3}\\s+${GROUP_PATTERN}\\b|\\s+BOLET[IÍ]N|\\s+CSV\\b|\\s+https?://|$)`,
    'gi'
  );
  for(const match of flat.matchAll(destinationRe)){
    if(match.index===undefined)continue;
    const province=provinceName(match[2]);
    if(!province)continue;
    const row=rowStartBefore(flat,match.index);
    if(!row)continue;
    const specialty=cleanSpecialty(flat.slice(Math.max(0,match.index-500)+row.index,match.index));
    add({
      order:row.order,
      code:match[1].replace(/\s+/g,' ').replace(/\./g,'').trim(),
      group:row.group.toUpperCase(),
      specialty,
      province,
      locality:localityName(match[3]),
    });
  }
  return posts.toSorted((a,b)=>Number(a.order)-Number(b.order));
}

function extractGroups(text:string):string{
  const flat=normalize(text).toUpperCase().replace(/\s+/g,' ');
  const match=flat.match(new RegExp(`GRUPOS PROFESIONALES\\s+((?:M3|M2|M1|E2|E1|E0|1G|2G|3G|4G)(?:\\s*(?:,|Y)\\s*(?:M3|M2|M1|E2|E1|E0|1G|2G|3G|4G))*)`));
  if(!match)return '';
  return match[1].trim().replace(/\s*,\s*/g,', ').replace(/\s+Y\s+/g,' y ').replace(/\s+/g,' ');
}

function groupsFromPosts(posts:TgssEuskadiPost[]):string{
  const order=['M3','M2','M1','E2','E1','E0','1G','2G','3G','4G'];
  return [...new Set(posts.map(post=>post.group))].toSorted((a,b)=>order.indexOf(a)-order.indexOf(b)).join(', ');
}

function joinSpanish(items:string[]):string{
  if(items.length<=1)return items[0]??'';
  return `${items.slice(0,-1).join(', ')} y ${items.at(-1)}`;
}

function postsSummary(posts:TgssEuskadiPost[]):string{
  const groups=new Map<string,{count:number;province:TgssEuskadiPost['province'];locality:string}>();
  for(const post of posts){
    const key=`${post.province}|${post.locality}`;
    const existing=groups.get(key);
    groups.set(key,{count:(existing?.count??0)+1,province:post.province,locality:post.locality});
  }
  return joinSpanish([...groups.values()]
    .toSorted((a,b)=>PROVINCE_ORDER[a.province]-PROVINCE_ORDER[b.province]||a.locality.localeCompare(b.locality,'es'))
    .map(group=>`${group.count} en ${group.locality} (${group.province})`));
}

export function buildTgssCall(detail:InclusionLaboralDetail,pageUrl:string,now:string,documents:InclusionLaboralPdfDocument[]):Call|null{
  const matches=documents
    .map(document=>({document,posts:findTgssEuskadiPosts(document.text)}))
    .filter(item=>item.posts.length>0);
  if(!matches.length)return null;
  const postMap=new Map<string,TgssEuskadiPost>();
  for(const match of matches)for(const post of match.posts){
    const key=`${post.order}|${post.group}|${post.province}|${post.locality}`;
    if(!postMap.has(key))postMap.set(key,post);
  }
  const posts=[...postMap.values()].toSorted((a,b)=>Number(a.order)-Number(b.order));
  const primary=matches[0].document;
  const provinces=[...new Set(posts.map(post=>post.province))].toSorted((a,b)=>PROVINCE_ORDER[a]-PROVINCE_ORDER[b]);
  const localities=[...new Map(posts
    .toSorted((a,b)=>PROVINCE_ORDER[a.province]-PROVINCE_ORDER[b.province]||a.locality.localeCompare(b.locality,'es'))
    .map(post=>[`${post.province}|${post.locality}`,post.locality] as const)).values()];
  const oep=detail.summary.match(/\bOEP\s*(\d{4}(?:\s*[-–]\s*\d{4})?)/i)?.[1]?.replace(/\s+/g,'');
  const title=oep&&!new RegExp(`\\bOEP\\s*${oep.replace(/[-–]/g,'[-–]')}`,'i').test(detail.title)?`${detail.title} · OEP ${oep}`:detail.title;
  const groups=extractGroups([detail.summary,...documents.map(document=>document.text)].join('\n'))||groupsFromPosts(posts);
  const summary=postsSummary(posts);
  const call=baseCall('tgss',pageUrl,now,'Euskadi');
  call.id=stableId('tgss',primary.url);
  call.title=title;
  call.organization='Tesorería General de la Seguridad Social (TGSS)';
  call.province=provinces.length===1?provinces[0]:null;
  call.location=localities.join(' / ');
  call.category=categoryFor(detail.title);
  call.group=groups||'Sin clasificar';
  call.places=posts.length;
  call.acceptedQualifications=[];
  call.educationText='Las bases reguladoras publican la titulación y la formación específica exigidas para cada grupo profesional y especialidad; consulta el anexo correspondiente.';
  call.deadline=null;
  call.status=inclusionLaboralStatus(detail.bodyText);
  call.topics=[];
  call.syllabusUrl=null;
  call.language=null;
  call.languageStatus='unknown';
  const groupsText=groups?` Grupos profesionales de la convocatoria: ${groups}.`:'';
  call.description=`Convocatoria del Ministerio de Inclusión, Seguridad Social y Migraciones publicada en su listado oficial de acceso laboral. Esta ficha recoge únicamente las plazas con destino en la Tesorería General de la Seguridad Social (TGSS) en Euskadi (${posts.length} plaza(s)): ${summary}.${groupsText} No atribuye a este organismo las plazas de la misma convocatoria destinadas a otros organismos o provincias. Las bases oficiales publican la titulación, los requisitos y el plazo; no se deduce una fecha absoluta de cierre de los plazos relativos.`;
  call.requirements=[
    'Consulta en las bases oficiales los requisitos de titulación, formación específica, turnos y acreditaciones de cada grupo profesional y especialidad.',
    `Las bases identifican ${posts.length} plaza(s) con destino en la Tesorería General de la Seguridad Social en Euskadi: ${summary}.`,
  ];
  call.documents=documents.map(document=>({title:document.title,url:document.url,kind:'bases' as const,checkedAt:now,sha256:document.sha256}));
  call.sourceHash=hash([detail.title,detail.summary,...documents.map(document=>`${document.url}|${document.sha256}`)].join('\n'));
  return callSchema.parse(call);
}

export async function scrapeTgss(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const first=parseInclusionLaboralListing(await client.text(TGSS_LISTING));
  const pageCount=Math.min(first.totalPages,MAX_LISTING_PAGES);
  if(first.totalPages>MAX_LISTING_PAGES)warn(`El listado de acceso laboral supera ${MAX_LISTING_PAGES} páginas; se omite el resto.`);
  const listings=[first];
  for(let page=2;page<=pageCount;page++){
    try{
      const url=inclusionListingPageUrl(first,page);
      listings.push(parseInclusionLaboralListing(await client.text(url),url));
    }catch(error){warn(`${TGSS_LISTING} (página ${page}): ${error instanceof Error?error.message:String(error)}`);}
  }
  const items=[...new Map(listings.flatMap(listing=>listing.items).map(item=>[item.url,item])).values()];
  const pdfCache=new Map<string,{text:string;sha256:string}|null>();
  const calls=new Map<string,Call>();
  for(const item of items){
    let html:string;
    try{html=await client.text(item.url);}
    catch(error){warn(`${item.url}: ${error instanceof Error?error.message:String(error)}`);continue;}
    let detail:InclusionLaboralDetail;
    try{detail=parseInclusionLaboralDetail(html,item.url);}
    catch(error){warn(`${item.url}: ${error instanceof Error?error.message:String(error)}`);continue;}
    if(!detail.baseDocuments.length)continue;
    const documents:InclusionLaboralPdfDocument[]=[];
    for(const document of detail.baseDocuments){
      let pdf=pdfCache.get(document.url);
      if(pdf===undefined){
        try{
          const result=await pdfText(client,document.url,false);
          pdf={text:result.text,sha256:result.sha256};
        }catch(error){
          warn(`${document.url}: ${error instanceof Error?error.message:'PDF oficial no accesible'}`);
          pdf=null;
        }
        pdfCache.set(document.url,pdf);
      }
      if(pdf)documents.push({...document,text:pdf.text,sha256:pdf.sha256});
    }
    if(!documents.length)continue;
    const call=buildTgssCall(detail,item.url,now,documents);
    if(call)calls.set(call.id,call);
  }
  return [...calls.values()];
}
