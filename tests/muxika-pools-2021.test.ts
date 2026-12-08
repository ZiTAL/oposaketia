import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseMuxikaPools2021} from '../scripts/scrapers/muxika-pools-2021';

const root='https://www.muxikakoudala.eus/es-ES/informacion-institucional/Trabajo/';
const specs=[
  ['Ayudante de cocina','2021AyudanteCocina/02-BOB_sukaldelaguntzaile.pdf','II-2576','a2c888cdf5d6197802671ea770f53dea0ded09abfd628c9b20d4fc7783c8ea73'],
  ['Ayudante de limpieza','2021AuxiliaresLimpieza/02-BOB_garbitzailelaguntzaile.pdf','II-2575','1dc251d99eb4211422cc4500785ddc781b81be0289e2c97c90562f52b38e0990'],
] as const;
const pages=specs.map(([title,path])=>`<title>Ayuntamiento de Muxika - ${title}</title><a href="${root+path}">Convocatoria y bases</a>`);
const documents=specs.map(([, ,notice,sha256])=>({text:`Ayuntamiento de Muxika BOB-2021a127-(${notice}) certificado de escolaridad o título equivalente mediante el sistema de concurso`,sha256}));
const now='2026-12-08T15:00:00Z';

test('Muxika keeps the two historical hiring pools separate and closed',()=>{
  const calls=parseMuxikaPools2021(pages,documents,now);
  assert.equal(calls.length,2);
  assert.equal(new Set(calls.map(call=>call.sourceUrl)).size,2);
  assert.ok(calls.every(call=>call.status==='Cerrada'&&call.deadline===null&&call.places===null&&call.topics.length===0));
});

test('Muxika rejects changed official bases or a missing municipal link',()=>{
  assert.throws(()=>parseMuxikaPools2021(pages,[{...documents[0],sha256:'0'.repeat(64)},documents[1]],now));
  assert.throws(()=>parseMuxikaPools2021([pages[0].replace(root+'2021AyudanteCocina/02-BOB_sukaldelaguntzaile.pdf','https://example.com/bases.pdf'),pages[1]],documents,now));
});
