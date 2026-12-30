import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {
  INCLUSION_LABORAL_LISTING,
  buildInclusionLaboralCall,
  findInssEuskadiPosts,
  inclusionLaboralStatus,
  inclusionListingPageUrl,
  parseInclusionLaboralDetail,
  parseInclusionLaboralListing,
  scrapeInclusionLaboral,
} from '../scripts/scrapers/inclusion-laboral';
import type {OfficialClient} from '../scripts/scrapers/http';
import {allowedUrl, hash} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-30T00:00:00.000Z';
const call2026Url='https://www.inclusion.gob.es/w/procesos-selectivos-de-personal-laboral-3';
const call2022Url='https://www.inclusion.gob.es/w/procesos-selectivos-de-estabilizacion-ministerio-de-inclusion-seguridad-social-y-migraciones-1';
const noteUrl='https://www.inclusion.gob.es/w/nota-informativa-formalizacion-de-contratos';
const bases2026Url='https://www.inclusion.gob.es/documents/20121/8748144/Bases+convocatoria+PL+OEP+23-24.pdf/20e12084-07e5-18eb-e173-7b81f9425548?t=1783586069188';
const bases2022Url='https://www.inclusion.gob.es/documents/20121/2024174/BOE-A-2022-23848.pdf/584aa8a1-4e87-f605-599c-b85ea3110086?t=1673336962983';
const correctionUrl='https://www.inclusion.gob.es/documents/20121/8748144/correccion.pdf/other?t=1';

const modernText=[
  'ANEXO IV . Descripcion de las plazas convocadas',
  '35 M3 M3 - MEDICINA ESPECIALIZADA INSTITUTO SOCIAL DE LA MARINA ISSM 35 GIPUZKOA SAN SEBASTIAN',
  '36 M3 M3 - MEDICINA ESPECIALIZADA INSTITUTO NACIONAL DE LA SEGURIDAD SOCIAL ISSM 36 BIZKAIA BILBAO',
  '37 M3 M3 - MEDICINA ESPECIALIZADA INSTITUTO NACIONAL DE LA SEGURIDAD SOCIAL ISSM 37 BIZKAIA BILBAO',
  '42 M3 M3 - MEDICINA ESPECIALIZADA INSTITUTO NACIONAL DE LA SEGURIDAD SOCIAL ISSM 42 GIPUZKOA DONOSTIA-SAN SEBASTIAN',
  '43 M3 M3 - MEDICINA ESPECIALIZADA INSTITUTO NACIONAL DE LA SEGURIDAD SOCIAL ISSM 43 GIPUZKOA DONOSTIA-SAN SEBASTIAN',
  '100 M3 M3 - MEDICINA INSTITUTO NACIONAL DE LA SEGURIDAD SOCIAL ISSM 100 HUESCA HUESCA',
  '150 M1 M1-MANTENIMIENTO GENERAL INSTITUTO SOCIAL DE LA MARINA ISSM 150 BIZKAIA BERMEO',
  '233 M1 M1-MANTENIMIENTO GENERAL INSTITUTO NACIONAL DE LA SEGURIDAD SOCIAL ISSM 233 ALAVA VITORIA',
  '234 M1 M1-MANTENIMIENTO GENERAL INSTITUTO NACIONAL DE LA SEGURIDAD SOCIAL ISSM 234 ASTURIAS OVIEDO',
  '236 M1 M1-MANTENIMIENTO GENERAL INSTITUTO NACIONAL DE LA SEGURIDAD SOCIAL ISSM 236 BIZKAIA BILBAO',
  '300 E2 E2-ACTIVIDADES COMERCIALES TESORERIA GENERAL DE LA SEGURIDAD SOCIAL ISSM 300 BIZKAIA BILBAO',
  '377 E1 E1 - SERVICIOS ADMINISTRATIVOS INSTITUTO NACIONAL DE LA SEGURIDAD SOCIAL ISSM 377 GIPUZKOA DONOSTIA-SAN SEBASTIAN',
  '378 E1 E1 - SERVICIOS ADMINISTRATIVOS INSTITUTO NACIONAL DE LA SEGURIDAD SOCIAL ISSM 378 ILLES BALEARS PALMA DE MALLORCA',
].join('\n');

