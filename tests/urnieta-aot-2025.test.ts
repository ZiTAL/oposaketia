import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,PAGE,parseUrnietaAot2025} from '../scripts/scrapers/urnieta-aot-2025';

const html=`<body><table><tr><td>Expediente</td><td>2024IOPE0001</td></tr><tr><td>Convocatoria</td><td>Administrazio orokorreko teknikaria (AOT)</td></tr><tr><td>Información</td><td>Urnietako Udala</td></tr><tr><td>Bases generales</td><td><a href="${BASES}">Boletín Oficial de Gipuzkoa</a></td></tr><tr><td>Periodo de inscripción</td><td>16/05/2025 - 12/06/2025</td></tr></table></body>`;
const bases='AYUNTAMIENTO DE URNIETA una plaza de Técnico/a Grupo de clasificación: A, subgrupo A1. Perfil Lingüístico: C2 Licenciatura en Derecho, en Ciencias Políticas, Económicas o Empresariales, Intendente Mercantil o Actuario o Grado equivalente plazo de 20 días hábiles TEMARIO GENERAL TEMARIO ESPECÍFICO';
const digest='045484cfd3c403edebe457bbdf9edd36ccc5f9d7c31584737fc6477c8dacc706';
const now='2026-12-17T12:00:00Z';

test('Urnieta imports only its verified AOT call and closed seat deadline',()=>{
  const call=parseUrnietaAot2025(html,bases,digest,now);
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.organization,'Ayuntamiento de Urnieta');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2025-06-12');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.documents[0]?.sha256,digest);
});

test('Urnieta rejects changed identity, deadline, document link or PDF',()=>{
  assert.throws(()=>parseUrnietaAot2025(html.replace('Urnietako Udala','Irurako Udala'),bases,digest,now));
  assert.throws(()=>parseUrnietaAot2025(html.replace('12/06/2025','13/06/2025'),bases,digest,now));
  assert.throws(()=>parseUrnietaAot2025(html.replace(BASES,'https://example.org/bases.pdf'),bases,digest,now));
  assert.throws(()=>parseUrnietaAot2025(html,bases,'0'.repeat(64),now));
});
