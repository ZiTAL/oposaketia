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
 isAukerakCallTitle,
 parseAukerakBopvArticle,
 parseBopvSummary,
 scrapeAukerak,
} from '../scripts/scrapers/aukerak';
import type {BopvBulletin, BopvNoticeRef} from '../scripts/scrapers/bopv';

const articlePath='/web01-bopv/es/bopv2/datos/2026/06/2602654a.shtml';
const articleUrl='https://www.euskadi.eus'+articlePath;
const title='RESOLUCIÓN de 3 de junio de 2026, de la directora de Aukerak, Agencia Vasca de Reinserción Social, por la que se anuncia la convocatoria pública para la provisión, por el sistema de libre designación, del puesto de trabajo «responsable de activación laboral», código 512492, dotación 1, en el Centro Penitenciario Araba.';
const bulletin:BopvBulletin={
 url:'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/2026/06/s26_0113.shtml',
 year:2026,month:6,number:113,publishedAt:'2026-06-17',
};
const ref:BopvNoticeRef={
 title,url:articleUrl,section:'AUTORIDADES Y PERSONAL',subsection:'Oposiciones y concursos',
 organism:'AUKERAK, AGENCIA VASCA DE REINSERCIÓN SOCIAL',bulletin,
};

function summaryHtml(extra=''){
 return `<h2 class="tituGeneral">Sumario n.º 113 , miércoles 17 de junio de  2026</h2><div class="colCentral">
 <h4 class="BOPVSumarioSeccion">AUTORIDADES Y PERSONAL</h4>
 <h5 class="BOPVSumarioSubSeccion">Oposiciones y concursos</h5>
 <h5 class="BOPVSumarioOrganismo">AUKERAK, AGENCIA VASCA DE REINSERCIÓN SOCIAL</h5>
 <div class="txtBloque"><p><a href="2602654a.shtml">${title}</a></p></div>
 ${extra}
 <h4 class="BOPVSumarioSeccion">ANUNCIOS</h4>
 <div class="txtBloque"><p><a href="2602660a.shtml">RESOLUCIÓN de Aukerak por la que se convoca una ayuda para mejorar las aukerak de empleo.</a></p></div>
 </div>`;
}

function articleHtml(overrides:{title?:string;section?:string;date?:string;body?:string;pdf?:boolean}={}){
 return `<h2 class="tituGeneral">N.º <span>${overrides.date??'113'}</span>, miércoles 17 de junio de  2026</h2>
 <h4 class="BOPVSeccion">${overrides.section??'AUTORIDADES Y PERSONAL'}</h4>
 <h4 class="BOPVSubseccion">Oposiciones y concursos</h4>
 <h5 class="BOPVOrganismo">AUKERAK, AGENCIA VASCA DE REINSERCIÓN SOCIAL</h5>
 <p class="BOPVTitulo">${overrides.title??title}</p>
 <p class="BOPVDetalle">${overrides.body??'Estando vacante el puesto de responsable de activación laboral en el Centro Penitenciario Araba de Aukerak, Agencia Vasca de Reinserción Social, se anuncia su provisión por el sistema de libre designación y se publican las bases.'}</p>
 <ul class="listaFormatos">${overrides.pdf===false?'':'<li class="formatoPdf"><a href="2602654a.pdf">PDF (150 KB)</a></li>'}</ul>`;
}

