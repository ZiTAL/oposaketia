import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';
import type {OfficialClient} from '../scripts/scrapers/http';
import {
 bopvCalendarUrl,
 parseBopvMonthCalendar,
 parseBopvSummary,
} from '../scripts/scrapers/bopv';
import {
 isAvcCallTitle,
 parseAvcBopvArticle,
 scrapeAvc,
} from '../scripts/scrapers/avc';
import type {BopvBulletin, BopvNoticeRef} from '../scripts/scrapers/bopv';

const articlePath='/web01-bopv/es/bopv2/datos/2025/10/2504342a.shtml';
const articleUrl='https://www.euskadi.eus'+articlePath;
const title='RESOLUCIÓN de 6 de octubre de 2025, de la presidenta de la Autoridad Vasca de la Competencia, por la que se anuncia la convocatoria pública para la provisión, por el sistema de libre designación, del puesto de trabajo de secretario/a general de la Autoridad Vasca de la Competencia.';
const bulletin:BopvBulletin={
 url:'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/2025/10/s25_0196.shtml',
 year:2025,month:10,number:196,publishedAt:'2025-10-15',
};
const ref:BopvNoticeRef={
 title,url:articleUrl,section:'AUTORIDADES Y PERSONAL',subsection:'Oposiciones y concursos',
 organism:'DEPARTAMENTO DE HACIENDA Y FINANZAS',bulletin,
};

function summaryHtml(extra=''){
 return `<h2 class="tituGeneral">Sumario n.º 196 , miércoles 15 de octubre de  2025</h2><div class="colCentral">
 <h4 class="BOPVSumarioSeccion">AUTORIDADES Y PERSONAL</h4>
 <h5 class="BOPVSumarioSubSeccion">Oposiciones y concursos</h5>
 <h5 class="BOPVSumarioOrganismo">DEPARTAMENTO DE HACIENDA Y FINANZAS</h5>
 <div class="txtBloque"><p><a href="2504342a.shtml">${title}</a></p></div>
 ${extra}
 <h4 class="BOPVSumarioSeccion">ANUNCIOS</h4>
 <div class="txtBloque"><p><a href="2504411a.shtml">RESOLUCIÓN de la Autoridad Vasca de la Competencia por la que se convoca una ayuda</a></p></div>
 </div>`;
}

function articleHtml(overrides:{title?:string;section?:string;date?:string;body?:string;pdf?:boolean}={}){
 return `<h2 class="tituGeneral">N.º <span>${overrides.date??'196'}</span>, miércoles 15 de octubre de  2025</h2>
 <h4 class="BOPVSeccion">${overrides.section??'AUTORIDADES Y PERSONAL'}</h4>
 <h4 class="BOPVSubseccion">Oposiciones y concursos</h4>
 <h5 class="BOPVOrganismo">DEPARTAMENTO DE HACIENDA Y FINANZAS</h5>
 <p class="BOPVTitulo">${overrides.title??title}</p>
 <p class="BOPVDetalle">${overrides.body??'La Autoridad Vasca de Competencia acuerda anunciar la provisión, por el sistema de libre designación, del puesto de trabajo de secretario/a general de este organismo autónomo.'}</p>
 <ul class="listaFormatos">${overrides.pdf===false?'':'<li class="formatoPdf"><a href="2504342a.pdf">PDF (147 KB)</a></li>'}</ul>`;
}

