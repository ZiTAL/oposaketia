import assert from 'node:assert/strict';
import {test} from 'node:test';
import {BASES,parseGallipienzoJointSecretary2025} from '../scripts/scrapers/gallipienzo-joint-secretary-2025';

const sha='00d3a0900fa437085f0df2b7cb285ddaeb1277748fc920fc98b142c80ac2e024';
const page=`<h2 class="entry-title">CONVOCATORIA PARA LA PROVISIÓN TEMPORAL, A TRAVÉS DE CONCURSO-OPOSICIÓN, DEL PUESTO DE SECRETARÍA/INTERVENCIÓN PARA LOS AYUNTAMIENTOS DE CÁSEDA Y GALLIPIENZO</h2><a href="${BASES.replace('https:','http:')}">Bases Convocatoria Secretaría</a>`;
const bases=`AGRUPACIÓN DE SERVICIOS ADMINISTRATIVOS DE AYUNTAMIENTOS DE CÁSEDA Y GALLIPIENZO.
provisión temporal mediante el sistema de concurso-oposición de la plaza de Secretaría/Intervención.
remuneración básica correspondiente al nivel A.
Grado en Derecho. Grado en Ciencias Políticas y de la Administración o Licenciatura en Sociología.
Las personas interesadas podrán presentar las instancias hasta las 14:00 horas del día 2 de mayo de 2025.
Prueba teórica-práctica: cuestionario de 40 preguntas teórico-prácticas.
Ley Foral 17/2020 de 16 de diciembre`;

test('records the closed call for the joint body, with its official bases',()=>{
  const call=parseGallipienzoJointSecretary2025(page,bases,sha,'2026-12-21T00:00:00Z');
  assert.match(call.organization,/Cáseda y Gallipienzo/);
  assert.equal(call.deadline,'2025-05-02');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.documents[0]?.sha256,sha);
});

test('rejects a changed or unlinked official document',()=>{
  assert.throws(()=>parseGallipienzoJointSecretary2025(page,bases,'0'.repeat(64),'2026-12-21T00:00:00Z'));
  assert.throws(()=>parseGallipienzoJointSecretary2025(page.replace(BASES.replace('https:','http:'),'/unrelated.pdf'),bases,sha,'2026-12-21T00:00:00Z'));
});
