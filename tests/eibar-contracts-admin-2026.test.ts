import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseEibarContractsAdmin2026} from '../scripts/scrapers/eibar-contracts-admin-2026';

const sha='7179d79f00f34c9f8296fc88a682175ea1c743e9f041d5b6e85b7dfe7355f91a';
const text=`AYUNTAMIENTO DE EIBAR EK\\CV GAO-I-2026-04938
Administrativo/a de Contratación y Subvenciones subvenciones como funcionario/a de carrera
sistema de concurso- oposición — Grupo: C1. — Titulación: Bachiller o técnico/a.
— Número de plazas: 1. — Nivel de euskera: C1-C1
TEMARIO GENERAL TEMARIO ESPECÍFICO Tema 40. Real Decreto 203/2021`;
const now='2026-12-17T12:00:00Z';

test('Eibar imports only the documented historical administrative call',()=>{
  const call=parseEibarContractsAdmin2026(text,sha,now);
  assert.equal(call.sourceUrl,BASES);
  assert.equal(call.places,1);
  assert.equal(call.group,'C1');
  assert.deepEqual(call.acceptedQualifications,['bachiller','fp-medio']);
  assert.deepEqual(call.language,{name:'euskera',level:'C1'});
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.syllabusUrl,BASES);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].sha256,sha);
});

test('Eibar rejects changed or unrelated bases',()=>{
  assert.throws(()=>parseEibarContractsAdmin2026(text,'0'.repeat(64),now));
  assert.throws(()=>parseEibarContractsAdmin2026(text.replace('AYUNTAMIENTO DE EIBAR','AYUNTAMIENTO DE OTRO'),sha,now));
  assert.throws(()=>parseEibarContractsAdmin2026(text.replace('— Número de plazas: 1.','— Número de plazas: 2.'),sha,now));
  assert.throws(()=>parseEibarContractsAdmin2026(text.replace('— Nivel de euskera: C1-C1','— Nivel de euskera: B2'),sha,now));
});
