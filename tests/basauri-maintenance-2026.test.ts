import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASAURI_BASES,BASAURI_CALL,parseBasauriMaintenance2026} from '../scripts/scrapers/basauri-maintenance-2026';

const now='2026-12-07T22:25:00Z';
const sha='5313451a79d8c239b49dfc28baec4204928bb9f88a6d26cf20a9675bd7619772';
const list='<article class="job--teaser"><h4><a href="'+BASAURI_CALL+'">Responsable de Mantenimiento de Edificios Públicos (OPE 2024)</a></h4></article>';
const detail='<div class="node__header__title"><h1>Responsable de Mantenimiento de Edificios Públicos (OPE 2024)</h1></div>'
  +'<div class="field--name-field-entity-contract"><div class="field__item">Ayuntamiento de Basauri</div></div>'
  +'<div class="field--name-field-positions-available"><div class="field__item">2</div></div>'
  +'<div class="field--name-field-job-type"><div class="field__item">AP</div></div>'
  +'<div class="view-job-updates"><p>Listado provisional de aspirantes admitidos y excluidos</p><a href="'+BASAURI_BASES+'">Convocatoria y bases específicas (pdf)</a></div>';

test('Basauri imports only the reviewed municipal call with its exact official bases',()=>{
  const call=parseBasauriMaintenance2026(list,detail,sha,now);
  assert.equal(call.organization,'Ayuntamiento de Basauri');
  assert.equal(call.places,2);assert.equal(call.group,'AP');assert.equal(call.status,'En curso');
  assert.equal(call.deadline,null);assert.deepEqual(call.acceptedQualifications,[]);assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].sha256,sha);
  assert.throws(()=>parseBasauriMaintenance2026(list,detail,'0'.repeat(64),now));
  assert.throws(()=>parseBasauriMaintenance2026(list,detail.replace('Ayuntamiento de Basauri','Basauri Kirolak'),sha,now));
  assert.throws(()=>parseBasauriMaintenance2026(list,detail.replace('Listado provisional de aspirantes admitidos y excluidos',''),sha,now));
});
