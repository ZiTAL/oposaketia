import assert from 'node:assert/strict';
import {test} from 'node:test';
import {BASES,parseMurilloFrutoDining2025} from '../scripts/scrapers/murillo-fruto-dining-2025';

const html=`<article><h1>CONVOCATORIA DE EMPLEO TEMPORAL PARA DOS PUESTOS DE TRABAJO CON DESTINO AL COMEDOR ESCOLAR</h1><p>El Ayuntamiento de Murillo el Fruto anuncia la convocatoria</p><a href="${BASES.replace('https:','http:')}">Bases</a></article>`;
const bases='Promotor/a: AYUNTAMIENTO DE MURILLO EL FRUTO. Un puesto de Limpieza y servicio de comidas (Nivel E). Un puesto de Monitor/a escolar (Nivel D). Solicitudes hasta el 11 de septiembre de 2025. Graduado Escolar o equivalente. Graduado en ESO o equivalente. carné de conducir tipo B y vehículo propio.';
const digest='2863559981b05505cb2261dd83cc180b1c5bf71e804737c6941043a52dbcd9de';

test('Murillo el Fruto: the two signed posts keep distinct requirements',()=>{
  const calls=parseMurilloFrutoDining2025(html,bases,digest,'2026-12-02T00:00:00Z');
  assert.equal(calls.length,2);
  assert.deepEqual(calls.map(call=>call.places),[1,1]);
  assert.deepEqual(calls.map(call=>call.group),['E','D']);
  assert.equal(calls[0].requirements.some(value=>value.includes('conducir')),false);
  assert.equal(calls[1].requirements.some(value=>value.includes('conducir')),true);
  assert.deepEqual(calls.map(call=>call.deadline),['2025-09-11','2025-09-11']);
  assert.deepEqual(calls.map(call=>call.status),['Cerrada','Cerrada']);
  assert.deepEqual(calls.map(call=>call.topics),[[],[]]);
});

test('Murillo el Fruto: a missing official link or changed bases stops extraction',()=>{
  assert.throws(()=>parseMurilloFrutoDining2025(html.replace(BASES.replace('https:','http:'),'https://example.com/bases.pdf'),bases,digest,'2026-12-02T00:00:00Z'));
  assert.throws(()=>parseMurilloFrutoDining2025(html,bases,'0'.repeat(64),'2026-12-02T00:00:00Z'));
});
