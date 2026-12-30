import {accordionMunicipalities} from './accordion-municipalities';
import {municipalPortals} from './municipal-portals';

// Only connectors that discover calls from a reusable official listing belong here.
// Historical, single-call connectors remain available for explicit verification.
export const recurringSourceIds = [
  ...Object.keys(municipalPortals),
  ...Object.keys(accordionMunicipalities),
  'bos', 'tvcp', 'boucau-ccas', 'ura', 'unibasq', 'orkestra', 'hazi',
  'defensor-navarra', 'ribera', 'mairaga', 'montejurra', 'mptmd-navarra', 'mptmd-pais-vasco', 'lekunberri', 'villava', 'baranain',
  'tafalla', 'bon-local', 'oana-bon', 'consejo-navarra-bon', 'kontsumobide', 'avc', 'aukerak', 'emakunde', 'eustat', 'avpd', 'cyberzaintza', 'valdizarbe', 'comptos', 'mcp', 'egues', 'los-arcos',
  'arkaute', 'euskalmet', 'neiker', 'maneru', 'leioa', 'getxo', 'aulesti', 'ondarroa', 'orduna', 'otxandio', 'orozko', 'abadino', 'amorebieta-etxano', 'amoroto', 'arakaldo', 'arantzazu', 'artea', 'berriatua', 'bilbao', 'ea', 'elantxobe', 'ereno', 'ermua', 'etxebarri', 'forua', 'fruiz', 'gamiz-fika', 'gautegiz-arteaga', 'gizaburuaga', 'gordexola', 'ibarrangelu', 'manaria', 'maruri-jatabe', 'morga', 'mundaka', 'sukarrieta', 'santurtzi', 'sestao', 'balmaseda', 'atxondo', 'urduliz', 'kortezubi', 'murueta', 'nabarniz', 'iurreta', 'sopela',
  'abanto-zierbena', 'berrioplano', 'orkoien', 'la-secu-recrute', 'bedia', 'zalla', 'azkoitia', 'olaberria', 'aizarnazabal',
  'osatek', 'navarra-parliament', 'miguel-indurain', 'baluarte',
  'donemiliaga', 'anorbe', 'aria', 'aribe', 'artazu', 'el-busto', 'cabanillas', 'beire', 'belascoain', 'cirauqui', 'longuida', 'tiebas-muruarte', 'oloriz', 'abaigar', 'adios', 'ancin', 'ansoain', 'anue', 'aranarache', 'arantza', 'abaurreagaina', 'abaurrepea', 'betelu', 'biurrun-olcoz', 'auritz-burguete', 'cabredo', 'caparroso', 'carcar', 'carcastillo', 'cascante', 'castillonuevo', 'ciriza', 'cizur', 'corella', 'desojo', 'donamaria', 'echarri', 'elgorriaga', 'eneriz', 'eratsun', 'etayo', 'eslava', 'esparza', 'espronceda', 'espronceda-ivap', 'ezcaroz', 'ezkurra', 'gallues', 'guesa', 'guesalaz', 'guirguillano', 'hiriberri', 'ibargoiti', 'iguzquiza', 'iraneta', 'ituren', 'iza', 'izagaondoa', 'izalzu', 'juslapena', 'beintza-labaien', 'lantz', 'lazagurria', 'leache', 'legarda', 'legaria', 'leoz', 'lizoain-arriasgoiti', 'maranon', 'mendaza', 'mendigorria', 'metauten', 'milagro', 'milagro-ivap', 'mirafuentes', 'monreal', 'morentin', 'murieta', 'murillo-el-cuende', 'muruzabal', 'navascues', 'nazar', 'oco', 'odieta', 'oiz', 'olaibar', 'olejua', 'orbara', 'orisoain', 'oronz', 'oroz-betelu', 'oteiza', 'piedramillera', 'pueyo', 'orreaga-roncesvalles', 'sada', 'saldias', 'salinas-de-oro', 'san-martin-de-unx', 'sansol', 'sarries', 'tirapu', 'ucar', 'unciti', 'unzue', 'urraul-bajo', 'urroz-villa', 'urroz', 'urzainqui', 'uterga', 'vidangoz', 'bidaurreta', 'zabalza', 'zubieta', 'zuniga', 'zizur-mayor', 'morentin-ivap', 'garaioa', 'garde', 'garinoain', 'garralda', 'val-de-goni', 'villamayor-de-monjardin',
  'aeat', 'ddfip', 'inclusion-laboral', 'tgss',
  'itelazpi', 'gizain', 'navarrabiomed', 'choisir-public',
  'biogipuzkoa', 'musikene', 'kabia', 'alokabide', 'ifas', 'bizkaikoa', 'gaikuntza', 'zugaztel', 'azpiegiturak', 'crowdfunding-bizkaia', 'seed-capital', 'azkue', 'garbiker', 'palacio-euskalduna', 'sueskola',
  'uliazpi', 'lantik', 'uppa', 'tracasa', 'chcb', 'ght-navarre-cote-basque', 'cma-nouvelle-aquitaine', 'ars-nouvelle-aquitaine', 'msa-sud-aquitaine', 'banque-de-france', 'ejie',
  'bassussarry', 'guethary', 'guiche', 'hendaye', 'ascain', 'mouguerre', 'briscous', 'ainhoa', 'baigorry', 'arcangues', 'ahetze', 'labastide-clairence', 'hasparren', 'iholdy', 'arancou', 'souraide', 'saint-jean-de-luz', 'villefranque', 'saint-pierre-dirube', 'bidart', 'espelette', 'saint-palais', 'mauleon-licharre', 'biarritz', 'bizkaia', 'gobierno-vasco', 'emploi-territorial', 'cpen',
  'gipuzkoa', 'capb', 'lanbide', 'euskotren', 'euskadi', 'basque-trade',
  'eitb', 'araba', 'donostia', 'ivap', 'navarra', 'cdg64', 'sdis64', 'gendarmerie', 'renfe', 'correos', 'france-travail',
] as const;
