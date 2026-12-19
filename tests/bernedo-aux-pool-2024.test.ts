import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseBernedoAuxPool2024} from '../scripts/scrapers/bernedo-aux-pool-2024';

const bases=`AYUNTAMIENTO DE BERNEDO 2024-02790
ampliación de la bolsa de trabajo para auxiliar administrativo
Grupo: C2 Sistema de acceso: concurso
Titulación: titulación de graduado en educación secundaria obligatoria, graduado escolar, formación profesional 1 o equivalente
Conocimiento de euskera: perfil lingüístico 2 acreditado
7 días hábiles desde su publicación en el BOTHA`;
const sha='5e0376a09d370d9671480c505716fdf3a0b3146aa40c5d7fe96bc6413a6de23d';

test('Bernedo preserves the verified temporary pool and relative deadline',()=>{
  const call=parseBernedoAuxPool2024(bases,sha,'2026-12-20T00:00:00Z');
  assert.equal(call.places,null);
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.acceptedQualifications,['eso','fp-medio']);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.syllabusUrl,null);
  assert.equal(call.documents[0].url,BASES);
  assert.equal(call.language?.level,'B2');
});

test('Bernedo rejects changed or unrelated bases',()=>{
  assert.throws(()=>parseBernedoAuxPool2024(bases,'0'.repeat(64),'2026-12-20T00:00:00Z'));
  assert.throws(()=>parseBernedoAuxPool2024(bases.replace('AYUNTAMIENTO DE BERNEDO','OTRO'),sha,'2026-12-20T00:00:00Z'));
});
