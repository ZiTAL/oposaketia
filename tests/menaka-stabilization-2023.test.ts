import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BOE,INDEX,parseMenakaStabilization2023} from '../scripts/scrapers/menaka-stabilization-2023';

const root='https://www.xn--meaka-pta.eus/es-ES/Tramites/Paginas/';
const specs=[
  ['ope-auxiliar-administrativo.aspx','Auxiliar administrativo/a','PL2P','Una plaza de Auxiliar Administrativo'],
  ['ope-auxiliar-bibliotecario.aspx','Auxiliar bibliotecario/a','PL2NP','Una plaza de Auxiliar de Biblioteca'],
  ['ope-operario-servicios-multiples.aspx','Empleado/a Servicios Múltiples','PL1NP','Una plaza de Empleado de Servicios Múltiples'],
];
const index=`<body>Proceso de Estabilización de Empleo Listado de plazas <a href="${BOE}">Bases BOE</a>${specs.map(([slug])=>`<a href="${root+slug}">Documentación</a>`).join('')}</body>`;
const pages=specs.map(([,title,profile])=>`<title>Ayuntamiento de Meñaka - ${title}</title><body>Turno libre ${profile} Fecha inicio: 28/03/2023 Fecha fin: 27/04/2023 <a href="${BOE}">Bases BOE</a></body>`);
const notice=`Ayuntamiento de Meñaka (Bizkaia) BOE-A-2023-7814 sistema de concurso veinte días hábiles ${specs.map(([, , ,title])=>title).join(' ')}`;
const digest='96023d57b06cc8c43774999d1ff89a39994a9daccedc9119568a1438fb434cad';
const now='2026-12-08T15:00:00Z';

test('Meñaka extracts three closed calls with separate process URLs',()=>{
  const calls=parseMenakaStabilization2023(index,pages,notice,digest,now);
  assert.equal(calls.length,3);
  assert.equal(new Set(calls.map(call=>call.sourceUrl)).size,3);
  assert.deepEqual(calls.map(call=>call.deadline),['2023-04-27','2023-04-27','2023-04-27']);
  assert.ok(calls.every(call=>call.status==='Cerrada'&&call.places===1&&call.topics.length===0));
});

test('Meñaka rejects a changed BOE document or missing municipal process',()=>{
  assert.throws(()=>parseMenakaStabilization2023(index,pages,notice,'0'.repeat(64),now));
  assert.throws(()=>parseMenakaStabilization2023(index,pages.map((page,i)=>i===1?page.replace('PL2NP','PL1NP'):page),notice,digest,now));
  assert.throws(()=>parseMenakaStabilization2023(index.replace(INDEX,'x').replace(root+'ope-auxiliar-administrativo.aspx','https://example.com/other'),pages,notice,digest,now));
});
