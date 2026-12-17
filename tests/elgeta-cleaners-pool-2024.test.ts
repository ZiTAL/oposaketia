import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseElgetaCleanersPool2024} from '../scripts/scrapers/elgeta-cleaners-pool-2024';

const html=`<h1>Lan eskaintza publikoa</h1><h3>Udal eraikinen garbiketarako lan-poltsaren handitzea</h3><a href="${BASES}">Oinarriak</a>`;
const bases='AYUNTAMIENTO DE ELGETA Ampliación de la bolsa de trabajo de limpiadores/as Miércoles, a 28 de febrero de 2024 Poseer, como mínimo, el Certificado de Escolaridad Euskarako 1. hizkuntza eskakizuna de inscripción será de 20 días hábiles La selección se realizará mediante concurso.';
const basesHash='cbc8843253de29e2922b15cd80747f4b76e9ea45c672d28ee60400ae91e68e98';
const now='2026-12-17T00:00:00.000Z';

test('Elgeta records the closed historical cleaners pool without inventing places or a deadline',()=>{
  const call=parseElgetaCleanersPool2024(html,bases,basesHash,now);
  assert.equal(call.organization,'Ayuntamiento de Elgeta');
  assert.equal(call.places,null);
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].url,BASES);
});

test('Elgeta rejects an unlinked, changed, or mismatched official notice',()=>{
  assert.throws(()=>parseElgetaCleanersPool2024('<h3>Udal eraikinen garbiketarako lan-poltsaren handitzea</h3>',bases,basesHash,now));
  assert.throws(()=>parseElgetaCleanersPool2024(html,bases,'0'.repeat(64),now));
  assert.throws(()=>parseElgetaCleanersPool2024(html,bases.replace('Certificado de Escolaridad','Graduado escolar'),basesHash,now));
});
