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
 isCyberzaintzaCallTitle,
 parseBopvSummary,
 parseCyberzaintzaBopvArticle,
 scrapeCyberzaintza,
} from '../scripts/scrapers/cyberzaintza';
import type {BopvBulletin, BopvNoticeRef} from '../scripts/scrapers/bopv';

const articlePath='/web01-bopv/es/bopv2/datos/2026/11/2605000a.shtml';
const articleUrl='https://www.euskadi.eus'+articlePath;
const title='RESOLUCIÓN de 30 de octubre de 2026, del director general de la Agencia Vasca de Ciberseguridad, por la que se convoca proceso selectivo para la provisión de un puesto de trabajo.';
const bulletin:BopvBulletin={
 url:'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/2026/11/s26_0215.shtml',
 year:2026,month:11,number:215,publishedAt:'2026-11-10',
};
const ref:BopvNoticeRef={
 title,url:articleUrl,section:'AUTORIDADES Y PERSONAL',subsection:'Oposiciones y concursos',
 organism:'AGENCIA VASCA DE CIBERSEGURIDAD',bulletin,
};

function summaryHtml(extra=''){
 return `<h2 class="tituGeneral">Sumario n.º 215 , martes 10 de noviembre de  2026</h2><div class="colCentral">
 <h4 class="BOPVSumarioSeccion">AUTORIDADES Y PERSONAL</h4>
 <h5 class="BOPVSumarioSubSeccion">Oposiciones y concursos</h5>
 <h5 class="BOPVSumarioOrganismo">AGENCIA VASCA DE CIBERSEGURIDAD</h5>
 <div class="txtBloque"><p><a href="2605000a.shtml">${title}</a></p></div>
 ${extra}
 <h4 class="BOPVSumarioSeccion">ANUNCIOS</h4>
 <div class="txtBloque"><p><a href="2605001a.shtml">ANUNCIO relativo a la aprobación de la Oferta de Empleo Público 2026.</a></p></div>
 </div>`;
}

function articleHtml(overrides:{title?:string;section?:string;date?:string;body?:string;pdf?:boolean}={}){
 return `<h2 class="tituGeneral">N.º <span>${overrides.date??'215'}</span>, martes 10 de noviembre de  2026</h2>
 <h4 class="BOPVSeccion">${overrides.section??'AUTORIDADES Y PERSONAL'}</h4>
 <h4 class="BOPVSubseccion">Oposiciones y concursos</h4>
 <h5 class="BOPVOrganismo">AGENCIA VASCA DE CIBERSEGURIDAD</h5>
 <p class="BOPVTitulo">${overrides.title??title}</p>
 <p class="BOPVDetalle">${overrides.body??'El director general de la Agencia Vasca de Ciberseguridad convoca el proceso selectivo y publica las bases oficiales.'}</p>
 <ul class="listaFormatos">${overrides.pdf===false?'':'<li class="formatoPdf"><a href="2605000a.pdf">PDF (150 KB)</a></li>'}</ul>`;
}

