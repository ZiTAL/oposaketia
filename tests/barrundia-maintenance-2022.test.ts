import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BOE,CORRECTION,parseBarrundiaMaintenance2022} from '../scripts/scrapers/barrundia-maintenance-2022';

const index=`<main>Selección peona/peón mantenimiento SESION DEL TRIBUNAL CALIFICADOR
<a href="dto-297.-aprobacion-de-bases.pdf">Bases</a>
<a href="DTO-678.-CORRECCION-BASES.pdf">Corrección</a></main>`;
const bases=`AYUNTAMIENTO DE BARRUNDIA 2021-01997
Titulación: graduado/a en educación secundaria obligatoria
perfil lingüístico 2 TEMARIO (22)`;
const correction='Carnet de conducir B2. Debe decir: Carnet de conducir B.';
const boe='<body>BOE-A-2022-5622 Una plaza de Peona/peón; veinte días hábiles</body>';
const baseHash='cfc27feba782301c08c82f34fc375488ea7834e2cd4571c5877b5ff1c3aaf837';
const correctionHash='188cb25cdb599170c40bd91c4b187b90e53b40a738f27ecc6265efc98ec575ce';
const parse=(changed=correction)=>parseBarrundiaMaintenance2022(index,bases,baseHash,changed,correctionHash,boe,'2026-12-04T00:00:00Z');

test('Barrundia historical call uses corrected permit and keeps disputed deadline unset',()=>{
  const call=parse();
  assert.equal(call.organization,'Ayuntamiento de Barrundia');
  assert.equal(call.places,1);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.match(call.requirements.join(' '),/Permiso de conducir B/);
  assert.doesNotMatch(call.requirements.join(' '),/B2/);
  assert.equal(call.syllabusUrl,BASES);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,CORRECTION,BOE]);
});

test('Barrundia rejects missing correction or changed official bases',()=>{
  assert.throws(()=>parse('Carnet de conducir B2'));
  assert.throws(()=>parseBarrundiaMaintenance2022(index,bases,'0'.repeat(64),correction,correctionHash,boe,'2026-12-04T00:00:00Z'));
});
