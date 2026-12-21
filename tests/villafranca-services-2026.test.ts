import test from 'node:test';
import assert from 'node:assert/strict';
import {parseVillafrancaServices2026} from '../scripts/scrapers/villafranca-services-2026';

const now='2026-12-21T00:00:00Z';
const sha='03b6afe695bbdf903a9403f7d10161775daae5bbbf359654b9b2a610fe1e7d64';
const json=JSON.stringify({id:10105,link:'https://www.villafranca.es/convocatorias/convocatoria-confeccion-lista-contratacion-temporal-puesto-de-peon-servicios-multiples/',title:{rendered:'CONVOCATORIA CONFECCION LISTA CONTRATACION TEMPORAL PUESTO DE PEON SERVICIOS MULTIPLES'},content:{rendered:'<p>El Ayuntamiento de Villafranca convoca.</p><a href="https://www.villafranca.es/convocatorias/convocatoria-confeccion-lista-contratacion-temporal-puesto-de-peon-servicios-multiples/bases-3/">BASES CONVOCATORIA</a>'}});
const pdf='CONVOCATORIA PARA LA CONFECCIÓN DE UNA LISTA AYUNTAMIENTO DE VILLAFRANCA 16 de febrero de 2026 Certificado de escolaridad o equivalente';
test('Villafranca call requires matching municipal page and signed bases',()=>{
  const call=parseVillafrancaServices2026(json,pdf,sha,now);
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,'2026-02-16');assert.equal(call.places,null);
  assert.equal(call.documents.length,1);
  assert.throws(()=>parseVillafrancaServices2026(json,pdf,'0'.repeat(64),now));
  assert.throws(()=>parseVillafrancaServices2026(json.replace('/bases-3/','/unrelated/'),pdf,sha,now));
  assert.throws(()=>parseVillafrancaServices2026(json,pdf.replace('Certificado de escolaridad o equivalente',''),sha,now));
});
