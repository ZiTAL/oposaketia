import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {
  TGSS_LISTING,
  buildTgssCall,
  findTgssEuskadiPosts,
  scrapeTgss,
} from '../scripts/scrapers/tgss';
import type {OfficialClient} from '../scripts/scrapers/http';
import {allowedUrl, hash} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';
import {inclusionListingPageUrl,parseInclusionLaboralDetail,parseInclusionLaboralListing} from '../scripts/scrapers/inclusion-laboral';

const now='2026-12-30T00:00:00.000Z';
const call2026Url='https://www.inclusion.gob.es/w/procesos-selectivos-de-personal-laboral-3';
const call2025Url='https://www.inclusion.gob.es/w/jubilacion-parcial.-tasa-de-reposicion-especifica';
const noteUrl='https://www.inclusion.gob.es/w/nota-informativa-formalizacion-de-los-contratos-e2-conduccion-de-vehiculos-de-transporte-por-carreretera-en-la-tesoreria-general-de-la-seguridad-social';
const bases2026Url='https://www.inclusion.gob.es/documents/20121/8748144/Bases+convocatoria+PL+OEP+23-24.pdf/20e12084-07e5-18eb-e173-7b81f9425548?t=1783586069188';
const bases2025Url='https://www.inclusion.gob.es/documents/20121/7420502/BOE-A-2025-19228.pdf/e7bf9f0b-3afe-1bae-5b91-1c1218ce5cd4?t=1765536838717';

const modernText=[
  'ANEXO IV (Descripción de las plazas convocadas)',
  '11 M3 M3 - MEDICINA TESORERIA GENERAL DE LA SEGURIDAD SOCIAL ISSM 11 BARCELONA BARCELONA',
  '12 M3 M3 - MEDICINA TESORERIA GENERAL DE LA SEGURIDAD SOCIAL ISSM 12 BIZKAIA BIZKAIA',
  '13 M3 M3 - MEDICINA TESORERIA GENERAL DE LA SEGURIDAD SOCIAL ISSM 13 BIZKAIA BIZKAIA',
  '14 M3 M3 - MEDICINA TESORERIA GENERAL DE LA SEGURIDAD SOCIAL ISSM 14 BURGOS BURGOS',
  '36 M3 M3 - MEDICINA ESPECIALIZADA INSTITUTO NACIONAL DE LA SEGURIDAD SOCIAL ISSM 36 BIZKAIA BILBAO',
  '300 E2 E2 - ACTIVIDADES COMERCIALES SUBSECRETARÍA/ SG DE SERVICIOS Y COORDINACIÓN ISSM 300 MADRID MADRID',
  'Certificado de Vida Laboral emitido por la Tesorera General de la Seguridad Social y copia del contrato.',
].join('\n');

const boeText=[
  'ANEXO III Descripción de las plazas convocadas',
  '30 M2 ENFERMERÍA. MINISTERIO DE INCLUSIÓN, SEGURIDAD SOCIAL Y MIGRACIONES/INSTITUTO SOCIAL DE LA MARINA. ISM004. ILLES BALEARS. IBIZA.',
  '34 M2 ENFERMERÍA. MINISTERIO DE INCLUSIÓN, SEGURIDAD SOCIAL Y MIGRACIONES/TESORERIA GENERAL DE LA SEGURIDAD SOCIAL. ISM008. A CORUÑA. A CORUÑA.',
  '35 M2 ENFERMERÍA. MINISTERIO DE INCLUSIÓN, SEGURIDAD SOCIAL Y MIGRACIONES/TESORERIA GENERAL DE LA SEGURIDAD SOCIAL. ISM009. BIZKAIA. BIZKAIA.',
  '36 M2 ENFERMERÍA. MINISTERIO DE INCLUSIÓN, SEGURIDAD SOCIAL Y MIGRACIONES/TESORERIA GENERAL DE LA SEGURIDAD SOCIAL. ISM0010. ZARAGOZA. ZARAGOZA.',
].join('\n');

