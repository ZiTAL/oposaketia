import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseAltzagaCulture2026,BASES,CORRECTION,PROCESS} from '../scripts/scrapers/altzaga-culture-2026';

const now='2026-12-19T00:00:00.000Z';
const fixture=`<table>
  <tr><td>Expediente</td><td>GAZTERIA-KULTURA TEKNIKARIA OP01/2026</td></tr>
  <tr><td>Fase</td><td>Itsasondo eta Altzagako udaletako Gazteria eta Kultura teknikari lanpostua</td></tr>
  <tr><td>Bases generales</td><td><a href="${BASES}">BOG</a></td></tr>
  <tr><td>Periodo de inscripción</td><td>08/05/2026 - 04/06/2026</td></tr>
  <tr><td>Akats Zuzenketa GAO</td><td><a href="${CORRECTION}">PDF</a></td></tr>
</table>`;

test('Altzaga shared process records its closed window and official documents',()=>{
  const call=parseAltzagaCulture2026(fixture,now);
  assert.equal(call.sourceUrl,PROCESS);
  assert.equal(call.organization,'Ayuntamientos de Itsasondo y Altzaga');
  assert.equal(call.location,'Altzaga');
  assert.equal(call.deadline,'2026-06-04');
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,CORRECTION]);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.topics,[]);
});

test('Altzaga scraper rejects other processes and missing official documents',()=>{
  assert.throws(()=>parseAltzagaCulture2026(fixture.replace('OP01/2026','OP01/2025'),now));
  assert.throws(()=>parseAltzagaCulture2026(fixture.replace('Altzagako','Aramako'),now));
  assert.throws(()=>parseAltzagaCulture2026(fixture.replace(CORRECTION,'https://example.com/other.pdf'),now));
  assert.throws(()=>parseAltzagaCulture2026(fixture.replace('04/06/2026','05/06/2026'),now));
});
