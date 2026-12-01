import assert from 'node:assert/strict';
import test from 'node:test';
import {BASES,PAGE,parseAparkabisaWorks2026} from '../scripts/scrapers/aparkabisa-works-2026';

const html=`<h1>Selección de Responsable de obras en infraestructuras e instalaciones</h1><p>9 marzo, 2026</p><p>Aparkabisa publica una oferta de empleo</p><a href="${BASES}">Bases reguladoras</a>`;
const bases='contratación laboral de Personal responsable de obras en infraestructuras e instalaciones con cualificación mínima de Ingeniero/a Técnico/a. Como mínimo acreditar 5 años de experiencia en obras. Será necesario acreditar como mínimo 5 años de experiencia con la administración. El plazo de presentación finalizará el día 6 de marzo a las 20:00 horas.';
const sha256='406f91a04c85cf94d3c84ff673b5cbb4dd850cbfc509baa77e923fe0de54863e';
const now='2026-12-01T00:00:00.000Z';

test('Aparkabisa retains only the verified historical works call and official bases',()=>{
  const call=parseAparkabisaWorks2026(html,bases,sha256,now);
  assert.equal(call.organization,'Aparkabisa');
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.documents[0].url,BASES);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.places,null);
  assert.equal(call.province,null);
  assert.deepEqual(call.topics,[]);
});

test('Aparkabisa rejects changed source identity, bases or requirements',()=>{
  assert.throws(()=>parseAparkabisaWorks2026(html.replace('Aparkabisa publica','Otra empresa publica'),bases,sha256,now));
  assert.throws(()=>parseAparkabisaWorks2026(html,bases,'0'.repeat(64),now));
  assert.throws(()=>parseAparkabisaWorks2026(html,bases.replace('5 años de experiencia con la administración','2 años de experiencia con la administración'),sha256,now));
});
