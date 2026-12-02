import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseTorralbaSecretary2024} from '../scripts/scrapers/torralba-secretary-2024';

const sha='355121d73cc051c9e148d0a586c6eb83b11b1b75e1e8dacc381b0adeeaf5ee5b';
const topics=['La Constitución Española de 1978',...Array.from({length:11},(_,i)=>`Materia publicada ${i+2}`),'Ley Foral 17/2020 de 16 de diciembre'];
const text=`AGRUPACIÓN DE AYUNTAMIENTOS DE TORRALBA DEL RÍO, AZUELO Y ESPRONCEDA
provisión temporal mediante el sistema de concurso-oposición de la plaza de Secretaría/Intervención
Las personas interesadas podrán presentar las instancias hasta las 14:00 horas del día 16 de octubre de 2024.
siguiente temario:
${topics.map(topic=>`• ${topic}`).join('\n')}
El tiempo de duración
En, Torralba del Río a 4 de octubre de 2024`;

test('joint municipal call retains the actual grouping, closed deadline and official PDF',()=>{
  const call=parseTorralbaSecretary2024(text,sha,'2026-12-02T00:00:00Z');
  assert.match(call.organization,/Torralba del Río, Azuelo y Espronceda/);
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,'2024-10-16');
  assert.equal(call.topics.length,13);assert.equal(call.documents[0].url,BASES);
  assert.equal(call.places,1);
});

test('joint municipal call fails closed when the checked document changes',()=>{
  assert.throws(()=>parseTorralbaSecretary2024(text,'0'.repeat(64),'2026-12-02T00:00:00Z'));
  assert.throws(()=>parseTorralbaSecretary2024(text.replace('AZUELO','OTRO'),sha,'2026-12-02T00:00:00Z'));
});
