import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseSesmaAuxAdmin2024} from '../scripts/scrapers/sesma-aux-admin-2024';

const now='2026-12-20T12:00:00Z';
const html=`<body><h2>BOLETÍN Nº 29 - 8 de febrero de 2024</h2>
<p class="a-denominacion">SESMA</p>
<p>Resolución número 394, de 23 de noviembre de 2023</p>
<p>relación de aspirantes a desempeñar el puesto de auxiliar administrativo al servicio del Ayuntamiento de Sesma</p>
<p>Las plazas estarán dotadas con las retribuciones del nivel D</p>
<p>Graduado Escolar, Formación Profesional de Primer Grado o equivalente</p>
<p>El plazo de presentación de solicitudes será de 15 días naturales</p>
<p>ANEXO II.–TEMARIO</p>
<p>1.–La Ley 39/2015</p><p>2.–Ley 40/2015</p><p>3.–La Ley 7/1985</p>
<p>4.–Ley Foral 6/1990</p><p>5.–Decreto Foral Legislativo 1/2017</p>
<p>6.–Ley Foral 17/2020</p><p>7.–Ley foral 2/2018</p><p>8.–Ley Foral 2/1995</p></body>`;

test('Sesma imports the documented candidate pool without inventing places or a deadline',()=>{
  const call=parseSesmaAuxAdmin2024(html,now);
  assert.equal(call.sourceUrl,BASES);
  assert.equal(call.organization,'Ayuntamiento de Sesma');
  assert.equal(call.places,null);
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.topics.length,8);
  assert.equal(call.documents[0].kind,'bases');
  assert.throws(()=>parseSesmaAuxAdmin2024(html.replace('SESMA','OTRA'),now));
  assert.throws(()=>parseSesmaAuxAdmin2024(html.replace('15 días naturales','20 días naturales'),now));
  assert.throws(()=>parseSesmaAuxAdmin2024(html.replace('8.–Ley Foral 2/1995','8.–Otro tema'),now));
});
