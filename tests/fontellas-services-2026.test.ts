import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FONTELLAS_BASES,parseFontellasServices} from '../scripts/scrapers/fontellas-services-2026';

const page=`<h2>Convocatoria para la Contratación Temporal de un empleado de Servicios Múltiples para la Brigada Municipal</h2><a href="${FONTELLAS_BASES.replace('https:','http:')}">Descargar PDF</a>`;
const pdf=`RESOLUCION DE ALCALDIA 30/2026
Es objeto de la presente convocatoria la contratación temporal de un empleado de servicios múltiples, nivel E, en régimen laboral, al servicio del Ayuntamiento de Fontellas.
Estar al menos en posesión del título de certificado de escolaridad o equivalente.
No hallarse inhabilitado ni suspendido para el ejercicio de funciones públicas.
Las solicitudes deberán presentarse hasta el día miércoles 19/08/2026 (incluido).
Se valorarán los servicios prestados por cuenta ajena como trabajador de servicios múltiples.
Fontellas, a 17 de agosto de 2026`;

test('Fontellas retains the closed municipal call without equating a school certificate to ESO',()=>{
  const call=parseFontellasServices(page,pdf,'a'.repeat(64),'2026-11-30T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Fontellas');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2026-08-19');
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].sha256,'a'.repeat(64));
  assert.throws(()=>parseFontellasServices(page.replace('www.fontellas.es','other.example'),pdf,'a'.repeat(64),'2026-11-30T00:00:00Z'));
  assert.throws(()=>parseFontellasServices(page,pdf.replace('19/08/2026','20/08/2026'),'a'.repeat(64),'2026-11-30T00:00:00Z'));
});