test('filtra convocatorias propias de Aukerak y excluye resoluciones, correcciones y usos genéricos',()=>{
 assert.equal(isAukerakCallTitle(title),true);
 assert.equal(isAukerakCallTitle('RESOLUCIÓN de 2 de diciembre de 2024, del Viceconsejero de Justicia, por la que se anuncia convocatoria pública para la provisión, por el sistema de libre designación, del puesto de trabajo «Responsable de activación laboral», código 512492, dotación 2, en Aukerak, Agencia Vasca de Reinserción Social-Centro Penitenciario Bizkaia.'),true);
 assert.equal(isAukerakCallTitle('RESOLUCIÓN de 30 de junio de 2026, de la directora de Aukerak, Gizarteratzearen Euskal Agentzia, por la que se anuncia la convocatoria pública para la provisión de un puesto de trabajo.'),true);
 assert.equal(isAukerakCallTitle('RESOLUCIÓN de 9 de septiembre de 2026, de la directora de Aukerak, Agencia Vasca de Reinserción Social, por la que se resuelve la convocatoria pública para la provisión del puesto.'),false);
 assert.equal(isAukerakCallTitle('RESOLUCIÓN de 20 de abril de 2026, de la directora de Aukerak, Agencia Vasca de Reinserción Social, por la que se nombra personal de libre designación.'),false);
 assert.equal(isAukerakCallTitle('CORRECCIÓN DE ERRORES de Resolución de 24 de octubre de 2025, de la directora de Aukerak, Agencia Vasca de Reinserción Social, por la que se anuncia la convocatoria pública para la provisión del puesto.'),false);
 assert.equal(isAukerakCallTitle('RESOLUCIÓN de Lanbide por la que se convoca una ayuda para mejorar las aukerak de empleo de los jóvenes.'),false);
 assert.equal(isAukerakCallTitle('RESOLUCIÓN de la directora de Aukerak, Agencia Vasca de Reinserción Social, por la que se convoca una beca de formación.'),false);
});

test('lee el calendario mensual oficial del BOPV y empareja días con sumarios',()=>{
 const html=`<script>var diasHabilitados = ['20260601','20260617']; var enlaces = [['s26_0105.shtml'],['s26_0113.shtml','s26_0114.shtml']];</script>`;
 const bulletins=parseBopvMonthCalendar(html,2026,6);
 assert.equal(bulletins.length,3);
 assert.equal(bulletins[0].number,105);
 assert.equal(bulletins[2].number,114);
 assert.equal(bopvCalendarUrl(2026,6),'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/062026.shtml');
 assert.throws(()=>parseBopvMonthCalendar(`var diasHabilitados = ['20260701']; var enlaces = [['s26_0113.shtml']];`,2026,6));
});

test('extrae solo convocatorias de Aukerak desde el sumario oficial y excluye resoluciones y ayudas',()=>{
 const extra=`<h4 class="BOPVSumarioSeccion">AUTORIDADES Y PERSONAL</h4><h5 class="BOPVSumarioSubSeccion">Nombramientos, situaciones e incidencias</h5><h5 class="BOPVSumarioOrganismo">AUKERAK, AGENCIA VASCA DE REINSERCIÓN SOCIAL</h5>
 <div class="txtBloque"><p><a href="2603950a.shtml">RESOLUCIÓN de 9 de septiembre de 2026, de la directora de Aukerak, Agencia Vasca de Reinserción Social, por la que se resuelve la convocatoria para la provisión, por el sistema de libre designación, del puesto de trabajo responsable de Activación Laboral.</a></p></div>
 <h4 class="BOPVSumarioSeccion">AUTORIDADES Y PERSONAL</h4><h5 class="BOPVSumarioSubSeccion">Oposiciones y concursos</h5><h5 class="BOPVSumarioOrganismo">AUKERAK, AGENCIA VASCA DE REINSERCIÓN SOCIAL</h5>
 <div class="txtBloque"><p><a href="2602661a.shtml">RESOLUCIÓN de 10 de junio de 2026, de la directora de Aukerak, Agencia Vasca de Reinserción Social, por la que se convoca una ayuda para proyectos de reinserción.</a></p></div>`;
 const notices=parseBopvSummary(summaryHtml(extra),bulletin);
 assert.equal(notices.length,1);
 assert.equal(notices[0].url,articleUrl);
 assert.equal(notices[0].organism,'AUKERAK, AGENCIA VASCA DE REINSERCIÓN SOCIAL');
 assert.throws(()=>parseBopvSummary(summaryHtml().replace('17 de junio','18 de junio'),bulletin));
});