test('filtra convocatorias propias de Cyberzaintza y excluye OPE, plantillas, estatutos, subvenciones y otras entidades',()=>{
 assert.equal(isCyberzaintzaCallTitle(title,'AGENCIA VASCA DE CIBERSEGURIDAD'),true);
 assert.equal(isCyberzaintzaCallTitle('RESOLUCIÓN de 12 de enero de 2027, del director general de la Agencia Vasca de Ciberseguridad, por la que se aprueban las bases y se convoca oposición para el acceso a plazas de personal laboral.','AGENCIA VASCA DE CIBERSEGURIDAD'),true);
 assert.equal(isCyberzaintzaCallTitle('ANUNCIO relativo a la convocatoria para la provisión de un puesto de trabajo.','AGENCIA VASCA DE CIBERSEGURIDAD'),true);
 assert.equal(isCyberzaintzaCallTitle('ANUNCIO relativo a la aprobación de la Oferta de Empleo Público 2026.','AGENCIA VASCA DE CIBERSEGURIDAD'),false);
 assert.equal(isCyberzaintzaCallTitle('RESOLUCIÓN de 3 de agosto de 2026, del director general de la Agencia Vasca de Ciberseguridad, por la que se ordena la publicación de la modificación de la relación de puestos de trabajo.','AGENCIA VASCA DE CIBERSEGURIDAD'),false);
 assert.equal(isCyberzaintzaCallTitle('RESOLUCIÓN de 3 de diciembre de 2025, del director general de la Agencia Vasca de Ciberseguridad, por la que se ordena la publicación en el Boletín Oficial del País Vasco la relación de puestos de trabajo reservados a personal funcionario de carrera y a personal laboral de la Agencia Vasca de Ciberseguridad.','AGENCIA VASCA DE CIBERSEGURIDAD'),false);
 assert.equal(isCyberzaintzaCallTitle('DECRETO 15/2026, de 17 de febrero, de modificación del Decreto por el que se aprueban los Estatutos de la Agencia Vasca de Ciberseguridad.','AGENCIA VASCA DE CIBERSEGURIDAD'),false);
 assert.equal(isCyberzaintzaCallTitle('RESOLUCIÓN de 24 de marzo de 2025, del Director General de SPRI-Agencia Vasca de Desarrollo Empresarial, por la que se convoca el Programa de Ayudas «Competencias Digitales Profesionales en Ciberseguridad».','SPRI'),false);
 assert.equal(isCyberzaintzaCallTitle('RESOLUCIÓN de 15 de enero de 2027, del director general de la Agencia Vasca de Ciberseguridad, por la que se nombra personal de libre designación.','AGENCIA VASCA DE CIBERSEGURIDAD'),false);
 assert.equal(isCyberzaintzaCallTitle('RESOLUCIÓN de 15 de enero de 2027, de la directora de otra entidad, por la que se convoca proceso selectivo para la provisión de un puesto de trabajo.','OTRA ENTIDAD'),false);
});

test('lee el calendario mensual oficial del BOPV y empareja días con sumarios',()=>{
 const html=`<script>var diasHabilitados = ['20261110','20261111']; var enlaces = [['s26_0215.shtml'],['s26_0216.shtml','s26_0217.shtml']];</script>`;
 const bulletins=parseBopvMonthCalendar(html,2026,11);
 assert.equal(bulletins.length,3);
 assert.deepEqual(bulletins[0],bulletin);
 assert.equal(bulletins[2].number,217);
 assert.equal(bopvCalendarUrl(2026,11),'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/112026.shtml');
 assert.throws(()=>parseBopvMonthCalendar(`var diasHabilitados = ['20261010']; var enlaces = [['s26_0215.shtml']];`,2026,11));
});

test('extrae solo convocatorias de Cyberzaintza desde el sumario oficial y excluye OPE y otros anuncios',()=>{
 const extra=`<h4 class="BOPVSumarioSeccion">AUTORIDADES Y PERSONAL</h4><h5 class="BOPVSumarioSubSeccion">Disposiciones generales</h5><h5 class="BOPVSumarioOrganismo">AGENCIA VASCA DE CIBERSEGURIDAD</h5>
 <div class="txtBloque"><p><a href="2603999a.shtml">DECRETO 15/2026, de 17 de febrero, de modificación del Decreto por el que se aprueban los Estatutos de la Agencia Vasca de Ciberseguridad.</a></p></div>
 <h4 class="BOPVSumarioSeccion">AUTORIDADES Y PERSONAL</h4><h5 class="BOPVSumarioSubSeccion">Oposiciones y concursos</h5><h5 class="BOPVSumarioOrganismo">AGENCIA VASCA DE CIBERSEGURIDAD</h5>
 <div class="txtBloque"><p><a href="2603886a.shtml">ANUNCIO relativo a la aprobación de la Oferta de Empleo Público 2026.</a></p></div>
 <h4 class="BOPVSumarioSeccion">AUTORIDADES Y PERSONAL</h4><h5 class="BOPVSumarioSubSeccion">Oposiciones y concursos</h5><h5 class="BOPVSumarioOrganismo">AGENCIA VASCA DE CIBERSEGURIDAD</h5>
 <div class="txtBloque"><p><a href="2605002a.shtml">ANUNCIO relativo a la convocatoria para la provisión de un puesto de trabajo.</a></p></div>`;
 const notices=parseBopvSummary(summaryHtml(extra),bulletin);
 assert.equal(notices.length,2);
 assert.equal(notices[0].url,articleUrl);
 assert.equal(notices[0].organism,'AGENCIA VASCA DE CIBERSEGURIDAD');
 assert.equal(notices[1].url,'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/2026/11/2605002a.shtml');
 assert.throws(()=>parseBopvSummary(summaryHtml().replace('10 de noviembre','11 de noviembre'),bulletin));
});

