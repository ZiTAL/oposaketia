import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LAUDIO_BASES_SHA256,LAUDIO_CORRECTION_SHA256,parseLaudioPoliceChief2026} from '../scripts/scrapers/laudio-police-chief-2026';

const now='2026-12-20T00:00:00.000Z';
const bases='2026-00415 AYUNTAMIENTO DE LLODIO puesto código 1011, oficial jefe/a de la policía local Ser funcionario/a de carrera de cualquiera de los cuerpos de la policía local o Autonómica Vasca Perfil lingüístico 3 de euskera';
const correction='2026-00571 Subsanar los errores detectados en el decreto número 159 (en el anexo, versión euskera)';
const bopv='<main>N.º 63, martes 7 de abril de 2026 puesto código 1011 quince días hábiles contados a partir del siguiente al de la publicación de la convocatoria en el BOPV.</main>';

test('Laudio imports only the documented 2026 police chief call',()=>{
  const parse=(b=bases,bh=LAUDIO_BASES_SHA256,c=correction,ch=LAUDIO_CORRECTION_SHA256,v=bopv)=>parseLaudioPoliceChief2026(b,bh,c,ch,v,now);
  const call=parse();
  assert.equal(call.organization,'Ayuntamiento de Llodio');
  assert.equal(call.places,1);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.languageStatus,'unknown');
  assert.deepEqual(call.topics,[]);
  assert.deepEqual(call.documents.map(document=>document.sha256).slice(0,2),[LAUDIO_BASES_SHA256,LAUDIO_CORRECTION_SHA256]);
  assert.throws(()=>parse(bases,'0'.repeat(64)));
  assert.throws(()=>parse(bases,LAUDIO_BASES_SHA256,correction,'0'.repeat(64)));
  assert.throws(()=>parse(bases.replace('1011','1012')));
  assert.throws(()=>parse(bases,LAUDIO_BASES_SHA256,correction,LAUDIO_CORRECTION_SHA256,bopv.replace('quince días hábiles','veinte días hábiles')));
});
