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
 isEmakundeCallTitle,
 parseBopvSummary,
 parseEmakundeBopvArticle,
 scrapeEmakunde,
} from '../scripts/scrapers/emakunde';
import type {BopvBulletin, BopvNoticeRef} from '../scripts/scrapers/bopv';

const articlePath='/web01-bopv/es/bopv2/datos/2025/11/2504758a.shtml';
const articleUrl='https://www.euskadi.eus'+articlePath;
const title='RESOLUCIÓN de 17 de octubre de 2025, de la directora de Emakunde-Instituto Vasco de la Mujer, por la que se anuncia la convocatoria pública para la provisión, por el sistema de libre designación, del puesto de trabajo de secretaria de alto cargo de la Dirección de Emakunde-Instituto Vasco de la Mujer.';
const bulletin:BopvBulletin={
 url:'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/2025/11/s25_0216.shtml',
 year:2025,month:11,number:216,publishedAt:'2025-11-10',
};
const ref:BopvNoticeRef={
 title,url:articleUrl,section:'AUTORIDADES Y PERSONAL',subsection:'Oposiciones y concursos',
 organism:'LEHENDAKARITZA',bulletin,
};

function summaryHtml(extra=''){
 return `<h2 class="tituGeneral">Sumario n.º 216 , lunes 10 de noviembre de  2025</h2><div class="colCentral">
 <h4 class="BOPVSumarioSeccion">AUTORIDADES Y PERSONAL</h4>
 <h5 class="BOPVSumarioSubSeccion">Oposiciones y concursos</h5>
 <h5 class="BOPVSumarioOrganismo">LEHENDAKARITZA</h5>
 <div class="txtBloque"><p><a href="2504758a.shtml">${title}</a></p></div>
 ${extra}
 <h4 class="BOPVSumarioSeccion">OTRAS DISPOSICIONES</h4>
 <div class="txtBloque"><p><a href="2504900a.shtml">RESOLUCIÓN de la directora de Emakunde-Instituto Vasco de la Mujer por la que se regulan las bases y se convoca la concesión de subvenciones.</a></p></div>
 </div>`;
}

function articleHtml(overrides:{title?:string;section?:string;date?:string;body?:string;pdf?:boolean}={}){
 return `<h2 class="tituGeneral">N.º <span>${overrides.date??'216'}</span>, lunes 10 de noviembre de  2025</h2>
 <h4 class="BOPVSeccion">${overrides.section??'AUTORIDADES Y PERSONAL'}</h4>
 <h4 class="BOPVSubseccion">Oposiciones y concursos</h4>
 <h5 class="BOPVOrganismo">LEHENDAKARITZA</h5>
 <p class="BOPVTitulo">${overrides.title??title}</p>
 <p class="BOPVDetalle">${overrides.body??'Estando vacante el puesto de secretaria de alto cargo, la Dirección de Emakunde-Instituto Vasco de la Mujer acuerda anunciar la provisión por libre designación y publicar las bases.'}</p>
 <ul class="listaFormatos">${overrides.pdf===false?'':'<li class="formatoPdf"><a href="2504758a.pdf">PDF (148 KB)</a></li>'}</ul>`;
}

