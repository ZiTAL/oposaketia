import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BON,parseMirandaDeArgaServices2026} from '../scripts/scrapers/miranda-de-arga-services-2026';

const basesHash='96b7a67e5f68b829a56d0071eed5bfd000d17a828aade60096fcc9bfd1a6c0c2';
const bonHash='dd1e1b86a4595c707d5cb493496d0fffe96981f70ac38454c9f17043b152014e';
const html=`<article id="plan754">relación de aspirantes a la contratación temporal del puesto de trabajo de empleado/a de servicios múltiples en el Ayuntamiento de Miranda de Arga
<a href="${new URL(BASES).pathname}">Bases</a><a href="${new URL(BON).pathname}">Publicación BON</a>Acta constitución Tribunal</article>`;
const bases=`CONSTITUCIÓN DE UNA RELACIÓN DE ASPIRANTES A LA CONTRATACIÓN TEMPORAL EN EL AYUNTAMIENTO DE MIRANDA DE ARGA.
Graduado en E.S.O., Graduado Escolar, Formación Profesional de Grado Medio o equivalente; carnet de conducir tipo B; plazo de 10 días naturales.
ANEXO II\nTemario\n1.–Normativa de prevención de riesgos laborales: identificación de riesgos.\n2.-Mantenimiento de instalaciones de fontanería y calefacción.\n3.–Manejo y mantenimiento de maquinaria.\n4.-Mantenimiento de edificios y mobiliario urbano.\n5.-Limpieza viaria.\n6.-Separación y depósito de residuos.\n12\nMIRANDA DE ARGA\nCódigo Seguro de Verificación`;

test('Miranda de Arga keeps the verified municipal list, six topics, and unknown place count',()=>{
  const call=parseMirandaDeArgaServices2026(html,bases,basesHash,bonHash,'2026-12-01T20:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Miranda de Arga');
  assert.equal(call.places,null);assert.equal(call.deadline,null);assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.acceptedQualifications,['eso','fp-medio']);
  assert.equal(call.topics.length,6);assert.equal(call.topics[5],'6. Separación y depósito de residuos.');
  assert.equal(call.documents[0].url,BASES);
  assert.throws(()=>parseMirandaDeArgaServices2026(html.replace(new URL(BASES).pathname,'https://example.org/bases.pdf'),bases,basesHash,bonHash,'2026-12-01T20:00:00Z'));
  assert.throws(()=>parseMirandaDeArgaServices2026(html,bases,basesHash,'0'.repeat(64),'2026-12-01T20:00:00Z'));
  assert.throws(()=>parseMirandaDeArgaServices2026(html,bases.replace('AYUNTAMIENTO DE MIRANDA DE ARGA','AYUNTAMIENTO DE OTRA LOCALIDAD'),basesHash,bonHash,'2026-12-01T20:00:00Z'));
});
