import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';
import type {OfficialClient} from '../scripts/scrapers/http';
import {
 bopvCalendarUrl,
 parseBopvMonthCalendar,
} from '../scripts/scrapers/bopv';
import {
 isEustatCallTitle,
 parseBopvSummary,
 parseEustatBopvArticle,
 scrapeEustat,
} from '../scripts/scrapers/eustat';
import type {BopvBulletin, BopvNoticeRef} from '../scripts/scrapers/bopv';

const articlePath='/web01-bopv/es/bopv2/datos/2025/12/2505185a.shtml';
const articleUrl='https://www.euskadi.eus'+articlePath;
const title='RESOLUCIÓN de 18 de noviembre de 2025, de la directora de Eustat-Instituto Vasco de Estadística, por la que se anuncia la convocatoria pública para la provisión, por el sistema de libre designación, del puesto de trabajo subdirector/a de Producción y Análisis Estadístico (512036-2).';
const bulletin:BopvBulletin={
 url:'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/2025/12/s25_0235.shtml',
 year:2025,month:12,number:235,publishedAt:'2025-12-04',
};
const ref:BopvNoticeRef={
 title,url:articleUrl,section:'AUTORIDADES Y PERSONAL',subsection:'Oposiciones y concursos',
 organism:'DEPARTAMENTO DE ECONOMÍA, TRABAJO Y EMPLEO',bulletin,
};

function summaryHtml(extra=''){
 return `<h2 class="tituGeneral">Sumario n.º 235 , jueves 4 de diciembre de  2025</h2><div class="colCentral">
 <h4 class="BOPVSumarioSeccion">AUTORIDADES Y PERSONAL</h4>
 <h5 class="BOPVSumarioSubSeccion">Oposiciones y concursos</h5>
 <h5 class="BOPVSumarioOrganismo">DEPARTAMENTO DE ECONOMÍA, TRABAJO Y EMPLEO</h5>
 <div class="txtBloque"><p><a href="2505185a.shtml">${title}</a></p></div>
 ${extra}
 <h4 class="BOPVSumarioSeccion">ANUNCIOS</h4>
 <div class="txtBloque"><p><a href="2505428a.shtml">ANUNCIO por el que el Eustat-Instituto Vasco de Estadística comunica la existencia de resultados de operaciones estadísticas.</a></p></div>
 </div>`;
}

function articleHtml(overrides:{title?:string;section?:string;date?:string;body?:string;pdf?:boolean}={}){
 return `<h2 class="tituGeneral">N.º <span>${overrides.date??'235'}</span>, jueves 4 de diciembre de  2025</h2>
 <h4 class="BOPVSeccion">${overrides.section??'AUTORIDADES Y PERSONAL'}</h4>
 <h4 class="BOPVSubseccion">Oposiciones y concursos</h4>
 <h5 class="BOPVOrganismo">DEPARTAMENTO DE ECONOMÍA, TRABAJO Y EMPLEO</h5>
 <p class="BOPVTitulo">${overrides.title??title}</p>
 <p class="BOPVDetalle">${overrides.body??'Prevista la próxima jubilación de la titular, el Eustat-Instituto Vasco de Estadística acuerda anunciar la provisión por libre designación del puesto de trabajo que se relaciona en el anexo.'}</p>
 <ul class="listaFormatos">${overrides.pdf===false?'':'<li class="formatoPdf"><a href="2505185a.pdf">PDF (170 KB)</a></li>'}</ul>`;
}