function minimalPdf(lines:string[]):Buffer{
  const step=Math.min(24,Math.floor(760/Math.max(1,lines.length-1)));
  let content='BT\n/F1 4.5 Tf\n30 810 Td\n';
  lines.forEach((line,index)=>{
    const escaped=line.replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');
    content+=`(${escaped}) Tj\n`;
    if(index<lines.length-1)content+=`0 -${step} Td\n`;
  });
  content+='ET\n';
  const objects=[
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}endstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out='%PDF-1.4\n';
  const offsets:number[]=[];
  objects.forEach((object,index)=>{
    offsets.push(Buffer.byteLength(out));
    out+=`${index+1} 0 obj\n${object}\nendobj\n`;
  });
  const xref=Buffer.byteLength(out);
  out+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`;
  for(const offset of offsets)out+=`${String(offset).padStart(10,'0')} 00000 n \n`;
  out+=`trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out,'binary');
}

const bases2026Pdf=minimalPdf(modernText.split('\n'));
const bases2025Pdf=minimalPdf(boeText.split('\n'));

const listingItem=(url:string,date:string,title:string,summary:string)=>`<div class="col-12"><div class="m-oep-item m-link-accessible-wrapper"><div class="m-oep-item__header"><div class="m-oep-item__date">${date}</div></div><h4 class="m-oep-item__mainTitle"><a href="${url}">${title}</a></h4><p class="m-oep-item__mainDesc">${summary}</p></div></div>`;

const listingHtml=(pages:number,total:number,items:string)=>`<!doctype html><html><head><title>Acceso laborales - Ministerio de Inclusión, Seguridad Social y Migraciones</title></head><body>
<div class="m-ajaxresults-header"><span class="m-ajaxresults-header-total-val">${total}</span><span class="m-ajaxresults-header-page-val">12</span></div>
${items}
<script>var _initTotalPages = ${pages}; var _initUrl = Liferay.Util.PortletURL.createPortletURL("https://www.inclusion.gob.es/accesos-laborales?p_p_id=test&_test_cur=1&_test_delta=12"); var _initNamespace = "_test_";</script>
</body></html>`;

const accordion=(heading:string,links:string)=>`<li class="m-componente-acordeon__wrapperDesplegable m-accordion"><h4 class="m-accordion__titleDesplegable"><button><span>${heading}</span></button></h4><section class="acc-content"><ul>${links}</ul></section></li>`;
const attachment=(url:string,title:string)=>`<li><a class="m-attachment__link m-icon-pdf" href="${url}"><span class="m-attachment__file">${title}</span><span class="sr-only">Archivo de extensión y tamaño</span><span class="m-attachment__fileWrapper">(pdf - 1 MB)</span></a></li>`;
const detailHtml=(title:string,date:string,summary:string,events:string)=>`<!doctype html><html><head><title>${title} - Ministerio de Inclusión, Seguridad Social y Migraciones</title></head><body><div class="m-oep"><h2 class="m-oep__mainTitle">${title}</h2><h3 class="m-oep__mainSubtitle">${date}</h3><div class="m-oep__mainDesc"><p>${summary}</p></div><h3 class="m-oep__mainSubtitle">Eventos</h3><ul class="m-componente-acordeon">${events}</ul></div></body></html>`;

