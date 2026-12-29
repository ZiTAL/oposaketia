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
 isAvpdCallTitle,
 parseBopvSummary,
 parseAvpdBopvArticle,
 scrapeAvpd,
} from '../scripts/scrapers/avpd';
import type {BopvBulletin, BopvNoticeRef} from '../scripts/scrapers/bopv';

const articlePath='/web01-bopv/es/bopv2/datos/2027/01/2700010a.shtml';
const articleUrl='https://www.euskadi.eus'+articlePath;
const title='RESOLUCIÓN de 15 de enero de 2027, del presidente de la Autoridad Vasca de Protección de Datos, por la que se convoca proceso selectivo para el ingreso en la Escala Superior Facultativa Jurídica de la Autoridad Vasca de Protección de Datos.';
const bulletin:BopvBulletin={
 url:'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/2027/01/s27_0010.shtml',
 year:2027,month:1,number:10,publishedAt:'2027-01-18',
};
const ref:BopvNoticeRef={
 title,url:articleUrl,section:'AUTORIDADES Y PERSONAL',subsection:'Oposiciones y concursos',
 organism:'LEHENDAKARITZA',bulletin,
};

function summaryHtml(extra=''){
 return `<h2 class="tituGeneral">Sumario n.º 10 , lunes 18 de enero de  2027</h2><div class="colCentral">
 <h4 class="BOPVSumarioSeccion">AUTORIDADES Y PERSONAL</h4>
 <h5 class="BOPVSumarioSubSeccion">Oposiciones y concursos</h5>
 <h5 class="BOPVSumarioOrganismo">LEHENDAKARITZA</h5>
 <div class="txtBloque"><p><a href="2700010a.shtml">${title}</a></p></div>
 ${extra}
 <h4 class="BOPVSumarioSeccion">OTRAS DISPOSICIONES</h4>
 <div class="txtBloque"><p><a href="2700020a.shtml">RESOLUCIÓN de la Autoridad Vasca de Protección de Datos por la que se convoca la XII Edición de los Premios a la protección de datos de carácter personal.</a></p></div>
 </div>`;
}

function articleHtml(overrides:{title?:string;section?:string;date?:string;body?:string;pdf?:boolean}={}){
 return `<h2 class="tituGeneral">N.º <span>${overrides.date??'10'}</span>, lunes 18 de enero de  2027</h2>
 <h4 class="BOPVSeccion">${overrides.section??'AUTORIDADES Y PERSONAL'}</h4>
 <h4 class="BOPVSubseccion">Oposiciones y concursos</h4>
 <h5 class="BOPVOrganismo">LEHENDAKARITZA</h5>
 <p class="BOPVTitulo">${overrides.title??title}</p>
 <p class="BOPVDetalle">${overrides.body??'La Autoridad Vasca de Protección de Datos convoca proceso selectivo de acceso libre para el ingreso en la Escala Superior Facultativa Jurídica y aprueba las bases que regirán la convocatoria.'}</p>
 <ul class="listaFormatos">${overrides.pdf===false?'':'<li class="formatoPdf"><a href="2700010a.pdf">PDF (148 KB)</a></li>'}</ul>`;
}

