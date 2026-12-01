import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseLakuntzaLibrary2024,LAKUNTZA_BASES} from '../scripts/scrapers/lakuntza-library-2024';

const bon=`<h2>BOLETÍN Nº 90 - 2 de mayo de 2024</h2><p class="a-denominacion">LAKUNTZA</p><p>Convocatoria para la provisión temporal, mediante concurso-oposición, de un puesto de trabajo de bibliotecario/a-dinamizador/a cultural</p><p>Las bases de esta convocatoria se encuentran disponibles en la web www.lakuntza.eus</p>`;
const bases=`CONVOCATORIA PARA LA PROVISIÓN TEMPORAL, MEDIANTE CONCURSO-OPOSICIÓN, DE UN PUESTO DE TRABAJO DE BIBLIOTECARIO/A-DINAMIZADOR/A CULTURAL AL SERVICIO DEL AYUNTAMIENTO DE LAKUNTZA CON REQUISITO C1 DE EUSKERA. Titulación académica oﬁcial de Bachillerato, Formación Profesional de Segundo Grado o equivalente. Disponer del nivel C1 de euskera. El plazo de presentación de solicitudes será de quince días hábiles. La jornada será del 55 %. Las materias contenidas en el temario incluido en el Anexo II.`;
const sha='1a04f05b3d7d246f4814bdf13a784aff298425a1efdae8f982843cf65774aa45';

test('Lakuntza imports only the verified historical library call',()=>{
  const call=parseLakuntzaLibrary2024(bon,bases,sha,'2026-12-01T00:00:00.000Z');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.places,1);
  assert.deepEqual(call.acceptedQualifications,['bachiller','fp-superior']);
  assert.equal(call.language?.level,'C1');
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].url,LAKUNTZA_BASES);
  assert.throws(()=>parseLakuntzaLibrary2024(bon.replace('LAKUNTZA</p>','ARAKIL</p>'),bases,sha,'2026-12-01T00:00:00.000Z'));
  assert.throws(()=>parseLakuntzaLibrary2024(bon,bases.replace('nivel C1','nivel B2'),sha,'2026-12-01T00:00:00.000Z'));
  assert.throws(()=>parseLakuntzaLibrary2024(bon,bases,'changed-hash','2026-12-01T00:00:00.000Z'));
});
