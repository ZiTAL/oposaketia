import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BASES,PAGE,parseOrdiziaElectrician2026} from '../scripts/scrapers/ordizia-electrician-2026';

const now='2026-12-17T15:00:00Z';
const pdfHash='dea0d7b4546b15adc7256b75685fd6478cc1c9bd84e326a07a26d41a49424f56';
const html=`<body><h1>Elektrikari Arduraduna</h1><a href="${BASES}">2023ko EPEri dagokion Elektrikari Arduradun plaza</a><p>Izena emateko epea 2026/12/02 - 2026/12/31</p></body>`;
const pdf='AYUNTAMIENTO DE ORDIZIA una (1) plaza de Encargado/a Electricista Grupo de clasificación: C2 Graduado en Educación Secundaria Obligatoria Perfil lingüístico: B2/B2 TEMARIO GENERAL TEMARIO ESPECÍFICO';

test('Ordizia imports only the verified electrician call',()=>{
  const call=parseOrdiziaElectrician2026(html,pdf,pdfHash,now);
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.status,'Abierta');
  assert.equal(call.deadline,'2026-12-31');
  assert.equal(call.places,1);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.deepEqual(call.language,{name:'euskera',level:'B2'});
  assert.equal(call.syllabusUrl,BASES);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES]);
  assert.equal(parseOrdiziaElectrician2026(html,pdf,pdfHash,'2027-01-01T00:00:00Z').status,'Cerrada');
});

test('Ordizia rejects changed bases, page dates and unrelated document links',()=>{
  assert.throws(()=>parseOrdiziaElectrician2026(html,pdf,'0'.repeat(64),now));
  assert.throws(()=>parseOrdiziaElectrician2026(html.replace(BASES,'https://evil.example/bases.pdf'),pdf,pdfHash,now));
  assert.throws(()=>parseOrdiziaElectrician2026(html.replace('2026/12/31','2027/01/31'),pdf,pdfHash,now));
});

test('Ordizia inventory limits coverage to the electrician call',()=>{
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[]}>;
  const entry=entries.find(item=>item.id==='municipality-ordizia');
  assert.equal(entry?.status,'connected-partial');
  assert.deepEqual(entry?.sourceIds,['ordizia-electrician-2026']);
});