const classicText=[
  'Número de orden Grupo profesional Especialidad Centro directivo /OO. AA. Provincia de destino Localidad de destino',
  '29 E1 SERVICIOS ADMINISTRATIVOS. CENTRO DE ATENCION DE REFUGIADOS. SEVILLA. SEVILLA.',
  '30 E1 SERVICIOS ADMINISTRATIVOS. DIRECCIÓN PROVINCIAL DEL INSTITUTO NACIONAL DE LA SEGURIDAD SOCIAL. GUIPUZCOA/ GIPUZKOA. SAN SEBASTIAN/ DONOSTI.',
  '31 E1 SERVICIOS ADMINISTRATIVOS. DIRECCIÓN PROVINCIAL DEL INSTITUTO NACIONAL DE LA SEGURIDAD SOCIAL. GUIPUZCOA/ GIPUZKOA. SAN SEBASTIAN/ DONOSTI.',
  '32 E1 SERVICIOS ADMINISTRATIVOS. DIRECCIÓN PROVINCIAL DEL INSTITUTO NACIONAL DE LA SEGURIDAD SOCIAL. HUESCA. HUESCA.',
].join('\n');

function minimalPdf(lines:string[]):Buffer{
  const step=Math.min(24,Math.floor(760/Math.max(1,lines.length-1)));
  let content='BT\n/F1 8 Tf\n30 810 Td\n';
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
const bases2022Pdf=minimalPdf(classicText.split('\n'));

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
  +accordion('23/09/2026 Corrección de errores bases de convocatoria',attachment(correctionUrl,'Corrección de errores'))
  +accordion('09/12/2026 Relación definitiva de admitidos y excluídos',attachment('https://www.inclusion.gob.es/documents/20121/10194807/admitidos.pdf/uuid','Relación Definitiva Admitidos'))
);
const detail2022=detailHtml(
  'Procesos selectivos de estabilización: Ministerio de Inclusión, Seguridad Social y Migraciones',
  '03/01/2023',
  'Proceso selectivo para ingreso, por el procedimiento excepcional de estabilización de empleo temporal de larga duración, como personal laboral fijo, mediante el sistema de concurso, en los grupos profesionales M3, M2, E2, E1, 1G, 2G, 3G y 4G.',
  accordion('03/01/2023 Bases de la convocatoria',attachment(bases2022Url,'Bases de la convocatoria'))
  +accordion('30/04/2025 Resolución por la que se adjudican plazas a los aspirantes que han superado el proceso selectivo',attachment('https://www.inclusion.gob.es/documents/20121/2019729/adjudicacion.pdf/uuid','Resolución de adjudicación'))
);
const detailNote=detailHtml('Nota informativa','28/09/2026','Formalización de contratos del proceso selectivo.',accordion('28/09/2026 Nota informativa',attachment('https://www.inclusion.gob.es/documents/20121/1/nota.pdf/uuid','Nota')));

