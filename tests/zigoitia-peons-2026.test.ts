import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NOTICE,parseZigoitiaPeons2026} from '../scripts/scrapers/zigoitia-peons-2026';

const text=`Nº expediente: 681/2026
contratación de 2 peones durante 3 meses
empleo gestionada por Lanbide a partir del 3 de diciembre de 2026
Estar en desempleo, inscrita y de alta como demandante de empleo en Lanbide
Figurar en el Padrón Municipal
No haber sido contratada en las convocatorias de promoción de empleo y de contratación de personas jóvenes del año 2025
Conocimientos de euskera 5 puntos (mínimo B1 o equivalente)`;
const sha='fb100122b145a2810e6bd6a7ac61deb823b7d7b6290b9c764507e071213b7f56';

test('Zigoitia preserves the two hires without inventing a deadline or education requirement',()=>{
  const call=parseZigoitiaPeons2026(text,sha,'2026-12-04T00:00:00Z');
  assert.equal(call.places,2);
  assert.equal(call.deadline,null);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.syllabusUrl,null);
  assert.equal(call.documents[0].url,NOTICE);
  assert.doesNotMatch(call.requirements.join(' '),/euskera|B1/i);
});

test('Zigoitia rejects a changed or unrelated notice',()=>{
  assert.throws(()=>parseZigoitiaPeons2026(text,'0'.repeat(64),'2026-12-04T00:00:00Z'));
  assert.throws(()=>parseZigoitiaPeons2026(text.replace('681/2026','other'),sha,'2026-12-04T00:00:00Z'));
});