const detail2026=detailHtml(
  'Procesos selectivos de personal laboral',
  '09/07/2026',
  'Se convoca proceso selectivo para ingreso, por el sistema general de acceso libre y promoción interna, como personal laboral fijo, en los grupos profesionales M3, M2, M1, E2 y E1 sujetos al IV Convenio colectivo único para el personal laboral de la Administración General del Estado en el Ministerio de Inclusión, Seguridad Social y Migraciones, perteneciente a la OEP 2023-2024.',
  accordion('09/07/2026 Reseña BOE','<li><a href="/documents/d/guest/boe-a-2026-14915">Reseña BOE</a></li>')
  +accordion('09/07/2026 Bases de convocatoria',attachment(bases2026Url,'Bases convocatoria OEP 2023-2024'))
  +accordion('07/10/2026 Relación provisional de admitidos y excluidos',attachment('https://www.inclusion.gob.es/documents/20121/1/admitidos.pdf/uuid','Relación provisional de admitidos'))
  +accordion('09/12/2026 Designación miembros tribunal',attachment('https://www.inclusion.gob.es/documents/20121/1/tribunal.pdf/uuid','Designación del Tribunal'))
);
const detail2025=detailHtml(
  'Jubilación Parcial. Tasa de reposición específica',
  '30/09/2025',
  'Resolución de 18 de septiembre de 2025, de la Subsecretaría, por la que se convoca el proceso selectivo para ingreso, por el sistema general de acceso libre, como personal laboral fijo en el grupo profesional M2, sujetos al IV Convenio colectivo único para el personal laboral de la Administración General del Estado.',
  accordion('30/09/2025 Bases de la convocatoria',attachment(bases2025Url,'BOE-A-2025-19228'))
  +accordion('17/07/2026 Resolución por la que se adjudican plazas a los aspirantes que han superado el proceso selectivo',attachment('https://www.inclusion.gob.es/documents/20121/1/adjudicacion.pdf/uuid','Resolución de adjudicación'))
  +accordion('18/09/2026 Nota informativa: firma de contratos TGSS',attachment('https://www.inclusion.gob.es/documents/20121/1/nota.pdf/uuid','Nota informativa firma de contratos TGSS'))
);
const detailNote=detailHtml('Nota informativa','28/09/2026','Formalización de contratos del proceso selectivo.',accordion('28/09/2026 Nota informativa',attachment('https://www.inclusion.gob.es/documents/20121/1/nota2.pdf/uuid','Nota')));

test('TGSS Euskadi destination rows are counted only for explicit TGSS rows in Basque provinces',()=>{
  const modern=findTgssEuskadiPosts(modernText);
  assert.equal(modern.length,2);
  assert.deepEqual(modern.map(post=>post.order),['12','13']);
  assert.deepEqual(modern.map(post=>post.code),['ISSM 12','ISSM 13']);
  assert.ok(modern.every(post=>post.group==='M3'));
  assert.ok(modern.every(post=>post.specialty==='M3 - MEDICINA'));
  assert.deepEqual(modern.map(post=>post.province),['Bizkaia','Bizkaia']);
  assert.deepEqual(modern.map(post=>post.locality),['Bizkaia','Bizkaia']);
  assert.equal(findTgssEuskadiPosts(modernText.replace(/TESORERIA/g,'TESORERÍA')).length,2);
  assert.equal(findTgssEuskadiPosts(modernText.replace(/TESORERIA GENERAL DE LA SEGURIDAD SOCIAL/g,'INSTITUTO NACIONAL DE LA SEGURIDAD SOCIAL')).length,0);
  assert.equal(findTgssEuskadiPosts('La Tesorería General de la Seguridad Social emite el certificado de vida laboral en Bizkaia.').length,0);
  const classic=findTgssEuskadiPosts(boeText);
  assert.equal(classic.length,1);
  assert.deepEqual(classic[0],{order:'35',code:'ISM009',group:'M2',specialty:'ENFERMERÍA',province:'Bizkaia',locality:'Bizkaia'});
});

