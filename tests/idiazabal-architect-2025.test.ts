import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,PAGE,parseIdiazabalArchitect2025} from '../scripts/scrapers/idiazabal-architect-2025';

const html=`<div class="journal-content-article">Idiazabalgo eta Ormaiztegiko udalerako Arkitekto lanpostua <a href="${BASES.replace('https://www.idiazabal.eus','')}">Oinarriak</a> GAO 2026-03-24</div>`;
const bases='una (1) plaza para los Ayuntamientos de Idiazabal e Ormaiztegi Grupo: A1. Grado en arquitectura superior Perfil lingüístico: 4 preceptivo. Dedicación: Completa (80 % Ayuntamiento de Idiazabal, dentro del plazo de 20 días hábiles TEMARIO GENERAL TEMARIO ESPECÍFICO';
const digest='3c3ab1e67b158249cfd19e0ed5e2702d13024aa3ddb5fa4bd9b56123c2b95adf';
const now='2026-12-17T07:08:17.000Z';

test('Idiazabal records only the verified shared architect post',()=>{
  const call=parseIdiazabalArchitect2025(html,bases,digest,now);
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.organization,'Ayuntamientos de Idiazabal y Ormaiztegi');
  assert.equal(call.places,1);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.syllabusUrl,BASES);
  assert.deepEqual(call.acceptedQualifications,['arquitectura']);
  assert.equal(call.documents[0]?.sha256,digest);
});

test('Idiazabal rejects missing, unrelated or changed evidence',()=>{
  assert.throws(()=>parseIdiazabalArchitect2025(html.replace(BASES.replace('https://www.idiazabal.eus',''),'/other.pdf'),bases,digest,now));
  assert.throws(()=>parseIdiazabalArchitect2025(html,bases.replace('una (1) plaza','una (2) plazas'),digest,now));
  assert.throws(()=>parseIdiazabalArchitect2025(html,bases,'0'.repeat(64),now));
});
