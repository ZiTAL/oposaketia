import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseSeguraMultitask2022} from '../scripts/scrapers/segura-multitask-2022';

const specific='AYUNTAMIENTO DE SEGURA TRABAJADOR/A MULTI TAREAS: Se convocan dos (2) plazas turno libre, de acuerdo con la siguiente distribución: Sistema de selección: Concurso. Título: Graduado escolar o equivalente. Perfil lingüístico: PL 2, preceptivo.';
const general='Deberán presentarse en el plazo de veinte (20) días hábiles';
const specificHash='5e2f0a9e50af99151d69e795ebb707160735305adfdd62e4bddc70864f690a31';
const generalHash='eaa73f38bb0ba6757f24406baba6d118336f4e7a77e37411ded69ceddec588ff';
const now='2026-12-07T00:00:00.000Z';

test('Segura records only the closed two-post call and leaves the absolute deadline unknown',()=>{
  const call=parseSeguraMultitask2022(specific,specificHash,general,generalHash,now);
  assert.equal(call.organization,'Ayuntamiento de Segura');
  assert.equal(call.places,2);
  assert.equal(call.group,'AP');
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents.length,2);
});

test('Segura stops on changed bases or missing evidence of open access',()=>{
  assert.throws(()=>parseSeguraMultitask2022(specific,'0'.repeat(64),general,generalHash,now));
  assert.throws(()=>parseSeguraMultitask2022(specific.replace('turno libre','promoción interna'),specificHash,general,generalHash,now));
});
