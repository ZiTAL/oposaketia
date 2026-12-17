import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,INDEX,PAGE,parseBergaraAdmin2026} from '../scripts/scrapers/bergara-admin-2026';

const index=`<a href="${PAGE}">2026LAAU0023. Administrari bat</a>`;
const page=`<div class="field-name-field-kode"><div class="field-item">2026LAAU0023</div></div><div class="field-name-field-azken-egun"><span class="date-display-single">2026-12-10</span></div><a href="${BASES}">Oinarriak</a>`;
const bases='Hirigintza Departamenturako administrari bat Formación Profesional de Grado Superior en la rama de Administración y Gestión Bachillerato u otra Formación Profesional de Grado Superior perfil lingüístico C1C1, preceptivo hasta el 10 de diciembre de 2026';
const sha256='42195bba1957b9be56c19b20958108d27f5c89182afb83cc137339eba2457712';
const now='2026-12-17T00:00:00.000Z';

test('Bergara records only the verified closed administrative call',()=>{
  const call=parseBergaraAdmin2026(index,page,bases,sha256,now);
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2026-12-10');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.language?.level,'C1');
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0]?.url,BASES);
});

test('Bergara rejects a changed process, missing source link or changed bases',()=>{
  assert.throws(()=>parseBergaraAdmin2026(index.replace(PAGE,INDEX),page,bases,sha256,now));
  assert.throws(()=>parseBergaraAdmin2026(index,page.replace('2026LAAU0023','2026LAAU0024'),bases,sha256,now));
  assert.throws(()=>parseBergaraAdmin2026(index,page.replace('2026-12-10','2026-12-21'),bases,sha256,now));
  assert.throws(()=>parseBergaraAdmin2026(index,page,bases,'0'.repeat(64),now));
});
