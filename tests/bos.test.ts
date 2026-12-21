import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseBosAuditions,parseBosBases} from '../scripts/scrapers/bos';

const now='2026-11-24T12:00:00.000Z';
const urls={
 ENT202605:'https://www.bilbaorkestra.eus/wp-content/uploads/2026/12/1ENT202605-Solista-de-trompa3a-deftvas.pdf',
 ENT202604:'https://www.bilbaorkestra.eus/wp-content/uploads/2026/09/1ENT202604-Ayuda-de-solista-de-contrabajo-deftvas-AZKENA-1.pdf',
 ENT202603:'https://www.bilbaorkestra.eus/wp-content/uploads/2026/09/1ENT202603-Solista-de-contrabajo-deftvas-AZKENA.pdf',
 ENT202602:'https://www.bilbaorkestra.eus/wp-content/uploads/2026/08/1ENT202602-Violonchelo-tutti-deftvas.pdf',
};

test('BOS discovers new auditions from its current list and ignores applicant results',()=>{
 const html=`<h1>Personal Músico</h1><h2>Procesos selectivos en curso</h2>${Object.entries(urls).map(([code,url])=>`<div class="row audiciones"><h3>Audición (${code})</h3><ul><li><a href="/resultados-${code}.pdf">Resultados de aspirantes</a></li></ul><p><a class="btn" href="${url}">Convocatoria en PDF</a></p></div>`).join('')}`;
 const listings=parseBosAuditions(html);
 assert.deepEqual(listings.map(item=>item.code),['ENT202605','ENT202604','ENT202603','ENT202602']);
 assert.equal(listings[0].pdfUrl,urls.ENT202605);
 assert.throws(()=>parseBosAuditions(html.replace(urls.ENT202603,'https://example.org/foreign.pdf')));
});

test('BOS reads vacancies and application close from its own PDF and links repertoire',()=>{
 const listing={code:'ENT202602',title:'Violonchelo tutti',pdfUrl:urls.ENT202602};
 const text='Fundación Juan Crisóstomo de Arriaga-Orquesta Sinfónica de Bilbao. Violonchelo tutti. Código: ENT202602. Número de vacantes : 2. Título exigido: Título de grado medio de música. Izena emateko epea 2026eko irailaren 30ean amaituko da. II. Eranskina Anexo II. Repertorio orquestal.';
 const call=parseBosBases(listing,text,'a'.repeat(64),now);
 assert.equal(call.places,2);assert.equal(call.deadline,'2026-09-30');assert.equal(call.status,'En curso');
 assert.equal(call.province,'Bizkaia');assert.equal(call.syllabusUrl,urls.ENT202602);
 assert.deepEqual(call.topics,[]);assert.deepEqual(call.acceptedQualifications,[]);
 assert.throws(()=>parseBosBases(listing,text.replace('ENT202602','ENT202999'),'a'.repeat(64),now));
});

test('BOS reads a newly listed audition without a hardcoded process profile',()=>{
 const listing={code:'ENT202605',title:'Solista de trompa con obligación de trompa tercera',pdfUrl:urls.ENT202605};
 const text='Fundación Juan Crisóstomo de Arriaga-Orquesta Sinfónica de Bilbao. Código: ENT202605. Número de vacantes : 1. El plazo de inscripción, finalizará el día 24 de enero de 2027. Título exigido: Título de grado medio de música. II. Eranskina Anexo II Annex II.';
 const call=parseBosBases(listing,text,'b'.repeat(64),now);
 assert.equal(call.title,listing.title);assert.equal(call.places,1);assert.equal(call.deadline,'2027-01-24');assert.equal(call.status,'Abierta');
});
