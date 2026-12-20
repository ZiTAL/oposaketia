import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseCarcarAdmin2022} from '../scripts/scrapers/carcar-admin-2022';

const title='Convocatoria para la provisión, mediante concurso-oposición, de vacantes de puestos correspondientes al proceso extraordinario de estabilización y consolidación de empleo temporal, según lo dispuesto en la Ley 20/2021, de 28 de diciembre, de medidas urgentes para la reducción de la temporalidad en el empleo público';
const summary=`<div><p id="numero_boletin">BOLETÍN Nº 225 - 14 de noviembre de 2022</p><p class="b-ambito">2. Administración Local de Navarra</p><p class="b-seccion">2.1. Oposiciones y concursos. Oferta Pública de Empleo</p><p class="b-denominacion">CÁRCAR</p><p><a href="/es/anuncio/-/texto/2022/225/4">${title}</a></p></div>`;
const topics=Array.from({length:18},(_,index)=>`${index+1}.–${index===0?'El padrón municipal':index===17?'Orden Foral 50/2016':'Materia oficial'} y normativa.`);
function article(rows=topics,education='Bachillerato, Formación Profesional de Segundo Grado o equivalente'){
  return `<h2>BOLETÍN Nº 225 - 14 de noviembre de 2022</h2><p class="a-ambito">2. Administración Local de Navarra</p><p class="a-seccion">2.1. Oposiciones y concursos. Oferta Pública de Empleo</p><p class="a-denominacion">CÁRCAR</p><p class="a-titulo">${title}</p><p class="foral-f-parrafo-c">El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación.</p>${['ENTIDAD LOCAL CONVOCANTE','AYUNTAMIENTO DE CÁRCAR','1','Oficial administrativo','C','Funcionario','Completa',education,'Ninguno','Ninguno','Oficial administrativo','1'].map(value=>`<p class="tablas-c8-izquierda-c">${value}</p>`).join('')}<p class="foral-f-titulo4-t8-c">6.–Temario.</p>${rows.map(row=>`<p class="foral-f-parrafo-c">${row}</p>`).join('')}<p class="foral-f-titulo4-t8-c">7.–Ficha web de la convocatoria del portal de la entidad local.</p>`;
}

test('Cárcar 2022 historical call requires the BON identity, qualifications and all 18 topics',()=>{
  const call=parseCarcarAdmin2022(summary,article(),'2026-12-20T00:00:00Z');
  assert.equal(call.sourceId,'carcar-admin-2022');
  assert.equal(call.organization,'Ayuntamiento de Cárcar');
  assert.equal(call.places,1);
  assert.equal(call.group,'C');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.topics.length,18);
  assert.deepEqual(call.acceptedQualifications,['bachiller','fp-superior']);
  assert.equal(call.documents[0].url,'https://bon.navarra.es/es/anuncio/-/texto/2022/225/4');
  assert.throws(()=>parseCarcarAdmin2022(summary.replace('CÁRCAR','ATEZ'),article(),'2026-12-20T00:00:00Z'));
  assert.throws(()=>parseCarcarAdmin2022(summary,article(topics.slice(0,-1)),'2026-12-20T00:00:00Z'));
  assert.throws(()=>parseCarcarAdmin2022(summary,article(topics,'ESO'),'2026-12-20T00:00:00Z'));
});
