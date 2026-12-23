import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseLosArcosPosts} from '../scripts/scrapers/los-arcos';

const now='2026-12-23T15:00:00.000Z';
const home='https://www.losarcos.es';
const post=(id:number,date:string,slug:string,title:string,body:string)=>({
  id,date,link:`${home}/noticias/${slug}/`,title:{rendered:title},content:{rendered:body,protected:false},
});

test('Los Arcos discovers municipal employment notices from the official WordPress feed',()=>{
  const et=post(22964,'2026-07-03T13:25:57','contratacion-temporal-educador-a-social','Contratación Temporal: Educador/a Social o Trabajador/a Social al servicio del Ayuntamiento de Los Arcos',`
    <p>Convocatoria para constituir una relación de aspirantes al desempeño mediante contratación temporal del puesto de EDUCADOR/A SOCIAL O TRABAJADOR/A SOCIAL del Ayuntamiento de Los Arcos.</p>
    <a href="https://www.losarcos.es/wp-content/uploads/2026/06/Bases-Convocatoria-TE-Social.pdf">Bases Convocatoria TE Social Programa Comunitario Los Arcos – SEFYCU 339385</a>
    <a href="https://www.losarcos.es/wp-content/uploads/2026/06/Modelo-de-instancia-Anexo-I.pdf">Modelo de instancia Anexo I</a>
    <a href="https://www.losarcos.es/wp-content/uploads/2026/06/Resolucion-No-306-error-material-tema-3.pdf">Resolución Nº 306 Alcaldía_error material tema 3</a>
    <a href="https://www.losarcos.es/wp-content/uploads/2026/06/Resolucion-No-317-lista-definitiva-admitidas.pdf">Resolución Nº 317 Lista definitiva de personas admitidas y excluidas</a>
    <p>Acta de la sesión de la prueba ET Social.</p>`);
  const offer=post(22706,'2026-03-10T13:34:17','nueva-oferta-mantenedor','Nueva oferta de trabajo: MANTENEDOR/A DE EDIFICIOS Y/O ESPACIOS PÚBLICOS – Ayuntamiento de Los Arcos',`
    <p>Desde el Ayuntamiento de Los Arcos se va a proceder a la contratación de una persona.</p>
    <p>PLAZO PARA PRESENTAR SOLICITUD/CURRICULUM:</p><p>26 de marzo de 2026, 13:00 horas.</p>
    <a href="https://www.losarcos.es/wp-content/uploads/2026/03/Bando-oferta_1-MANTENEDOR-A-JC-6m-.pdf">Bando oferta_1 MANTENEDOR A JC 6m</a>`);
  const future=post(30001,'2026-12-20T09:00:00','oferta-futura','Nueva oferta de trabajo: CONSERJE – Ayuntamiento de Los Arcos',`
    <p>El Ayuntamiento de Los Arcos oferta una plaza.</p>
    <p>FECHA LÍMITE: 15 de enero de 2027</p>`);
  const undated=post(30002,'2026-12-21T09:00:00','convocatoria-sin-fecha','Convocatoria para la constitución de una lista de aspirantes al servicio del Ayuntamiento de Los Arcos',`
    <p>El Ayuntamiento de Los Arcos publica las bases en el tablón electrónico.</p>`);
  const skipped=[
    post(23309,'2026-11-10T08:17:10','oposicion-mancomunidad','Oposición de dos plazas de trabajador/a familiar en régimen laboral fijo – Mancomunidad de Servicios Sociales de Base de la Zona de Los Arcos','<p>La Mancomunidad de Servicios Sociales de Base de la Zona de Los Arcos convoca dos plazas.</p><p>Ayuntamiento de Los Arcos como referencia territorial.</p>'),
    post(30003,'2026-09-17T09:00:00','oferta-residencia','OFERTA DE EMPLEO: RESIDENCIA DE ANCIANOS SANTA MARIA DE LOS ARCOS','<p>La Residencia de Ancianos Santa María de Los Arcos precisa contratar personal.</p>'),
    post(30004,'2026-05-29T09:00:00','subvenciones','Convocatoria pública de subvenciones para proyectos culturales 2026','<p>El Ayuntamiento de Los Arcos convoca subvenciones para asociaciones.</p>'),
    post(30005,'2026-05-21T09:00:00','gestion-bar','Convocatoria Gestión Bar Piscinas Municipales de Los Arcos','<p>El Ayuntamiento de Los Arcos licita la gestión del bar.</p>'),
    post(30006,'2026-02-10T09:00:00','resultados','Resultados – Convocatoria para la provisión de un puesto de trabajador/a familiar – Mancomunidad de Servicios Sociales de Base de la Zona de Los Arcos','<p>Resultados de la convocatoria de la Mancomunidad.</p>'),
    post(30007,'2025-12-22T09:00:00','antigua','Oferta de trabajo: PEÓN – Ayuntamiento de Los Arcos','<p>Oferta antigua del Ayuntamiento de Los Arcos.</p>'),
  ];
  const calls=parseLosArcosPosts([et,offer,future,undated,...skipped],now);
  assert.equal(calls.length,4);
  const [etCall,offerCall,futureCall,undatedCall]=calls;

  assert.equal(etCall.organization,'Ayuntamiento de Los Arcos');
  assert.equal(etCall.location,'Los Arcos');
  assert.equal(etCall.province,'Navarra');
  assert.equal(etCall.status,'En curso');
  assert.equal(etCall.deadline,null);
  assert.deepEqual(etCall.documents.map(doc=>[doc.kind,doc.url]),[
    ['bases','https://www.losarcos.es/wp-content/uploads/2026/06/Bases-Convocatoria-TE-Social.pdf'],
    ['temario','https://www.losarcos.es/wp-content/uploads/2026/06/Resolucion-No-306-error-material-tema-3.pdf'],
  ]);
  assert.match(etCall.description,/No se calculan plazos relativos/);

  assert.equal(offerCall.deadline,'2026-03-26');
  assert.equal(offerCall.status,'Cerrada');
  assert.equal(offerCall.documents.length,1);
  assert.equal(offerCall.documents[0].kind,'bases');

  assert.equal(futureCall.deadline,'2027-01-15');
  assert.equal(futureCall.status,'Abierta');
  assert.equal(futureCall.documents.length,0);

  assert.equal(undatedCall.deadline,null);
  assert.equal(undatedCall.status,'Pendiente de confirmar');
});

test('Los Arcos keeps relative deadlines unknown and rejects malformed listings',()=>{
  const relative=post(30010,'2026-12-01T09:00:00','convocatoria-relativa','Convocatoria para la provisión de una plaza de conserje – Ayuntamiento de Los Arcos',`
    <p>El plazo de presentación de solicitudes será de quince días naturales desde la publicación en el BON.</p>
    <a href="https://www.losarcos.es/wp-content/uploads/2026/12/Bases-conserje.pdf">Bases de la convocatoria</a>`);
  const [call]=parseLosArcosPosts([relative],now);
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Pendiente de confirmar');
  assert.equal(call.documents[0].url,'https://www.losarcos.es/wp-content/uploads/2026/12/Bases-conserje.pdf');

  assert.throws(()=>parseLosArcosPosts([relative,{...relative}],now),/repeats a published notice/);
  assert.throws(()=>parseLosArcosPosts({error:'Unavailable'},now));
  assert.throws(()=>parseLosArcosPosts([{...relative,date:'not-a-date'}],now),/Invalid Los Arcos publication date/);
  assert.throws(()=>parseLosArcosPosts([{...relative,link:'https://example.org/noticias/conv/'}],now),/Unexpected Los Arcos publication URL/);
});