test('INSS Euskadi destination rows are counted only when the center is INSS and the province is Basque',()=>{
  const posts=findInssEuskadiPosts(modernText);
  assert.equal(posts.length,7);
  assert.deepEqual(posts.map(post=>post.order),['36','37','42','43','233','236','377']);
  assert.deepEqual(posts.map(post=>post.province),['Bizkaia','Bizkaia','Gipuzkoa','Gipuzkoa','Araba / Álava','Bizkaia','Gipuzkoa']);
  assert.deepEqual(posts.map(post=>post.locality),['Bilbao','Bilbao','Donostia-San Sebastián','Donostia-San Sebastián','Vitoria-Gasteiz','Bilbao','Donostia-San Sebastián']);
  assert.ok(posts.every(post=>post.code?.startsWith('ISSM ')));
  assert.match(posts[0].specialty,/MEDICINA ESPECIALIZADA/);
  assert.equal(findInssEuskadiPosts(modernText.replace(/INSTITUTO NACIONAL DE LA\s+SEGURIDAD SOCIAL/g,'TESORERIA GENERAL DE LA SEGURIDAD SOCIAL')).length,0);
  assert.equal(findInssEuskadiPosts('Un texto menciona el Instituto Nacional de la Seguridad Social en Bizkaia sin fila de destino.').length,0);
  const classic=findInssEuskadiPosts(classicText);
  assert.equal(classic.length,2);
  assert.deepEqual(classic.map(post=>[post.order,post.group,post.province,post.locality]),[
    ['30','E1','Gipuzkoa','Donostia-San Sebastián'],
    ['31','E1','Gipuzkoa','Donostia-San Sebastián'],
  ]);
  assert.ok(classic.every(post=>post.code===null));
});

test('the official Acceso laborales listing and detail parser follow pagination and select bases not later notices',()=>{
  const listing=parseInclusionLaboralListing(listingHtml(3,35,listingItem(call2026Url,'09/07/2026','Procesos selectivos de personal laboral','OEP 2023-2024')));
  assert.equal(listing.items.length,1);
  assert.equal(listing.totalItems,35);
  assert.equal(listing.totalPages,3);
  assert.equal(listing.items[0].date,'2026-07-09');
  assert.equal(listing.items[0].url,call2026Url);
  assert.equal(inclusionListingPageUrl(listing,2),'https://www.inclusion.gob.es/accesos-laborales?p_p_id=test&_test_cur=2&_test_delta=12');
  assert.throws(()=>parseInclusionLaboralListing('<title>Otro portal</title>'),/no está reconocido/);
  const detail=parseInclusionLaboralDetail(detail2026,call2026Url);
  assert.equal(detail.title,'Procesos selectivos de personal laboral');
  assert.equal(detail.date,'2026-07-09');
  assert.deepEqual(detail.baseDocuments,[{title:'Bases convocatoria OEP 2023-2024',url:bases2026Url}]);
  const fallback=parseInclusionLaboralDetail(detailHtml('Procesos selectivos de personal laboral','24/07/2024','Resumen OEP 2021-2022',accordion('24/07/2024 Resolución convocatoria',attachment('https://www.inclusion.gob.es/documents/20121/5041957/BOE-A-2024-15274+BASES.pdf/uuid','BOE-A-2024-15274 BASES OEP 2021-2022.pdf'))), 'https://www.inclusion.gob.es/w/procesos-selectivos-de-personal-laboral-2');
  assert.deepEqual(fallback.baseDocuments.map(document=>document.url),['https://www.inclusion.gob.es/documents/20121/5041957/BOE-A-2024-15274+BASES.pdf/uuid']);
  assert.deepEqual(parseInclusionLaboralDetail(detailNote,noteUrl).baseDocuments,[]);
});

