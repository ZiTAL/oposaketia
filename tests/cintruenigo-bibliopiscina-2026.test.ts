import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseCintruenigoBibliopiscina2026} from '../scripts/scrapers/cintruenigo-bibliopiscina-2026';

const sha='e00ecde0d700f3cf7ae490153fa34fd721123fa3047b3efabdbaed461fb9375a';
const html=`<article><a href="${BASES}#new_tab">CONVOCATORIA CONTRATACIÓN CON CARÁCTER TEMPORAL DE PERSONAL PARA LA BIBLIOPISCINA 2026</a></article>`;
const pdf=`CONVOCATORIA CONTRATACIÓN CON CARÁCTER TEMPORAL DE PERSONAL PARA LA BIBLIOPISCINA 2026
DEL 13 DE JULIO AL 14 DE AGOSTO
BASES
1.- PLAZO de solicitud hasta el 3 de julio incluido
2.1. Para optar a este puesto será preciso estar empadronado en Cintruenigo con anterioridad al 1 de enero del año en curso.
2.2. Solo podrán presentarse a este puesto los nacidos entre 1996 y 2007
2.4. Estar en situación de desempleo.
2.5. Tener titulación mínima de Bachillerato o Ciclo de Formación Grado Medio.`;
const now='2026-12-20T00:00:00.000Z';

test('Cintruénigo 2026 Bibliopiscina keeps only documented requirements and closed deadline',()=>{
  const call=parseCintruenigoBibliopiscina2026(html,pdf,sha,now);
  assert.equal(call.organization,'Ayuntamiento de Cintruénigo');
  assert.equal(call.deadline,'2026-07-03');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,null);
  assert.deepEqual(call.acceptedQualifications,['bachiller','fp-medio']);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].url,BASES);
  assert.equal(call.documents[0].sha256,sha);
  assert.throws(()=>parseCintruenigoBibliopiscina2026(html.replace(BASES,'https://example.com/other.pdf'),pdf,sha,now));
  assert.throws(()=>parseCintruenigoBibliopiscina2026(html,pdf.replace('nacidos entre 1996 y 2007','nacidos entre 1995 y 2007'),sha,now));
  assert.throws(()=>parseCintruenigoBibliopiscina2026(html,pdf,'0'.repeat(64),now));
});
