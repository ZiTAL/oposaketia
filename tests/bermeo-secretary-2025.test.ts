import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BERMEO_BASES,BERMEO_RESOLUTION,parseBermeoSecretary2025} from '../scripts/scrapers/bermeo-secretary-2025';

const now='2026-12-07T22:43:02Z';
const basesHash='352bfe91bc9f909fe973706a2e265b92183a61c9915f4a0c1dfbe4f496dae2c7';
const resolutionHash='ad305abbd1245757de417e0789bdf111ab0c18890129aaf0e94e14a02506d4fd';
const html='<div id="seccioncontenido"><div class="csc-textpic-text"><strong>Proceso selectivo para la provisión en interinidad y bolsa de trabajo del puesto de Secretario/a del Ayuntamiento de Bermeo.</strong>'
  +`<a href="${BERMEO_BASES}">Convocatoria y bases Núm.140</a>`
  +`<a href="${BERMEO_RESOLUTION}">Idazkari lanpostua bitartekotasunean hornitzeko eta lan poltsa eratzeko alkatetza dekretua</a>`
  +'</div></div>';
const bases='Núm. 140 Ayuntamiento de Bermeo puesto de Secretario/a del Ayuntamiento de Bermeo Subgrupo A1';
const resolution='Lan poltsa eratzea onartzea';

test('Bermeo imports only the completed Secretary process with both verified official documents',()=>{
  const call=parseBermeoSecretary2025(html,bases,basesHash,resolution,resolutionHash,now);
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
  assert.equal(call.organization,'Ayuntamiento de Bermeo');assert.equal(call.places,1);
  assert.deepEqual(call.documents.map(document=>document.sha256),[basesHash,resolutionHash]);
  assert.deepEqual(call.acceptedQualifications,[]);assert.deepEqual(call.topics,[]);
  assert.throws(()=>parseBermeoSecretary2025(html.replace(BERMEO_BASES,'https://example.org/bases.pdf'),bases,basesHash,resolution,resolutionHash,now));
  assert.throws(()=>parseBermeoSecretary2025(html,bases,'0'.repeat(64),resolution,resolutionHash,now));
  assert.throws(()=>parseBermeoSecretary2025(html,bases,basesHash,resolution,'0'.repeat(64),now));
  assert.throws(()=>parseBermeoSecretary2025(html,bases,basesHash,'Lan poltsa pending',resolutionHash,now));
});
