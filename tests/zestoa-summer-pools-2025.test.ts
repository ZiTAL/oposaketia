import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseZestoaSummerPools2025} from '../scripts/scrapers/zestoa-summer-pools-2025';

const text=`AYUNTAMIENTO DE ZESTOA GAO-I-2025-01081 las siguientes 4 bolsas de trabajo
Bolsa de trabajo de monitor@s de colonias abiertas.
Bolsa de trabajo del/de la coordinador(@) de colonias
Bolsa de trabajo de monitor@s deportivos de colonias de-
Bolsa de trabajo del/de la coordinador(@) de colonias de-
título de Educación Secundaria lingüístico C1 de euskera
Diploma de monitora o monitor de tiempo libre infantil o ju-
Haber finalizado la titulación en Ciclo Superior
Haber superado los 2 primeros años del Grado en Educa-
Eskabideak aurkezteko 20 laneguneko epea egongo da
Para presentar las solicitudes habrá un plazo de 20 días
contar desde el siguiente a la publicación de estas bases`;
const sha='af02e2a77b38d4990a5ce19ce08774f65e0187a4689d66ff82a6a4dee9b19dc7';
const now='2026-12-17T00:00:00Z';

test('Zestoa keeps all four historical pools distinct without fixed places or invented deadlines',()=>{
  const calls=parseZestoaSummerPools2025(text,sha,now);
  assert.equal(calls.length,4);
  assert.equal(new Set(calls.map(call=>call.id)).size,4);
  for(const call of calls){
    assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
    assert.equal(call.places,null);assert.equal(call.syllabusUrl,null);
    assert.equal(call.documents[0].url,BASES);
    assert.deepEqual(call.language,{name:'euskera',level:'C1'});
  }
  assert.equal(calls[0].requirements.length,3);
  assert.match(calls[1].requirements.at(-1)!,/tiempo libre/);
  assert.equal(calls[2].requirements.length,3);
  assert.match(calls[3].requirements.at(-1)!,/Ciclo Superior/);
});

test('Zestoa rejects changed or unrelated bases',()=>{
  assert.throws(()=>parseZestoaSummerPools2025(text,'0'.repeat(64),now));
  assert.throws(()=>parseZestoaSummerPools2025(text.replace('AYUNTAMIENTO DE ZESTOA','AYUNTAMIENTO DE OTRO'),sha,now));
  assert.throws(()=>parseZestoaSummerPools2025(text.replace('las siguientes 4 bolsas de trabajo','otras bolsas'),sha,now));
});
