import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BOE,CORRECTION,GENERAL,SPECIFIC,parseAramaioStabilization2023,type OfficialPdf} from '../scripts/scrapers/aramaio-stabilization-2023';

const docs:[OfficialPdf,OfficialPdf,OfficialPdf,OfficialPdf]=[
  {sha256:'96f6f69ec622a684863ed62aa8e955dc831060c044cc99437e0d67f6c998c03a',text:'AYUNTAMIENTO DE ARAMAIO 2022-03440 Se convoca 1 plaza de la subescala de servicios especiales no se exige titulación mínima Se convoca 1 plaza correspondiente a personal laboral Diplomado Universitario, Ingeniero Técnico,'},
  {sha256:'270258545a841786620480aa9a558041d1e0e3a31f2789fb5e384244d4f0582f',text:'AYUNTAMIENTO DE ARAMAIO 2022-03438'},
  {sha256:'ffe66d5638079cf585eb0b5ad61237eca03b9919dd5d438d2221c2dfe9f88bbd',text:'AYUNTAMIENTO DE ARAMAIO 2023-01290 base 8.1'},
  {sha256:'04a85bb8fb0ef11a13715168eb005a055990c4b12df3eee2e06a7911690e51d5',text:'BOE-A-2023-16759 Una plaza de Operario/a de Servicios Múltiples Una plaza de Técnico/a Profesional Euskara veinte días hábiles'},
];

test('Aramaio preserves both historical calls and the corrected official document chain',()=>{
  const calls=parseAramaioStabilization2023(docs,'2026-12-19T00:00:00Z');
  assert.equal(calls.length,2);
  assert.deepEqual(calls.map(call=>call.places),[1,1]);
  assert.deepEqual(calls.map(call=>call.deadline),[null,null]);
  assert.deepEqual(calls.map(call=>call.status),['Cerrada','Cerrada']);
  assert.deepEqual(calls.map(call=>call.topics),[[],[]]);
  assert.deepEqual(calls[0].acceptedQualifications,[]);
  assert.deepEqual(calls[1].acceptedQualifications,['grado']);
  for(const call of calls)assert.deepEqual(call.documents.map(doc=>doc.url),[SPECIFIC,GENERAL,CORRECTION,BOE]);
});

test('Aramaio rejects altered PDFs or a notice lacking either plaza',()=>{
  assert.throws(()=>parseAramaioStabilization2023([{...docs[0],sha256:'0'.repeat(64)},...docs.slice(1)] as typeof docs,'2026-12-19T00:00:00Z'));
  assert.throws(()=>parseAramaioStabilization2023([docs[0],docs[1],docs[2],{...docs[3],text:docs[3].text.replace('Una plaza de Técnico/a Profesional Euskara','')}],'2026-12-19T00:00:00Z'));
});
