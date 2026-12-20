import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,CORRECTION,parseLosArcosAdminPool2025} from '../scripts/scrapers/los-arcos-admin-pool-2025';

const page=`<h2 class="noticia_titulo">Convocatoria de Oficial Administrativo para el Ayuntamiento de Los Arcos</h2><a href="${BASES}">Bases</a><a href="${CORRECTION}">Corrección</a>`;
const bases=`oficial administrativo para el Ayuntamiento de Los Arcos relación de aspirantes
retribuciones serán las correspondientes al nivel C
título de bachiller, formación profesional de segundo grado equivalente
demandantes de empleo o mejora de empleo
hasta las 13:00 horas del día 31 de enero de 2025
TEMARIO Tema 1 Tema 14`;
const correction='Tema 10.- Ley 7/1985, 2 de abril, Reguladora de las Bases del Régimen Local. se ha añadido el texto “capítulo I”, cuando no debía figurar';
const baseHash='c74c7545854e5360f30d366043d8ca48b52af13a6352cc7937e6ff1c3f734699';
const correctionHash='1708f4438a9fc373ec55fd41e7bfc746eede56b3b2fd245794608ec4508a52a9';
const now='2026-12-20T00:00:00Z';

test('Los Arcos keeps the corrected syllabus and closed temporary list',()=>{
  const call=parseLosArcosAdminPool2025(page,bases,baseHash,correction,correctionHash,now);
  assert.equal(call.organization,'Ayuntamiento de Los Arcos');
  assert.equal(call.places,null);
  assert.equal(call.deadline,'2025-01-31');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.topics.length,14);
  assert.equal(call.topics[9],'Ley 7/1985, Reguladora de las Bases del Régimen Local.');
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,CORRECTION]);
});

test('Los Arcos rejects a changed document, correction or page link',()=>{
  assert.throws(()=>parseLosArcosAdminPool2025(page,bases,'0'.repeat(64),correction,correctionHash,now));
  assert.throws(()=>parseLosArcosAdminPool2025(page,bases,baseHash,correction,'0'.repeat(64),now));
  assert.throws(()=>parseLosArcosAdminPool2025(page.replace(CORRECTION,'https://example.com/other.pdf'),bases,baseHash,correction,correctionHash,now));
});
