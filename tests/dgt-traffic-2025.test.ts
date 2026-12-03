import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseDgtTraffic2025,DETAIL,DESTINATIONS} from '../scripts/scrapers/dgt-traffic-2025';

const index=`<a href="${DETAIL}">OEP 2025</a>`;
const detail=`<main>OEP 2025<a href="${DESTINATIONS}">Destinos</a></main>`;
const bases='<html><body>BOE-A-2025-27061. Se convocan cien plazas de acceso libre, y cuarenta y ocho por promoción interna. Requisito: título de Bachiller o Técnico. El programa que ha de regir los procesos selectivos se incluye como anexo I.</body></html>';
const destinations=`RELACIÓN DE PUESTOS DE TRABAJO OFERTADOS A LA VII PROMOCIÓN
ESPECIALIDAD DE TRÁFICO. ACCESO LIBRE
JPT ARABA/ÁLAVA VITORIA-GASTEIZ EXAMINADOR/EXAMINADORA 18 1 11.412,94
JPT BIZKAIA BILBAO EXAMINADOR/EXAMINADORA 18 2 11.412,94
JPT GIPUZKOA DONOSTIA-SAN SEBASTIAN EXAMINADOR/EXAMINADORA 18 5 11.412,94`;
const now='2026-12-03T12:00:00.000Z';

test('DGT imports only documented Euskadi destinations of the closed access-free process',()=>{
  const calls=parseDgtTraffic2025(index,detail,bases,destinations,'a'.repeat(64),now);
  assert.deepEqual(calls.map(call=>[call.province,call.places]),[['Araba / Álava',1],['Bizkaia',2],['Gipuzkoa',5]]);
  assert.ok(calls.every(call=>call.status==='Cerrada'&&call.deadline===null));
  assert.ok(calls.every(call=>call.documents.length===2&&call.syllabusUrl));
  assert.ok(calls.every(call=>call.topics.length===0));
  assert.throws(()=>parseDgtTraffic2025(index,detail,bases,destinations.replace('JPT BIZKAIA BILBAO EXAMINADOR/EXAMINADORA 18 2','JPT BIZKAIA BILBAO EXAMINADOR/EXAMINADORA 18 1'),'a'.repeat(64),now));
  assert.throws(()=>parseDgtTraffic2025(index,detail,bases.replace('Bachiller o Técnico','Graduado'),destinations,'a'.repeat(64),now));
  assert.throws(()=>parseDgtTraffic2025(index,detail.replace(DESTINATIONS,'https://example.com/other.pdf'),bases,destinations,'a'.repeat(64),now));
});