test('filtra convocatorias propias de Emakunde y excluye premios, becas, ayudas y resoluciones',()=>{
 assert.equal(isEmakundeCallTitle(title),true);
 assert.equal(isEmakundeCallTitle('RESOLUCIÓN de 30 de diciembre de 2025, de la directora de Emakunde-Instituto Vasco de la Mujer, por la que se declara desierta la convocatoria para la provisión, por el sistema de libre designación, de un puesto de trabajo vacante en Emakunde-Instituto Vasco de la Mujer.'),false);
 assert.equal(isEmakundeCallTitle('RESOLUCIÓN de 9 de septiembre de 2026, de la directora de Emakunde-Instituto Vasco de la Mujer, por la que se aprueban las bases y se convoca el Premio Emakunde a la Igualdad para el año 2026.'),false);
 assert.equal(isEmakundeCallTitle('RESOLUCIÓN de 7 de octubre de 2026, de la directora de Emakunde-Instituto Vasco de la Mujer, por la que se aprueban las bases y se convoca la provisión de tres becas de trabajos de investigación en materia de igualdad de mujeres y hombres, para el año 2026.'),false);
 assert.equal(isEmakundeCallTitle('RESOLUCIÓN de 18 de noviembre de 2026, de la directora de Emakunde-Instituto Vasco de la Mujer, por la que se regulan las bases y se convoca la concesión de subvenciones a organizaciones, asociaciones y fundaciones.'),false);
 assert.equal(isEmakundeCallTitle('RESOLUCIÓN de 9 de septiembre de 2026, de la directora de Emakunde-Instituto Vasco de la Mujer, por la que se convocan ayudas al alumnado para la realización del Diploma de Experto en Intervención en Violencia Sexual.'),false);
 assert.equal(isEmakundeCallTitle('RESOLUCIÓN de 8 de julio de 2025, de la directora de Emakunde-Instituto Vasco de la Mujer, por la que se dispone el cese de Dña. Itziar Bengoa Iturritxa como secretaria de alto cargo.'),false);
 assert.equal(isEmakundeCallTitle('RESOLUCIÓN de 28 de enero de 2026, de la directora de Kontsumobide-Instituto Vasco de Consumo, por la que se anuncia convocatoria pública para la provisión, por el sistema de libre designación, del puesto de trabajo secretaria/o de alto cargo.'),false);
});

test('lee el calendario mensual oficial del BOPV y empareja días con sumarios',()=>{
 const html=`<script>var diasHabilitados = ['20251110','20251111']; var enlaces = [['s25_0216.shtml'],['s25_0217.shtml','s25_0218.shtml']];</script>`;
 const bulletins=parseBopvMonthCalendar(html,2025,11);
 assert.equal(bulletins.length,3);
 assert.deepEqual(bulletins[0],{
  url:'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/2025/11/s25_0216.shtml',
  year:2025,month:11,number:216,publishedAt:'2025-11-10',
 });
 assert.equal(bulletins[2].number,218);
 assert.equal(bopvCalendarUrl(2025,8),'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/082025.shtml');
 assert.throws(()=>parseBopvMonthCalendar(`var diasHabilitados = ['20251010']; var enlaces = [['s25_0216.shtml']];`,2025,11));
});

test('extrae solo convocatorias de Emakunde desde el sumario oficial y excluye subvenciones y resoluciones',()=>{
 const extra=`<h4 class="BOPVSumarioSeccion">AUTORIDADES Y PERSONAL</h4><h5 class="BOPVSumarioSubSeccion">Oposiciones y concursos</h5><h5 class="BOPVSumarioOrganismo">LEHENDAKARITZA</h5>
 <div class="txtBloque"><p><a href="2600417a.shtml">RESOLUCIÓN de 30 de diciembre de 2025, de la directora de Emakunde-Instituto Vasco de la Mujer, por la que se declara desierta la convocatoria para la provisión, por el sistema de libre designación, de un puesto de trabajo vacante en Emakunde-Instituto Vasco de la Mujer.</a></p></div>`;
 const notices=parseBopvSummary(summaryHtml(extra),bulletin);
 assert.equal(notices.length,1);
 assert.equal(notices[0].url,articleUrl);
 assert.equal(notices[0].organism,'LEHENDAKARITZA');
 assert.throws(()=>parseBopvSummary(summaryHtml().replace('10 de noviembre','11 de noviembre'),bulletin));
});