test('filtra convocatorias propias de la AVPD y excluye premios, resoluciones y concursos internos',()=>{
 assert.equal(isAvpdCallTitle(title),true);
 assert.equal(isAvpdCallTitle('RESOLUCIÓN de 20 de enero de 2027, del presidente de la Agencia Vasca de Protección de Datos, por la que se convocan pruebas selectivas para cubrir dos plazas.'),true);
 assert.equal(isAvpdCallTitle('RESOLUCIÓN de 19 de octubre de 2026, del presidente de la Autoridad Vasca de Protección de Datos, por la que se convoca la XI Edición de los Premios a la protección de datos de carácter personal.'),false);
 assert.equal(isAvpdCallTitle('RESOLUCIÓN de 28 de julio de 2026, del presidente de la Autoridad Vasca de Protección de Datos, por la que se aprueba la convocatoria de provisión de dos puestos de trabajo de letrado/a instructor/a inspector/a de la Autoridad Vasca de Protección de Datos.'),false);
 assert.equal(isAvpdCallTitle('RESOLUCIÓN de 9 de octubre de 2025, del presidente de la Autoridad Vasca de Protección de Datos, por la que se aprueba la convocatoria y las bases del concurso específico para la provisión de un puesto de Auditor/a Informático/a Inspector/a de la Autoridad Vasca de Protección de Datos.'),false);
 assert.equal(isAvpdCallTitle('RESOLUCIÓN de 25 de marzo de 2025, del Presidente de la Autoridad Vasca de Protección de Datos, por la que se resuelve el concurso para la provisión de puestos de trabajo reservados a funcionarios de carrera.'),false);
 assert.equal(isAvpdCallTitle('RESOLUCIÓN de 19 de junio de 2025, del presidente de la Autoridad Vasca de Protección de Datos, por la que se aprueba la convocatoria y las bases del concurso específico para la provisión de un puesto de trabajo de la Escala Administrativa.'),false);
 assert.equal(isAvpdCallTitle('RESOLUCIÓN de 6 de octubre de 2025, de la presidenta de la Autoridad Vasca de la Competencia, por la que se anuncia la convocatoria pública para la provisión de un puesto de trabajo.'),false);
});

test('lee el calendario mensual oficial del BOPV y empareja días con sumarios',()=>{
 const html=`<script>var diasHabilitados = ['20270118','20270119']; var enlaces = [['s27_0010.shtml'],['s27_0011.shtml','s27_0012.shtml']];</script>`;
 const bulletins=parseBopvMonthCalendar(html,2027,1);
 assert.equal(bulletins.length,3);
 assert.deepEqual(bulletins[0],{
  url:'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/2027/01/s27_0010.shtml',
  year:2027,month:1,number:10,publishedAt:'2027-01-18',
 });
 assert.equal(bulletins[2].number,12);
 assert.equal(bopvCalendarUrl(2027,1),'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/012027.shtml');
 assert.throws(()=>parseBopvMonthCalendar(`var diasHabilitados = ['20270210']; var enlaces = [['s27_0010.shtml']];`,2027,1));
});

test('extrae solo convocatorias abiertas de la AVPD desde el sumario oficial',()=>{
 const extra=`<h4 class="BOPVSumarioSeccion">OTRAS DISPOSICIONES</h4><h5 class="BOPVSumarioSubSeccion"></h5><h5 class="BOPVSumarioOrganismo">LEHENDAKARITZA</h5>
 <div class="txtBloque"><p><a href="2604668a.shtml">RESOLUCIÓN de 19 de octubre de 2026, del presidente de la Autoridad Vasca de Protección de Datos, por la que se convoca la XI Edición de los Premios a la protección de datos de carácter personal.</a></p></div>
 <h4 class="BOPVSumarioSeccion">AUTORIDADES Y PERSONAL</h4><h5 class="BOPVSumarioSubSeccion">Oposiciones y concursos</h5><h5 class="BOPVSumarioOrganismo">LEHENDAKARITZA</h5>
 <div class="txtBloque"><p><a href="2603815a.shtml">RESOLUCIÓN de 28 de julio de 2026, del presidente de la Autoridad Vasca de Protección de Datos, por la que se aprueba la convocatoria de provisión de dos puestos de trabajo de letrado/a instructor/a inspector/a de la Autoridad Vasca de Protección de Datos.</a></p></div>`;
 const notices=parseBopvSummary(summaryHtml(extra),bulletin);
 assert.equal(notices.length,1);
 assert.equal(notices[0].url,articleUrl);
 assert.equal(notices[0].organism,'LEHENDAKARITZA');
 assert.throws(()=>parseBopvSummary(summaryHtml().replace('18 de enero','19 de enero'),bulletin));
});