test('the call builder attributes only the explicit INSS Euskadi posts, keeps official documents and never invents deadlines or requirements',()=>{
  const detail=parseInclusionLaboralDetail(detail2026,call2026Url);
  const call=buildInclusionLaboralCall(detail,call2026Url,now,[{title:'Bases convocatoria OEP 2023-2024',url:bases2026Url,text:modernText,sha256:hash(bases2026Pdf)}]);
  assert.ok(call);
  assert.equal(call.id.startsWith('inclusion-laboral-'),true);
  assert.equal(call.title,'Procesos selectivos de personal laboral · OEP 2023-2024');
  assert.equal(call.organization,'Instituto Nacional de la Seguridad Social (INSS)');
  assert.equal(call.province,null);
  assert.equal(call.location,'Vitoria-Gasteiz / Bilbao / Donostia-San Sebastián');
  assert.equal(call.places,7);
  assert.equal(call.group,'M3, M2, M1, E2 y E1');
  assert.equal(call.deadline,null);
  assert.equal(call.status,'En curso');
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.topics,[]);
  assert.match(call.description,/únicamente las plazas con destino en el Instituto Nacional de la Seguridad Social/);
  assert.match(call.description,/1 en Vitoria-Gasteiz \(Araba \/ Álava\), 3 en Bilbao \(Bizkaia\) y 3 en Donostia-San Sebastián \(Gipuzkoa\)/);
  assert.match(call.description,/No atribuye a este organismo las plazas/);
  assert.match(call.requirements[1],/7 plaza\(s\) con destino en el Instituto Nacional de la Seguridad Social/);
  assert.deepEqual(call.documents,[{title:'Bases convocatoria OEP 2023-2024',url:bases2026Url,kind:'bases',checkedAt:now,sha256:hash(bases2026Pdf)}]);
  const classicDetail=parseInclusionLaboralDetail(detail2022,call2022Url);
  const classic=buildInclusionLaboralCall(classicDetail,call2022Url,now,[{title:'Bases de la convocatoria',url:bases2022Url,text:classicText,sha256:hash(bases2022Pdf)}]);
  assert.ok(classic);
  assert.equal(classic.province,'Gipuzkoa');
  assert.equal(classic.location,'Donostia-San Sebastián');
  assert.equal(classic.places,2);
  assert.equal(classic.status,'Cerrada');
  assert.equal(classic.group,'M3, M2, E2, E1, 1G, 2G, 3G y 4G');
  assert.equal(buildInclusionLaboralCall(detail,call2026Url,now,[{title:'Bases',url:bases2026Url,text:'sin filas de destino',sha256:hash(bases2026Pdf)}]),null);
  assert.equal(inclusionLaboralStatus('Relación provisional de admitidos y excluidos'),'En curso');
  assert.equal(inclusionLaboralStatus('Resolución por la que se adjudican plazas'),'Cerrada');
  assert.equal(inclusionLaboralStatus('Bases publicadas'),'Pendiente de confirmar');
});

test('the scraper follows listing pagination, reads official PDFs once and returns both verified INSS Euskadi calls',async()=>{
  const listing1=listingHtml(2,3,listingItem(call2026Url,'09/07/2026','Procesos selectivos de personal laboral','OEP 2023-2024')+listingItem(noteUrl,'28/09/2026','Nota informativa','Formalización de contratos'));
  const listing2=listingHtml(2,3,listingItem(call2022Url,'03/01/2023','Procesos selectivos de estabilización: Ministerio de Inclusión, Seguridad Social y Migraciones','Estabilización 2022'));
  const page2=inclusionListingPageUrl(parseInclusionLaboralListing(listing1),2);
  const pages=new Map<string,string>([[INCLUSION_LABORAL_LISTING,listing1],[page2,listing2],[call2026Url,detail2026],[call2022Url,detail2022],[noteUrl,detailNote]]);
  const pdfs=new Map<string,Buffer>([[bases2026Url,bases2026Pdf],[bases2022Url,bases2022Pdf]]);
  const requests:string[]=[];
  const client={
    text:async(url:string)=>{requests.push(url);const html=pages.get(url);if(!html)throw new Error(`Unexpected page ${url}`);return html;},
    get:async(url:string)=>{requests.push(url);const body=pdfs.get(url);if(!body)throw new Error(`Unexpected PDF ${url}`);return {body,type:'application/pdf'};},
  } as unknown as OfficialClient;
  const warnings:string[]=[];
  const calls=await scrapeInclusionLaboral(client,now,message=>warnings.push(message));
  assert.deepEqual(warnings,[]);
  assert.equal(calls.length,2);
  assert.deepEqual(calls.map(call=>call.places),[7,2]);
  assert.deepEqual(calls.map(call=>call.status),['En curso','Cerrada']);
  assert.deepEqual(new Set(requests.filter(url=>url.endsWith('.pdf')||url.includes('.pdf/'))),new Set([bases2026Url,bases2022Url]));
  assert.ok(requests.includes(page2));
  assert.ok(requests.includes(call2022Url));
  assert.equal(requests.filter(url=>url===bases2026Url).length,1);
  assert.equal(allowedUrl('https://www.inclusion.gob.es/accesos-laborales').hostname,'www.inclusion.gob.es');
  assert.throws(()=>allowedUrl('https://example.org/accesos-laborales'));
});

