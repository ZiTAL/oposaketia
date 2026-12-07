import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,PAGE,parseTolosaLibrarian2026} from '../scripts/scrapers/tolosa-librarian-2026';

const page='Liburuzaina Deialdia zabalik 01%20Oinarriak-2.pdf';
const bases='2026PDLP0009 plaza de Bibliotecario/a del Ayuntamiento de Tolosa Grupo de clasificación: A2 Diplomatura en Biblioteconomía grado en información y documentación candidatos con nivel C2 C2, se admitirán 5 días hábiles a contar desde Esta prueba tendrá carácter obligatorio y';
const sha256='7ea81c4d761393d6647ad190e7f55b976a905a0317ee0e24e4217054ae64c3b6';
const now='2026-12-07T00:00:00.000Z';

test('Tolosa records the one librarian post without an unverified deadline or syllabus',()=>{
  const call=parseTolosaLibrarian2026(page,bases,sha256,now);
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.documents[0]?.url,BASES);
  assert.equal(call.places,1);
  assert.equal(call.status,'Pendiente de confirmar');
  assert.equal(call.deadline,null);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.language?.level,'C2');
  assert.match(call.requirements.join(' '),/C1/);
});

test('Tolosa rejects a changed document or different process',()=>{
  assert.throws(()=>parseTolosaLibrarian2026(page,bases,'0'.repeat(64),now));
  assert.throws(()=>parseTolosaLibrarian2026(page,bases.replace('2026PDLP0009','2026PDLP0010'),sha256,now));
  assert.throws(()=>parseTolosaLibrarian2026(page.replace('01%20Oinarriak-2.pdf',''),bases,sha256,now));
});