test('valida la publicación oficial de la AVPD y enlaza su PDF sin inventar plazos',()=>{
 const call=parseAvpdBopvArticle(articleHtml(),ref,'2026-12-29T00:00:00.000Z');
 assert.equal(call.sourceId,'avpd');
 assert.equal(call.title,title);
 assert.equal(call.organization,'Autoridad Vasca de Protección de Datos');
 assert.equal(call.deadline,null);
 assert.equal(call.status,'Pendiente de confirmar');
 assert.equal(call.documents.length,2);
 assert.equal(call.documents[0].url,articleUrl);
 assert.equal(call.documents[1].url,articleUrl.replace('.shtml','.pdf'));
 assert.throws(()=>parseAvpdBopvArticle(articleHtml({section:'ANUNCIOS'}),ref,'2026-12-29T00:00:00.000Z'));
 assert.throws(()=>parseAvpdBopvArticle(articleHtml({title:'Otra convocatoria'}),ref,'2026-12-29T00:00:00.000Z'));
 assert.throws(()=>parseAvpdBopvArticle(articleHtml({body:'Texto sin el organismo convocante.'}),ref,'2026-12-29T00:00:00.000Z'));
 assert.throws(()=>parseAvpdBopvArticle(articleHtml({date:'11'}),ref,'2026-12-29T00:00:00.000Z'));
 const internalTitle='RESOLUCIÓN de 15 de enero de 2027, del presidente de la Autoridad Vasca de Protección de Datos, por la que se convoca concurso de méritos para la selección de personal.';
 const internalRef={...ref,title:internalTitle};
 assert.throws(()=>parseAvpdBopvArticle(articleHtml({title:internalTitle,body:'La Autoridad Vasca de Protección de Datos convoca un concurso de méritos reservado a personal funcionario de carrera.'}),internalRef,'2026-12-29T00:00:00.000Z'));
});

test('el scraper descubre una convocatoria de la AVPD desde los calendarios y sumarios del BOPV',async()=>{
 const now='2027-01-20T00:00:00.000Z';
 const pages=new Map<string,string>();
 for(const {year,month} of [{year:2026,month:10},{year:2026,month:11},{year:2026,month:12},{year:2027,month:1}]){
  const html=year===2027&&month===1
   ?`<script>var diasHabilitados = ['20270118']; var enlaces = [['s27_0010.shtml']];</script>`
   :`<script>var diasHabilitados = []; var enlaces = [];</script>`;
  pages.set(bopvCalendarUrl(year,month),html);
 }
 pages.set(bulletin.url,summaryHtml());
 pages.set(articleUrl,articleHtml());
 const client={async text(url:string){const html=pages.get(url);if(html===undefined)throw new Error(`HTTP 404 en ${url}`);return html;}} as unknown as OfficialClient;
 const warnings:string[]=[];
 const calls=await scrapeAvpd(client,now,message=>warnings.push(message));
 assert.deepEqual(warnings,[]);
 assert.equal(calls.length,1);
 assert.equal(calls[0].sourceId,'avpd');
 assert.equal(calls[0].documents[0].url,articleUrl);
});

test('el scraper devuelve una lista vacía si el BOPV reciente no publica convocatorias de la AVPD',async()=>{
 const now='2026-12-29T00:00:00.000Z';
 const pages=new Map<string,string>();
 for(const {year,month} of [{year:2026,month:9},{year:2026,month:10},{year:2026,month:11},{year:2026,month:12}]){
  pages.set(bopvCalendarUrl(year,month),`<script>var diasHabilitados = []; var enlaces = [];</script>`);
 }
 const client={async text(url:string){return pages.get(url)!;}} as unknown as OfficialClient;
 const calls=await scrapeAvpd(client,now,()=>{});
 assert.deepEqual(calls,[]);
});

test('el scraper de la AVPD está registrado en las fuentes recurrentes y en el inventario',()=>{
 assert.ok(recurringSourceIds.includes('avpd'));
 const source=sources.find(item=>item.id==='avpd');
 assert.equal(source?.url,'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/Ultimo.shtml');
 const entries=JSON.parse(readFileSync('docs/inventory/institutions.json','utf8')) as Array<{
  id:string;status:string;sourceIds?:string[];
  employmentFollowup?:{scraper?:{id?:string}};
 }>;
 const entry=entries.find(item=>item.id==='institution-agencia-vasca-de-proteccion-de-datos');
 assert.equal(entry?.status,'connected-partial');
 assert.deepEqual(entry?.sourceIds,['avpd']);
 assert.equal(entry?.employmentFollowup?.scraper?.id,'avpd');
});
