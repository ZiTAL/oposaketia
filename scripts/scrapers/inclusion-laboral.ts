import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean,parseDate,pdfText,stableId} from './shared';

export const INCLUSION_LABORAL_LISTING='https://www.inclusion.gob.es/accesos-laborales';
const listingOrigin='https://www.inclusion.gob.es';
const detailHosts=new Set(['www.inclusion.gob.es','inclusion.gob.es']);
const pdfOrigins=new Set([listingOrigin,'https://inclusion.gob.es','https://www.boe.es','https://boe.es']);
const MAX_LISTING_PAGES=12;

export type InclusionLaboralListingItem={title:string;url:string;date:string|null;dateText:string;summary:string};
export type InclusionLaboralListing={items:InclusionLaboralListingItem[];totalItems:number;pageSize:number;totalPages:number;initUrl:string|null;namespace:string|null};
export type InclusionLaboralDocumentLink={title:string;url:string};
export type InclusionLaboralDetail={title:string;date:string|null;dateText:string;summary:string;baseDocuments:InclusionLaboralDocumentLink[];bodyText:string};
export type InclusionLaboralPost={order:string;code:string|null;group:string;specialty:string;province:'Araba / Álava'|'Bizkaia'|'Gipuzkoa';locality:string};
export type InclusionLaboralPdfDocument={title:string;url:string;text:string;sha256:string};

const GROUP_PATTERN='(?:M3|M2|M1|E2|E1|E0|1G|2G|3G|4G)';
const PROVINCE_ORDER={'Araba / Álava':0,'Bizkaia':1,'Gipuzkoa':2} as const;

function detailUrl(raw:string,base:string):string|null{
  try{
    const url=new URL(raw,base);
    if(!detailHosts.has(url.hostname)||!/^\/w\//.test(url.pathname))return null;
    url.hash='';
    return url.href;
  }catch{return null;}
}

function officialPdf(raw:string,base:string):string|null{
  try{
    const url=new URL(raw,base);
    if(!pdfOrigins.has(url.origin)||!/\.pdf(?:\/|$)/i.test(url.pathname))return null;
    url.hash='';
    return url.href;
  }catch{return null;}
}

export function parseInclusionLaboralListing(html:string,base=INCLUSION_LABORAL_LISTING):InclusionLaboralListing{
  const $=load(html);
  if(!/Accesos? laborales/i.test(clean($('title').text())))throw new Error('El listado oficial de acceso laboral no está reconocido');
  const items:InclusionLaboralListingItem[]=[];
  const seen=new Set<string>();
  $('.m-oep-item').each((_,node)=>{
    const anchor=$(node).find('.m-oep-item__mainTitle a[href]').first();
    const url=detailUrl(anchor.attr('href')??'',base);
    if(!url||seen.has(url))return;
    const title=clean(anchor.text());
    if(!title)return;
    seen.add(url);
    const dateText=clean($(node).find('.m-oep-item__date').first().text());
    const summary=clean($(node).find('.m-oep-item__mainDesc').first().text());
    items.push({title,url,date:parseDate(dateText),dateText,summary});
  });
  const totalItems=Number(clean($('.m-ajaxresults-header-total-val').first().text()))||items.length;
  const pageSize=Number(clean($('.m-ajaxresults-header-page-val').first().text()))||items.length||12;
  const totalPages=Math.max(1,Number(html.match(/_initTotalPages\s*=\s*(\d+)/)?.[1]??1));
  const initUrl=html.match(/_initUrl\s*=\s*Liferay\.Util\.PortletURL\.createPortletURL\("([^"]+)"\)/)?.[1]??null;
  const namespace=html.match(/_initNamespace\s*=\s*"([^"]+)"/)?.[1]??null;
  return {items,totalItems,pageSize,totalPages,initUrl,namespace};
}

export function inclusionListingPageUrl(listing:InclusionLaboralListing,page:number):string{
  if(!Number.isInteger(page)||page<1)throw new Error('Número de página del listado no válido');
  if(page===1)return INCLUSION_LABORAL_LISTING;
  if(!listing.initUrl||!listing.namespace)throw new Error('El listado de acceso laboral no publica paginación reconocible');
  const url=new URL(listing.initUrl);
  url.searchParams.set(`${listing.namespace}cur`,String(page));
  return url.href;
}

function headingLabel(value:string):string{
  return clean(value).replace(/^\d{1,2}\/\d{1,2}\/\d{2,4}\s*/,'');
}

