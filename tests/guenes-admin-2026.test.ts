import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseGuenesAdmin2026} from '../scripts/scrapers/guenes-admin-2026';

const sha='79b46aa973b20c1566eda0ebd61982dfe71273a1b520bfea072d63346704cba1';
const page=`<h1>Convocatoria 3 plazas administrativo concurso oposición</h1><a href="${BASES}">Bases</a>`;
const ivap='<p>Ayuntamiento de Güeñes</p><p>15/04/2026</p><p>Título de Bachiller o técnico</p><p>Perfil lingüístico exigido: 2, preceptivo</p>';
const boe='<p>Tres plazas de Administrativo/a, por el sistema de concurso-oposición, en turno libre.</p><p>9 de diciembre de 2025</p>';
const now='2026-12-08T00:00:00.000Z';

test('Güeñes call uses published deadline and leaves scanned syllabus unparsed',()=>{
  const call=parseGuenesAdmin2026(page,ivap,boe,sha,now);
  assert.equal(call.places,3);
  assert.equal(call.deadline,'2026-04-15');
  assert.equal(call.status,'En curso');
  assert.deepEqual(call.acceptedQualifications,['bachiller','fp-medio']);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.syllabusUrl,null);
  assert.equal(call.documents[0].sha256,sha);
});

test('Güeñes call rejects missing or changed official evidence',()=>{
  assert.throws(()=>parseGuenesAdmin2026(page.replace(BASES,'/other.pdf'),ivap,boe,sha,now));
  assert.throws(()=>parseGuenesAdmin2026(page,ivap,boe,'0'.repeat(64),now));
  assert.throws(()=>parseGuenesAdmin2026(page,ivap.replace('15/04/2026',''),boe,sha,now));
  assert.throws(()=>parseGuenesAdmin2026(page,ivap,boe.replace('9 de diciembre de 2025',''),sha,now));
});