test('valida la publicación oficial de Emakunde y enlaza su PDF sin inventar plazos',()=>{
 const call=parseEmakundeBopvArticle(articleHtml(),ref,'2026-12-29T00:00:00.000Z');
 assert.equal(call.sourceId,'emakunde');
 assert.equal(call.title,title);
 assert.equal(call.organization,'Emakunde-Instituto Vasco de la Mujer');
 assert.equal(call.deadline,null);
 assert.equal(call.status,'Pendiente de confirmar');
 assert.equal(call.documents.length,2);
 assert.equal(call.documents[0].url,articleUrl);
 assert.equal(call.documents[1].url,articleUrl.replace('.shtml','.pdf'));
 assert.throws(()=>parseEmakundeBopvArticle(articleHtml({section:'ANUNCIOS'}),ref,'2026-12-29T00:00:00.000Z'));
 assert.throws(()=>parseEmakundeBopvArticle(articleHtml({title:'Otra convocatoria'}),ref,'2026-12-29T00:00:00.000Z'));
 assert.throws(()=>parseEmakundeBopvArticle(articleHtml({body:'Texto sin el organismo convocante.'}),ref,'2026-12-29T00:00:00.000Z'));
 assert.throws(()=>parseEmakundeBopvArticle(articleHtml({date:'217'}),ref,'2026-12-29T00:00:00.000Z'));
});

test('el scraper descubre una convocatoria de Emakunde desde los calendarios y sumarios del BOPV',async()=>{
 const now='2025-11-15T00:00:00.000Z';
 const pages=new Map<string,string>();
 for(const {year,month} of [{year:2025,month:8},{year:2025,month:9},{year:2025,month:10},{year:2025,month:11}]){
  const html=year===2025&&month===11
   ?`<script>var diasHabilitados = ['20251110']; var enlaces = [['s25_0216.shtml']];</script>`
   :`<script>var diasHabilitados = []; var enlaces = [];</script>`;
  pages.set(bopvCalendarUrl(year,month),html);
 }
 pages.set(bulletin.url,summaryHtml());
 pages.set(articleUrl,articleHtml());
 const client={async text(url:string){const html=pages.get(url);if(html===undefined)throw new Error(`HTTP 404 en ${url}`);return html;}} as unknown as OfficialClient;
 const warnings:string[]=[];
 const calls=await scrapeEmakunde(client,now,message=>warnings.push(message));
 assert.deepEqual(warnings,[]);
 assert.equal(calls.length,1);
 assert.equal(calls[0].sourceId,'emakunde');
 assert.equal(calls[0].documents[0].url,articleUrl);
});

test('el scraper devuelve una lista vacía si el BOPV reciente no publica convocatorias de Emakunde',async()=>{
 const now='2026-12-29T00:00:00.000Z';
 const pages=new Map<string,string>();
 for(const {year,month} of [{year:2026,month:9},{year:2026,month:10},{year:2026,month:11},{year:2026,month:12}]){
  pages.set(bopvCalendarUrl(year,month),`<script>var diasHabilitados = []; var enlaces = [];</script>`);
 }
 const client={async text(url:string){return pages.get(url)!;}} as unknown as OfficialClient;
 const calls=await scrapeEmakunde(client,now,()=>{});
 assert.deepEqual(calls,[]);
});

test('el scraper de Emakunde está registrado en las fuentes recurrentes y en el inventario',()=>{
 assert.ok(recurringSourceIds.includes('emakunde'));
 const source=sources.find(item=>item.id==='emakunde');
 assert.equal(source?.url,'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/Ultimo.shtml');
 const entries=JSON.parse(readFileSync('docs/inventory/institutions.json','utf8')) as Array<{
  id:string;status:string;sourceIds?:string[];
  employmentFollowup?:{scraper?:{id?:string}};
 }>;
 const entry=entries.find(item=>item.id==='institution-emakunde');
 assert.equal(entry?.status,'connected-partial');
 assert.deepEqual(entry?.sourceIds,['emakunde']);
 assert.equal(entry?.employmentFollowup?.scraper?.id,'emakunde');
});
