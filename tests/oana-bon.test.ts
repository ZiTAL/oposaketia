import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseOanaBonSummary,parseOanaBonArticle} from '../scripts/scrapers/oana-bon';

const name='Oficina de Buenas Prácticas y Anticorrupción de la Comunidad Foral de Navarra';
const url='https://bon.navarra.es/es/anuncio/-/texto/2026/167/2';
const title=`RESOLUCIÓN 58/2026, de la directora de la ${name} por la que se aprueba la convocatoria para la provisión temporal de dos plazas`;
test('discovers OANA calls from a numbered BON summary, excluding resolutions of closed processes',()=>{
 const html=`<div id="numero_boletin">BOLETÍN Nº 167 - 25 de agosto de 2026</div><a href="${url}">${title}</a><a href="https://bon.navarra.es/es/anuncio/-/texto/2026/223/1">Se declara desierta la convocatoria de ${name}</a>`;
 assert.deepEqual(parseOanaBonSummary(html,2026,167),[url]);
 assert.throws(()=>parseOanaBonSummary(html,2026,168));
});
test('requires the official article and its annexed bases before emitting a call',()=>{
 const html=`<p class="a-ambito">1. Comunidad Foral de Navarra</p><p class="a-seccion">1.2. Autoridades y Personal</p><p class="a-titulo">${title}</p><p class="foral-parrafo">${name}. Convocatoria.</p><p class="foral-parrafo">ANEXO I. BASES</p>`;
 const call=parseOanaBonArticle(html,url,'2026-12-22T00:00:00.000Z');
 assert.equal(call.documents[0].url,url);
 assert.equal(call.deadline,null);
 assert.throws(()=>parseOanaBonArticle(html.replace('ANEXO I. BASES','ANEXO I'),url,'2026-12-22T00:00:00.000Z'));
});
