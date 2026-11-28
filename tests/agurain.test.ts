import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseAgurainPage,parseAgurainBases} from '../scripts/scrapers/agurain';

test('Agurain only follows the verified municipal bases, not the broken announcement',()=>{
  const document=(title:string,href:string)=>`<section class="documents"><a class="link" href="${href}">${title}</a></section>`;
  const title='Aguraingo udalean administrari lan-poltsa bat sortzeko prozesua arautzeko oinarriak';
  assert.equal(parseAgurainPage(document(title,'/documents/2843235/cf44dd5e-91bc-230a-9acd-b01b8a00722f')),
    'https://agurain.eus/documents/2843235/cf44dd5e-91bc-230a-9acd-b01b8a00722f');
  assert.throws(()=>parseAgurainPage(document(title,'https://example.com/bases.pdf')));
  assert.throws(()=>parseAgurainPage(document('Iragarkia: '+title,'/documents/9027967/071250d9-a271-8b2d-8b79-695bdeb08924')));
});

test('Agurain historical pool keeps the relative deadline unset and checks the actual bases',()=>{
  const bases='BASES POR LAS QUE SE HA DE REGIR EL PROCESO PARA LA CREACIÓN DE UNA BOLSA DE TRABAJO PARA TRABAJOS ADMINISTRATIVOS (AUX. ADMINISTRATIVO/A Y ADMINISTRATIVO/A) EN EL AYUNTAMIENTO DE AGURAIN. Graduado Escolar o equivalente para auxiliares; Bachiller o Grado o equivalente para administrativos. Perfil Lingüístico 2 (PL 2). El procedimiento de selección se realizará mediante concurso de méritos. En Agurain, a 28 de febrero de 2025.';
  const call=parseAgurainBases(bases,'https://agurain.eus/documents/2843235/cf44dd5e-91bc-230a-9acd-b01b8a00722f','a'.repeat(64),'2026-11-28T20:17:53Z');
  assert.equal(call.deadline,null);assert.equal(call.status,'Cerrada');assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].kind,'bases');assert.equal(call.places,null);
  assert.throws(()=>parseAgurainBases(bases.replace('AYUNTAMIENTO DE AGURAIN','AYUNTAMIENTO DE OTRO'),'https://agurain.eus/documents/test','a'.repeat(64),'2026-11-28T20:17:53Z'));
});