test('filtra convocatorias propias de Eustat y excluye resultados, nombramientos, acuerdos y correcciones',()=>{
 assert.equal(isEustatCallTitle(title),true);
 assert.equal(isEustatCallTitle('RESOLUCIÓN de 29 de mayo de 2025, de la directora de Eustat-Instituto Vasco de Estadística, por la que se anuncia la convocatoria pública para la provisión, por el sistema de libre designación, del puesto de trabajo secretario/a de alto cargo de la Dirección General de Eustat-Instituto Vasco de Estadística.'),true);
 assert.equal(isEustatCallTitle('ANUNCIO por el que el Eustat-Instituto Vasco de Estadística comunica la existencia de resultados de operaciones estadísticas.'),false);
 assert.equal(isEustatCallTitle('RESOLUCIÓN de 10 de noviembre de 2025, de la directora de Eustat-Instituto Vasco de Estadística, por la que se nombra a Dña. Amaia Pedreño Marina para desempeñar el puesto de secretario/a de alto cargo.'),false);
 assert.equal(isEustatCallTitle('RESOLUCIÓN de 30 de junio de 2025, de la directora de Eustat-Instituto Vasco de Estadística, de corrección de errores de la Resolución de 29 de mayo de 2025, por la que se anuncia la convocatoria pública para la provisión, por el sistema de libre designación, del puesto de trabajo secretario/a de alto cargo de la Dirección General de Eustat-Instituto Vasco de Estadística.'),false);
 assert.equal(isEustatCallTitle('RESOLUCIÓN 114/2026, de 24 de noviembre, del director de la Secretaría del Gobierno y de Relaciones con el Parlamento, por la que se dispone la publicación del Acuerdo por el que se aprueba el Acuerdo de la Mesa Sectorial de personal laboral de la Administración General de la Comunidad Autónoma de Euskadi y sus organismos autónomos, de modificación parcial del Acuerdo regulador de llamamiento del personal declarado indefinido no fijo discontinuo que presta sus servicios en Eustat.'),false);
 assert.equal(isEustatCallTitle('RESOLUCIÓN de 17 de octubre de 2025, de la directora de Emakunde-Instituto Vasco de la Mujer, por la que se anuncia convocatoria pública para la provisión, por el sistema de libre designación, del puesto de trabajo de secretaria de alto cargo.'),false);
});

test('lee el calendario mensual oficial del BOPV y empareja días con sumarios',()=>{
 const html=`<script>var diasHabilitados = ['20251204','20251205']; var enlaces = [['s25_0235.shtml'],['s25_0236.shtml']];</script>`;
 const bulletins=parseBopvMonthCalendar(html,2025,12);
 assert.equal(bulletins.length,2);
 assert.deepEqual(bulletins[0],bulletin);
 assert.equal(bopvCalendarUrl(2025,12),'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/122025.shtml');
 assert.throws(()=>parseBopvMonthCalendar(`var diasHabilitados = ['20251004']; var enlaces = [['s25_0235.shtml']];`,2025,12));
});

test('extrae solo convocatorias de Eustat desde el sumario oficial y excluye anuncios estadísticos',()=>{
 const extra=`<h4 class="BOPVSumarioSeccion">AUTORIDADES Y PERSONAL</h4><h5 class="BOPVSumarioSubSeccion">Oposiciones y concursos</h5><h5 class="BOPVSumarioOrganismo">DEPARTAMENTO DE ECONOMÍA, TRABAJO Y EMPLEO</h5>
 <div class="txtBloque"><p><a href="2505117a.shtml">RESOLUCIÓN de 10 de noviembre de 2025, de la directora de Eustat-Instituto Vasco de Estadística, por la que se nombra a Dña. Amaia Pedreño Marina para desempeñar el puesto de secretario/a de alto cargo.</a></p></div>`;
 const notices=parseBopvSummary(summaryHtml(extra),bulletin);
 assert.equal(notices.length,1);
 assert.equal(notices[0].url,articleUrl);
 assert.equal(notices[0].organism,'DEPARTAMENTO DE ECONOMÍA, TRABAJO Y EMPLEO');
 assert.throws(()=>parseBopvSummary(summaryHtml().replace('4 de diciembre','5 de diciembre'),bulletin));
});