test('filtra convocatorias propias de la Autoridad Vasca de la Competencia y excluye becas, premios y resoluciones',()=>{
 assert.equal(isAvcCallTitle(title),true);
 assert.equal(isAvcCallTitle('RESOLUCIÓN de 9 de septiembre de 2026, de la presidenta de la Autoridad Vasca de la Competencia, por la que se regula y convoca una beca de formación.'),false);
 assert.equal(isAvcCallTitle('RESOLUCIÓN de 30 de junio de 2026, de la presidenta de la Autoridad Vasca de la Competencia, por la que se regula y convoca la I edición de los premios Lehia Sariak.'),false);
 assert.equal(isAvcCallTitle('RESOLUCIÓN de 11 de mayo de 2026, de la presidenta de la Autoridad Vasca de la Competencia, por la que se regulan y convocan subvenciones.'),false);
 assert.equal(isAvcCallTitle('RESOLUCIÓN de 11 de diciembre de 2025, de la presidenta de la Autoridad Vasca de la Competencia, por la que se resuelve la convocatoria pública de secretario/a general.'),false);
 assert.equal(isAvcCallTitle('RESOLUCIÓN de 28 de julio de 2026, del presidente de la Autoridad Vasca de Protección de Datos, por la que se aprueba la convocatoria de dos puestos de trabajo.'),false);
 assert.equal(isAvcCallTitle('RESOLUCIÓN de la Autoridad Vasca de la Competencia por la que se nombra personal funcionario.'),false);
});

test('lee el calendario mensual oficial del BOPV y empareja días con sumarios',()=>{
 const html=`<script>var diasHabilitados = ['20251201','20251202']; var enlaces = [['s25_0230.shtml'],['s25_0231.shtml','s25_0232.shtml']];</script>`;
 const bulletins=parseBopvMonthCalendar(html,2025,12);
 assert.equal(bulletins.length,3);
 assert.equal(bulletins[0].number,230);
 assert.equal(bulletins[2].number,232);
 assert.equal(bopvCalendarUrl(2025,10),'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/102025.shtml');
 assert.throws(()=>parseBopvMonthCalendar(`var diasHabilitados = ['20251101']; var enlaces = [['s25_0230.shtml']];`,2025,12));
});

test('extrae solo convocatorias de la AVC desde el sumario oficial',()=>{
 const extra=`<h4 class="BOPVSumarioSeccion">OTRAS DISPOSICIONES</h4><h5 class="BOPVSumarioSubSeccion"></h5><h5 class="BOPVSumarioOrganismo">DEPARTAMENTO DE HACIENDA Y FINANZAS</h5>
 <div class="txtBloque"><p><a href="2604010a.shtml">RESOLUCIÓN de 9 de septiembre de 2026, de la presidenta de la Autoridad Vasca de la Competencia, por la que se regula y convoca una beca de formación.</a></p></div>
 <h4 class="BOPVSumarioSeccion">AUTORIDADES Y PERSONAL</h4><h5 class="BOPVSumarioSubSeccion">Nombramientos, situaciones e incidencias</h5><h5 class="BOPVSumarioOrganismo">DEPARTAMENTO DE HACIENDA Y FINANZAS</h5>
 <div class="txtBloque"><p><a href="2505480a.shtml">RESOLUCIÓN de 11 de diciembre de 2025, de la presidenta de la Autoridad Vasca de la Competencia, por la que se resuelve la convocatoria pública para la provisión del puesto.</a></p></div>
 <h4 class="BOPVSumarioSeccion">AUTORIDADES Y PERSONAL</h4><h5 class="BOPVSumarioSubSeccion">Oposiciones y concursos</h5><h5 class="BOPVSumarioOrganismo">DEPARTAMENTO DE HACIENDA Y FINANZAS</h5>
 <div class="txtBloque"><p><a href="2603815a.shtml">RESOLUCIÓN de 28 de julio de 2026, del presidente de la Autoridad Vasca de Protección de Datos, por la que se aprueba la convocatoria de dos puestos de trabajo.</a></p></div>`;
 const notices=parseBopvSummary(summaryHtml(extra),bulletin,isAvcCallTitle);
 assert.equal(notices.length,1);
 assert.equal(notices[0].url,articleUrl);
 assert.equal(notices[0].organism,'DEPARTAMENTO DE HACIENDA Y FINANZAS');
 assert.throws(()=>parseBopvSummary(summaryHtml().replace('15 de octubre','16 de octubre'),bulletin,isAvcCallTitle));
});

