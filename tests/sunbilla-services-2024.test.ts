import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BASES_HASH,parseSunbillaServices2024} from '../scripts/scrapers/sunbilla-services-2024';

const html=`<body><h1>Convocatorias</h1><p>PUESTO DE EMPLEO DE SERVICIOS MÚLTIPLES</p><p>Convocatoria para la constitución, a través de pruebas selectivas</p><a href="/pdf/convocatoria_servicios_multiples.pdf">Descargar convocatoria</a></body>`;
const pdf=`Resolución número 11 de 24 de octubre de 2024. relación de aspirantes al desempeño, mediante contratación temporal. Título de Bachillerato o Formación Profesional de Segundo Grado o Equivalente. B2 en capacidades Orales, B1 en capacidades escritas. permiso de conducir vehículos de la clase B. plazo de diez días naturales contados a partir del día siguiente. ANEXO III. –TEMARIO`;

test('Sunbilla historical call retains verified requirements and official bases',()=>{
  const call=parseSunbillaServices2024(html,pdf,BASES_HASH,'2026-12-21T00:00:00Z');
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
  assert.deepEqual(call.acceptedQualifications,['bachiller','fp-superior']);
  assert.equal(call.syllabusUrl,BASES);assert.equal(call.documents[0].url,BASES);
});

test('Sunbilla scraper rejects missing municipal link or changed bases',()=>{
  assert.throws(()=>parseSunbillaServices2024(html.replace('/pdf/convocatoria_servicios_multiples.pdf','/other.pdf'),pdf,BASES_HASH,'2026-12-21T00:00:00Z'));
  assert.throws(()=>parseSunbillaServices2024(html,pdf,'0'.repeat(64),'2026-12-21T00:00:00Z'));
});
