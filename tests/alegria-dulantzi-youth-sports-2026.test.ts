import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BASES_SHA256,PAGE,parseAlegriaDulantziYouthSports2026} from '../scripts/scrapers/alegria-dulantzi-youth-sports-2026';

const page=`<html><title>Se modifican las bases</title><a href="../ficheros/bolsa-interino-tecnico-deportesyjuventud.pdf">Descargar Bases</a></html>`;
const bases=`miércoles, 15 de julio de 2026 2026-02049
AYUNTAMIENTO DE ALEGRÍA-DULANTZI
Decreto de Alcaldía número 2026-0111 de fecha 3 de julio de 2026
mediante concurso-oposición libre
Grupo: A2
título universi- tario de grado medio o equivalente o grado universitario
Estar en posesión del perfil lingüístico 3 (PL 3) o equivalente de euskera
veinte (20) días hábiles contados a partir del siguiente al anuncio de la convocatoria en el BOTHA
TEMARIO 1. La Constitución Española de 1978
57. Decreto 131/2004, de 29 de junio`;

test('Alegría-Dulantzi imports only the documented historical pool',()=>{
  const call=parseAlegriaDulantziYouthSports2026(page,bases,BASES_SHA256,'2026-12-19T00:00:00Z');
  assert.equal(call.places,null);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.group,'A2');
  assert.deepEqual(call.acceptedQualifications,['grado']);
  assert.equal(call.languageStatus,'unknown');
  assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.sourceUrl,PAGE);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].sha256,BASES_SHA256);
});

test('Alegría-Dulantzi rejects changed bases and unverified PDFs',()=>{
  assert.throws(()=>parseAlegriaDulantziYouthSports2026(page.replace('bolsa-interino-tecnico-deportesyjuventud.pdf','other.pdf'),bases,BASES_SHA256,'2026-12-19'));
  assert.throws(()=>parseAlegriaDulantziYouthSports2026(page,bases.replace('AYUNTAMIENTO DE ALEGRÍA-DULANTZI','AYUNTAMIENTO DE AMURRIO'),BASES_SHA256,'2026-12-19'));
  assert.throws(()=>parseAlegriaDulantziYouthSports2026(page,bases.replace('perfil lingüístico 3','perfil lingüístico 2'),BASES_SHA256,'2026-12-19'));
  assert.throws(()=>parseAlegriaDulantziYouthSports2026(page,bases,'0'.repeat(64),'2026-12-19'));
});
