import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGalarElectricity2025} from '../scripts/scrapers/galar-electricity-2025';

const page='<body><h1>Convocatoria de plaza de empleado/a de servicios múltiples (especialidad electricidad) en el Ayuntamiento de Galar</h1><p>09 de diciembre de 2025</p></body>';
const bon=(items:string[])=>`<h2>BOLETÍN Nº 251 - 18 de diciembre de 2025</h2><p class="a-denominacion">GALAR</p>${items.map(item=>`<p class="foral-f-parrafo-c">${item}</p>`).join('')}`;
const items=['Resolución número 73/2025, de 27 de noviembre','una plaza de empleado/a de servicios múltiples (especialidad electricidad), en régimen laboral, al servicio del Ayuntamiento de Galar, en la modalidad de contrato de relevo','retribuciones del nivel D','Graduado en ESO, Graduado Escolar, Formación Profesional de Grado Medio o equivalente','carnet de conducir vehículos de la clase B','20 días naturales contados desde el día siguiente a la publicación','ANEXO II.–TEMARIO',...Array.from({length:15},(_,i)=>`Tema ${i+1}.–Materia ${i+1}`)];

test('Galar keeps the verified historical call and rejects changed official bases',()=>{
  const call=parseGalarElectricity2025(page,bon(items),'2026-11-30T00:00:00.000Z');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.places,1);
  assert.equal(call.topics.length,15);
  assert.deepEqual(call.acceptedQualifications,['eso','fp-medio']);
  assert.throws(()=>parseGalarElectricity2025(page,bon(items.slice(0,-1)),'2026-11-30T00:00:00.000Z'));
  assert.throws(()=>parseGalarElectricity2025(page,bon(items).replace('GALAR','OTRO'),'2026-11-30T00:00:00.000Z'));
});