test('valida la publicación oficial de Cyberzaintza y enlaza su PDF sin inventar plazos',()=>{
 const call=parseCyberzaintzaBopvArticle(articleHtml(),ref,'2026-12-30T00:00:00.000Z');
 assert.equal(call.sourceId,'cyberzaintza');
 assert.equal(call.title,title);
 assert.equal(call.organization,'Cyberzaintza - Agencia Vasca de Ciberseguridad');
 assert.equal(call.deadline,null);
 assert.equal(call.status,'Pendiente de confirmar');
 assert.equal(call.documents.length,2);
 assert.equal(call.documents[0].url,articleUrl);
 assert.equal(call.documents[1].url,articleUrl.replace('.shtml','.pdf'));
 assert.throws(()=>parseCyberzaintzaBopvArticle(articleHtml({section:'ANUNCIOS'}),ref,'2026-12-30T00:00:00.000Z'));
 assert.throws(()=>parseCyberzaintzaBopvArticle(articleHtml({title:'Otra convocatoria'}),ref,'2026-12-30T00:00:00.000Z'));
 assert.throws(()=>parseCyberzaintzaBopvArticle(articleHtml({body:'Texto sin el organismo convocante.'}),ref,'2026-12-30T00:00:00.000Z'));
 assert.throws(()=>parseCyberzaintzaBopvArticle(articleHtml({date:'216'}),ref,'2026-12-30T00:00:00.000Z'));
});

test('el scraper descubre una convocatoria de Cyberzaintza desde los calendarios y sumarios del BOPV',async()=>{
 const now='2026-11-15T00:00:00.000Z';
 const pages=new Map<string,string>();
 for(const {year,month} of [{year:2026,month:8},{year:2026,month:9},{year:2026,month:10},{year:2026,month:11}]){
  const html=year===2026&&month===11
   ?`<script>var diasHabilitados = ['20261110']; var enlaces = [['s26_0215.shtml']];</script>`
   :`<script>var diasHabilitados = []; var enlaces = [];</script>`;
  pages.set(bopvCalendarUrl(year,month),html);
 }
 pages.set(bulletin.url,summaryHtml());
 pages.set(articleUrl,articleHtml());
 const client={async text(url:string){const html=pages.get(url);if(html===undefined)throw new Error(`HTTP 404 en ${url}`);return html;}} as unknown as OfficialClient;
 const warnings:string[]=[];
 const calls=await scrapeCyberzaintza(client,now,message=>warnings.push(message));
 assert.deepEqual(warnings,[]);
 assert.equal(calls.length,1);
 assert.equal(calls[0].sourceId,'cyberzaintza');
 assert.equal(calls[0].documents[0].url,articleUrl);
});

test('el scraper devuelve una lista vacía si el BOPV reciente solo publica OPE o ningún anuncio de Cyberzaintza',async()=>{
 const now='2026-12-29T00:00:00.000Z';
 const pages=new Map<string,string>();
 for(const {year,month} of [{year:2026,month:9},{year:2026,month:10},{year:2026,month:11},{year:2026,month:12}]){
  pages.set(bopvCalendarUrl(year,month),`<script>var diasHabilitados = []; var enlaces = [];</script>`);
 }
 const client={async text(url:string){return pages.get(url)!;}} as unknown as OfficialClient;
 const calls=await scrapeCyberzaintza(client,now,()=>{});
 assert.deepEqual(calls,[]);
});

test('el scraper de Cyberzaintza está registrado en las fuentes recurrentes y en el inventario',()=>{
 assert.ok(recurringSourceIds.includes('cyberzaintza'));
 const source=sources.find(item=>item.id==='cyberzaintza');
 assert.equal(source?.url,'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/Ultimo.shtml');
 const entries=JSON.parse(readFileSync('docs/inventory/institutions.json','utf8')) as Array<{
  id:string;status:string;sourceIds?:string[];
  employmentFollowup?:{scraper?:{id?:string}};
 }>;
 const entry=entries.find(item=>item.id==='institution-cyberzaintza');
 assert.equal(entry?.status,'connected-partial');
 assert.ok(entry?.sourceIds?.includes('cyberzaintza'));
 assert.ok(entry?.sourceIds?.includes('euskadi'));
 assert.equal(entry?.employmentFollowup?.scraper?.id,'cyberzaintza');
});