export function parseInclusionLaboralDetail(html:string,pageUrl:string):InclusionLaboralDetail{
  const $=load(html);
  const title=clean($('.m-oep__mainTitle').first().text());
  if(!title)throw new Error('La ficha de acceso laboral no tiene título identificable');
  const dateText=clean($('.m-oep__mainSubtitle').first().text());
  const summary=clean($('.m-oep__mainDesc').first().text());
  const sections=$('.m-componente-acordeon__wrapperDesplegable').map((_,node)=>{
    const label=headingLabel($(node).find('.m-accordion__titleDesplegable button').first().text());
    const docs:InclusionLaboralDocumentLink[]=[];
    $(node).find('a[href]').each((__,anchor)=>{
      const url=officialPdf($(anchor).attr('href')??'',pageUrl);
      if(!url)return;
      const linkTitle=clean($(anchor).find('.m-attachment__file').first().text())
        ||clean($(anchor).text()).replace(/\s*Archivo de extensión y tamaño.*$/i,'').trim()
        ||label;
      docs.push({title:linkTitle,url});
    });
    return {label,docs};
  }).get();
  let chosen=sections.filter(section=>/^bases\b/i.test(section.label)&&section.docs.length);
  if(!chosen.length)chosen=sections.filter(section=>/^resoluci[oó]n(?:\s+de)?\s+convocatoria\b/i.test(section.label)&&section.docs.length);
  if(!chosen.length)chosen=sections.filter(section=>/^convocatoria\b/i.test(section.label)&&section.docs.length);
  const baseDocuments=[...new Map(chosen.flatMap(section=>section.docs).map(document=>[document.url,document])).values()];
  const bodyClone=$('body').clone();
  bodyClone.find('script,style,noscript').remove();
  return {title,date:parseDate(dateText),dateText,summary,baseDocuments,bodyText:clean(bodyClone.text())};
}

function provinceName(raw:string):InclusionLaboralPost['province']|null{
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
    .replace(/\b(?:DIRECCI[OÓ]N\s+PROVINCIAL(?:\s+DEL)?|DEL)\s*$/i,'')
    .replace(/^[-–\s]+|[-–\s]+$/g,'')
    .replace(/[.]\s*$/,'')
    .replace(/\s+/g,' ')
    .trim();
}

export function findInssEuskadiPosts(text:string):InclusionLaboralPost[]{
  const flat=text.replace(/\s+/g,' ').trim();
  const posts:InclusionLaboralPost[]=[];
  const add=(post:InclusionLaboralPost)=>{
    const key=`${post.order}|${post.group}|${post.province}|${post.locality}`;
    if(!posts.some(existing=>`${existing.order}|${existing.group}|${existing.province}|${existing.locality}`===key))posts.push(post);
  };
  const modernRe=new RegExp(
    `INSTITUTO\\s+NACIONAL\\s+DE\\s+LA\\s+SEGURIDAD\\s+SOCIAL\\.?\\s+ISSM\\s+(\\d+)\\s+([A-Za-zÁÉÍÓÚÜÑáéíóúüñ/]+)\\s+(.+?)(?=\\s+\\d{1,3}\\s+${GROUP_PATTERN}\\b|\\s+BOLET[IÍ]N\\s+OFICIAL|\\s+CSV\\b|\\s+https?://|$)`,
    'gi'
  );
  for(const match of flat.matchAll(modernRe)){
    const province=provinceName(match[2]);
    if(!province||match.index===undefined)continue;
    const row=rowStartBefore(flat,match.index);
    if(!row)continue;
    const specialty=cleanSpecialty(flat.slice(Math.max(0,match.index-500)+row.index,match.index));
    add({order:match[1],code:`ISSM ${match[1]}`,group:row.group.toUpperCase(),specialty,province,locality:localityName(match[3])});
  }
  const classicRe=new RegExp(
    `INSTITUTO\\s+NACIONAL\\s+DE\\s+LA\\s+SEGURIDAD\\s+SOCIAL\\.?\\s+((?:GUIPUZCOA|GIPUZKOA|BIZKAIA|VIZCAYA|ALAVA|ARABA)(?:\\s*\\/\\s*(?:GUIPUZCOA|GIPUZKOA|BIZKAIA|VIZCAYA|ALAVA|ARABA))?)[.\\s]+(.+?)(?=\\s+\\d{1,3}\\s+${GROUP_PATTERN}\\b|\\s+BOLET[IÍ]N\\s+OFICIAL|\\s+CSV\\b|\\s+https?://|$)`,
    'gi'
  );
  for(const match of flat.matchAll(classicRe)){
    if(/ISSM\s+\d+/i.test(flat.slice(match.index,match.index+match[0].length+30)))continue;
    const province=provinceName(match[1]);
    if(!province||match.index===undefined)continue;
    const row=rowStartBefore(flat,match.index);
    if(!row)continue;
    const specialty=cleanSpecialty(flat.slice(Math.max(0,match.index-500)+row.index,match.index));
    add({order:row.order,code:null,group:row.group.toUpperCase(),specialty,province,locality:localityName(match[2])});
  }
  return posts.toSorted((a,b)=>Number(a.order)-Number(b.order));
}

function extractGroups(text:string):string{
  const flat=normalize(text).toUpperCase().replace(/\s+/g,' ');
  const match=flat.match(new RegExp(`GRUPOS PROFESIONALES\\s+((?:M3|M2|M1|E2|E1|E0|1G|2G|3G|4G)(?:\\s*(?:,|Y)\\s*(?:M3|M2|M1|E2|E1|E0|1G|2G|3G|4G))*)`));
  if(!match)return '';
  return match[1].trim().replace(/\s*,\s*/g,', ').replace(/\s+Y\s+/g,' y ').replace(/\s+/g,' ');
}