test('valida la publicación oficial histórica de la AVC y enlaza su PDF sin inventar plazos',()=>{
 const call=parseAvcBopvArticle(articleHtml(),ref,'2026-12-29T00:00:00.000Z');
 assert.equal(call.sourceId,'avc');
 assert.equal(call.title,title);
 assert.equal(call.organization,'Autoridad Vasca de la Competencia');
 assert.equal(call.deadline,null);
 assert.equal(call.status,'Pendiente de confirmar');
 assert.equal(call.documents.length,2);
 assert.equal(call.documents[0].url,articleUrl);
 assert.equal(call.documents[1].url,articleUrl.replace('.shtml','.pdf'));
 assert.throws(()=>parseAvcBopvArticle(articleHtml({section:'ANUNCIOS'}),ref,'2026-12-29T00:00:00.000Z'));
 assert.throws(()=>parseAvcBopvArticle(articleHtml({title:'Otra convocatoria'}),ref,'2026-12-29T00:00:00.000Z'));
 assert.throws(()=>parseAvcBopvArticle(articleHtml({body:'Texto sin el organismo convocante.'}),ref,'2026-12-29T00:00:00.000Z'));
 assert.throws(()=>parseAvcBopvArticle(articleHtml({date:'197'}),ref,'2026-12-29T00:00:00.000Z'));
});

test('el scraper descubre una convocatoria de la AVC desde los calendarios y sumarios del BOPV',async()=>{
 const now='2025-10-20T00:00:00.000Z';
 const pages=new Map<string,string>();
 for(const {year,month} of [{year:2025,month:7},{year:2025,month:8},{year:2025,month:9},{year:2025,month:10}]){
  const html=year===2025&&month===10
   ?`<script>var diasHabilitados = ['20251015']; var enlaces = [['s25_0196.shtml']];</script>`
   :`<script>var diasHabilitados = []; var enlaces = [];</script>`;
  pages.set(bopvCalendarUrl(year,month),html);
 }
 pages.set(bulletin.url,summaryHtml());
 pages.set(articleUrl,articleHtml());
 const client={async text(url:string){const html=pages.get(url);if(html===undefined)throw new Error(`HTTP 404 en ${url}`);return html;}} as unknown as OfficialClient;
 const warnings:string[]=[];
 const calls=await scrapeAvc(client,now,message=>warnings.push(message));
 assert.deepEqual(warnings,[]);
 assert.equal(calls.length,1);
 assert.equal(calls[0].sourceId,'avc');
 assert.equal(calls[0].documents[0].url,articleUrl);
});

test('el scraper devuelve una lista vacía si el BOPV reciente no publica convocatorias de la AVC',async()=>{
 const now='2026-12-29T00:00:00.000Z';
 const pages=new Map<string,string>();
 for(const {year,month} of [{year:2026,month:9},{year:2026,month:10},{year:2026,month:11},{year:2026,month:12}]){
  pages.set(bopvCalendarUrl(year,month),`<script>var diasHabilitados = []; var enlaces = [];</script>`);
 }
 const client={async text(url:string){return pages.get(url)!;}} as unknown as OfficialClient;
 const calls=await scrapeAvc(client,now,()=>{});
 assert.deepEqual(calls,[]);
});

test('el scraper de la AVC está registrado en las fuentes recurrentes y en el inventario',()=>{
 assert.ok(recurringSourceIds.includes('avc'));
 const source=sources.find(item=>item.id==='avc');
 assert.equal(source?.url,'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/Ultimo.shtml');
 const entries=JSON.parse(readFileSync('docs/inventory/institutions.json','utf8')) as Array<{
  id:string;status:string;sourceIds?:string[];
  employmentFollowup?:{scraper?:{id?:string}};
 }>;
 const entry=entries.find(item=>item.id==='institution-autoridad-vasca-de-la-competencia');
 assert.equal(entry?.status,'connected-partial');
 assert.deepEqual(entry?.sourceIds,['avc']);
 assert.equal(entry?.employmentFollowup?.scraper?.id,'avc');
});
