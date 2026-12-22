import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseTvcpBases,parseTvcpList} from '../scripts/scrapers/tvcp';

const now='2026-11-24T09:00:00.000Z';
const base='https://hkee-tvcp.eus/wp-content/uploads/20260720_Ebazpena_EBAZPENA-RESOLUCION-2026-';
const html=`<h1>Información sobre procesos selectivos</h1>${['0053','0054','0055'].map(code=>`<div class="linea_descarga"><span class="texto_descarga"><strong>RESOLUCIÓN 2026-${code}</strong> de 20 de julio, de la presidenta del Tribunal Vasco de Cuentas Públicas por la que se convoca un proceso selectivo para la creación de bolsas de trabajo de ${code==='0055'?'Administrativo/a':code==='0054'?'Técnico/a Informático/a':'Técnico/a de Administración General'}.</span><div class="link_descarga"><a href="${base}${code}.pdf">Descargar</a></div></div>`).join('')}<div class="linea_descarga"><span class="texto_descarga">RESOLUCIÓN 2026-0003 por la que se designa el tribunal</span><a href="${base}0003.pdf">Descargar</a></div>`;
const bases=(code:string,extra='')=>`Tribunal Vasco de Cuentas Públicas 2026-${code}. El desempeño temporal del puesto se desarrollará en la sede del Tribunal Vasco de Cuentas Públicas en Vitoria-Gasteiz. Los nombramientos estarán referidos al Grupo C, subgrupo C1, en función de la necesidad. Tercera. Requisitos para participar en el proceso selectivo. e) Titulación: estar en posesión del título de Bachiller, Técnico/a o titulación equivalente, debidamente acreditada. f) Las personas aspirantes con titulación extranjera. Cuarta. Presentación de solicitudes. El plazo para presentar solicitudes será de 10 días, desde el 28 de julio hasta el 11 de agosto de 2026 incluido. BAREMO DE MÉRITOS CONCURSO.${extra}`;

test('TVCP discovers convocatoria resolutions from the official listing without fixed codes',()=>{
 const listings=parseTvcpList(html);
 assert.deepEqual(listings.map(item=>item.code),['2026-0053','2026-0054','2026-0055']);
 assert.equal(listings[2].title,'Bolsa de trabajo de Administrativo/a');
 assert.equal(listings[0].url,`${base}0053.pdf`);
 assert.throws(()=>parseTvcpList(html.replace(`${base}0054.pdf`,`${base}0055.pdf`)));
 assert.throws(()=>parseTvcpList(html.replace('RESOLUCIÓN 2026-0055','RESOLUCIÓN 2026-0054')));
 assert.equal(parseTvcpList(html.replace('por la que se convoca un proceso selectivo','por la que se designa el tribunal')).length,2);
});

test('TVCP reads a newly listed resolution with its absolute deadline and extracted requirement',()=>{
 const listing=parseTvcpList(`<h1>Información sobre procesos selectivos</h1><div class="linea_descarga"><span class="texto_descarga">RESOLUCIÓN 2027-0001 de 8 de enero, de la presidenta del Tribunal Vasco de Cuentas Públicas por la que se convoca un proceso selectivo para la creación de una bolsa de trabajo de Gestor/a de Sistemas.</span><div class="link_descarga"><a href="https://hkee-tvcp.eus/wp-content/uploads/20270108_RESOLUCION-2027-0001.pdf">Descargar</a></div></div>`)[0];
 const text=bases('0055').replace(/2026-0055/g,'2027-0001').replace('11 de agosto de 2026','24 de enero de 2027');
 const call=parseTvcpBases(listing,text,'a'.repeat(64),'2027-01-10T00:00:00.000Z');
 assert.equal(call.title,'Bolsa de trabajo de Gestor/a de Sistemas');
 assert.equal(call.deadline,'2027-01-24');assert.equal(call.status,'Abierta');
 assert.equal(call.educationText,'Estar en posesión del título de Bachiller, Técnico/a o titulación equivalente, debidamente acreditada.');
 assert.deepEqual(call.acceptedQualifications,['bachiller']);
 assert.equal(call.province,'Araba / Álava');assert.equal(call.language,null);
 assert.equal(call.syllabusUrl,null);assert.deepEqual(call.topics,[]);
 assert.equal(call.documents[0].url,listing.url);
});

test('TVCP uses the absolute deadline and leaves merit-only pools without a syllabus',()=>{
 const listing={code:'2026-0055',title:'Bolsa de trabajo de Administrativo/a',url:`${base}0055.pdf`};
 const call=parseTvcpBases(listing,bases('0055'),'a'.repeat(64),now);
 assert.equal(call.deadline,'2026-08-11');
 assert.equal(call.status,'Cerrada');
 assert.equal(call.group,'C1');
 assert.equal(call.province,'Araba / Álava');
 assert.equal(call.language,null);
 assert.equal(call.syllabusUrl,null);
 assert.deepEqual(call.topics,[]);
 assert.equal(call.documents[0].url,`${base}0055.pdf`);
 assert.throws(()=>parseTvcpBases(listing,bases('9999'),'a'.repeat(64),now));
 const undated=parseTvcpBases(listing,bases('0055').replace(/El plazo.*?incluido\./,''),'a'.repeat(64),now);
 assert.equal(undated.deadline,null);assert.equal(undated.status,'Pendiente de confirmar');
});
