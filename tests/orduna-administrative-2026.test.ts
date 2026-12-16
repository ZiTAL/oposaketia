import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BASES_HASH,INDEX,NOTICE,NOTICE_HASH,PAGE,RESULTS,RESULTS_HASH,parseOrdunaAdministrative2026} from '../scripts/scrapers/orduna-administrative-2026';

const index=`<a href="${PAGE}">Administrativo/a</a>`;
const page=`<body>Administrativo/a <a href="${BASES}">Bases</a><a href="${NOTICE}">Convocatoria</a><a href="${RESULTS}">Resultados</a></body>`;
const bases='REFUERZO ADMINISTRATIVO DEL ÁREA DE URBANISMO, OBRAS Y SERVICIOS Subgrupo C1 Bachillerato o Formación Profesional de Grado Medio Perfil lingüístico C1C1 de euskera';
const notice='cubrir con carácter interino un puesto de Administrativo. Plazo: 16/10/2026 a 26/10/2026';
const results='RESULTADOS PROVISIONALES DE LA ENTREVISTA Y PUNTUACIÓN TOTAL';
const args=[index,page,bases,BASES_HASH,notice,NOTICE_HASH,results,RESULTS_HASH,'2026-12-16T00:00:00.000Z'] as const;

test('Orduña interim administrative call is tied to official bases, notice and provisional results',()=>{
  const call=parseOrdunaAdministrative2026(...args);
  assert.equal(call.sourceUrl,PAGE);assert.equal(call.places,1);assert.equal(call.group,'C1');
  assert.equal(call.deadline,'2026-10-26');assert.equal(call.status,'En curso');
  assert.equal(call.syllabusUrl,null);assert.equal(call.language?.level,'C1');
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,NOTICE,RESULTS]);
});

test('Orduña parser rejects missing listing or changed official evidence',()=>{
  assert.throws(()=>parseOrdunaAdministrative2026(index.replace(PAGE,INDEX),page,bases,BASES_HASH,notice,NOTICE_HASH,results,RESULTS_HASH,args[8]));
  assert.throws(()=>parseOrdunaAdministrative2026(index,page.replace(RESULTS,'/other'),bases,BASES_HASH,notice,NOTICE_HASH,results,RESULTS_HASH,args[8]));
  assert.throws(()=>parseOrdunaAdministrative2026(index,page+'<a href="/es-ES/Ayuntamiento/Empleopublico/2026administrativo/07-nombramiento.pdf">Nombramiento</a>',bases,BASES_HASH,notice,NOTICE_HASH,results,RESULTS_HASH,args[8]));
  assert.throws(()=>parseOrdunaAdministrative2026(index,page,bases,'0'.repeat(64),notice,NOTICE_HASH,results,RESULTS_HASH,args[8]));
  assert.throws(()=>parseOrdunaAdministrative2026(index,page,bases,BASES_HASH,notice,NOTICE_HASH,results,'0'.repeat(64),args[8]));
});
