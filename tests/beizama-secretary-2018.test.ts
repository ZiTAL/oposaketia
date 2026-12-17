import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseBeizamaSecretary2018} from '../scripts/scrapers/beizama-secretary-2018';

const html=`<main>2018/03/27 Albiztur eta Beizama udalerriek osatzen duten udal elkarteko Idazkaritza lanposturako deialdia. <a href="${BASES}">Informazio gehiago</a></main>`;
const bases='AGRUPACIÓN MUNICIPIOS ALBIZTUR-BEIZAMA cobertura temporal, mediante nombramiento interino mediante el sistema de concurso-oposición Grupo de clasificación: A1 título universitario de licenciatura o grado Perfil lingüístico: 4, preceptivo TEMARIO';
const digest='e0793e1ca84b2d5bc167b6ef708415bf6f64e639835475557a01f055db7e8d57';
const now='2026-12-17T01:06:00Z';

test('Beizama records only the verified historical shared secretary call',()=>{
  const call=parseBeizamaSecretary2018(html,bases,digest,now);
  assert.equal(call.organization,'Agrupación de municipios Albiztur-Beizama');
  assert.equal(call.places,1);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.documents[0].sha256,digest);
});

test('Beizama stops on a missing link, altered bases, or changed PDF',()=>{
  assert.throws(()=>parseBeizamaSecretary2018(html.replace(BASES,'/other.pdf'),bases,digest,now));
  assert.throws(()=>parseBeizamaSecretary2018(html,bases.replace('A1','A2'),digest,now));
  assert.throws(()=>parseBeizamaSecretary2018(html,bases,'0'.repeat(64),now));
});
