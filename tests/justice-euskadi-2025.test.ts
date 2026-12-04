import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseJusticeEuskadi2025} from '../scripts/scrapers/justice-euskadi-2025';

const rows=[
  ['II.a)','Gestión Procesal y Administrativa',20,2,22,'Grado, Licenciado, Diplomado Universitario, Ingeniero Técnico, Arquitecto Técnico o equivalente.'],
  ['II.b)','Tramitación Procesal y Administrativa',42,5,47,'Bachillerato o equivalente.'],
  ['II.c)','Auxilio Judicial',13,1,14,'Graduado en Educación Secundaria Obligatoria o equivalente.'],
] as const;
const bases=`<title>BOE-A-2025-27053 Orden PJC/1549/2025</title><div id="textoxslt">
  por turno libre y sistema selectivo de oposición.
  veinte días hábiles contados a partir del siguiente al de la publicación.
  Los programas que han de regir en la oposición se contienen en el anexo VI.
  ${rows.map(([heading,name,general,reserved,total,education])=>`<table><caption><p>${heading} ${name}</p></caption><tr><td>País Vasco.</td><td>${general}</td><td>${reserved}</td><td>${total}</td></tr></table><p>Para el Cuerpo de ${name}: estar en posesión o en condiciones de obtener el título de ${education}</p>`).join('')}
</div>`;
const admitted='<title>BOE-A-2026-18721 Orden PJC/937/2026</title><div id="textoxslt">Orden PJC/1549/2025. Aprobar y publicar las relaciones definitivas de personas aspirantes admitidas y excluidas.</div>';
const now='2026-12-04T12:00:00.000Z';

test('Justice imports only the three documented País Vasco access-free corps',()=>{
  const calls=parseJusticeEuskadi2025(bases,admitted,now);
  assert.deepEqual(calls.map(call=>call.places),[22,47,14]);
  assert.ok(calls.every(call=>call.territory==='Euskadi'&&call.province===null&&call.status==='Cerrada'));
  assert.ok(calls.every(call=>call.deadline===null&&call.syllabusUrl&&call.documents.length===2));
  assert.throws(()=>parseJusticeEuskadi2025(bases.replace('<td>42</td>','<td>43</td>'),admitted,now));
  assert.throws(()=>parseJusticeEuskadi2025(bases,admitted.replace('Orden PJC/1549/2025','Orden PJC/0000/2025'),now));
});
