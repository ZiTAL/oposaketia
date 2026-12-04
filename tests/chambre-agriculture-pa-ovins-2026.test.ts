import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseChambreAgriculturePaOvins2026} from '../scripts/scrapers/chambre-agriculture-pa-ovins-2026';

const text=`Chambre d’agriculture des Pyrénées-Atlantiques
UN(E) CONSEILLER(ERE) SPECIALISE(E) ELEVAGE OVINS
SAINT-PALAIS (64) MISSION DE 6 MOIS
Formation ingénieur agri-agro métiers du conseil en élevage
Permis B exigé
Dossier de candidature avant le 7 mai 2026`;
const sha='ca15b35870a006e49957efaeb19048034074c202b7b2f4712cd34c7d9ff8f1ba';

test('historical Saint-Palais offer preserves its verified location and closed deadline',()=>{
  const call=parseChambreAgriculturePaOvins2026(text,sha,'2026-12-04T00:00:00Z');
  assert.equal(call.province,'Baja Navarra');
  assert.equal(call.deadline,'2026-05-07');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,null);
  assert.deepEqual(call.topics,[]);
  assert.throws(()=>parseChambreAgriculturePaOvins2026(text.replace('SAINT-PALAIS','PAU'),sha,'2026-12-04T00:00:00Z'));
  assert.throws(()=>parseChambreAgriculturePaOvins2026(text,'0'.repeat(64),'2026-12-04T00:00:00Z'));
});
