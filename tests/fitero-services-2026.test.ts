import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FITERO_BASES,parseFiteroServices} from '../scripts/scrapers/fitero-services-2026';

const page=`<a href="${FITERO_BASES}">Bases convocatoria</a>`;
const paragraphs=[
  'Mediante resolución de alcaldía 478/2025 se convoca una plaza de empleado/a de Servicios Múltiples en régimen laboral, a jornada completa.',
  'título de Graduado en E.S.O., Graduado Escolar, Formación Profesional de Grado Medio o equivalente',
  'Hallarse en posesión del carné de conducir clase B',
  'plazo de quince días naturales, a partir del siguiente al de su publicación',
  'ANEXO II.–TEMARIO',
  ...Array.from({length:12},(_,i)=>`Tema ${i+1}.–${i===8?'Geografía del Municipio de Fitero':'Materia oficial '+(i+1)}`),
];
const bases=`<h2>BOLETÍN Nº 8 - 13 de enero de 2026</h2><p class="a-denominacion">FITERO</p>${paragraphs.map(x=>`<p class="foral-f-parrafo-c">${x}</p>`).join('')}<p>Código del anuncio: L2516556</p>`;

test('Fitero imports the linked municipal call and its 12 official topics',()=>{
  const call=parseFiteroServices(page,bases,'2026-11-30T00:00:00.000Z');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.places,1);
  assert.equal(call.topics.length,12);
  assert.deepEqual(call.acceptedQualifications,['eso','fp-medio']);
  assert.equal(call.documents[0].url,FITERO_BASES);
  assert.throws(()=>parseFiteroServices(page,bases.replace('FITERO','PERALTA'),'2026-11-30T00:00:00.000Z'));
  assert.throws(()=>parseFiteroServices(page,bases.replace('conducir clase B','conducir clase C'),'2026-11-30T00:00:00.000Z'));
  assert.throws(()=>parseFiteroServices(page.replace(FITERO_BASES,'https://bon.navarra.es/other'),bases,'2026-11-30T00:00:00.000Z'));
});