test('valida la publicación oficial histórica de Aukerak y enlaza su PDF sin inventar plazos',()=>{
 const call=parseAukerakBopvArticle(articleHtml(),ref,'2026-12-29T00:00:00.000Z');
 assert.equal(call.sourceId,'aukerak');
 assert.equal(call.title,title);
 assert.equal(call.organization,'Aukerak, Agencia Vasca de Reinserción Social');
 assert.equal(call.deadline,null);
 assert.equal(call.status,'Pendiente de confirmar');
 assert.equal(call.documents.length,2);
 assert.equal(call.documents[0].url,articleUrl);
 assert.equal(call.documents[1].url,articleUrl.replace('.shtml','.pdf'));
 assert.throws(()=>parseAukerakBopvArticle(articleHtml({section:'ANUNCIOS'}),ref,'2026-12-29T00:00:00.000Z'));
 assert.throws(()=>parseAukerakBopvArticle(articleHtml({title:'Otra convocatoria'}),ref,'2026-12-29T00:00:00.000Z'));
 assert.throws(()=>parseAukerakBopvArticle(articleHtml({body:'Texto sin el organismo convocante.'}),ref,'2026-12-29T00:00:00.000Z'));
 assert.throws(()=>parseAukerakBopvArticle(articleHtml({date:'112'}),ref,'2026-12-29T00:00:00.000Z'));
});

test('el scraper descubre una convocatoria de Aukerak desde los calendarios y sumarios del BOPV',async()=>{
 const now='2026-06-20T00:00:00.000Z';
 const pages=new Map<string,string>();
 for(const {year,month} of [{year:2026,month:3},{year:2026,month:4},{year:2026,month:5},{year:2026,month:6}]){
  const html=year===2026&&month===6
   ?`<script>var diasHabilitados = ['20260617']; var enlaces = [['s26_0113.shtml']];</script>`
   :`<script>var diasHabilitados = []; var enlaces = [];</script>`;
  pages.set(bopvCalendarUrl(year,month),html);
 }
 pages.set(bulletin.url,summaryHtml());
 pages.set(articleUrl,articleHtml());
 const client={async text(url:string){const html=pages.get(url);if(html===undefined)throw new Error(`HTTP 404 en ${url}`);return html;}} as unknown as OfficialClient;
 const warnings:string[]=[];
 const calls=await scrapeAukerak(client,now,message=>warnings.push(message));
 assert.deepEqual(warnings,[]);
 assert.equal(calls.length,1);
 assert.equal(calls[0].sourceId,'aukerak');
 assert.equal(calls[0].documents[0].url,articleUrl);
});

test('el scraper devuelve una lista vacía si el BOPV reciente no publica convocatorias de Aukerak',async()=>{
 const now='2026-12-29T00:00:00.000Z';
 const pages=new Map<string,string>();
 for(const {year,month} of [{year:2026,month:9},{year:2026,month:10},{year:2026,month:11},{year:2026,month:12}]){
  pages.set(bopvCalendarUrl(year,month),`<script>var diasHabilitados = []; var enlaces = [];</script>`);
 }
 const client={async text(url:string){return pages.get(url)!;}} as unknown as OfficialClient;
 const calls=await scrapeAukerak(client,now,()=>{});
 assert.deepEqual(calls,[]);
});

test('el scraper de Aukerak está registrado en las fuentes recurrentes y en el inventario',()=>{
 assert.ok(recurringSourceIds.includes('aukerak'));
 const source=sources.find(item=>item.id==='aukerak');
 assert.equal(source?.url,'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/Ultimo.shtml');
 const entries=JSON.parse(readFileSync('docs/inventory/institutions.json','utf8')) as Array<{
  id:string;status:string;sourceIds?:string[];
  employmentFollowup?:{scraper?:{id?:string}};
 }>;
 const entry=entries.find(item=>item.id==='institution-aukerak');
 assert.equal(entry?.status,'connected-partial');
 assert.deepEqual(entry?.sourceIds,['aukerak']);
 assert.equal(entry?.employmentFollowup?.scraper?.id,'aukerak');
});
