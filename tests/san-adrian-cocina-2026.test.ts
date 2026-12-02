import assert from 'node:assert/strict';
import {test} from 'node:test';
import {BASES,parseSanAdrianCocina2026} from '../scripts/scrapers/san-adrian-cocina-2026';

const bases=`<h2>BOLETÍN Nº 113 - 11 de junio de 2026</h2><p class="a-denominacion">SAN ADRIÁN</p>
<h3>Concurso-oposición de una plaza de oficial de cocina</h3>
<p class="foral-f-parrafo-c">Resolución de Alcaldía 222/2026. La persona será contratada en régimen de personal laboral fijo para el puesto de oficial de cocina de la Escuela Infantil de San Adrián (Nivel C). Título de Técnico Superior en Dirección de Cocina, Técnico Superior en Restauración o Técnico Especialista en Hostelería, o título declarado equivalente. El plazo de presentación de solicitudes será de veinte días naturales. Se exige certificación negativa del Registro Central de Delincuentes Sexuales. Anexo II.</p>`;
const result=`<h2>BOLETÍN Nº 212 - 23 de octubre de 2026</h2><p class="a-denominacion">SAN ADRIÁN</p>
<p class="foral-f-parrafo-c">La plaza vacante de oficial de cocina (nivel c) en el Ayuntamiento de San Adrián: ha acordado la contratación en régimen laboral fijo.</p>`;

test('San Adrián: the completed kitchen call has one post, a linked syllabus and no calculated deadline',()=>{
  const call=parseSanAdrianCocina2026(bases,result,'2026-12-02T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de San Adrián');
  assert.equal(call.places,1);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.deepEqual(call.acceptedQualifications,['fp-superior']);
  assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.documents[0]?.url,BASES);
});

test('San Adrián: a different municipality, qualification or missing hiring result stops extraction',()=>{
  assert.throws(()=>parseSanAdrianCocina2026(bases.replace('SAN ADRIÁN','SANGÜESA'),result,'2026-12-02T00:00:00Z'));
  assert.throws(()=>parseSanAdrianCocina2026(bases.replace('Técnico Superior en Restauración','Técnico Medio en Restauración'),result,'2026-12-02T00:00:00Z'));
  assert.throws(()=>parseSanAdrianCocina2026(bases,result.replace('ha acordado la contratación','ha abierto la inscripción'),'2026-12-02T00:00:00Z'));
});
