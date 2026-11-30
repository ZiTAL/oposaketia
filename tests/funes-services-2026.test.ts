import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FUNES_BASES,parseFunesServices} from '../scripts/scrapers/funes-services-2026';

const page=`<body><h1>CONVOCATORIA 2 PLAZAS EMPLEADO SERVICIOS MULTIPLES</h1><a href="${FUNES_BASES}">BASES CONVOCATORIA</a></body>`;
const pdf='Número: 2026-0957 Fecha: 14/09/2026 ANEXO II.–TEMARIO';
const paragraphs=[
  'Resolución número 957, de fecha 14 de septiembre de 2026',
  'dos plazas en turno libre, a jornada completa, números 3-05 y 3-13',
  'Título de Educación Secundaria Obligatoria (ESO) o título de Graduado Escolar o Título declarado equivalente',
  'permiso de conducir en vigor, clase B',
  'treinta días hábiles contados a partir del siguiente al de la publicación',
  'ANEXO II.–TEMARIO',
  ...Array.from({length:5},(_,i)=>`Tema ${i+1}.–Tema administrativo ${i+1}`),
  ...Array.from({length:14},(_,i)=>`${i+1}. Tema profesional ${i+1}${i===13?' Seguridad vial':''}`),
];
const bon=`<h2>BOLETÍN Nº 195 - 1 de octubre de 2026</h2><p class="a-denominacion">FUNES</p>${paragraphs.map(x=>`<p class="foral-f-parrafo-c">${x}</p>`).join('')}`;

test('Funes retains only the verified two-place call and its 19 syllabus topics',()=>{
  const call=parseFunesServices(page,pdf,'a'.repeat(64),bon,'2026-11-30T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Funes');
  assert.equal(call.places,2);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.equal(call.topics.length,19);
  assert.equal(call.documents[0].sha256,'a'.repeat(64));
  assert.throws(()=>parseFunesServices(page.replace(FUNES_BASES,'https://example.com/bases.pdf'),pdf,'a'.repeat(64),bon,'2026-11-30T00:00:00Z'));
  assert.throws(()=>parseFunesServices(page,pdf,'a'.repeat(64),bon.replace('treinta días hábiles','quince días naturales'),'2026-11-30T00:00:00Z'));
});
