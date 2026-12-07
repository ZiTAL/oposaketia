import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseYecoraLifeguards2026} from '../scripts/scrapers/yecora-lifeguards-2026';

const text=`2026-01274
AYUNTAMIENTO DE YÉCORA
Bases reguladoras del proceso de selección de dos (2) socorristas acuáticos
Sistema de selección: concurso
Certificado de profesionalidad de socorrismo en instalaciones acuáticas
Certificado de delitos sexuales de menores
antes del día 9 de junio de 2026, a las 14:00 horas`;
const sha='63c2deeacf5a9bc307cd55b391272f388c7e0a0102a012daf7f03c4fb91ff88b';

test('Yécora historical lifeguard call preserves the published scope',()=>{
  const call=parseYecoraLifeguards2026(text,sha,'2026-12-07T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Yécora');
  assert.equal(call.places,2);
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.topics,[]);
  assert.equal(call.languageStatus,'unknown');
  assert.equal(call.documents[0].url,BASES);
});

test('Yécora scraper rejects changed or unrelated bases',()=>{
  assert.throws(()=>parseYecoraLifeguards2026(text,'0'.repeat(64),'2026-12-07T00:00:00Z'));
  assert.throws(()=>parseYecoraLifeguards2026(text.replace('AYUNTAMIENTO DE YÉCORA','OTRO'),sha,'2026-12-07T00:00:00Z'));
});