test('the scraper is registered and the INSS inventory records the verified labour listing and limits',()=>{
  assert.ok(recurringSourceIds.includes('inclusion-laboral'));
  const source=sources.find(item=>item.id==='inclusion-laboral');
  assert.equal(source?.url,INCLUSION_LABORAL_LISTING);
  assert.match(source?.coverage??'',/Acceso laboral/i);
  assert.match(source?.coverage??'',/Instituto Nacional de la Seguridad Social/);
  assert.match(source?.coverage??'',/Araba\/Álava, Bizkaia o Gipuzkoa/);
  const entries=JSON.parse(readFileSync('docs/inventory/institutions.json','utf8')) as Array<{
    id:string;status:string;sourceIds?:string[];officialEmploymentUrl?:string;
    employmentFollowup?:{
      checkedAt?:string;status?:string;listingUrl?:string;
      verifiedCalls?:Array<{pageUrl?:string;boeId?:string;basesUrl?:string;basesSha256?:string;destinationPostCount?:number;destinationPosts?:Array<{order?:number;group?:string;province?:string;locality?:string}>}>;
      scraper?:{id?:string;file?:string;registration?:string;tests?:string};
    };
  }>;
  const entry=entries.find(item=>item.id==='institution-inss');
  assert.equal(entry?.status,'connected-partial');
  assert.deepEqual(entry?.sourceIds,['inclusion-laboral']);
  assert.equal(entry?.officialEmploymentUrl,INCLUSION_LABORAL_LISTING);
  assert.equal(entry?.employmentFollowup?.checkedAt,'2026-12-30');
  assert.equal(entry?.employmentFollowup?.listingUrl,INCLUSION_LABORAL_LISTING);
  assert.equal(entry?.employmentFollowup?.verifiedCalls?.length,2);
  assert.equal(entry?.employmentFollowup?.verifiedCalls?.[0]?.boeId,'BOE-A-2026-14915');
  assert.equal(entry?.employmentFollowup?.verifiedCalls?.[0]?.destinationPostCount,7);
  assert.equal(entry?.employmentFollowup?.verifiedCalls?.[0]?.basesSha256,'26aa00feda46c0ae62ea4841525a8a9e35d7ec24276f8e582ff87dce2c2df31f');
  assert.deepEqual(entry?.employmentFollowup?.verifiedCalls?.[0]?.destinationPosts?.map(post=>post.order),[36,37,42,43,233,236,377]);
  assert.equal(entry?.employmentFollowup?.verifiedCalls?.[1]?.boeId,'BOE-A-2022-23848');
  assert.equal(entry?.employmentFollowup?.verifiedCalls?.[1]?.destinationPostCount,2);
  assert.equal(entry?.employmentFollowup?.scraper?.id,'inclusion-laboral');
  assert.equal(entry?.employmentFollowup?.scraper?.file,'scripts/scrapers/inclusion-laboral.ts');
  assert.equal(entry?.employmentFollowup?.scraper?.registration,'scripts/recurring-sources.ts');
  assert.equal(entry?.employmentFollowup?.scraper?.tests,'tests/inclusion-laboral.test.ts');
});
