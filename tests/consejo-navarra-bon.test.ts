import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseConsejoNavarraBonSummary,parseConsejoNavarraBonArticle} from '../scripts/scrapers/consejo-navarra-bon';

const url='https://bon.navarra.es/es/anuncio/-/texto/2026/167/2';
const title='ACUERDO del Consejo de Navarra, de 20 de agosto de 2026, por el que se aprueba la convocatoria para la provisión de una plaza de letrada/o';
test('discovers Consejo de Navarra calls from numbered BON summaries and excludes roster acts',()=>{
 const html=`<div><p id="numero_boletin">BOLETÍN Nº 167 - 25 de agosto de 2026</p><p class="b-ambito">1. Comunidad Foral de Navarra</p><p class="b-seccion">1.6. Consejo de Navarra</p><p><a href="${url}">${title}</a></p><p><a href="https://bon.navarra.es/es/anuncio/-/texto/2026/167/3">ACUERDO del Consejo de Navarra por el que se modifica la plantilla orgánica</a></p><p class="b-seccion">1.7. Otros</p><p><a href="https://bon.navarra.es/es/anuncio/-/texto/2026/167/4">Convocatoria de otro organismo</a></p></div>`;
 assert.deepEqual(parseConsejoNavarraBonSummary(html,2026,167),[url]);
 assert.throws(()=>parseConsejoNavarraBonSummary(html,2026,168));
});
test('requires the official Consejo de Navarra article and its bases before emitting a call',()=>{
 const article=(sections:{section?:string;title?:string;body?:string}={})=>`<h2>BOLETÍN Nº 167 - 25 de agosto de 2026</h2><p class="a-ambito">1. Comunidad Foral de Navarra</p><p class="a-seccion">${sections.section??'1.6. Consejo de Navarra'}</p><p class="a-titulo">${sections.title??title}</p><p class="foral-f-parrafo-c">${sections.body??'El Consejo de Navarra convoca la provisión de una plaza y aprueba las bases y el anexo I.'}</p>`;
 const call=parseConsejoNavarraBonArticle(article(),url,'2026-12-22T00:00:00.000Z');
 assert.equal(call.organization,'Consejo de Navarra');assert.equal(call.documents[0].url,url);assert.equal(call.deadline,null);assert.equal(call.status,'Pendiente de confirmar');
 assert.throws(()=>parseConsejoNavarraBonArticle(article({title:'ACUERDO del Consejo de Navarra por el que se modifica la plantilla orgánica'}),url,'2026-12-22T00:00:00.000Z'));
 assert.throws(()=>parseConsejoNavarraBonArticle(article({body:'El Consejo de Navarra convoca la provisión de una plaza sin reglas publicadas.'}),url,'2026-12-22T00:00:00.000Z'));
 assert.throws(()=>parseConsejoNavarraBonArticle(article().replace('BOLETÍN Nº 167','BOLETÍN Nº 168'),url,'2026-12-22T00:00:00.000Z'));
 assert.throws(()=>parseConsejoNavarraBonArticle(article({section:'1.7. Otros',title:'Convocatoria de otro organismo'}),url,'2026-12-22T00:00:00.000Z'));
});
