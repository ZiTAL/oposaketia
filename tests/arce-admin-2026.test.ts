import {test} from 'node:test';
import assert from 'node:assert/strict';
import {APPLICATION,BASES,parseArceAdmin2026} from '../scripts/scrapers/arce-admin-2026';

const page=`<body><h1>Convocatoria para lista de administrativo mediante concurso oposición</h1><time>01/12/2026</time><a href="${BASES}">Bases</a><a href="${APPLICATION}">Anexo I</a></body>`;
const bases='CONVOCATORIA PARA LA CONSTITUCIÓN DE UNA LISTA DE aspirantes entidad empleadora al Ayuntamiento del Valle de Arce-Artzibar provisión temporal, mediante contratación en régimen administrativo, de la plaza vacante de Oficial Administrativo/a Bachiller, Formación Profesional de segundo grado conocimiento de euskera correspondiente al nivel B2 ANEXO II. TEMARIO Tema 14. Decreto Foral 234/2015';
const application='ANEXO I. MODELO DE SOLICITUD Oficial Administrativo/a del Ayuntamiento del Valle de Arce-Artzibar';
const basesHash='ec8f43302f41f3e475ee7a8ad5eccefe940efc12b7cf3ec5712c8043f944a46d';
const applicationHash='7b528bb45d3b50548bad43f64b23a6b43636c66682ec5183161e6fcbde969b42';
const now='2026-12-20T11:16:34Z';

test('Arce records the verified temporary post and avoids the conflicting absolute deadline',()=>{
  const call=parseArceAdmin2026(page,bases,basesHash,application,applicationHash,now);
  assert.equal(call.organization,'Ayuntamiento del Valle de Arce-Artzibar');
  assert.equal(call.places,1);assert.equal(call.group,'C');
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
  assert.deepEqual(call.acceptedQualifications,['bachiller','fp-superior']);
  assert.deepEqual(call.language,{name:'euskera',level:'B2'});
  assert.equal(call.syllabusUrl,BASES);assert.equal(call.documents.length,2);
});

test('Arce rejects missing municipal links and changed official documents',()=>{
  assert.throws(()=>parseArceAdmin2026(page.replace(BASES,'/wrong.pdf'),bases,basesHash,application,applicationHash,now));
  assert.throws(()=>parseArceAdmin2026(page,bases,'0'.repeat(64),application,applicationHash,now));
  assert.throws(()=>parseArceAdmin2026(page,bases,basesHash,application,'0'.repeat(64),now));
});
