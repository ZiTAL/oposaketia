import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {
  MPTMD_PROCESSES_INDEX,
  findNavarraDelegationAssignments,
  parseMptmdNavarraCall,
  parseMptmdProcessDocuments,
  parseMptmdProcessLinks,
  scrapeMptmdNavarra,
} from '../scripts/scrapers/mptmd-navarra';
import type {OfficialClient} from '../scripts/scrapers/http';
import {hash} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-29T12:00:00.000Z';
const processUrl='https://mptmd.gob.es/portal/ministerio/procesos-selectivos/laboral-al-pi/laboral-al/oep-20232024';
const promotionUrl='https://mptmd.gob.es/portal/ministerio/procesos-selectivos/laboral-al-pi/laboral-pi/oep-20232024';
const otherUrl='https://mptmd.gob.es/portal/ministerio/procesos-selectivos/funcionarios-al-pi/ay_inv_opi01';
const basesUrl='https://mptmd.gob.es/content/dam/mpt/ministerio/procesos-selectivos/laboral-al-pi/laboral-al/oep-2023-2024/bases.pdf';
const summaryUrl='https://mptmd.gob.es/content/dam/mpt/ministerio/procesos-selectivos/laboral-al-pi/laboral-al/oep-2023-2024/resena.pdf';
const otherBasesUrl='https://mptmd.gob.es/content/dam/mpt/ministerio/procesos-selectivos/funcionarios-al-pi/ay_inv_opi_23_24/ayudantes.pdf';
const resultsUrl='https://mptmd.gob.es/content/dam/mpt/ministerio/procesos-selectivos/laboral-al-pi/laboral-al/oep-2023-2024/admitidos.pdf';

const basesText=[
  'GRUPOS PROFESIONALES M3, M2, M1, E2 Y E1',
  'DEL.GOB. EN LA','COMUNIDAD FORAL','DE NAVARRA -','S.GRAL.','MPT027 NAVARRA PAMPLONA/IRUNA',
  'DEL.GOB. EN LA','COMUNIDAD FORAL','DE NAVARRA -','S.GRAL.','MPT083 NAVARRA PAMPLONA/IRUNA',
  'DEL.GOB. EN LA','COMUNIDAD FORAL','DE NAVARRA -','S.GRAL.','MPT127 NAVARRA PAMPLONA/IRUNA',
  'DEL.GOB. EN LA','COMUNIDAD FORAL','DE NAVARRA -','S.GRAL.','MPT128 NAVARRA PAMPLONA/IRUNA',
  'DEL.GOB. EN LA','COMUNIDAD FORAL','DE NAVARRA -','S.GRAL.','MPT166 NAVARRA PAMPLONA/IRUNA',
  'DEL.GOB. EN MURCIA','- S.GRAL.','MPT026 MURCIA MURCIA',
  'DELEGACION DEL GOBIERNO EN NAVARRA','INFORMACION GENERAL SIN PUESTO',
].join('\n');

const summaryText='BOLETIN OFICIAL DEL ESTADO\nNum. 167 Viernes 10 de julio de 2026\ncve: BOE-A-2026-15059';
const otherText='GRUPOS PROFESIONALES A1\nDELEGACIONES Y SUBDELEGACIONES DE GOBIERNO SIN DEFINIR DESTINOS PENDIENTE';