function groupsFromPosts(posts:InclusionLaboralPost[]):string{
  const order=['M3','M2','M1','E2','E1','E0','1G','2G','3G','4G'];
  return [...new Set(posts.map(post=>post.group))].toSorted((a,b)=>order.indexOf(a)-order.indexOf(b)).join(', ');
}

function joinSpanish(items:string[]):string{
  if(items.length<=1)return items[0]??'';
  return `${items.slice(0,-1).join(', ')} y ${items.at(-1)}`;
}

function postsSummary(posts:InclusionLaboralPost[]):string{
  const groups=new Map<string,{count:number;province:InclusionLaboralPost['province'];locality:string}>(); 
  for(const post of posts){
    const key=`${post.province}|${post.locality}`;
    const existing=groups.get(key);
    groups.set(key,{count:(existing?.count??0)+1,province:post.province,locality:post.locality});
  }
  return joinSpanish([...groups.values()]
    .toSorted((a,b)=>PROVINCE_ORDER[a.province]-PROVINCE_ORDER[b.province]||a.locality.localeCompare(b.locality,'es'))
    .map(group=>`${group.count} en ${group.locality} (${group.province})`));
}

export function inclusionLaboralStatus(bodyText:string):Call['status']{
  if(/adjudic(?:an|aci[oó]n de) plazas|adjudicaci[oó]n de destinos|resoluci[oó]n de personas aspirantes|nombramiento de funcionarios|toma de posesi[oó]n|proceso (?:finalizado|resuelto)/i.test(bodyText))return 'Cerrada';
  if(/relaci[oó]n (?:provisional|definitiva) de (?:admitidos|personas admitidas)|admitidos y excluidos|designaci[oó]n (?:miembros )?(?:del )?tribunal|cuestionario|primer ejercicio|segundo ejercicio|calificaci|fase de (?:oposici[oó]n|concurso)|puntuaciones/i.test(bodyText))return 'En curso';
  return 'Pendiente de confirmar';
}

export function buildInclusionLaboralCall(detail:InclusionLaboralDetail,pageUrl:string,now:string,documents:InclusionLaboralPdfDocument[]):Call|null{
  const matches=documents
    .map(document=>({document,posts:findInssEuskadiPosts(document.text)}))
    .filter(item=>item.posts.length>0);
  if(!matches.length)return null;
  const postMap=new Map<string,InclusionLaboralPost>();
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
  const call=baseCall('inclusion-laboral',pageUrl,now,'Euskadi');
  call.id=stableId('inclusion-laboral',primary.url);
  call.title=title;
  call.organization='Instituto Nacional de la Seguridad Social (INSS)';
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
  call.description=`Convocatoria del Ministerio de Inclusión, Seguridad Social y Migraciones publicada en su listado oficial de acceso laboral. Esta ficha recoge únicamente las plazas con destino en el Instituto Nacional de la Seguridad Social (INSS) en Euskadi (${posts.length} plaza(s)): ${summary}.${groupsText} No atribuye a este organismo las plazas de la misma convocatoria destinadas a otros organismos o provincias. Las bases oficiales publican la titulación, los requisitos y el plazo; no se deduce una fecha absoluta de cierre de los plazos relativos.`;
  call.requirements=[
    'Consulta en las bases oficiales los requisitos de titulación, formación específica, turnos y acreditaciones de cada grupo profesional y especialidad.',
    `Las bases identifican ${posts.length} plaza(s) con destino en el Instituto Nacional de la Seguridad Social en Euskadi: ${summary}.`,
  ];
  call.documents=documents.map(document=>({title:document.title,url:document.url,kind:'bases' as const,checkedAt:now,sha256:document.sha256}));
  call.sourceHash=hash([detail.title,detail.summary,...documents.map(document=>`${document.url}|${document.sha256}`)].join('\n'));
  return callSchema.parse(call);
}

export async function scrapeInclusionLaboral(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const first=parseInclusionLaboralListing(await client.text(INCLUSION_LABORAL_LISTING));
  const pageCount=Math.min(first.totalPages,MAX_LISTING_PAGES);
  if(first.totalPages>MAX_LISTING_PAGES)warn(`El listado de acceso laboral supera ${MAX_LISTING_PAGES} páginas; se omite el resto.`);
  const listings=[first];
  for(let page=2;page<=pageCount;page++){
    try{
      const url=inclusionListingPageUrl(first,page);
      listings.push(parseInclusionLaboralListing(await client.text(url),url));
    }catch(error){warn(`${INCLUSION_LABORAL_LISTING} (página ${page}): ${error instanceof Error?error.message:String(error)}`);}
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
    const call=buildInclusionLaboralCall(detail,item.url,now,documents);
    if(call)calls.set(call.id,call);
  }
  return [...calls.values()];
}
