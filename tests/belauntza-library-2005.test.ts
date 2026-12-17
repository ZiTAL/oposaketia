import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseBelauntzaLibrary2005,BASES,CORRECTION_1,CORRECTION_2,BOE} from '../scripts/scrapers/belauntza-library-2005';

const wrap=(text:string)=>`<div class="anuncioBog">${text}</div>`;
const bases=wrap('AYUNTAMIENTO DE BELAUNTZA Número de vacantes: 1 Grupo: B Perfil lingüístico: 4, preceptivo cualquier Diplomatura o Título Universitario de grado medio ANEXO I TEMARIO Tema 26.');
const first=wrap('Eskaerak Belauntzako Udaleko Alkateari zuzenduko zaizkio');
const second=wrap('Primer ejercicio: Obligatorio y eliminatorio Este ejercicio se valorará de 0 a 20 puntos dentro del plazo de 20 días naturales');
const boe='<body>BOE-A-2005-3624 una plaza de Bibliotecario y Dinamizador Cultural/Deportivo veinte días naturales</body>';
const now='2026-12-17T12:00:00Z';

test('Belauntza records only the verified 2005 historical call and all corrections',()=>{
  const call=parseBelauntzaLibrary2005(bases,first,second,boe,now);
  assert.equal(call.organization,'Ayuntamiento de Belauntza');
  assert.equal(call.places,1);
  assert.equal(call.group,'B (clasificación de 2005)');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.syllabusUrl,BASES);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,CORRECTION_1,CORRECTION_2,BOE]);
});

test('Belauntza stops if bases, a correction, or the BOE notice changes',()=>{
  assert.throws(()=>parseBelauntzaLibrary2005(bases.replace('Número de vacantes: 1','Número de vacantes: 2'),first,second,boe,now));
  assert.throws(()=>parseBelauntzaLibrary2005(bases,first.replace('Belauntzako','Antzuolako'),second,boe,now));
  assert.throws(()=>parseBelauntzaLibrary2005(bases,first,second.replace('20 puntos','10 puntos'),boe,now));
  assert.throws(()=>parseBelauntzaLibrary2005(bases,first,second,boe.replace('BOE-A-2005-3624','otro anuncio'),now));
});