test('the call builder attributes only explicit TGSS Euskadi posts, keeps official documents and never invents deadlines or requirements',()=>{
  const detail=parseDetail(detail2026,call2026Url);
  const call=buildTgssCall(detail,call2026Url,now,[{title:'Bases convocatoria OEP 2023-2024',url:bases2026Url,text:modernText,sha256:hash(bases2026Pdf)}]);
  assert.ok(call);
  assert.equal(call.id.startsWith('tgss-'),true);
  assert.equal(call.title,'Procesos selectivos de personal laboral · OEP 2023-2024');
  assert.equal(call.organization,'Tesorería General de la Seguridad Social (TGSS)');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.location,'Bizkaia');
  assert.equal(call.places,2);
  assert.equal(call.group,'M3, M2, M1, E2 y E1');
  assert.equal(call.deadline,null);
  assert.equal(call.status,'En curso');
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.topics,[]);
  assert.match(call.description,/únicamente las plazas con destino en la Tesorería General de la Seguridad Social \(TGSS\) en Euskadi/);
  assert.match(call.description,/2 en Bizkaia \(Bizkaia\)/);
  assert.match(call.description,/No atribuye a este organismo las plazas/);
  assert.deepEqual(call.documents,[{title:'Bases convocatoria OEP 2023-2024',url:bases2026Url,kind:'bases',checkedAt:now,sha256:hash(bases2026Pdf)}]);
  const classicDetail=parseDetail(detail2025,call2025Url);
  const classic=buildTgssCall(classicDetail,call2025Url,now,[{title:'BOE-A-2025-19228',url:bases2025Url,text:boeText,sha256:hash(bases2025Pdf)}]);
  assert.ok(classic);
  assert.equal(classic.title,'Jubilación Parcial. Tasa de reposición específica');
  assert.equal(classic.province,'Bizkaia');
  assert.equal(classic.places,1);
  assert.equal(classic.group,'M2');
  assert.equal(classic.status,'Cerrada');
  assert.equal(buildTgssCall(detail,call2026Url,now,[{title:'Bases',url:bases2026Url,text:'sin filas de destino',sha256:hash(bases2026Pdf)}]),null);
});

test('the TGSS scraper follows listing pagination, reads official PDFs once and returns both verified calls',async()=>{
  const listing1=listingHtml(2,3,listingItem(call2026Url,'09/07/2026','Procesos selectivos de personal laboral','OEP 2023-2024')+listingItem(noteUrl,'28/09/2026','Nota informativa','Formalización de contratos'));
  const listing2=listingHtml(2,3,listingItem(call2025Url,'30/09/2025','Jubilación Parcial. Tasa de reposición específica','Tasa de reposición específica'));
  const page2=inclusionListingPageUrl(parseListing(listing1),2);
  const pages=new Map<string,string>([[TGSS_LISTING,listing1],[page2,listing2],[call2026Url,detail2026],[call2025Url,detail2025],[noteUrl,detailNote]]);
  const pdfs=new Map<string,Buffer>([[bases2026Url,bases2026Pdf],[bases2025Url,bases2025Pdf]]);
  const requests:string[]=[];
  const client={
    text:async(url:string)=>{requests.push(url);const html=pages.get(url);if(!html)throw new Error(`Unexpected page ${url}`);return html;},
    get:async(url:string)=>{requests.push(url);const body=pdfs.get(url);if(!body)throw new Error(`Unexpected PDF ${url}`);return {body,type:'application/pdf'};},
  } as unknown as OfficialClient;
  const warnings:string[]=[];
  const calls=await scrapeTgss(client,now,message=>warnings.push(message));
  assert.deepEqual(warnings,[]);
  assert.equal(calls.length,2);
  assert.deepEqual(calls.map(call=>call.places),[2,1]);
  assert.deepEqual(calls.map(call=>call.status),['En curso','Cerrada']);
  assert.deepEqual(calls.map(call=>call.province),['Bizkaia','Bizkaia']);
  assert.deepEqual(new Set(requests.filter(url=>url.endsWith('.pdf')||url.includes('.pdf/'))),new Set([bases2026Url,bases2025Url]));
  assert.ok(requests.includes(page2));
  assert.ok(requests.includes(call2025Url));
  assert.equal(requests.filter(url=>url===bases2026Url).length,1);
  assert.equal(allowedUrl(TGSS_LISTING).hostname,'www.inclusion.gob.es');
});

