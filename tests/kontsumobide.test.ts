import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';
import type {OfficialClient} from '../scripts/scrapers/http';
import {
 bopvCalendarUrl,
 parseBopvMonthCalendar,
 parseBopvSummary,
 parseKontsumobideBopvArticle,
 scrapeKontsumobide,
 type BopvBulletin,
 type BopvNoticeRef,
} from '../scripts/scrapers/kontsumobide';

const articlePath='/web01-bopv/es/bopv2/datos/2026/02/2600622a.shtml';
const articleUrl='https://www.euskadi.eus'+articlePath;
const title='RESOLUCIÓN de 28 de enero de 2026, de la directora de Kontsumobide-Instituto Vasco de Consumo, por la que se anuncia convocatoria pública para la provisión, por el sistema de libre designación, del puesto de trabajo secretaria/o de alto cargo.';
const bulletin:BopvBulletin={
 url:'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/2026/02/s26_0028.shtml',
 year:2026,month:2,number:28,publishedAt:'2026-02-11',
};
const ref:BopvNoticeRef={
 title,url:articleUrl,section:'AUTORIDADES Y PERSONAL',subsection:'Oposiciones y concursos',
 organism:'DEPARTAMENTO DE TURISMO, COMERCIO Y CONSUMO',bulletin,
};

function summaryHtml(extra=''){
 return `<h2 class="tituGeneral">Sumario n.º 28 , miércoles 11 de febrero de 2026</h2><div class="colCentral">
 <h4 class="BOPVSumarioSeccion">AUTORIDADES Y PERSONAL</h4>
 <h5 class="BOPVSumarioSubSeccion">Oposiciones y concursos</h5>
 <h5 class="BOPVSumarioOrganismo">DEPARTAMENTO DE TURISMO, COMERCIO Y CONSUMO</h5>
 <div class="txtBloque"><p><a href="2600622a.shtml">${title}</a></p></div>
 ${extra}
 <h4 class="BOPVSumarioSeccion">ANUNCIOS</h4>
 <div class="txtBloque"><p><a href="2600629a.shtml">RESOLUCIÓN de Kontsumobide por la que se convoca una ayuda</a></p></div>
 </div>`;
}

function articleHtml(overrides:{title?:string;section?:string;date?:string;body?:string;pdf?:boolean}={}){
 return `<h2 class="tituGeneral">N.º <span>${overrides.date??'28'}</span>, miércoles 11 de febrero de  2026</h2>
 <h4 class="BOPVSeccion">${overrides.section??'AUTORIDADES Y PERSONAL'}</h4>
 <h4 class="BOPVSubseccion">Oposiciones y concursos</h4>
 <h5 class="BOPVOrganismo">DEPARTAMENTO DE TURISMO, COMERCIO Y CONSUMO</h5>
 <p class="BOPVTitulo">${overrides.title??title}</p>
 <p class="BOPVDetalle">${overrides.body??'Estando vacante el puesto de secretaria/o de alto cargo de Kontsumobide-Instituto Vasco de Consumo se anuncia su provisión y se publican las bases.'}</p>
 <ul class="listaFormatos">${overrides.pdf===false?'':'<li class="formatoPdf"><a href="2600622a.pdf">PDF (148 KB)</a></li>'}</ul>`;
}

test('lee el calendario mensual oficial del BOPV y empareja días con sumarios',()=>{
 const html=`<script>var diasHabilitados = ['20261201','20261202']; var enlaces = [['s26_0230.shtml'],['s26_0231.shtml','s26_0232.shtml']];</script>`;
 const bulletins=parseBopvMonthCalendar(html,2026,12);
 assert.equal(bulletins.length,3);
 assert.deepEqual(bulletins[0],{
  url:'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/2026/12/s26_0230.shtml',
  year:2026,month:12,number:230,publishedAt:'2026-12-01',
 });
 assert.equal(bulletins[2].number,232);
 assert.equal(bopvCalendarUrl(2026,9),'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/092026.shtml');
 assert.throws(()=>parseBopvMonthCalendar(`var diasHabilitados = ['20261101']; var enlaces = [['s26_0230.shtml']];`,2026,12));
});

