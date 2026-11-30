import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CADREITA_BANDO,CADREITA_BASES,parseCadreita} from '../scripts/scrapers/cadreita';

const page=`<h1>Encargado de Brigada Municipal</h1><a href="${CADREITA_BASES}">Bases</a><a href="${CADREITA_BANDO}">Bando Municipal</a>`;
const topics=Array.from({length:14},(_,i)=>`${i+1}.– Gai ${i+1}.`).join('\n\n');
const bases=`UNA PLAZA DE ENCARGADO DE BRIGADA DEL AYUNTAMIENTO DE CADREITA\nconcurso- oposición\ntítulo de Bachiller, del título de FPII\ncarnet de conducir, clase B1\nANEXO II\n${topics}\f`;
const bando='AYUNTAMIENTO DE CADREITA. PLAZO PARA APUNTARSE: Hasta las 14:00 horas, del día 12 de noviembre de 2024.';
const now='2026-11-30T12:00:00Z';

test('Cadreita keeps one historical municipal post and its fourteen published topics',()=>{
  const call=parseCadreita(page,bases,'bases-sha',bando,'bando-sha',now);
  assert.equal(call.organization,'Ayuntamiento de Cadreita');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2024-11-12');
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.acceptedQualifications,['bachiller','fp-superior']);
  assert.equal(call.topics.length,14);
  assert.equal(call.documents[0].sha256,'bases-sha');
});

test('Cadreita rejects missing official bases, altered issuer or incomplete syllabus',()=>{
  assert.throws(()=>parseCadreita(page.replace(CADREITA_BASES,'/wrong.pdf'),bases,'sha',bando,'sha',now));
  assert.throws(()=>parseCadreita(page,bases.replace('AYUNTAMIENTO DE CADREITA','AYUNTAMIENTO DE OTRO'),'sha',bando,'sha',now));
  assert.throws(()=>parseCadreita(page,bases.replace('14.– Gai 14.','15.– Gai 15.'),'sha',bando,'sha',now));
});
