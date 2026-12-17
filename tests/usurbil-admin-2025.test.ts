import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,PAGE,parseUsurbilAdmin2025} from '../scripts/scrapers/usurbil-admin-2025';

const html=`<html><head><title>Administraria - Usurbil - Usurbil</title></head><body><p>2025·04·09</p><div class="desarrollo"><p>Administraria</p><p>Deialdia eta oinarriak: <a href="${BASES}">Gipuzkoako Aldizkari Ofiziala</a></p><p>Eskaerak aurkezteko epea: apirilaren 22tik maiatzaren 20a, biak barne.</p></div></body></html>`;
const bases='AYUNTAMIENTO DE USURBIL una (1) plaza de administrativo/a Subgrupo C1 Título de Bachiller, Técnico o equivalente Perfil Lingüístico 3 o equivalente TEMARIO GENERAL TEMARIO ESPECÍFICO';
const digest='62a170561d1b395a3ebdd31d84485c3feed796522a64448e44c8a3619653f438';
const now='2026-12-17T14:30:33Z';

test('Usurbil imports only the verified administrator call with its closed application window',()=>{
  const call=parseUsurbilAdmin2025(html,bases,digest,now);
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.organization,'Ayuntamiento de Usurbil');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2025-05-20');
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.acceptedQualifications,['bachiller','fp-medio']);
  assert.equal(call.language?.level,'C1');
  assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.documents[0]?.sha256,digest);
});

test('Usurbil rejects a changed bases link, application window or PDF',()=>{
  assert.throws(()=>parseUsurbilAdmin2025(html.replace(BASES,'https://example.org/bases.pdf'),bases,digest,now));
  assert.throws(()=>parseUsurbilAdmin2025(html.replace('maiatzaren 20a','maiatzaren 21a'),bases,digest,now));
  assert.throws(()=>parseUsurbilAdmin2025(html,bases,'0'.repeat(64),now));
});
