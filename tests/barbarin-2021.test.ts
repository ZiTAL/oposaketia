import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ADMIN_BASES,BANDO_PDF,parseBarbarin2021} from '../scripts/scrapers/barbarin-2021';

const adminPage=`<h1>RESOLUCION 2021-0016 [20210830 BARBARIN. BASES CONVOCATORIA OFICIAL ADMINISTRATIVO]</h1><a href="${ADMIN_BASES}">Bases</a>`;
const bandoPage=`<h1>BANDO – CONTRATACION TEMPORAL 1 EMPLEADO/A DE SERVICIOS MÚLTIPLES</h1><a href="${BANDO_PDF}">Bando</a>`;
const admin='RESOLUCIÓN DE ALCALDÍA Número: 2021-0016 Ayuntamiento de Barbarin concurso-oposición título de Bachiller, Formación Profesional de Segundo Grado o equivalente Estar inscrito como demandante empleo o demandante de mejora de empleo 8 de septiembre de 2021 ANEXO II Tema 13.';
const bando='AYUNTAMIENTO DE BARBARIN CONTRATACION TEMPORAL 1 EMPLEADO/A DE SERVICIOS MÚLTIPLES 1 ENCARGADO/A DE CENTRO CÍVICO Estar inscrito en la oficina de empleo de Estella antes del día 7 de Enero de 2022 Envio de currículum antes del día 14 de Enero';
const adminHash='d878f74da5e1597edcf7ccedb47b300b70524db4e7a972a45ed17e1115faa3a3';
const bandoHash='442c8445d90c83a71ed0b8e7fa0841b125c34128d9a60b53164af42270cfbfb8';
const now='2026-12-20T00:00:00Z';

test('imports only the three documented Barbarin historical roles',()=>{
  const calls=parseBarbarin2021(adminPage,admin,adminHash,bandoPage,bando,bandoHash,now);
  assert.equal(calls.length,3);
  assert.equal(new Set(calls.map(call=>call.id)).size,3);
  assert.deepEqual(calls.map(call=>call.places),[null,1,1]);
  assert.equal(calls[0].deadline,'2021-09-08');
  assert.deepEqual(calls[0].acceptedQualifications,['bachiller','fp-superior']);
  assert.equal(calls[0].syllabusUrl,ADMIN_BASES);
  for(const call of calls.slice(1)){
    assert.equal(call.deadline,null);
    assert.deepEqual(call.acceptedQualifications,[]);
    assert.deepEqual(call.topics,[]);
    assert.equal(call.documents[0].url,BANDO_PDF);
  }
  assert.ok(calls.every(call=>call.status==='Cerrada'));
});

test('rejects changed municipal links, documents and selection facts',()=>{
  assert.throws(()=>parseBarbarin2021(adminPage.replace(ADMIN_BASES,'https://example.com/other.pdf'),admin,adminHash,bandoPage,bando,bandoHash,now));
  assert.throws(()=>parseBarbarin2021(adminPage,admin,'wrong',bandoPage,bando,bandoHash,now));
  assert.throws(()=>parseBarbarin2021(adminPage,admin.replace('8 de septiembre de 2021','9 de septiembre de 2021'),adminHash,bandoPage,bando,bandoHash,now));
  assert.throws(()=>parseBarbarin2021(adminPage,admin,adminHash,bandoPage,bando,'wrong',now));
  assert.throws(()=>parseBarbarin2021(adminPage,admin,adminHash,bandoPage,bando.replace('1 ENCARGADO/A','2 ENCARGADO/A'),bandoHash,now));
});
