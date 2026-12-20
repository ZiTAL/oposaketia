import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ARAITZ_JOINT_BASES,parseAraitzJointServices2026} from '../scripts/scrapers/araitz-joint-services-2026';

const title='Convocatoria para la elaboración de una lista para la contratación de personal de servicios múltiples en caso de permisos y otras situaciones al servicio de los Ayuntamientos de Araitz, Atetz, Basaburua e Imotz';
const page=`<h1>${title}</h1><a href="${ARAITZ_JOINT_BASES}">Descarga</a>`;
const topics=['Araitz, Atetz, Basaburua e Imotz: situación geográfica',...Array.from({length:10},(_,i)=>`Materia publicada ${i+2}`),'Conocimientos básicos de aritmética y geometría'];
const bases=`los Ayuntamientos de Araitz, Atetz, Basaburua e Imotz
Esta lista dejará sin efecto la lista aprobada en diciembre de 2024
nivel D o C
Titulación mínima que permita el acceso a los puestos de nivel D o C
niveles de euskera incluidos en la plantilla orgánica de cada ayuntamiento
carnet de conducir clase B
20 días naturales contados a partir del día siguiente al de su publicación en el
ANEXO III.–TEMARIO
${topics.map((topic,i)=>`${i===6?'\f':''}${i+1}. ${topic}`).join('\n')}
En Basaburua, a 6 de marzo de 2026`;
const sha='e91022db99f08b924533782e08e4eb5163f4967e8a74816afaa1253d290ca91d';
const now='2026-12-20T12:00:00Z';

test('joint bases preserve Araitz membership and uncertain local requirements and deadline',()=>{
  const call=parseAraitzJointServices2026(page,bases,sha,now);
  assert.match(call.organization,/Araitz, Atetz, Basaburua e Imotz/);
  assert.equal(call.places,null);
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Pendiente de confirmar');
  assert.equal(call.languageStatus,'unknown');
  assert.equal(call.topics.length,12);
  assert.equal(call.documents[0].url,ARAITZ_JOINT_BASES);
});

test('joint call fails closed on changed PDF, missing link, or missing syllabus topic',()=>{
  assert.throws(()=>parseAraitzJointServices2026(page,bases,'0'.repeat(64),now));
  assert.throws(()=>parseAraitzJointServices2026(page.replace(ARAITZ_JOINT_BASES,'/other.pdf'),bases,sha,now));
  assert.throws(()=>parseAraitzJointServices2026(page,bases.replace('12. Conocimientos','13. Conocimientos'),sha,now));
});