test('the TGSS scraper is registered and the TGSS inventory records the verified Acceso laborales listing and limits',()=>{
  assert.ok(recurringSourceIds.includes('tgss'));
  const source=sources.find(item=>item.id==='tgss');
  assert.equal(source?.url,TGSS_LISTING);
  assert.match(source?.coverage??'',/Acceso laboral/i);
  assert.match(source?.coverage??'',/Tesorería General de la Seguridad Social/);
  assert.match(source?.coverage??'',/Araba\/Álava, Bizkaia o Gipuzkoa/);
  const entries=JSON.parse(readFileSync('docs/inventory/institutions.json','utf8')) as Array<{
    id:string;status:string;sourceIds?:string[];officialEmploymentUrl?:string;
    employmentFollowup?:{
      checkedAt?:string;status?:string;listingUrl?:string;
      verifiedCalls?:Array<{pageUrl?:string;boeId?:string;basesUrl?:string;basesSha256?:string;destinationPostCount?:number;destinationPosts?:Array<{order?:number;code?:string;group?:string;province?:string;locality?:string}>}>;
      scraper?:{id?:string;file?:string;registration?:string;tests?:string};
    };
  }>;
  const entry=entries.find(item=>item.id==='institution-tgss');
  assert.equal(entry?.status,'connected-partial');
  assert.deepEqual(entry?.sourceIds,['tgss']);
  assert.equal(entry?.officialEmploymentUrl,TGSS_LISTING);
  assert.equal(entry?.employmentFollowup?.checkedAt,'2026-12-30');
  assert.equal(entry?.employmentFollowup?.listingUrl,TGSS_LISTING);
  assert.equal(entry?.employmentFollowup?.verifiedCalls?.length,2);
  assert.equal(entry?.employmentFollowup?.verifiedCalls?.[0]?.boeId,'BOE-A-2026-14915');
  assert.equal(entry?.employmentFollowup?.verifiedCalls?.[0]?.basesSha256,'26aa00feda46c0ae62ea4841525a8a9e35d7ec24276f8e582ff87dce2c2df31f');
  assert.equal(entry?.employmentFollowup?.verifiedCalls?.[0]?.destinationPostCount,2);
  assert.deepEqual(entry?.employmentFollowup?.verifiedCalls?.[0]?.destinationPosts, [
    {order:12,code:'ISSM 12',group:'M3',specialty:'M3 - MEDICINA',province:'Bizkaia',locality:'Bizkaia'},
    {order:13,code:'ISSM 13',group:'M3',specialty:'M3 - MEDICINA',province:'Bizkaia',locality:'Bizkaia'},
  ]);
  assert.equal(entry?.employmentFollowup?.verifiedCalls?.[1]?.boeId,'BOE-A-2025-19228');
  assert.equal(entry?.employmentFollowup?.verifiedCalls?.[1]?.basesSha256,'fdd6b4e0521194c39e3694bce6d922544af7b87ba6d9e029e88473ba27ab4bf9');
  assert.equal(entry?.employmentFollowup?.verifiedCalls?.[1]?.destinationPostCount,1);
  assert.deepEqual(entry?.employmentFollowup?.verifiedCalls?.[1]?.destinationPosts, [
    {order:35,code:'ISM009',group:'M2',specialty:'ENFERMERÍA',province:'Bizkaia',locality:'Bizkaia'},
  ]);
  assert.equal(entry?.employmentFollowup?.scraper?.id,'tgss');
  assert.equal(entry?.employmentFollowup?.scraper?.file,'scripts/scrapers/tgss.ts');
  assert.equal(entry?.employmentFollowup?.scraper?.registration,'scripts/recurring-sources.ts');
  assert.equal(entry?.employmentFollowup?.scraper?.tests,'tests/tgss.test.ts');
});

// Local wrappers keep the test focused on TGSS while reusing the shared listing parser.
function parseListing(html:string){return parseInclusionLaboralListing(html);}
function parseDetail(html:string,url:string){return parseInclusionLaboralDetail(html,url);}