test('extrae solo convocatorias de Kontsumobide desde el sumario oficial y excluye resoluciones y ayudas',()=>{
 const extra=`<h4 class="BOPVSumarioSeccion"></h4><h5 class="BOPVSumarioSubSeccion"></h5><h5 class="BOPVSumarioOrganismo"></h5>
 <div class="txtBloque"><p><a href="2600623a.shtml">RESOLUCIÓN de 23 de marzo de 2026, de la directora de Kontsumobide-Instituto Vasco de Consumo, por la que se resuelve la convocatoria pública para la provisión del puesto.</a></p></div>`;
 const notices=parseBopvSummary(summaryHtml(extra),bulletin);
 assert.equal(notices.length,1);
 assert.equal(notices[0].url,articleUrl);
 assert.equal(notices[0].organism,'DEPARTAMENTO DE TURISMO, COMERCIO Y CONSUMO');
 assert.throws(()=>parseBopvSummary(summaryHtml().replace('11 de febrero','12 de febrero'),bulletin));
});

test('valida la publicación oficial de Kontsumobide y enlaza su PDF sin inventar plazos',()=>{
 const call=parseKontsumobideBopvArticle(articleHtml(),ref,'2026-12-29T00:00:00.000Z');
 assert.equal(call.sourceId,'kontsumobide');
 assert.equal(call.title,title);
 assert.equal(call.organization,'Kontsumobide-Instituto Vasco de Consumo');
 assert.equal(call.deadline,null);
 assert.equal(call.status,'Pendiente de confirmar');
 assert.equal(call.documents.length,2);
 assert.equal(call.documents[0].url,articleUrl);
 assert.equal(call.documents[1].url,articleUrl.replace('.shtml','.pdf'));
 assert.throws(()=>parseKontsumobideBopvArticle(articleHtml({section:'ANUNCIOS'}),ref,'2026-12-29T00:00:00.000Z'));
 assert.throws(()=>parseKontsumobideBopvArticle(articleHtml({title:'Otra convocatoria'}),ref,'2026-12-29T00:00:00.000Z'));
 assert.throws(()=>parseKontsumobideBopvArticle(articleHtml({body:'Texto sin el organismo convocante.'}),ref,'2026-12-29T00:00:00.000Z'));
 assert.throws(()=>parseKontsumobideBopvArticle(articleHtml({date:'27'}),ref,'2026-12-29T00:00:00.000Z'));
});

test('el scraper descubre una convocatoria desde los calendarios y sumarios del BOPV',async()=>{
 const now='2026-02-15T00:00:00.000Z';
 const pages=new Map<string,string>();
 for(const {year,month} of [{year:2025,month:11},{year:2025,month:12},{year:2026,month:1},{year:2026,month:2}]){
  const html=year===2026&&month===2
   ?`<script>var diasHabilitados = ['20260211']; var enlaces = [['s26_0028.shtml']];</script>`
   :`<script>var diasHabilitados = []; var enlaces = [];</script>`;
  pages.set(bopvCalendarUrl(year,month),html);
 }
 pages.set(bulletin.url,summaryHtml());
 pages.set(articleUrl,articleHtml());
 const client={async text(url:string){const html=pages.get(url);if(html===undefined)throw new Error(`HTTP 404 en ${url}`);return html;}} as unknown as OfficialClient;
 const warnings:string[]=[];
 const calls=await scrapeKontsumobide(client,now,message=>warnings.push(message));
 assert.deepEqual(warnings,[]);
 assert.equal(calls.length,1);
 assert.equal(calls[0].sourceId,'kontsumobide');
 assert.equal(calls[0].documents[0].url,articleUrl);
});

test('el scraper devuelve una lista vacía si el BOPV reciente no publica convocatorias de Kontsumobide',async()=>{
 const now='2026-02-15T00:00:00.000Z';
 const pages=new Map<string,string>();
 for(const {year,month} of [{year:2025,month:11},{year:2025,month:12},{year:2026,month:1},{year:2026,month:2}]){
  pages.set(bopvCalendarUrl(year,month),`<script>var diasHabilitados = []; var enlaces = [];</script>`);
 }
 const client={async text(url:string){return pages.get(url)!;}} as unknown as OfficialClient;
 const calls=await scrapeKontsumobide(client,now,()=>{});
 assert.deepEqual(calls,[]);
});

test('el scraper está registrado en las fuentes recurrentes',()=>{
 assert.ok(recurringSourceIds.includes('kontsumobide'));
 const source=sources.find(item=>item.id==='kontsumobide');
 assert.equal(source?.url,'https://www.euskadi.eus/web01-bopv/es/bopv2/datos/Ultimo.shtml');
});