test('valida la publicación oficial de Eustat y enlaza su PDF sin inventar plazos',()=>{
 const call=parseEustatBopvArticle(articleHtml(),ref,'2026-12-30T00:00:00.000Z');
 assert.equal(call.sourceId,'eustat');
 assert.equal(call.title,title);
 assert.equal(call.organization,'Eustat-Instituto Vasco de Estadística');
 assert.equal(call.deadline,null);
 assert.equal(call.status,'Pendiente de confirmar');
 assert.equal(call.documents.length,2);
 assert.equal(call.documents[0].url,articleUrl);
 assert.equal(call.documents[1].url,articleUrl.replace('.shtml','.pdf'));
 assert.throws(()=>parseEustatBopvArticle(articleHtml({section:'ANUNCIOS'}),ref,'2026-12-30T00:00:00.000Z'));
 assert.throws(()=>parseEustatBopvArticle(articleHtml({title:'Otra convocatoria'}),ref,'2026-12-30T00:00:00.000Z'));
 assert.throws(()=>parseEustatBopvArticle(articleHtml({body:'Texto sin el organismo convocante.'}),ref,'2026-12-30T00:00:00.000Z'));
 assert.throws(()=>parseEustatBopvArticle(articleHtml({date:'236'}),ref,'2026-12-30T00:00:00.000Z'));
});

test('el scraper descubre una convocatoria de Eustat desde los calendarios y sumarios del BOPV',async()=>{
 const now='2025-12-20T00:00:00.000Z';
 const pages=new Map<string,string>();
 for(const {year,month} of [{year:2025,month:9},{year:2025,month:10},{year:2025,month:11},{year:2025,month:12}]){
  const html=year===2025&&month===12
   ?`<script>var diasHabilitados = ['20251204']; var enlaces = [['s25_0235.shtml']];</script>`
   :`<script>var diasHabilitados = []; var enlaces = [];</script>`;
  pages.set(bopvCalendarUrl(year,month),html);
 }
 pages.set(bulletin.url,summaryHtml());
 pages.set(articleUrl,articleHtml());
 const client={async text(url:string){const html=pages.get(url);if(html===undefined)throw new Error(`HTTP 404 en ${url}`);return html;}} as unknown as OfficialClient;
 const warnings:string[]=[];
 const calls=await scrapeEustat(client,now,message=>warnings.push(message));
 assert.deepEqual(warnings,[]);
 assert.equal(calls.length,1);
 assert.equal(calls[0].sourceId,'eustat');
 assert.equal(calls[0].documents[0].url,articleUrl);
});

test('el scraper devuelve una lista vacía si el BOPV reciente no publica convocatorias de Eustat',async()=>{
 const now='2026-12-30T00:00:00.000Z';
 const pages=new Map<string,string>();
 for(const {year,month} of [{year:2026,month:9},{year:2026,month:10},{year:2026,month:11},{year:2026,month:12}]){
  pages.set(bopvCalendarUrl(year,month),`<script>var diasHabilitados = []; var enlaces = [];</script>`);
 }
 const client={async text(url:string){return pages.get(url)!;}} as unknown as OfficialClient;
 const calls=await scrapeEustat(client,now,()=>{});
 assert.deepEqual(calls,[]);
});

test('el scraper de Eustat está registrado en las fuentes recurrentes y en el inventario',()=>{
 assert.ok(recurringSourceIds.includes('eustat'));
 const source=sources.find(item=>item.id==='eustat');
 assert.equal(source?.url,'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/Ultimo.shtml');
 const entries=JSON.parse(readFileSync('docs/inventory/institutions.json','utf8')) as Array<{
  id:string;status:string;sourceIds?:string[];
  employmentFollowup?:{scraper?:{id?:string}};
 }>;
 const entry=entries.find(item=>item.id==='institution-eustat');
 assert.equal(entry?.status,'connected-partial');
 assert.deepEqual(entry?.sourceIds,['eustat']);
 assert.equal(entry?.employmentFollowup?.scraper?.id,'eustat');
});