function minimalPdf(lines:string[]):Buffer{
  let content='BT\n/F1 9 Tf\n40 810 Td\n';
  lines.forEach((line,index)=>{
    const escaped=line.replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');
    content+=`(${escaped}) Tj\n`;
    if(index<lines.length-1)content+='0 -24 Td\n';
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

const basesPdf=minimalPdf(basesText.split('\n'));
const summaryPdf=minimalPdf(summaryText.split('\n'));
const otherPdf=minimalPdf(otherText.split('\n'));

const processPage=`<!doctype html><html><body><h1>OEP 2023 2024 - Resolución de 6 de julio de 2026 (BOE de 10 de julio)</h1>
<a href="${basesUrl}">Resolución de 6 de jullo de 2026, de la Subsecretaría, por la que se convoca proceso selectivo</a>
<a href="${summaryUrl}">Reseña BOE (10 de jullo)</a>
<a href="${resultsUrl}">Relación provisional de personas admitidas</a>
<a href="https://example.org/bases.pdf">Bases externas</a>
<h2>Primer ejercicio y ejercicio único de la fase de oposición</h2></body></html>`;

const promotionPage=processPage.replace('OEP 2023 2024 - Resolución de 6 de julio de 2026 (BOE de 10 de julio)','OEP 2023 2024 - Resolución de 6 de julio de 2026 (promoción interna)');
const otherPage=`<!doctype html><html><body><h1>OEP 2023-2024-2025 Ayudantes de Investigación</h1>
<a href="${otherBasesUrl}">Resolución de 22 de diciembre de 2025, por la que se convoca proceso selectivo</a></body></html>`;
const indexPage=`<!doctype html><html><body><h1>Procesos selectivos</h1>
<a href="${processUrl}">OEP 2023 2024</a>
<a href="${promotionUrl}">OEP 2023 2024 Promoción interna</a>
<a href="${otherUrl}">Ayudantes de Investigación</a>
<a href="${basesUrl}">PDF de convocatoria</a>
<a href="https://example.org/portal/ministerio/procesos-selectivos/otro">Externo</a></body></html>`;

test('MPTMD process parsers follow only internal process pages and official convocatoria PDFs',()=>{
  assert.deepEqual(parseMptmdProcessLinks(indexPage).sort(),[processUrl,promotionUrl,otherUrl,MPTMD_PROCESSES_INDEX].filter(url=>url!==MPTMD_PROCESSES_INDEX).sort());
  const documents=parseMptmdProcessDocuments(processPage,processUrl);
  assert.deepEqual(documents.map(document=>[document.title,document.url]),[
    ['Resolución de 6 de jullo de 2026, de la Subsecretaría, por la que se convoca proceso selectivo',basesUrl],
    ['Reseña BOE (10 de jullo)',summaryUrl],
  ]);
});

test('MPTMD Navarra assignment detection counts only explicit delegation destination rows',()=>{
  assert.deepEqual(findNavarraDelegationAssignments(basesText),{
    count:5,
    codes:['MPT027','MPT083','MPT127','MPT128','MPT166'],
  });
  assert.deepEqual(findNavarraDelegationAssignments('DEL.GOB. EN MURCIA - S.GRAL.\nMPT026 MURCIA MURCIA'),{count:0,codes:[]});
  assert.deepEqual(findNavarraDelegationAssignments('DELEGACION DEL GOBIERNO EN NAVARRA\nINFORMACION GENERAL SIN PUESTO'),{count:0,codes:[]});
  assert.deepEqual(findNavarraDelegationAssignments('DEL.GOB. EN EL PAIS VASCO - S.GRAL.\nMPT084 ARABA/ALAVA VITORIA-GASTEIZ'),{count:0,codes:[]});
});

test('MPTMD Navarra call mapping preserves official title, five destination posts, documents and limits',()=>{
  const call=parseMptmdNavarraCall(processPage,processUrl,now,[
    {title:'Bases oficiales',url:basesUrl,text:basesText,sha256:hash(basesPdf)},
    {title:'Reseña BOE',url:summaryUrl,text:summaryText,sha256:hash(summaryPdf)},
  ]);
  assert.ok(call);
  assert.equal(call.sourceId,'mptmd-navarra');
  assert.equal(call.title,'OEP 2023 2024 - Resolución de 6 de julio de 2026 (BOE de 10 de julio)');
  assert.equal(call.organization,'Ministerio de Política Territorial y Memoria Democrática');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.province,'Navarra');
  assert.equal(call.location,'Pamplona/Iruña');
  assert.equal(call.places,5);
  assert.equal(call.group,'M3, M2, M1, E2 y E1');
  assert.equal(call.deadline,null);
  assert.equal(call.status,'En curso');
  assert.equal(call.acceptedQualifications.length,0);
  assert.match(call.educationText,/anexo correspondiente/i);
  assert.match(call.description,/MPT027, MPT083, MPT127, MPT128, MPT166/);
  assert.match(call.description,/no atribuye a la delegación las demás plazas/i);
  assert.deepEqual(call.documents.map(document=>[document.title,document.url,document.kind,document.sha256]),[
    ['Bases oficiales',basesUrl,'bases',hash(basesPdf)],
    ['Reseña BOE',summaryUrl,'bases',hash(summaryPdf)],
  ]);
  assert.equal(parseMptmdNavarraCall(processPage,processUrl,now,[
    {title:'Reseña BOE',url:summaryUrl,text:summaryText,sha256:hash(summaryPdf)},
  ]),null);
  const pending=parseMptmdNavarraCall('<h1>OEP histórica</h1>',processUrl,now,[
    {title:'Bases',url:basesUrl,text:basesText,sha256:hash(basesPdf)},
  ]);
  assert.equal(pending?.status,'Pendiente de confirmar');
});

test('MPTMD Navarra scraper follows the listing tree, verifies official PDFs and deduplicates shared bases',async()=>{
  const pages=new Map<string,string>([
    [MPTMD_PROCESSES_INDEX,indexPage],
    [processUrl,processPage],
    [promotionUrl,promotionPage],
    [otherUrl,otherPage],
  ]);
  const pdfs=new Map<string,Buffer>([
    [basesUrl,basesPdf],
    [summaryUrl,summaryPdf],
    [otherBasesUrl,otherPdf],
  ]);
  const textRequests:string[]=[],pdfRequests:string[]=[];
  const client={
    text:async (url:string)=>{
      textRequests.push(url);
      const html=pages.get(url);
      if(!html)throw new Error(`Unexpected page ${url}`);
      return html;
    },
    get:async (url:string)=>{
      pdfRequests.push(url);
      const body=pdfs.get(url);
      if(!body)throw new Error(`Unexpected PDF ${url}`);
      return {body,type:'application/pdf'};
    },
  } as unknown as OfficialClient;
  const warnings:string[]=[];
  const calls=await scrapeMptmdNavarra(client,now,message=>warnings.push(message));
  assert.deepEqual(warnings,[]);
  assert.equal(calls.length,1);
  assert.equal(calls[0].places,5);
  assert.equal(calls[0].status,'En curso');
  assert.equal(calls[0].id.startsWith('mptmd-navarra-'),true);
  assert.deepEqual(calls[0].documents.map(document=>document.url),[basesUrl,summaryUrl]);
  assert.ok(textRequests.includes(MPTMD_PROCESSES_INDEX));
  assert.ok(textRequests.includes(otherUrl));
  assert.deepEqual(new Set(pdfRequests),new Set([basesUrl,summaryUrl,otherBasesUrl]));
  assert.equal(pdfRequests.filter(url=>url===basesUrl).length,1);

  const badClient={
    text:async (url:string)=>pages.get(url)??'',
    get:async ()=> ({body:Buffer.from('<html>not a pdf</html>'),type:'text/html'}),
  } as unknown as OfficialClient;
  const badWarnings:string[]=[];
  await assert.rejects(()=>scrapeMptmdNavarra(badClient,now,message=>badWarnings.push(message)),/ningún PDF oficial/);
  assert.equal(badWarnings.length,3);
});

test('MPTMD Navarra scraper is registered as a recurring source and its inventory follow-up is recorded',()=>{
  assert.ok(recurringSourceIds.includes('mptmd-navarra'));
  const source=sources.find(item=>item.id==='mptmd-navarra');
  assert.equal(source?.url,MPTMD_PROCESSES_INDEX);
  assert.match(source?.coverage??'',/Delegación del Gobierno en la Comunidad Foral de Navarra/);
  assert.match(source?.coverage??'',/No calcula plazos relativos/);

  const entries=JSON.parse(readFileSync('docs/inventory/institutions.json','utf8')) as Array<{
    id:string;status:string;sourceIds?:string[];officialEmploymentUrl?:string;note?:string;
    employmentFollowup?:{
      checkedAt?:string;status?:string;
      listing?:{url?:string;sha256?:string;processPagesCrawled?:number};
      robots?:{sha256?:string};
      verifiedCall?:{
        pageSha256?:string;boeId?:string;boePublishedAt?:string;basesSha256?:string;
        boeSummarySha256?:string;totalCallPlaces?:number;destinationPostCount?:number;
        destinationPosts?:Array<{code?:string;order?:number;group?:string;specialty?:string}>;
        deadlineRule?:string;
      };
      scraper?:{id?:string;file?:string;registeredIn?:string;focusedTests?:string};
      note?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='institution-delegacion-del-gobierno-en-navarra');
  assert.equal(entry?.status,'connected-partial');
  assert.deepEqual(entry?.sourceIds,['mptmd-navarra']);
  assert.equal(entry?.officialEmploymentUrl,MPTMD_PROCESSES_INDEX);
  assert.match(entry?.note??'',/MPT027/);
  assert.match(entry?.note??'',/connected-partial|Estaldura partziala/);
  const review=entry?.employmentFollowup;
  assert.equal(review?.checkedAt,'2026-12-29');
  assert.equal(review?.status,'official-mptmd-processes-listing-connected-verified-navarra-delegation-posts');
  assert.equal(review?.listing?.url,MPTMD_PROCESSES_INDEX);
  assert.equal(review?.listing?.sha256,'53da19cd41367863b1f1d59e9f9cdf9e3ed76bffe3cd2d5ff359374e6271c884');
  assert.equal(review?.robots?.sha256,'aedb756458942550b2d2caa5b43b59f387f50f2d4c69fff511771a4d34d8d418');
  const verified=review?.verifiedCall;
  assert.equal(verified?.pageSha256,'ab49ee9428e7aedcc1c5c2b1263053b2c0f6d5b8cebb03c990552d8f6d937817');
  assert.equal(verified?.boeId,'BOE-A-2026-15059');
  assert.equal(verified?.boePublishedAt,'2026-07-10');
  assert.equal(verified?.basesSha256,'0cae475bb1ddba1358ba78fc6a41dd73066bdf495438cf3edd2f95b2a6e67609');
  assert.equal(verified?.boeSummarySha256,'0e200e7fab2d9d4a03eadcf029d64d13931465b847c9887384a8a8b72e48e18d');
  assert.equal(verified?.totalCallPlaces,261);
  assert.equal(verified?.destinationPostCount,5);
  assert.deepEqual(verified?.destinationPosts?.map(post=>[post.order,post.code,post.group]),[
    [27,'MPT027','M3'],
    [147,'MPT083','M1'],
    [191,'MPT127','E2'],
    [192,'MPT128','E2'],
    [230,'MPT166','E2'],
  ]);
  assert.match(verified?.deadlineRule??'',/20 días hábiles/);
  assert.equal(review?.scraper?.id,'mptmd-navarra');
  assert.equal(review?.scraper?.file,'scripts/scrapers/mptmd-navarra.ts');
  assert.equal(review?.scraper?.registeredIn,'scripts/recurring-sources.ts');
  assert.equal(review?.scraper?.focusedTests,'tests/mptmd-navarra.test.ts');
  assert.match(review?.note??'',/procesos-selectivos/);
});
