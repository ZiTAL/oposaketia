import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FALCES_NOTICE,parseFalcesPorters} from '../scripts/scrapers/falces-porters-2026';

const page=`<h1>Plazas eventuales de portero/a para las piscinas municipales de Falces</h1><p>Inscríbete antes del lunes 18 de mayo.</p><a href="${FALCES_NOTICE}">Ver oferta completa</a>`;
const pdf=`EL AYUNTAMIENTO DE FALCES CONVOCA Fecha Firma: 12/05/2026
3 PLAZAS EVENTUALES DE PORTERO/A PARA LAS PISCINAS MUNICIPALES DE DE FALCES
Estar desempleado e inscrito en el SNE con la ocupación de peón en el momento de la contratación.
No haber sido contratado durante tres o más meses por una entidad local de la Comunidad Foral de Navarra en 2024, 2025 ni 2026 al amparo de una convocatoria análoga.
Tener el domicilio en Falces. Estudios mínimos: Graduado Escolar.
No hallarse inhabilitado ni suspendido para el ejercicio de las funciones públicas.
Duración estimada del contrato: Del 08/06/2026 al 13/09/2026
Exámen: Se realizará un examen teórico-práctico sobre las siguientes materias: matemáticas, ortografía, informática (Windows, correo electrónico, Office, Internet, hardware, …).
En el caso de no estar inscrito como desempleado en la ocupación de Portero/taquillero, enviar un email hasta el lunes 18/05/2026 (inclusive).`;

test('Falces retains the verified closed call and rejects changed official evidence',()=>{
  const call=parseFalcesPorters(page,pdf,'a'.repeat(64),'2026-11-30T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Falces');
  assert.equal(call.places,3);
  assert.equal(call.deadline,'2026-05-18');
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.equal(call.topics.length,3);
  assert.equal(call.documents[0].sha256,'a'.repeat(64));
  assert.throws(()=>parseFalcesPorters(page,pdf.replace('2026 (inclusive)','2027 (inclusive)'),'a'.repeat(64),'2026-11-30T00:00:00Z'));
  assert.throws(()=>parseFalcesPorters(page.replace(FALCES_NOTICE,'https://www.falces.org/otro.pdf'),pdf,'a'.repeat(64),'2026-11-30T00:00:00Z'));
});
