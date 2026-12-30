import { mkdir, writeFile, rename } from 'node:fs/promises';
import { basename, resolve, join } from 'node:path';
import { Pool } from 'pg';
import { catalogueSchema, type Call } from '../src/lib/catalogue';
import { saveCalls } from './import';
import { OfficialClient } from './scrapers/http';
import { recurringSourceIds } from './recurring-sources';
import { scrapeEuskadi } from './scrapers/euskadi';
import { scrapeBasqueTrade } from './scrapers/basque-trade';
import { scrapeNavarra } from './scrapers/navarra';
import {scrapeAberinBricklayer2020} from './scrapers/aberin-bricklayer-2020';
import {scrapeArellanoPeons2025_2026} from './scrapers/arellano-peons-2025-2026';
import {scrapeArronizMusic2025} from './scrapers/arroniz-music-2025';
import { scrapeCdg64 } from './scrapers/cdg64';
import { scrapeSdis64 } from './scrapers/sdis64';
import { scrapeGendarmerie } from './scrapers/gendarmerie';
import { scrapeRenfe } from './scrapers/renfe';
import { scrapeCorreos } from './scrapers/correos';
import { scrapeEitb } from './scrapers/eitb';
import { scrapeAraba } from './scrapers/araba';
import { scrapeDonostia } from './scrapers/donostia';
import { scrapeEhu } from './scrapers/ehu';
import { scrapeIvap } from './scrapers/ivap';
import { scrapeOsakidetza } from './scrapers/osakidetza';

import { scrapeEuskotren } from './scrapers/euskotren';
import { scrapeVitoria } from './scrapers/vitoria';
import { scrapeLanbide } from './scrapers/lanbide';
import { scrapeCapb } from './scrapers/capb';
import { scrapeCpen } from './scrapers/cpen';
import { scrapeGipuzkoa } from './scrapers/gipuzkoa';
import { scrapeGobiernoVasco } from './scrapers/gobierno-vasco';
import {scrapeBiarritz} from './scrapers/biarritz';
import { scrapeEmploiTerritorial } from './scrapers/emploi-territorial';
import {scrapeEspelette} from './scrapers/espelette';
import {scrapeSaintPalais} from './scrapers/saint-palais';
import {scrapeGuethary} from './scrapers/guethary';
import {scrapeGuiche} from './scrapers/guiche';
import {scrapeHendaye} from './scrapers/hendaye';
import {scrapeAscain} from './scrapers/ascain';
import {scrapeMouguerre} from './scrapers/mouguerre';
import {scrapeBriscous} from './scrapers/briscous';
import {scrapeAinhoa} from './scrapers/ainhoa';
import {scrapeBaigorry} from './scrapers/baigorry';
import {scrapeArcangues} from './scrapers/arcangues';
import {scrapeMauleon} from './scrapers/mauleon-licharre';
import {scrapeAhetze} from './scrapers/ahetze';
import {scrapeLabastide} from './scrapers/labastide-clairence';
import {scrapeHasparren} from './scrapers/hasparren';
import {scrapeIholdy} from './scrapers/iholdy';
import {scrapeArancou} from './scrapers/arancou';
import {scrapeSouraide} from './scrapers/souraide';
import {scrapeSaintJeanDeLuz} from './scrapers/saint-jean-de-luz';
import {scrapeVillefranque} from './scrapers/villefranque';
import {scrapeBassussarry} from './scrapers/bassussarry';
import {scrapeSaintPierreDirube} from './scrapers/saint-pierre-dirube';
import { scrapeBizkaia } from './scrapers/bizkaia';
import { scrapeBizkaikoa } from './scrapers/bizkaikoa';
import { scrapeGaikuntza } from './scrapers/gaikuntza';
import { scrapeZugaztel } from './scrapers/zugaztel';
import { scrapeAzpiegiturak } from './scrapers/azpiegiturak';
import { scrapeCrowdfundingBizkaia } from './scrapers/crowdfunding-bizkaia';
import { scrapeSeedCapital } from './scrapers/seed-capital';
import { scrapeAzkue } from './scrapers/azkue';
import { scrapeGarbiker } from './scrapers/garbiker';
import { scrapePalacioEuskalduna } from './scrapers/palacio-euskalduna';
import { scrapeSueskola } from './scrapers/sueskola';
import { scrapeEjie } from './scrapers/ejie';
import { scrapeTracasa } from './scrapers/tracasa';
import { scrapeChcb } from './scrapers/chcb';
import { scrapeGhtNavarreCoteBasque } from './scrapers/ght-navarre-cote-basque';
import { scrapeCmaNouvelleAquitaine } from './scrapers/cma-nouvelle-aquitaine';
import { scrapeArsNouvelleAquitaine } from './scrapers/ars-nouvelle-aquitaine';
import { scrapeMsaSudAquitaine } from './scrapers/msa-sud-aquitaine';
import { scrapeBanqueDeFrance } from './scrapers/banque-de-france';
import { scrapeFranceTravail } from './scrapers/france-travail';
import { scrapeUppa } from './scrapers/uppa';
import { scrapeUliazpi } from './scrapers/uliazpi';
import { scrapeLantik } from './scrapers/lantik';
import { scrapeIfas } from './scrapers/ifas';
import { scrapeKabia } from './scrapers/kabia';
import { scrapeAlokabide } from './scrapers/alokabide';
import { scrapeMusikene } from './scrapers/musikene';
import { scrapeBiogipuzkoa } from './scrapers/biogipuzkoa';
import { sources } from './sources';
import { scrapeMunicipalGipuzkoa } from './scrapers/municipal-gipuzkoa';
import {municipalPortals,type MunicipalPortal} from './municipal-portals';
import {scrapeChoisirPublic} from './scrapers/choisir-public';
import {scrapeNavarrabiomed} from './scrapers/navarrabiomed';
import {scrapeGizain} from './scrapers/gizain';
import {scrapeItelazpi} from './scrapers/itelazpi';
import {scrapeAeat} from './scrapers/aeat';
import {scrapeInclusionLaboral} from './scrapers/inclusion-laboral';
import {scrapeTgss} from './scrapers/tgss';
import {scrapeDdfip} from './scrapers/ddfip';
import {scrapeBaluarte} from './scrapers/baluarte';
import {scrapeMiguelIndurain} from './scrapers/miguel-indurain';
import {scrapeNavarraParliament} from './scrapers/navarra-parliament';
import {scrapeOsatek} from './scrapers/osatek';
import {scrapeLaSecuRecrute} from './scrapers/la-secu-recrute';
import {scrapeLeioa} from './scrapers/leioa';
import {scrapeGetxo} from './scrapers/getxo';
import {scrapeAbantoZierbena} from './scrapers/abanto-zierbena';
import {scrapeZierbenaOperario2026} from './scrapers/zierbena-operario-2026';
import {scrapeLegazpiPeons2026} from './scrapers/legazpi-peons-2026';
import {scrapeArratzuServices2025} from './scrapers/arratzu-services-2025';
import {scrapeAltzagaCulture2026} from './scrapers/altzaga-culture-2026';
import {scrapeZiortzaBolibarMuseum2019} from './scrapers/ziortza-bolibar-museum-2019';
import {scrapeUsansoloServices2026} from './scrapers/usansolo-services-2026';
import {scrapeBerrizServices2026} from './scrapers/berriz-services-2026';
import {scrapeBasauriMaintenance2026} from './scrapers/basauri-maintenance-2026';
import {scrapeBermeoSecretary2025} from './scrapers/bermeo-secretary-2025';
import {scrapeMuskizArchitect2026} from './scrapers/muskiz-architect-2026';
import {scrapeIspasterCleaner2023} from './scrapers/ispaster-cleaner-2023';
import {scrapeMendexaOta2026} from './scrapers/mendexa-ota-2026';
import {scrapeMendexaOta2023} from './scrapers/mendexa-ota-2023';
import {scrapeMenakaStabilization2023} from './scrapers/menaka-stabilization-2023';
import {scrapeMuxikaPools2021} from './scrapers/muxika-pools-2021';
import {scrapeBusturiaAnimador2025} from './scrapers/busturia-animador-2025';
import {scrapePortugaleteDumper2026} from './scrapers/portugalete-dumper-2026';
import {scrapePlentziaAuxiliar2023} from './scrapers/plentzia-auxiliar-2023';
import {scrapeErrigoitiOperario2026} from './scrapers/errigoiti-operario-2026';
import {scrapeTrapagaranAuxiliar2026} from './scrapers/trapagaran-auxiliar-2026';
import {scrapeOrtuellaInnovation2026} from './scrapers/ortuella-innovation-2026';
import {scrapeLezamaAparejador2022} from './scrapers/lezama-aparejador-2022';
import {scrapeElorrioLibraryTechnician2026} from './scrapers/elorrio-library-technician-2026';
import {scrapeSondikaOficios2025} from './scrapers/sondika-oficios-2025';
import {scrapeZamudioAdministrativo2022} from './scrapers/zamudio-administrativo-2022';
import {scrapeLoiuPolice2026} from './scrapers/loiu-police-2026';
import {scrapeMungiaPolice2026} from './scrapers/mungia-police-2026';
import {scrapeBerangoPolice2026} from './scrapers/berango-police-2026';
import {scrapeMundakaCoordinator2025} from './scrapers/mundaka-coordinator-2025';
import {scrapeKarrantzaTractor2025} from './scrapers/karrantza-tractor-2025';
import {scrapeArrankudiagaSecretary2025} from './scrapers/arrankudiaga-secretary-2025';
import {scrapeArrietaAdmin2022} from './scrapers/arrieta-admin-2022';
import {scrapeArrigorriagaTag2026} from './scrapers/arrigorriaga-tag-2026';
import {scrapeUbideAdminPool2016} from './scrapers/ubide-admin-pool-2016';
import {scrapeAulestiPeon2022} from './scrapers/aulesti-peon-2022';
import {scrapeAulesti} from './scrapers/aulesti';
import {scrapeOndarroa} from './scrapers/ondarroa';
import {scrapeOrduna} from './scrapers/orduna';
import {scrapeOtxandio} from './scrapers/otxandio';
import {scrapeOrozko} from './scrapers/orozko';
import {scrapeAbadino} from './scrapers/abadino';
import {scrapeAmorebietaEtxano} from './scrapers/amorebieta-etxano';
import {scrapeAmoroto} from './scrapers/amoroto';
import {scrapeArakaldo} from './scrapers/arakaldo';
import {scrapeArantzazu} from './scrapers/arantzazu';
import {scrapeArtea} from './scrapers/artea';
import {scrapeBerriatua} from './scrapers/berriatua';
import {scrapeBilbao} from './scrapers/bilbao';
import {scrapeEa} from './scrapers/ea';
import {scrapeElantxobe} from './scrapers/elantxobe';
import {scrapeEreno} from './scrapers/ereno';
import {scrapeErmua} from './scrapers/ermua';
import {scrapeEtxebarri} from './scrapers/etxebarri';
import {scrapeForua} from './scrapers/forua';
import {scrapeFruiz} from './scrapers/fruiz';
import {scrapeGamizFika} from './scrapers/gamiz-fika';
import {scrapeGautegizArteaga} from './scrapers/gautegiz-arteaga';
import {scrapeGizaburuaga} from './scrapers/gizaburuaga';
import {scrapeGordexola} from './scrapers/gordexola';
import {scrapeIbarrangelu} from './scrapers/ibarrangelu';
import {scrapeManaria} from './scrapers/manaria';
import {scrapeMaruriJatabe} from './scrapers/maruri-jatabe';
import {scrapeMorga} from './scrapers/morga';
import {scrapeMundaka} from './scrapers/mundaka';
import {scrapeSukarrieta} from './scrapers/sukarrieta';
import {scrapeSanturtzi} from './scrapers/santurtzi';
import {scrapeSestao} from './scrapers/sestao';
import {scrapeBalmaseda} from './scrapers/balmaseda';
import {scrapeAtxondo} from './scrapers/atxondo';
import {scrapeUrduliz} from './scrapers/urduliz';
import {scrapeKortezubi} from './scrapers/kortezubi';
import {scrapeMurueta} from './scrapers/murueta';
import {scrapeNabarniz} from './scrapers/nabarniz';
import {scrapeIurreta} from './scrapers/iurreta';
import {scrapeSopela} from './scrapers/sopela';
import {scrapeBedia} from './scrapers/bedia';
import {scrapeZalla} from './scrapers/zalla';
import {scrapeOlaberria} from './scrapers/olaberria';
import {scrapeDonemiliaga} from './scrapers/donemiliaga';
import {scrapeAnorbe} from './scrapers/anorbe';
import {scrapeAria} from './scrapers/aria';
import {scrapeAribe} from './scrapers/aribe';
import {scrapeArtazu} from './scrapers/artazu';
import {scrapeElBusto} from './scrapers/el-busto';
import {scrapeCabanillas} from './scrapers/cabanillas';
import {scrapeBeire} from './scrapers/beire';
import {scrapeBelascoain} from './scrapers/belascoain';
import {scrapeBetelu} from './scrapers/betelu';
import {scrapeBiurrunOlcoz} from './scrapers/biurrun-olcoz';
import {scrapeAuritzBurguete} from './scrapers/auritz-burguete';
import {scrapeCabredo} from './scrapers/cabredo';
import {scrapeCaparroso} from './scrapers/caparroso';
import {scrapeCarcar} from './scrapers/carcar';
import {scrapeCarcastillo} from './scrapers/carcastillo';
import {scrapeCascante} from './scrapers/cascante';
import {scrapeCastillonuevo} from './scrapers/castillonuevo';
import {scrapeCiriza} from './scrapers/ciriza';
import {scrapeCizur} from './scrapers/cizur';
import {scrapeCorella} from './scrapers/corella';
import {scrapeDesojo} from './scrapers/desojo';
import {scrapeDonamaria} from './scrapers/donamaria';
import {scrapeEcharri} from './scrapers/echarri';
import {scrapeElgorriaga} from './scrapers/elgorriaga';
import {scrapeEneriz} from './scrapers/eneriz';
import {scrapeEtayo} from './scrapers/etayo';
import {scrapeEratsun} from './scrapers/eratsun';
import {scrapeEslava} from './scrapers/eslava';
import {scrapeEsparza} from './scrapers/esparza';
import {scrapeEspronceda} from './scrapers/espronceda';
import {scrapeEsproncedaIvap} from './scrapers/espronceda-ivap';
import {scrapeEzcaroz} from './scrapers/ezcaroz';
import {scrapeEzkurra} from './scrapers/ezkurra';
import {scrapeGallues} from './scrapers/gallues';
import {scrapeGuesa} from './scrapers/guesa';
import {scrapeGuesalaz} from './scrapers/guesalaz';
import {scrapeGuirguillano} from './scrapers/guirguillano';
import {scrapeIbargoiti} from './scrapers/ibargoiti';
import {scrapeIguzquiza} from './scrapers/iguzquiza';
import {scrapeIraneta} from './scrapers/iraneta';
import {scrapeIturen} from './scrapers/ituren';
import {scrapeIza} from './scrapers/iza';
import {scrapeIzagaondoa} from './scrapers/izagaondoa';
import {scrapeIzalzu} from './scrapers/izalzu';
import {scrapeJuslapena} from './scrapers/juslapena';
import {scrapeBeintzaLabaien} from './scrapers/beintza-labaien';
import {scrapeLantz} from './scrapers/lantz';
import {scrapeLazagurria} from './scrapers/lazagurria';
import {scrapeLeache} from './scrapers/leache';
import {scrapeLegarda} from './scrapers/legarda';
import {scrapeLegaria} from './scrapers/legaria';
import {scrapeMaranon} from './scrapers/maranon';
import {scrapeMendaza} from './scrapers/mendaza';
import {scrapeMendigorria} from './scrapers/mendigorria';
import {scrapeMetauten} from './scrapers/metauten';
import {scrapeMilagro} from './scrapers/milagro';
import {scrapeMilagroIvap} from './scrapers/milagro-ivap';
import {scrapeMirafuentes} from './scrapers/mirafuentes';
import {scrapeMonreal} from './scrapers/monreal';
import {scrapeMorentin} from './scrapers/morentin';
import {scrapeMorentinIvap} from './scrapers/morentin-ivap';
import {scrapeMurieta} from './scrapers/murieta';
import {scrapeMurilloElCuende} from './scrapers/murillo-el-cuende';
import {scrapeMuruzabal} from './scrapers/muruzabal';
import {scrapeNavascues} from './scrapers/navascues';
import {scrapeNazar} from './scrapers/nazar';
import {scrapeOco} from './scrapers/oco';
import {scrapeOdieta} from './scrapers/odieta';
import {scrapeOiz} from './scrapers/oiz';
import {scrapeOlaibar} from './scrapers/olaibar';
import {scrapeOlejua} from './scrapers/olejua';
import {scrapeOrbara} from './scrapers/orbara';
import {scrapeOrisoain} from './scrapers/orisoain';
import {scrapeOronz} from './scrapers/oronz';
import {scrapeOrozBetelu} from './scrapers/oroz-betelu';
import {scrapeOteiza} from './scrapers/oteiza';
import {scrapePiedramillera} from './scrapers/piedramillera';
import {scrapePueyo} from './scrapers/pueyo';
import {scrapeOrreagaRoncesvalles} from './scrapers/orreaga-roncesvalles';
import {scrapeSada} from './scrapers/sada';
import {scrapeSaldias} from './scrapers/saldias';
import {scrapeSalinasDeOro} from './scrapers/salinas-de-oro';
import {scrapeSanMartinDeUnx} from './scrapers/san-martin-de-unx';
import {scrapeSansol} from './scrapers/sansol';
import {scrapeSarries} from './scrapers/sarries';
import {scrapeTirapu} from './scrapers/tirapu';
import {scrapeUcar} from './scrapers/ucar';
import {scrapeUnciti} from './scrapers/unciti';
import {scrapeUnzue} from './scrapers/unzue';
import {scrapeUrraulBajo} from './scrapers/urraul-bajo';
import {scrapeUrroz} from './scrapers/urroz';
import {scrapeUrrozVilla} from './scrapers/urroz-villa';
import {scrapeUrzainqui} from './scrapers/urzainqui';
import {scrapeBidaurreta} from './scrapers/bidaurreta';
import {scrapeZabalza} from './scrapers/zabalza';
import {scrapeZubieta} from './scrapers/zubieta';
import {scrapeZuniga} from './scrapers/zuniga';
import {scrapeZizurMayor} from './scrapers/zizur-mayor';
import {scrapeHiriberri} from './scrapers/hiriberri';
import {scrapeUterga} from './scrapers/uterga';
import {scrapeVidangoz} from './scrapers/vidangoz';
import {scrapeVillamayorDeMonjardin} from './scrapers/villamayor-de-monjardin';
import {scrapeLeoz} from './scrapers/leoz';
import {scrapeLizoainArriasgoiti} from './scrapers/lizoain-arriasgoiti';
import {scrapeGaraioa} from './scrapers/garaioa';
import {scrapeGarde} from './scrapers/garde';
import {scrapeGarinoain} from './scrapers/garinoain';
import {scrapeGarralda} from './scrapers/garralda';
import {scrapeValDeGoni} from './scrapers/val-de-goni';
import {scrapeCirauqui} from './scrapers/cirauqui';
import {scrapeLonguida} from './scrapers/longuida';
import {scrapeTiebasMuruarte} from './scrapers/tiebas-muruarte';
import {scrapeOloriz} from './scrapers/oloriz';
import {scrapeAbaigar} from './scrapers/abaigar';
import {scrapeAdios} from './scrapers/adios';
import {scrapeAncin} from './scrapers/ancin';
import {scrapeAnsoain} from './scrapers/ansoain';
import {scrapeAnue} from './scrapers/anue';
import {scrapeAranarache} from './scrapers/aranarache';
import {scrapeArantza} from './scrapers/arantza';
import {scrapeAbaurregaina} from './scrapers/abaurreagaina';
import {scrapeAbaurrepea} from './scrapers/abaurrepea';
import {scrapeAzkoitia} from './scrapers/azkoitia';
import {scrapeAizarnazabal} from './scrapers/aizarnazabal';
import {scrapeLaukizCleaner2022} from './scrapers/laukiz-cleaner-2022';
import {scrapeBakioOperario2026} from './scrapers/bakio-operario-2026';
import {scrapeLarrabetzuServices2018} from './scrapers/larrabetzu-services-2018';
import {scrapeBerrioplano} from './scrapers/berrioplano';
import {scrapeOrkoien} from './scrapers/orkoien';
import {scrapeManeru} from './scrapers/maneru';
import {scrapeEuskalmet} from './scrapers/euskalmet';
import {scrapeNeiker} from './scrapers/neiker';
import {scrapeMunicipalAccordions} from './scrapers/municipal-accordions';
import {accordionMunicipalities,type AccordionMunicipality} from './accordion-municipalities';
import {scrapeRibera} from './scrapers/ribera';
import {scrapeMairaga} from './scrapers/mairaga';
import {scrapeMontejurra} from './scrapers/montejurra';
import {scrapeMptmdNavarra} from './scrapers/mptmd-navarra';
import {scrapeMptmdPaisVasco} from './scrapers/mptmd-pais-vasco';
import {scrapeDefensorNavarra} from './scrapers/defensor-navarra';
import {scrapeHazi} from './scrapers/hazi';
import {scrapeAngletTourisme} from './scrapers/anglet-tourisme';
import {scrapeSarePool2026} from './scrapers/sare-pool-2026';
import {scrapeSaintPeeCensus2027} from './scrapers/saint-pee-census-2027';
import {scrapeUrrugneAnimators2027} from './scrapers/urrugne-animators-2027';
import {scrapeSaintJustIbarreSecretary2020} from './scrapers/saint-just-ibarre-secretary-2020';
import {scrapeMendiondeCook2026} from './scrapers/mendionde-cook-2026';
import {scrapeIdauxMendySecretary2024} from './scrapers/idaux-mendy-secretary-2024';
import {scrapeLarressoreTechnical2025} from './scrapers/larressore-technical-2025';
import {scrapeCiboureEmployment} from './scrapers/ciboure-employment-2026-2027';
import {scrapeBidart} from './scrapers/bidart';
import {scrapeUrtRecruitment} from './scrapers/urt-recruitment-2024';
import {scrapeMacayeCensus2026} from './scrapers/macaye-census-2026';
import {scrapeBoucauCcas} from './scrapers/boucau-ccas';
import {scrapeDgtTraffic2025} from './scrapers/dgt-traffic-2025';
import {scrapeJusticeEuskadi2025} from './scrapers/justice-euskadi-2025';
import {scrapeAmurrioSports2025} from './scrapers/amurrio-sports-2025';
import {scrapeAlegriaDulantziYouthSports2026} from './scrapers/alegria-dulantzi-youth-sports-2026';
import {scrapeVillatuertaServices2026} from './scrapers/villatuerta-services-2026';
import {scrapePeraltaRegistro2026} from './scrapers/peralta-registro-2026';
import {scrapeBonLocal} from './scrapers/bon-local';
import {scrapeOanaBon} from './scrapers/oana-bon';
import {scrapeConsejoNavarraBon} from './scrapers/consejo-navarra-bon';
import {scrapeKontsumobide} from './scrapers/kontsumobide';
import {scrapeAvc} from './scrapers/avc';
import {scrapeAukerak} from './scrapers/aukerak';
import {scrapeEmakunde} from './scrapers/emakunde';
import {scrapeEustat} from './scrapers/eustat';
import {scrapeAvpd} from './scrapers/avpd';
import {scrapeCyberzaintza} from './scrapers/cyberzaintza';
import {scrapeValdizarbe} from './scrapers/valdizarbe';
import {scrapeComptos} from './scrapers/comptos';
import {scrapeMcp} from './scrapers/mcp';
import {scrapeEgues} from './scrapers/egues';
import {scrapeArkaute} from './scrapers/arkaute';
import {scrapeTafalla} from './scrapers/tafalla';
import {scrapeBaranain} from './scrapers/baranain';
import {scrapeVillava} from './scrapers/villava';
import {scrapeLekunberri} from './scrapers/lekunberri';
import {scrapeOrkestra} from './scrapers/orkestra';
import {scrapeUnibasq} from './scrapers/unibasq';
import {scrapeUra} from './scrapers/ura';
import {scrapeTvcp} from './scrapers/tvcp';
import {scrapeArarteko} from './scrapers/ararteko';
import {scrapeEtxepare} from './scrapers/etxepare';
import {scrapeCrlLhk} from './scrapers/crl-lhk';
import {scrapeBos} from './scrapers/bos';
import {scrapeElankidetza} from './scrapers/elankidetza';
import {scrapeIvf} from './scrapers/ivf';
import {scrapeEts} from './scrapers/ets';
import {scrapeEkp} from './scrapers/ekp';
import {scrapeMobilityLab} from './scrapers/mobility-lab';
import {scrapeAad} from './scrapers/aad';
import {scrapeIndesa} from './scrapers/indesa';
import {scrapeNaturgolf} from './scrapers/naturgolf';
import {scrapeBeaz} from './scrapers/beaz';
import {scrapeFundapa} from './scrapers/fundapa';
import {scrapeMoncayo} from './scrapers/moncayo';
import {scrapeAllo} from './scrapers/allo';
import {scrapeAllinAdmin2023} from './scrapers/allin-admin-2023';
import {scrapeAibar} from './scrapers/aibar';
import {scrapeAduna} from './scrapers/aduna';
import {scrapeBarasoain} from './scrapers/barasoain';
import {scrapeBarbarin2021} from './scrapers/barbarin-2021';
import {scrapeLuquinSecretary2022} from './scrapers/luquin-secretary-2022';
import {scrapeBargotaPeon2023} from './scrapers/bargota-peon-2023';
import {scrapeBarillasServices2024} from './scrapers/barillas-services-2024';
import {scrapeObanosServices2024} from './scrapers/obanos-services-2024';
import {scrapeSantacaraServices2025} from './scrapers/santacara-services-2025';
import {scrapeDoneztebeEducator2026} from './scrapers/doneztebe-educator-2026';
import {scrapeMelidaCulture2024} from './scrapers/melida-culture-2024';
import {scrapeBerbinzanaAdmin2023} from './scrapers/berbinzana-admin-2023';
import {scrapeMarcillaEconomic2026} from './scrapers/marcilla-economic-2026';
import {scrapeCarcarAdmin2022} from './scrapers/carcar-admin-2022';
import {scrapeLeacheSecretary2022} from './scrapers/leache-secretary-2022';
import {scrapeBertizaranaStabilization2022} from './scrapers/bertizarana-stabilization-2022';
import {scrapeErgoienaStabilization2022} from './scrapers/ergoiena-stabilization-2022';
import {scrapeBasaburuaEducators2026} from './scrapers/basaburua-educators-2026';
import {scrapeAraitzJointServices2026} from './scrapers/araitz-joint-services-2026';
import {scrapeAgurain} from './scrapers/agurain';
import {scrapeSmbam} from './scrapers/smbam';
import {scrapeArbizu} from './scrapers/arbizu';
import {scrapeArasServices2022} from './scrapers/aras-services-2022';
import {scrapeAreso} from './scrapers/areso';
import {scrapeGoizuetaAux2026} from './scrapers/goizueta-aux-2026';
import {scrapeHuarteConserje2026} from './scrapers/huarte-conserje-2026';
import {scrapeUharteArakilForest2026} from './scrapers/uharte-arakil-forest-2026';
import {scrapeBeriainCoordinator2026} from './scrapers/beriain-coordinator-2026';
import {scrapeIgantziServices2025} from './scrapers/igantzi-services-2025';
import {scrapeImotzGardeners2026} from './scrapers/imotz-gardeners-2026';
import {scrapeAntzuola} from './scrapers/antzuola';
import {scrapeAnoetaAot2026} from './scrapers/anoeta-aot-2026';
import {scrapeAretxabaleta} from './scrapers/aretxabaleta';
import {scrapeAblitas} from './scrapers/ablitas';
import {scrapeAndosillaCleaner2026} from './scrapers/andosilla-cleaner-2026';
import {scrapeAgoitz} from './scrapers/agoitz';
import {scrapeArtajonaFamiliar} from './scrapers/artajona-familiar';
import {scrapeCaseda} from './scrapers/caseda';
import {scrapeGallipienzoJointSecretary2025} from './scrapers/gallipienzo-joint-secretary-2025';
import {scrapeCastejonArchitect2026} from './scrapers/castejon-architect-2026';
import {scrapeCadreita} from './scrapers/cadreita';
import {scrapeAyegui} from './scrapers/ayegui';
import {scrapeAzagraAdmin2026} from './scrapers/azagra-admin-2026';
import {scrapeBakaikuServices2023} from './scrapers/bakaiku-services-2023';
import {scrapeAzueloServices2022} from './scrapers/azuelo-services-2022';
import {scrapeEtxarriAux} from './scrapers/etxarri-aux';
import {scrapeEtxalarCleaner} from './scrapers/etxalar-cleaner-2025';
import {scrapeEtxauri2026} from './scrapers/etxauri-2026';
import {scrapeErro2026} from './scrapers/erro-2026';
import {scrapeEzprogui2022} from './scrapers/ezprogui-2022';
import {scrapeBurguiServices2025} from './scrapers/burgui-services-2025';
import {scrapeJaurrietaServices2022} from './scrapers/jaurrieta-services-2022';
import {scrapeJavierAdmin2022} from './scrapers/javier-admin-2022';
import {scrapeLakuntzaLibrary2024} from './scrapers/lakuntza-library-2024';
import {scrapeLapoblacionServices2022} from './scrapers/lapoblacion-services-2022';
import {scrapeFalcesPorters} from './scrapers/falces-porters-2026';
import {scrapeFiteroServices} from './scrapers/fitero-services-2026';
import {scrapeFontellasServices} from './scrapers/fontellas-services-2026';
import {scrapeFunesServices} from './scrapers/funes-services-2026';
import {scrapeFustinana2026} from './scrapers/fustinana-2026';
import {scrapeGalarElectricity2025} from './scrapers/galar-electricity-2025';
import {scrapeEzcabarte2025} from './scrapers/ezcabarte-2025';
import {scrapeIturmendi2025} from './scrapers/iturmendi-2025';
import {scrapeIsaba} from './scrapers/isaba';
import {scrapeLarragaAdmin} from './scrapers/larraga-admin';
import {scrapeLarraona} from './scrapers/larraona';
import {scrapeLarraun} from './scrapers/larraun';
import {scrapeAnikoteLeitza} from './scrapers/anikote-leitza';
import {scrapeLeitzaAux2026} from './scrapers/leitza-aux-2026';
import {scrapeLerinServices2025} from './scrapers/lerin-services-2025';
import {scrapeLergaStabilization} from './scrapers/lerga-stabilization-2022';
import {scrapeLesakaPeoi2026} from './scrapers/lesaka-peoi-2026';
import {scrapeLezaunServices2025} from './scrapers/lezaun-services-2025';
import {scrapeLiedenaStabilization2022} from './scrapers/liedena-stabilization-2022';
import {scrapeLezaLifeguards2026} from './scrapers/leza-lifeguards-2026';
import {scrapeLaudioPoliceChief2026} from './scrapers/laudio-police-chief-2026';
import {scrapeZiordiaStabilization2022} from './scrapers/ziordia-stabilization-2022';
import {scrapeCintruenigoBibliopiscina2026} from './scrapers/cintruenigo-bibliopiscina-2026';
import {scrapeArangurenStabilization2022} from './scrapers/aranguren-stabilization-2022';
import {scrapeAranoStabilization2022} from './scrapers/arano-stabilization-2022';
import {scrapeArakilServices2025} from './scrapers/arakil-services-2025';
import {scrapeArguedasStabilization2022} from './scrapers/arguedas-stabilization-2022';
import {scrapeUrdazubiStabilization2022} from './scrapers/urdazubi-stabilization-2022';
import {scrapeUrdiainStabilization2022} from './scrapers/urdiain-stabilization-2022';
import {scrapeAltsasuServices2026} from './scrapers/altsasu-services-2026';
import {scrapeLuzaideCleaner2022} from './scrapers/luzaide-cleaner-2022';
import {scrapeBeraCleaning2026} from './scrapers/bera-cleaning-2026';
import {scrapeUrraulAltoStabilization2022} from './scrapers/urraul-alto-stabilization-2022';
import {scrapeBurladaTreasury2025} from './scrapers/burlada-treasury-2025';
import {scrapeEsteribarSecretary2025} from './scrapers/esteribar-secretary-2025';
import {scrapeEulateStabilization2022} from './scrapers/eulate-stabilization-2022';
import {scrapeElortzibarPolice2026} from './scrapers/elortzibar-police-2026';
import {scrapeMendaviaCulture2025} from './scrapers/mendavia-culture-2025';
import {scrapeMirandaDeArgaServices2026} from './scrapers/miranda-de-arga-services-2026';
import {scrapeMonteagudoServices2026} from './scrapers/monteagudo-services-2026';
import {scrapeMurchanteServices2026} from './scrapers/murchante-services-2026';
import {scrapePitillasServices2024} from './scrapers/pitillas-services-2024';
import {scrapeRibaforadaPeones2025} from './scrapers/ribaforada-peones-2025';
import {scrapeRomanzadoAdmin2022} from './scrapers/romanzado-admin-2022';
import {scrapeSanAdrianCocina2026} from './scrapers/san-adrian-cocina-2026';
import {scrapeSanguesaCulture2026} from './scrapers/sanguesa-culture-2026';
import {scrapeMurilloFrutoDining2025} from './scrapers/murillo-fruto-dining-2025';
import {scrapeAparkabisaWorks2026} from './scrapers/aparkabisa-works-2026';
import {scrapeAmescoaBaja} from './scrapers/amescoa-baja';
import {scrapeAbarzuzaPools2026} from './scrapers/abarzuza-pools-2026';
import {scrapeVillafrancaServices2026} from './scrapers/villafranca-services-2026';
import {scrapeDicastilloPools2026} from './scrapers/dicastillo-pools-2026';
import {scrapeOchagaviaServices2025} from './scrapers/ochagavia-services-2025';
import {scrapeOlazti} from './scrapers/olazti';
import {scrapeOliteMusic2023} from './scrapers/olite-music-2023';
import {scrapeValtierraGaita2025} from './scrapers/valtierra-gaita-2025';
import {scrapeOlzaGardening2025} from './scrapers/olza-gardening-2025';
import {scrapeCortesAdmin2025} from './scrapers/cortes-admin-2025';
import {scrapeTorralbaSecretary2024} from './scrapers/torralba-secretary-2024';
import {scrapeAsparrenaSecretary2024} from './scrapers/asparrena-secretary-2024';
import {scrapeAsparrenaSecretary2026} from './scrapers/asparrena-secretary-2026';
import {scrapeKuartangoSecretary2024} from './scrapers/kuartango-secretary-2024';
import {scrapeLagranSecretary2026} from './scrapers/lagran-secretary-2026';
import {scrapeLabastidaAuxiliar2019} from './scrapers/labastida-auxiliar-2019';
import {scrapeLantaronSecretary2025} from './scrapers/lantaron-secretary-2025';
import {scrapeHaranaAdmin2024} from './scrapers/harana-admin-2024';
import {scrapeVillabuenaAdmin2025} from './scrapers/villabuena-admin-2025';
import {scrapeLegutioCulture2025} from './scrapers/legutio-culture-2025';
import {scrapeYecoraLifeguards2026} from './scrapers/yecora-lifeguards-2026';
import {scrapeZalduondoStabilization2022} from './scrapers/zalduondo-stabilization-2022';
import {scrapeZambranaServices2025} from './scrapers/zambrana-services-2025';
import {scrapeZuiaAdmin2022} from './scrapers/zuia-admin-2022';
import {scrapeIrunaOcaTagPool2025} from './scrapers/iruna-oca-tag-pool-2025';
import {scrapeLaguardiaOperarios2026} from './scrapers/laguardia-operarios-2026';
import {scrapeBerantevillaStabilization2022} from './scrapers/berantevilla-stabilization-2022';
import {scrapeMoredaStabilization2022} from './scrapers/moreda-stabilization-2022';
import {scrapeNavaridasStabilization2022} from './scrapers/navaridas-stabilization-2022';
import {scrapeValdegoviaStabilization2022} from './scrapers/valdegovia-stabilization-2022';
import {scrapeUrkabustaizStabilization2022} from './scrapers/urkabustaiz-stabilization-2022';
import {scrapeElvillarStabilization2022} from './scrapers/elvillar-stabilization-2022';
import {scrapeOkondoYouth2026} from './scrapers/okondo-youth-2026';
import {scrapeOyonAdminPool2025} from './scrapers/oyon-admin-pool-2025';
import {scrapeHernialdeServices2022} from './scrapers/hernialde-services-2022';
import {scrapeArtziniegaSecretary2024} from './scrapers/artziniega-secretary-2024';
import {scrapeAramaioStabilization2023} from './scrapers/aramaio-stabilization-2023';
import {scrapeGaraiStabilization2022} from './scrapers/garai-stabilization-2022';
import {scrapeLemoaPeon2022} from './scrapers/lemoa-peon-2022';
import {scrapeMungiaModernization2023} from './scrapers/mungia-modernization-2023';
import {scrapeOrdunaManagement2022} from './scrapers/orduna-management-2022';
import {scrapeOrdunaAdministrative2026} from './scrapers/orduna-administrative-2026';
import {scrapeLemoizAdmin2021} from './scrapers/lemoiz-admin-2021';
import {scrapeLekeitioWorksHead2021} from './scrapers/lekeitio-works-head-2021';
import {scrapeMallabiaAdmin2023} from './scrapers/mallabia-admin-2023';
import {scrapeMarkinaBrigade2026} from './scrapers/markina-brigade-2026';
import {scrapeUgaoPools2026} from './scrapers/ugao-pools-2026';
import {scrapeGatikaPeon2026} from './scrapers/gatika-peon-2026';
import {scrapeZeanuriPeoi2022} from './scrapers/zeanuri-peoi-2022';
import {scrapeAjangizOperario2023} from './scrapers/ajangiz-operario-2023';
import {scrapeAlonsotegiSociocultural2022} from './scrapers/alonsotegi-sociocultural-2022';
import {scrapeSopuertaArchitect2023} from './scrapers/sopuerta-architect-2023';
import {scrapeTruciosAuxAdmin2023} from './scrapers/trucios-aux-admin-2023';
import {scrapeBarrikaArchitect2024} from './scrapers/barrika-architect-2024';
import {scrapeAreatzaOficios2022} from './scrapers/areatza-oficios-2022';
import {scrapeAlegiaServices2024} from './scrapers/alegia-services-2024';
import {scrapeIgorreAuxAdmin2022} from './scrapers/igorre-aux-admin-2022';
import {scrapeDerioTag2024} from './scrapers/derio-tag-2024';
import {scrapeErandioSocialWorker2023} from './scrapers/erandio-social-worker-2023';
import {scrapeZaldibarAdmin2024} from './scrapers/zaldibar-admin-2024';
import {scrapeZeberioLibrary2022} from './scrapers/zeberio-library-2022';
import {scrapeGaldamesArchitect2026} from './scrapers/galdames-architect-2026';
import {scrapeArceAdmin2026} from './scrapers/arce-admin-2026';
import {scrapeGaldakaoFontanero2026} from './scrapers/galdakao-fontanero-2026';
import {scrapeZaratamoLibrary2022} from './scrapers/zaratamo-library-2022';
import {scrapeDimaPeon2022} from './scrapers/dima-peon-2022';
import {scrapeDebaSecretary2025} from './scrapers/deba-secretary-2025';
import {scrapeEibarContractsAdmin2026} from './scrapers/eibar-contracts-admin-2026';
import {scrapeDurangoAdminPool2020} from './scrapers/durango-admin-pool-2020';
import {scrapeEtxebarriaServices2025} from './scrapers/etxebarria-services-2025';
import {scrapeAyalaSecretary2024} from './scrapers/ayala-secretary-2024';
import {scrapeArminonStabilization2022} from './scrapers/arminon-stabilization-2022';
import {scrapeBarrundiaMaintenance2022} from './scrapers/barrundia-maintenance-2022';
import {scrapeCampezoOperario2026} from './scrapers/campezo-operario-2026';
import {scrapeBernedoAuxPool2024} from './scrapers/bernedo-aux-pool-2024';
import {scrapeElburgoCompostador2025} from './scrapers/elburgo-compostador-2025';
import {scrapeRiberaAltaPeon2025} from './scrapers/ribera-alta-peon-2025';
import {scrapeRiberaBajaAdminPool2025} from './scrapers/ribera-baja-admin-pool-2025';
import {scrapeAnanaCleaner2022} from './scrapers/anana-cleaner-2022';
import {scrapeLanciegoStabilization2022} from './scrapers/lanciego-stabilization-2022';
import {scrapeKripanOperario2022} from './scrapers/kripan-operario-2022';
import {scrapeLapueblaOperario2021} from './scrapers/lapuebla-operario-2021';
import {scrapeMutrikuPeonPool2025} from './scrapers/mutriku-peon-pool-2025';
import {scrapeIzurtzaAlguacilPool2018} from './scrapers/izurtza-alguacil-pool-2018';
import {scrapeLanestosaWorkerPool2022} from './scrapers/lanestosa-worker-pool-2022';
import {scrapeSeguraMultitask2022} from './scrapers/segura-multitask-2022';
import {scrapeArrasateAotPool2026} from './scrapers/arrasate-aot-pool-2026';
import {scrapeIdiazabalArchitect2025} from './scrapers/idiazabal-architect-2025';
import {scrapeUrnietaAot2025} from './scrapers/urnieta-aot-2025';
import {scrapeUsurbilAdmin2025} from './scrapers/usurbil-admin-2025';
import {scrapeElgetaCleanersPool2024} from './scrapers/elgeta-cleaners-pool-2024';
import {scrapeEskoriatzaEconomicTechnician2026} from './scrapers/eskoriatza-economic-technician-2026';
import {scrapeGetariaPolice2025} from './scrapers/getaria-police-2025';
import {scrapeZumaiaAot2026} from './scrapers/zumaia-aot-2026';
import {scrapeBerriozarMonitor2026} from './scrapers/berriozar-monitor-2026';
import {scrapeLodosaServices2026} from './scrapers/lodosa-services-2026';
import {scrapeLasarteOriaItopPool2025} from './scrapers/lasarte-oria-itop-pool-2025';
import {scrapeElduainStabilization2022} from './scrapers/elduain-stabilization-2022';
import {scrapeZaldibiaCare2024} from './scrapers/zaldibia-care-2024';
import {scrapeZegamaPeon2023} from './scrapers/zegama-peon-2023';
import {scrapeZerainSharedSecretary2020} from './scrapers/zerain-shared-secretary-2020';
import {scrapeMutiloaServices2025} from './scrapers/mutiloa-services-2025';
import {scrapeOlaberriaMultitask2024} from './scrapers/olaberria-multitask-2024';
import {scrapeZumarragaUrbanism2024} from './scrapers/zumarraga-urbanism-2024';
import {scrapeGaintzaPeaceJudge2026} from './scrapers/gaintza-peace-judge-2026';
import {scrapeArruazuPeaceJudge2025} from './scrapers/arruazu-peace-judge-2025';
import {scrapeBeizamaSecretary2018} from './scrapers/beizama-secretary-2018';
import {scrapeBelauntzaLibrary2005} from './scrapers/belauntza-library-2005';
import {scrapeMunitibarLibrary2022} from './scrapers/munitibar-library-2022';
import {scrapeArtzentalesPeon2021} from './scrapers/artzentales-peon-2021';
import {scrapeSoraluzeCare2026} from './scrapers/soraluze-care-2026';
import {scrapeErrezilServices2022} from './scrapers/errezil-services-2022';
import {scrapeOiartzunPolice2026} from './scrapers/oiartzun-police-2026';
import {scrapeTolosaLibrarian2026} from './scrapers/tolosa-librarian-2026';
import {scrapeBergaraAdmin2026} from './scrapers/bergara-admin-2026';
import {scrapeOnatiEuskaltegi2024} from './scrapers/onati-euskaltegi-2024';
import {scrapeLezoMusicDirector2026} from './scrapers/lezo-music-director-2026';
import {scrapeLegorretaMonitors2026} from './scrapers/legorreta-monitors-2026';
import {scrapeAzpeitiaServicesCoordinator2026} from './scrapers/azpeitia-services-coordinator-2026';
import {scrapeOrdiziaElectrician2026} from './scrapers/ordizia-electrician-2026';
import {scrapeAstigarragaSocialWorker2026} from './scrapers/astigarraga-social-worker-2026';
import {scrapeBeasainEuskaltegi2026} from './scrapers/beasain-euskaltegi-2026';
import {scrapeZestoaSummerPools2025} from './scrapers/zestoa-summer-pools-2025';
import {scrapeArraiaMaeztuPools2026} from './scrapers/arraia-maeztu-pools-2026';
import {scrapeIruraizGaunaServices2025} from './scrapers/iruraiz-gauna-services-2025';
import {scrapeAenaVitoria2026} from './scrapers/aena-vitoria-2026';
import {scrapeElciegoMonitors2025} from './scrapers/elciego-monitors-2025';
import {scrapeZigoitiaPeons2026} from './scrapers/zigoitia-peons-2026';
import {scrapeArratzuaUbarrundiaPeons2025} from './scrapers/arratzua-ubarrundia-peons-2025';
import {scrapeIrunPolice2026} from './scrapers/irun-police-2026';
import {scrapeLazkaoAdmin2026} from './scrapers/lazkao-admin-2026';
import {scrapeLeaburuAdmin2022} from './scrapers/leaburu-admin-2022';
import {scrapeBanosDeEbroLifeguards2026} from './scrapers/banos-de-ebro-lifeguards-2026';
import {scrapeChambreAgriculturePaOvins2026} from './scrapers/chambre-agriculture-pa-ovins-2026';
import {scrapeIfbsRiskPrevention2026} from './scrapers/ifbs-risk-prevention-2026';
import {scrapeTorresDelRioAdmin2022} from './scrapers/torres-del-rio-admin-2022';
import {scrapeGenevillaCleaning2022} from './scrapers/genevilla-cleaning-2022';
import {scrapeLosArcosAdminPool2025} from './scrapers/los-arcos-admin-pool-2025';
import {scrapeLosArcos} from './scrapers/los-arcos';
import {scrapeBunuelServices2019} from './scrapers/bunuel-services-2019';
import {scrapeAguilarDeCodesServices2022} from './scrapers/aguilar-de-codes-services-2022';
import {scrapeSorladaSharedAdmin2025} from './scrapers/sorlada-shared-admin-2025';
import {scrapeSesmaAuxAdmin2024} from './scrapers/sesma-aux-admin-2024';
import {scrapeSartagudaPeon2025} from './scrapers/sartaguda-peon-2025';
import {scrapeTudelaServices2026} from './scrapers/tudela-services-2026';
import {scrapeTulebrasServices2024} from './scrapers/tulebras-services-2024';
import {scrapeSunbillaServices2024} from './scrapers/sunbilla-services-2024';
import {scrapeUjueServices2024} from './scrapers/ujue-services-2024';
import {scrapeUltzamaForest2026} from './scrapers/ultzama-forest-2026';
import {scrapeUztarrozServices2026} from './scrapers/uztarroz-services-2026';
import {scrapeYerriAnimador2026} from './scrapers/yerri-animador-2026';
import {scrapeYesaServices2026} from './scrapers/yesa-services-2026';
import {scrapeVianaProtection2026} from './scrapers/viana-protection-2026';
import {scrapeAtetzAdmin2025} from './scrapers/atetz-admin-2025';
import {scrapeZugarramurdiServices2026} from './scrapers/zugarramurdi-services-2026';
import {scrapeOrbaizetaServices2025} from './scrapers/orbaizeta-services-2025';
import {scrapeOlloStabilization2022} from './scrapers/ollo-stabilization-2022';
import {scrapePamplonaEmad2026} from './scrapers/pamplona-emad-2026';
import {scrapeIrurtzunMusic2026} from './scrapers/irurtzun-music-2026';
import {scrapeGaresArchitect2026} from './scrapers/gares-architect-2026';
import {scrapePetillaStabilization2022} from './scrapers/petilla-stabilization-2022';
import {scrapeRoncalServices2025} from './scrapers/roncal-services-2025';
import {scrapeLumbierServices2023} from './scrapers/lumbier-services-2023';
import {scrapeGorlizGardeners2025} from './scrapers/gorliz-gardeners-2025';
import {scrapeGuenesAdmin2026} from './scrapers/guenes-admin-2026';
import {scrapeGernikaAuxAdmin2023} from './scrapers/gernika-aux-admin-2023';
export type SourceReport = { id:string; attemptedAt:string; succeededAt:string|null; status:'ok'|'partial'|'error'; count:number; warnings:string[]; warningCount:number; error?:string };
export async function recordReport(report:SourceReport) {
  if(!process.env.DATABASE_URL)return;
  const pool=new Pool({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:10000});
  try{
    await pool.query('CREATE TABLE IF NOT EXISTS scrape_sources (id text PRIMARY KEY, last_success timestamptz, report jsonb NOT NULL)');
    await pool.query(`INSERT INTO scrape_sources (id,last_success,report) VALUES ($1,$2,$3::jsonb)
      ON CONFLICT(id) DO UPDATE SET last_success=COALESCE(EXCLUDED.last_success,scrape_sources.last_success), report=EXCLUDED.report`,[report.id,report.succeededAt,JSON.stringify(report)]);
  }finally{await pool.end();}
}
export async function runScrape(selected=process.env.SCRAPE_SOURCES?.trim() || 'all') {
  const selectedIds=selected==='all'?[...recurringSourceIds]:selected.split(',').map(x=>x.trim());
  if(selectedIds.some(id=>!sources.some(s=>s.id===id)))throw new Error('SCRAPE_SOURCES contiene un identificador desconocido');
  const now=new Date().toISOString();const since=new Date(Date.now()-90*86400000).toISOString().slice(0,10);
  const dir=resolve(process.env.SCRAPE_OUTPUT_DIR??'data/imports');await mkdir(dir,{recursive:true});
  const client=new OfficialClient(resolve(process.env.SCRAPE_CACHE_DIR??'data/scrape-cache'));
  const reports:SourceReport[]=[];const calls:Call[]=[];
  try {
    for(const source of sources.filter(s=>selectedIds.includes(s.id))){
      const report:SourceReport={id:source.id,attemptedAt:new Date().toISOString(),succeededAt:null,status:'error',count:0,warnings:[],warningCount:0};
      const warn=(message:string)=>{report.warningCount++;if(report.warnings.length<30)report.warnings.push(message);console.warn(`[${source.id}] ${message}`);};
      console.log(`[${source.id}] Consultando fuente oficial…`);
      try{
        const extractors:Record<string,()=>Promise<Call[]>>={
          'aberin-bricklayer-2020':()=>scrapeAberinBricklayer2020(client,now),
          'arellano-peons-2025-2026':()=>scrapeArellanoPeons2025_2026(client,now),
          'arroniz-music-2025':()=>scrapeArronizMusic2025(client,now),
          olazti:()=>scrapeOlazti(client,now),
          'olite-music-2023':()=>scrapeOliteMusic2023(client,now),
          'valtierra-gaita-2025':()=>scrapeValtierraGaita2025(client,now),
          'olza-gardening-2025':()=>scrapeOlzaGardening2025(client,now),
          'cortes-admin-2025':()=>scrapeCortesAdmin2025(client,now),
          'torralba-secretary-2024':()=>scrapeTorralbaSecretary2024(client,now),
          'asparrena-secretary-2024':()=>scrapeAsparrenaSecretary2024(client,now),
          'asparrena-secretary-2026':()=>scrapeAsparrenaSecretary2026(client,now),
          'kuartango-secretary-2024':()=>scrapeKuartangoSecretary2024(client,now),
          'lagran-secretary-2026':()=>scrapeLagranSecretary2026(client,now),
          'labastida-auxiliar-2019':()=>scrapeLabastidaAuxiliar2019(client,now),
          'lantaron-secretary-2025':()=>scrapeLantaronSecretary2025(client,now),
          'harana-admin-2024':()=>scrapeHaranaAdmin2024(client,now),
          'villabuena-admin-2025':()=>scrapeVillabuenaAdmin2025(client,now),
          'legutio-culture-2025':()=>scrapeLegutioCulture2025(client,now),
          'yecora-lifeguards-2026':()=>scrapeYecoraLifeguards2026(client,now),
          'zalduondo-stabilization-2022':()=>scrapeZalduondoStabilization2022(client,now),
          'zambrana-services-2025':()=>scrapeZambranaServices2025(client,now),
          'zuia-admin-2022':()=>scrapeZuiaAdmin2022(client,now),
          'iruna-oca-tag-pool-2025':()=>scrapeIrunaOcaTagPool2025(client,now),
          'laguardia-operarios-2026':()=>scrapeLaguardiaOperarios2026(client,now),
          'berantevilla-stabilization-2022':()=>scrapeBerantevillaStabilization2022(client,now),
          'moreda-stabilization-2022':()=>scrapeMoredaStabilization2022(client,now),
          'navaridas-stabilization-2022':()=>scrapeNavaridasStabilization2022(client,now),
          'valdegovia-stabilization-2022':()=>scrapeValdegoviaStabilization2022(client,now),
          'urkabustaiz-stabilization-2022':()=>scrapeUrkabustaizStabilization2022(client,now),
          'elvillar-stabilization-2022':()=>scrapeElvillarStabilization2022(client,now),
          'okondo-youth-2026':()=>scrapeOkondoYouth2026(client,now),
          'oyon-admin-pool-2025':()=>scrapeOyonAdminPool2025(client,now),
          'hernialde-services-2022':()=>scrapeHernialdeServices2022(client,now),
          'artziniega-secretary-2024':()=>scrapeArtziniegaSecretary2024(client,now),
          'aramaio-stabilization-2023':()=>scrapeAramaioStabilization2023(client,now),
          'garai-stabilization-2022':()=>scrapeGaraiStabilization2022(client,now),
          'lemoa-peon-2022':()=>scrapeLemoaPeon2022(client,now),
          'mungia-modernization-2023':()=>scrapeMungiaModernization2023(client,now),
          'orduna-management-2022':()=>scrapeOrdunaManagement2022(client,now),
          'orduna-administrative-2026':()=>scrapeOrdunaAdministrative2026(client,now),
          'lemoiz-admin-2021':()=>scrapeLemoizAdmin2021(client,now),
          'lekeitio-works-head-2021':()=>scrapeLekeitioWorksHead2021(client,now),
          'mallabia-admin-2023':()=>scrapeMallabiaAdmin2023(client,now),
          'markina-brigade-2026':()=>scrapeMarkinaBrigade2026(client,now),
          'ugao-pools-2026':()=>scrapeUgaoPools2026(client,now),
          'gatika-peon-2026':()=>scrapeGatikaPeon2026(client,now),
          'gorliz-gardeners-2025':()=>scrapeGorlizGardeners2025(client,now),
          'guenes-admin-2026':()=>scrapeGuenesAdmin2026(client,now),
          'gernika-aux-admin-2023':()=>scrapeGernikaAuxAdmin2023(client,now),
          'zeanuri-peoi-2022':()=>scrapeZeanuriPeoi2022(client,now),
          'ajangiz-operario-2023':()=>scrapeAjangizOperario2023(client,now),
          'alonsotegi-sociocultural-2022':()=>scrapeAlonsotegiSociocultural2022(client,now),
          'sopuerta-architect-2023':()=>scrapeSopuertaArchitect2023(client,now),
          'trucios-aux-admin-2023':()=>scrapeTruciosAuxAdmin2023(client,now),
          'barrika-architect-2024':()=>scrapeBarrikaArchitect2024(client,now),
          'areatza-oficios-2022':()=>scrapeAreatzaOficios2022(client,now),
          'alegia-services-2024':()=>scrapeAlegiaServices2024(client,now),
          'igorre-aux-admin-2022':()=>scrapeIgorreAuxAdmin2022(client,now),
          'derio-tag-2024':()=>scrapeDerioTag2024(client,now),
          'erandio-social-worker-2023':()=>scrapeErandioSocialWorker2023(client,now),
          'zaldibar-admin-2024':()=>scrapeZaldibarAdmin2024(client,now),
          'zeberio-library-2022':()=>scrapeZeberioLibrary2022(client,now),
          'galdames-architect-2026':()=>scrapeGaldamesArchitect2026(client,now),
          'arce-admin-2026':()=>scrapeArceAdmin2026(client,now),
          'galdakao-fontanero-2026':()=>scrapeGaldakaoFontanero2026(client,now),
          'zaratamo-library-2022':()=>scrapeZaratamoLibrary2022(client,now),
          'dima-peon-2022':()=>scrapeDimaPeon2022(client,now),
          'deba-secretary-2025':()=>scrapeDebaSecretary2025(client,now),
          'eibar-contracts-admin-2026':()=>scrapeEibarContractsAdmin2026(client,now),
          'durango-admin-pool-2020':()=>scrapeDurangoAdminPool2020(client,now),
          'etxebarria-services-2025':()=>scrapeEtxebarriaServices2025(client,now),
          'ayala-secretary-2024':()=>scrapeAyalaSecretary2024(client,now),
          'arminon-stabilization-2022':()=>scrapeArminonStabilization2022(client,now),
          'barrundia-maintenance-2022':()=>scrapeBarrundiaMaintenance2022(client,now),
          'campezo-operario-2026':()=>scrapeCampezoOperario2026(client,now),
          'bernedo-aux-pool-2024':()=>scrapeBernedoAuxPool2024(client,now),
          'elburgo-compostador-2025':()=>scrapeElburgoCompostador2025(client,now),
          'ribera-alta-peon-2025':()=>scrapeRiberaAltaPeon2025(client,now),
          'ribera-baja-admin-pool-2025':()=>scrapeRiberaBajaAdminPool2025(client,now),
          'anana-cleaner-2022':()=>scrapeAnanaCleaner2022(client,now),
          'lanciego-stabilization-2022':()=>scrapeLanciegoStabilization2022(client,now),
          'kripan-operario-2022':()=>scrapeKripanOperario2022(client,now),
          'lapuebla-operario-2021':()=>scrapeLapueblaOperario2021(client,now),
          'mutriku-peon-pool-2025':()=>scrapeMutrikuPeonPool2025(client,now),
          'izurtza-alguacil-pool-2018':()=>scrapeIzurtzaAlguacilPool2018(client,now),
          'lanestosa-worker-pool-2022':()=>scrapeLanestosaWorkerPool2022(client,now),
          'segura-multitask-2022':()=>scrapeSeguraMultitask2022(client,now),
          'arrasate-aot-pool-2026':()=>scrapeArrasateAotPool2026(client,now),
          'idiazabal-architect-2025':()=>scrapeIdiazabalArchitect2025(client,now),
          'urnieta-aot-2025':()=>scrapeUrnietaAot2025(client,now),
          'usurbil-admin-2025':()=>scrapeUsurbilAdmin2025(client,now),
          'elgeta-cleaners-pool-2024':()=>scrapeElgetaCleanersPool2024(client,now),
          'eskoriatza-economic-technician-2026':()=>scrapeEskoriatzaEconomicTechnician2026(client,now),
          'getaria-police-2025':()=>scrapeGetariaPolice2025(client,now),
          'zumaia-aot-2026':()=>scrapeZumaiaAot2026(client,now),
          'berriozar-monitor-2026':()=>scrapeBerriozarMonitor2026(client,now),
          'lodosa-services-2026':()=>scrapeLodosaServices2026(client,now),
          'lasarte-oria-itop-pool-2025':()=>scrapeLasarteOriaItopPool2025(client,now),
          'elduain-stabilization-2022':()=>scrapeElduainStabilization2022(client,now),
          'zaldibia-care-2024':()=>scrapeZaldibiaCare2024(client,now),
          'zegama-peon-2023':()=>scrapeZegamaPeon2023(client,now),
          'zerain-shared-secretary-2020':()=>scrapeZerainSharedSecretary2020(client,now),
          'mutiloa-services-2025':()=>scrapeMutiloaServices2025(client,now),
          'olaberria-multitask-2024':()=>scrapeOlaberriaMultitask2024(client,now),
          'zumarraga-urbanism-2024':()=>scrapeZumarragaUrbanism2024(client,now),
          'gaintza-peace-judge-2026':()=>scrapeGaintzaPeaceJudge2026(client,now),
          'arruazu-peace-judge-2025':()=>scrapeArruazuPeaceJudge2025(client,now),
          'zestoa-summer-pools-2025':()=>scrapeZestoaSummerPools2025(client,now),
          'beizama-secretary-2018':()=>scrapeBeizamaSecretary2018(client,now),
          'belauntza-library-2005':()=>scrapeBelauntzaLibrary2005(client,now),
          'munitibar-library-2022':()=>scrapeMunitibarLibrary2022(client,now),
          'artzentales-peon-2021':()=>scrapeArtzentalesPeon2021(client,now),
          'soraluze-care-2026':()=>scrapeSoraluzeCare2026(client,now),
          'errezil-services-2022':()=>scrapeErrezilServices2022(client,now),
          'oiartzun-police-2026':()=>scrapeOiartzunPolice2026(client,now),
          'tolosa-librarian-2026':()=>scrapeTolosaLibrarian2026(client,now),
          'bergara-admin-2026':()=>scrapeBergaraAdmin2026(client,now),
          'onati-euskaltegi-2024':()=>scrapeOnatiEuskaltegi2024(client,now),
          'lezo-music-director-2026':()=>scrapeLezoMusicDirector2026(client,now),
          'legorreta-monitors-2026':()=>scrapeLegorretaMonitors2026(client,now),
          'azpeitia-services-coordinator-2026':()=>scrapeAzpeitiaServicesCoordinator2026(client,now),
          'ordizia-electrician-2026':()=>scrapeOrdiziaElectrician2026(client,now),
          'astigarraga-social-worker-2026':()=>scrapeAstigarragaSocialWorker2026(client,now),
          'beasain-euskaltegi-2026':()=>scrapeBeasainEuskaltegi2026(client,now),
          'arraia-maeztu-pools-2026':()=>scrapeArraiaMaeztuPools2026(client,now),
          'iruraiz-gauna-services-2025':()=>scrapeIruraizGaunaServices2025(client,now),
          'aena-vitoria-2026':()=>scrapeAenaVitoria2026(client,now),
          'elciego-monitors-2025':()=>scrapeElciegoMonitors2025(client,now),
          'zigoitia-peons-2026':()=>scrapeZigoitiaPeons2026(client,now),
          'arratzua-ubarrundia-peons-2025':()=>scrapeArratzuaUbarrundiaPeons2025(client,now),
          'irun-police-2026':()=>scrapeIrunPolice2026(client,now),
          'lazkao-admin-2026':()=>scrapeLazkaoAdmin2026(client,now),
          'leaburu-admin-2022':()=>scrapeLeaburuAdmin2022(client,now),
          'banos-de-ebro-lifeguards-2026':()=>scrapeBanosDeEbroLifeguards2026(client,now),
          'chambre-agriculture-pa-ovins-2026':()=>scrapeChambreAgriculturePaOvins2026(client,now),
          'ifbs-risk-prevention-2026':()=>scrapeIfbsRiskPrevention2026(client,now),
          'torres-del-rio-admin-2022':()=>scrapeTorresDelRioAdmin2022(client,now),
          'genevilla-cleaning-2022':()=>scrapeGenevillaCleaning2022(client,now),
          'los-arcos-admin-pool-2025':()=>scrapeLosArcosAdminPool2025(client,now),
          'los-arcos':()=>scrapeLosArcos(client,now,warn),
          'bunuel-services-2019':()=>scrapeBunuelServices2019(client,now),
          'aguilar-de-codes-services-2022':()=>scrapeAguilarDeCodesServices2022(client,now),
          'sorlada-shared-admin-2025':()=>scrapeSorladaSharedAdmin2025(client,now),
          'sesma-aux-admin-2024':()=>scrapeSesmaAuxAdmin2024(client,now),
          'sartaguda-peon-2025':()=>scrapeSartagudaPeon2025(client,now),
          'tudela-services-2026':()=>scrapeTudelaServices2026(client,now),
          'tulebras-services-2024':()=>scrapeTulebrasServices2024(client,now),
          'sunbilla-services-2024':()=>scrapeSunbillaServices2024(client,now),
          'ujue-services-2024':()=>scrapeUjueServices2024(client,now),
          'ultzama-forest-2026':()=>scrapeUltzamaForest2026(client,now),
          'uztarroz-services-2026':()=>scrapeUztarrozServices2026(client,now),
          'yerri-animador-2026':()=>scrapeYerriAnimador2026(client,now),
          'yesa-services-2026':()=>scrapeYesaServices2026(client,now),
          'viana-protection-2026':()=>scrapeVianaProtection2026(client,now),
          'atetz-admin-2025':()=>scrapeAtetzAdmin2025(client,now),
          'zugarramurdi-services-2026':()=>scrapeZugarramurdiServices2026(client,now),
          'orbaizeta-services-2025':()=>scrapeOrbaizetaServices2025(client,now),
          'ollo-stabilization-2022':()=>scrapeOlloStabilization2022(client,now),
          'pamplona-emad-2026':()=>scrapePamplonaEmad2026(client,now),
          'irurtzun-music-2026':()=>scrapeIrurtzunMusic2026(client,now),
          'gares-architect-2026':()=>scrapeGaresArchitect2026(client,now),
          'petilla-stabilization-2022':()=>scrapePetillaStabilization2022(client,now),
          'roncal-services-2025':()=>scrapeRoncalServices2025(client,now),
          'lumbier-services-2023':()=>scrapeLumbierServices2023(client,now),
          ...Object.fromEntries(Object.keys(accordionMunicipalities).map(id=>[id,()=>scrapeMunicipalAccordions(client,id as AccordionMunicipality,now,warn)])),
          ribera:()=>scrapeRibera(client,now,warn),
          mairaga:()=>scrapeMairaga(client,now,warn),
          montejurra:()=>scrapeMontejurra(client,now,warn),
          'mptmd-navarra':()=>scrapeMptmdNavarra(client,now,warn),
          'mptmd-pais-vasco':()=>scrapeMptmdPaisVasco(client,now,warn),
          'defensor-navarra':()=>scrapeDefensorNavarra(client,now,warn),
          hazi:()=>scrapeHazi(client,now,warn),
          'anglet-tourisme':()=>scrapeAngletTourisme(client,now,warn),
          'sare-pool-2026':()=>scrapeSarePool2026(client,now),
          'saint-pee-census-2027':()=>scrapeSaintPeeCensus2027(client,now),
          'urrugne-animators-2027':()=>scrapeUrrugneAnimators2027(client,now),
          guethary:()=>scrapeGuethary(client,now),
          guiche:()=>scrapeGuiche(client,now,warn),
          hendaye:()=>scrapeHendaye(client,now,warn),
          ascain:()=>scrapeAscain(client,now),
          mouguerre:()=>scrapeMouguerre(client,now),
          briscous:()=>scrapeBriscous(client,now,warn),
          ainhoa:()=>scrapeAinhoa(client,now,warn),
          baigorry:()=>scrapeBaigorry(client,now,warn),
          arcangues:()=>scrapeArcangues(client,now,warn),
          'mauleon-licharre':()=>scrapeMauleon(client,now,warn),
          ahetze:()=>scrapeAhetze(client,now,warn),
          'labastide-clairence':()=>scrapeLabastide(client,now,warn),
          hasparren:()=>scrapeHasparren(client,now,warn),
          iholdy:()=>scrapeIholdy(client,now,warn),
          arancou:()=>scrapeArancou(client,now,warn),
          souraide:()=>scrapeSouraide(client,now,warn),
          'saint-jean-de-luz':()=>scrapeSaintJeanDeLuz(client,now,warn),
          bassussarry:()=>scrapeBassussarry(client,now),
          villefranque:()=>scrapeVillefranque(client,now),
          'saint-pierre-dirube':()=>scrapeSaintPierreDirube(client,now),
          bidart:()=>scrapeBidart(client,now),
          espelette:()=>scrapeEspelette(client,now),
          'saint-palais':()=>scrapeSaintPalais(client,now),
          'saint-just-ibarre-secretary-2020':()=>scrapeSaintJustIbarreSecretary2020(client,now),
          'mendionde-cook-2026':()=>scrapeMendiondeCook2026(client,now),
          'idaux-mendy-secretary-2024':()=>scrapeIdauxMendySecretary2024(client,now),
          'larressore-technical-2025':()=>scrapeLarressoreTechnical2025(client,now),
          'ciboure-employment-2026-2027':()=>scrapeCiboureEmployment(client,now),
          'urt-recruitment-2024':()=>scrapeUrtRecruitment(client,now),
          'macaye-census-2026':()=>scrapeMacayeCensus2026(client,now),
          'dgt-traffic-2025':()=>scrapeDgtTraffic2025(client,now),
          'justice-euskadi-2025':()=>scrapeJusticeEuskadi2025(client,now),
          'amurrio-sports-2025':()=>scrapeAmurrioSports2025(client,now),
          'alegria-dulantzi-youth-sports-2026':()=>scrapeAlegriaDulantziYouthSports2026(client,now),
          'villatuerta-services-2026':()=>scrapeVillatuertaServices2026(client,now),
          'peralta-registro-2026':()=>scrapePeraltaRegistro2026(client,now),
          'bon-local':()=>scrapeBonLocal(client,now,warn),
          'oana-bon':()=>scrapeOanaBon(client,now,warn),
          'consejo-navarra-bon':()=>scrapeConsejoNavarraBon(client,now,warn),
          kontsumobide:()=>scrapeKontsumobide(client,now,warn),
          avc:()=>scrapeAvc(client,now,warn),
          aukerak:()=>scrapeAukerak(client,now,warn),
          emakunde:()=>scrapeEmakunde(client,now,warn),
          eustat:()=>scrapeEustat(client,now,warn),
          avpd:()=>scrapeAvpd(client,now,warn),
          cyberzaintza:()=>scrapeCyberzaintza(client,now,warn),
          valdizarbe:()=>scrapeValdizarbe(client,now,warn),
          comptos:()=>scrapeComptos(client,now,warn),
          mcp:()=>scrapeMcp(client,now,warn),
          egues:()=>scrapeEgues(client,now,warn),
          arkaute:()=>scrapeArkaute(client,now,warn),
          tafalla:()=>scrapeTafalla(client,now,warn),
          baranain:()=>scrapeBaranain(client,now,warn),
          villava:()=>scrapeVillava(client,now,warn),
          lekunberri:()=>scrapeLekunberri(client,now,warn),
          orkestra:()=>scrapeOrkestra(client,now,warn),
          unibasq:()=>scrapeUnibasq(client,now,warn),
          ura:()=>scrapeUra(client,now,warn),
          tvcp:()=>scrapeTvcp(client,now,warn),
          ararteko:()=>scrapeArarteko(client,now,warn),
          etxepare:()=>scrapeEtxepare(client,now,warn),
          'crl-lhk':()=>scrapeCrlLhk(client,now),
          bos:()=>scrapeBos(client,now,warn),
          elankidetza:()=>scrapeElankidetza(client,now,warn),
          ivf:()=>scrapeIvf(client,now,warn),
          ets:()=>scrapeEts(client,now),
          ekp:()=>scrapeEkp(client,now,warn),
          'mobility-lab':()=>scrapeMobilityLab(client,now,warn),
          aad:()=>scrapeAad(client,now),
          indesa:()=>scrapeIndesa(client,now),
          naturgolf:()=>scrapeNaturgolf(client,now),
          beaz:()=>scrapeBeaz(client),
          fundapa:()=>scrapeFundapa(client,now),
          moncayo:()=>scrapeMoncayo(client,now),
          allo:()=>scrapeAllo(client,now),
          'allin-admin-2023':()=>scrapeAllinAdmin2023(client,now),
          'amescoa-baja':()=>scrapeAmescoaBaja(client,now),
          'abarzuza-pools-2026':()=>scrapeAbarzuzaPools2026(client,now),
          'villafranca-services-2026':()=>scrapeVillafrancaServices2026(client,now),
          'dicastillo-pools-2026':()=>scrapeDicastilloPools2026(client,now),
          aibar:()=>scrapeAibar(client,now),
          aduna:()=>scrapeAduna(client,now),
          barasoain:()=>scrapeBarasoain(client,now),
          'barbarin-2021':()=>scrapeBarbarin2021(client,now),
          'luquin-secretary-2022':()=>scrapeLuquinSecretary2022(client,now),
          'bargota-peon-2023':()=>scrapeBargotaPeon2023(client,now),
          'barillas-services-2024':()=>scrapeBarillasServices2024(client,now),
          'obanos-services-2024':()=>scrapeObanosServices2024(client,now),
          'santacara-services-2025':()=>scrapeSantacaraServices2025(client,now),
          'doneztebe-educator-2026':()=>scrapeDoneztebeEducator2026(client,now),
          'melida-culture-2024':()=>scrapeMelidaCulture2024(client,now),
          'berbinzana-admin-2023':()=>scrapeBerbinzanaAdmin2023(client,now),
          'marcilla-economic-2026':()=>scrapeMarcillaEconomic2026(client,now),
          'carcar-admin-2022':()=>scrapeCarcarAdmin2022(client,now),
          'leache-secretary-2022':()=>scrapeLeacheSecretary2022(client,now),
          'bertizarana-stabilization-2022':()=>scrapeBertizaranaStabilization2022(client,now),
          'ergoiena-stabilization-2022':()=>scrapeErgoienaStabilization2022(client,now),
          'basaburua-educators-2026':()=>scrapeBasaburuaEducators2026(client,now),
          'araitz-joint-services-2026':()=>scrapeAraitzJointServices2026(client,now),
          agurain:()=>scrapeAgurain(client,now),
          smbam:()=>scrapeSmbam(client,now),
          arbizu:()=>scrapeArbizu(client,now),
          'aras-services-2022':()=>scrapeArasServices2022(client,now),
          areso:()=>scrapeAreso(client,now),
          'goizueta-aux-2026':()=>scrapeGoizuetaAux2026(client,now),
          'huarte-conserje-2026':()=>scrapeHuarteConserje2026(client,now),
          'uharte-arakil-forest-2026':()=>scrapeUharteArakilForest2026(client,now),
          'beriain-coordinator-2026':()=>scrapeBeriainCoordinator2026(client,now),
          'igantzi-services-2025':()=>scrapeIgantziServices2025(client,now),
          'imotz-gardeners-2026':()=>scrapeImotzGardeners2026(client,now),
          antzuola:()=>scrapeAntzuola(client,now),
          'anoeta-aot-2026':()=>scrapeAnoetaAot2026(client,now),
          aretxabaleta:()=>scrapeAretxabaleta(client,now),
          ablitas:()=>scrapeAblitas(client,now),
          'andosilla-cleaner-2026':()=>scrapeAndosillaCleaner2026(client,now),
          agoitz:()=>scrapeAgoitz(client,now),
          'artajona-familiar':()=>scrapeArtajonaFamiliar(client,now),
          caseda:()=>scrapeCaseda(client,now),
          'gallipienzo-joint-secretary-2025':()=>scrapeGallipienzoJointSecretary2025(client,now),
          'castejon-architect-2026':()=>scrapeCastejonArchitect2026(client,now),
          cadreita:()=>scrapeCadreita(client,now),
          ayegui:()=>scrapeAyegui(client,now),
          'azagra-admin-2026':()=>scrapeAzagraAdmin2026(client,now),
          'bakaiku-services-2023':()=>scrapeBakaikuServices2023(client,now),
          'azuelo-services-2022':()=>scrapeAzueloServices2022(client,now),
          'etxarri-aux':()=>scrapeEtxarriAux(client,now),
          'etxalar-cleaner-2025':()=>scrapeEtxalarCleaner(client,now),
          'etxauri-2026':()=>scrapeEtxauri2026(client,now),
          'erro-2026':()=>scrapeErro2026(client,now),
          'ezprogui-2022':()=>scrapeEzprogui2022(client,now),
          'burgui-services-2025':()=>scrapeBurguiServices2025(client,now),
          'ochagavia-services-2025':()=>scrapeOchagaviaServices2025(client,now),
          'jaurrieta-services-2022':()=>scrapeJaurrietaServices2022(client,now),
          'javier-admin-2022':()=>scrapeJavierAdmin2022(client,now),
          'lakuntza-library-2024':()=>scrapeLakuntzaLibrary2024(client,now),
          'lapoblacion-services-2022':()=>scrapeLapoblacionServices2022(client,now),
          'falces-porters-2026':()=>scrapeFalcesPorters(client,now),
          'fitero-services-2026':()=>scrapeFiteroServices(client,now),
          'fontellas-services-2026':()=>scrapeFontellasServices(client,now),
          'funes-services-2026':()=>scrapeFunesServices(client,now),
          'fustinana-2026':()=>scrapeFustinana2026(client,now),
          'galar-electricity-2025':()=>scrapeGalarElectricity2025(client,now),
          'ezcabarte-2025':()=>scrapeEzcabarte2025(client,now),
          'iturmendi-2025':()=>scrapeIturmendi2025(client,now),
          isaba:()=>scrapeIsaba(client,now),
          'larraga-admin':()=>scrapeLarragaAdmin(client,now),
          larraona:()=>scrapeLarraona(client,now),
          larraun:()=>scrapeLarraun(client,now),
          'anikote-leitza':()=>scrapeAnikoteLeitza(client,now),
          'leitza-aux-2026':()=>scrapeLeitzaAux2026(client,now),
          'lerin-services-2025':()=>scrapeLerinServices2025(client,now),
          'lerga-stabilization-2022':()=>scrapeLergaStabilization(client,now),
          'lesaka-peoi-2026':()=>scrapeLesakaPeoi2026(client,now),
          'lezaun-services-2025':()=>scrapeLezaunServices2025(client,now),
          'liedena-stabilization-2022':()=>scrapeLiedenaStabilization2022(client,now),
          'leza-lifeguards-2026':()=>scrapeLezaLifeguards2026(client,now),
          'laudio-police-chief-2026':()=>scrapeLaudioPoliceChief2026(client,now),
          'ziordia-stabilization-2022':()=>scrapeZiordiaStabilization2022(client,now),
          'cintruenigo-bibliopiscina-2026':()=>scrapeCintruenigoBibliopiscina2026(client,now),
          'aranguren-stabilization-2022':()=>scrapeArangurenStabilization2022(client,now),
          'arano-stabilization-2022':()=>scrapeAranoStabilization2022(client,now),
          'arakil-services-2025':()=>scrapeArakilServices2025(client,now),
          'arguedas-stabilization-2022':()=>scrapeArguedasStabilization2022(client,now),
          'urdazubi-stabilization-2022':()=>scrapeUrdazubiStabilization2022(client,now),
          'urdiain-stabilization-2022':()=>scrapeUrdiainStabilization2022(client,now),
          'altsasu-services-2026':()=>scrapeAltsasuServices2026(client,now),
          'luzaide-cleaner-2022':()=>scrapeLuzaideCleaner2022(client,now),
          'boucau-ccas':()=>scrapeBoucauCcas(client,now),
          'bera-cleaning-2026':()=>scrapeBeraCleaning2026(client,now),
          'urraul-alto-stabilization-2022':()=>scrapeUrraulAltoStabilization2022(client,now),
          'burlada-treasury-2025':()=>scrapeBurladaTreasury2025(client,now),
          'esteribar-secretary-2025':()=>scrapeEsteribarSecretary2025(client,now),
          'eulate-stabilization-2022':()=>scrapeEulateStabilization2022(client,now),
          'elortzibar-police-2026':()=>scrapeElortzibarPolice2026(client,now),
          'loiu-police-2026':()=>scrapeLoiuPolice2026(client,now),
          'mungia-police-2026':()=>scrapeMungiaPolice2026(client,now),
          'berango-police-2026':()=>scrapeBerangoPolice2026(client,now),
          'mendavia-culture-2025':()=>scrapeMendaviaCulture2025(client,now),
          'miranda-de-arga-services-2026':()=>scrapeMirandaDeArgaServices2026(client,now),
          'monteagudo-services-2026':()=>scrapeMonteagudoServices2026(client,now),
          'murchante-services-2026':()=>scrapeMurchanteServices2026(client,now),
          'pitillas-services-2024':()=>scrapePitillasServices2024(client,now),
          'ribaforada-peones-2025':()=>scrapeRibaforadaPeones2025(client,now),
          'romanzado-admin-2022':()=>scrapeRomanzadoAdmin2022(client,now),
          'san-adrian-cocina-2026':()=>scrapeSanAdrianCocina2026(client,now),
          'sanguesa-culture-2026':()=>scrapeSanguesaCulture2026(client,now),
          'murillo-fruto-dining-2025':()=>scrapeMurilloFrutoDining2025(client,now),
          'aparkabisa-works-2026':()=>scrapeAparkabisaWorks2026(client,now),
          euskalmet:()=>scrapeEuskalmet(client,now,warn),
          neiker:()=>scrapeNeiker(client,now),
          maneru:()=>scrapeManeru(client,now,warn),
          leioa:()=>scrapeLeioa(client,now,warn),
          getxo:()=>scrapeGetxo(client,now,warn),
          aulesti:()=>scrapeAulesti(client,now,warn),
          ondarroa:()=>scrapeOndarroa(client,now,warn),
          orduna:()=>scrapeOrduna(client,now,warn),
          otxandio:()=>scrapeOtxandio(client,now,warn),
          orozko:()=>scrapeOrozko(client,now,warn),
          abadino:()=>scrapeAbadino(client,now,warn),
          'amorebieta-etxano':()=>scrapeAmorebietaEtxano(client,now,warn),
          amoroto:()=>scrapeAmoroto(client,now,warn),
          arakaldo:()=>scrapeArakaldo(client,now,warn),
          arantzazu:()=>scrapeArantzazu(client,now,warn),
          artea:()=>scrapeArtea(client,now,warn),
          berriatua:()=>scrapeBerriatua(client,now,warn),
          bilbao:()=>scrapeBilbao(client,now,warn),
          ea:()=>scrapeEa(client,now,warn),
          elantxobe:()=>scrapeElantxobe(client,now,warn),
          ereno:()=>scrapeEreno(client,now,warn),
          ermua:()=>scrapeErmua(client,now,warn),
          etxebarri:()=>scrapeEtxebarri(client,now,warn),
          forua:()=>scrapeForua(client,now,warn),
          fruiz:()=>scrapeFruiz(client,now,warn),
          'gamiz-fika':()=>scrapeGamizFika(client,now,warn),
          'gautegiz-arteaga':()=>scrapeGautegizArteaga(client,now,warn),
          gizaburuaga:()=>scrapeGizaburuaga(client,now,warn),
          gordexola:()=>scrapeGordexola(client,now,warn),
          ibarrangelu:()=>scrapeIbarrangelu(client,now,warn),
          manaria:()=>scrapeManaria(client,now,warn),
          'maruri-jatabe':()=>scrapeMaruriJatabe(client,now,warn),
          morga:()=>scrapeMorga(client,now,warn),
          mundaka:()=>scrapeMundaka(client,now,warn),
          sukarrieta:()=>scrapeSukarrieta(client,now,warn),
          santurtzi:()=>scrapeSanturtzi(client,now,warn),
          sestao:()=>scrapeSestao(client,now,warn),
          balmaseda:()=>scrapeBalmaseda(client,now,warn),
          atxondo:()=>scrapeAtxondo(client,now,warn),
          urduliz:()=>scrapeUrduliz(client,now,warn),
          kortezubi:()=>scrapeKortezubi(client,now,warn),
          murueta:()=>scrapeMurueta(client,now,warn),
          nabarniz:()=>scrapeNabarniz(client,now,warn),
          iurreta:()=>scrapeIurreta(client,now,warn),
          sopela:()=>scrapeSopela(client,now,warn),
          bedia:()=>scrapeBedia(client,now,warn),
          zalla:()=>scrapeZalla(client,now,warn),
          olaberria:()=>scrapeOlaberria(client,now,warn),
          donemiliaga:()=>scrapeDonemiliaga(client,now,warn),
          anorbe:()=>scrapeAnorbe(client,now,warn),
          aria:()=>scrapeAria(client,now,warn),
          aribe:()=>scrapeAribe(client,now,warn),
          artazu:()=>scrapeArtazu(client,now,warn),
          'el-busto':()=>scrapeElBusto(client,now,warn),
          cabanillas:()=>scrapeCabanillas(client,now,warn),
          beire:()=>scrapeBeire(client,now,warn),
          belascoain:()=>scrapeBelascoain(client,now,warn),
          betelu:()=>scrapeBetelu(client,now,warn),
          'biurrun-olcoz':()=>scrapeBiurrunOlcoz(client,now,warn),
          'auritz-burguete':()=>scrapeAuritzBurguete(client,now,warn),
          cabredo:()=>scrapeCabredo(client,now,warn),
          caparroso:()=>scrapeCaparroso(client,now,warn),
          carcar:()=>scrapeCarcar(client,now,warn),
          carcastillo:()=>scrapeCarcastillo(client,now,warn),
          cascante:()=>scrapeCascante(client,now,warn),
          castillonuevo:()=>scrapeCastillonuevo(client,now,warn),
          ciriza:()=>scrapeCiriza(client,now,warn),
          cizur:()=>scrapeCizur(client,now,warn),
          corella:()=>scrapeCorella(client,now,warn),
          desojo:()=>scrapeDesojo(client,now,warn),
          donamaria:()=>scrapeDonamaria(client,now,warn),
          echarri:()=>scrapeEcharri(client,now,warn),
          elgorriaga:()=>scrapeElgorriaga(client,now,warn),
          eneriz:()=>scrapeEneriz(client,now,warn),
          etayo:()=>scrapeEtayo(client,now,warn),
          eratsun:()=>scrapeEratsun(client,now,warn),
          eslava:()=>scrapeEslava(client,now,warn),
          esparza:()=>scrapeEsparza(client,now,warn),
          espronceda:()=>scrapeEspronceda(client,now,warn),
          'espronceda-ivap':()=>scrapeEsproncedaIvap(client,now,warn),
          ezcaroz:()=>scrapeEzcaroz(client,now,warn),
          ezkurra:()=>scrapeEzkurra(client,now,warn),
          gallues:()=>scrapeGallues(client,now,warn),
          guesa:()=>scrapeGuesa(client,now,warn),
          guesalaz:()=>scrapeGuesalaz(client,now,warn),
          guirguillano:()=>scrapeGuirguillano(client,now,warn),
          ibargoiti:()=>scrapeIbargoiti(client,now,warn),
          iguzquiza:()=>scrapeIguzquiza(client,now,warn),
          iraneta:()=>scrapeIraneta(client,now,warn),
          ituren:()=>scrapeIturen(client,now,warn),
          iza:()=>scrapeIza(client,now,warn),
          izagaondoa:()=>scrapeIzagaondoa(client,now,warn),
          izalzu:()=>scrapeIzalzu(client,now,warn),
          juslapena:()=>scrapeJuslapena(client,now,warn),
          'beintza-labaien':()=>scrapeBeintzaLabaien(client,now,warn),
          lantz:()=>scrapeLantz(client,now,warn),
          lazagurria:()=>scrapeLazagurria(client,now,warn),
          leache:()=>scrapeLeache(client,now,warn),
          legarda:()=>scrapeLegarda(client,now,warn),
          legaria:()=>scrapeLegaria(client,now,warn),
          maranon:()=>scrapeMaranon(client,now,warn),
          mendaza:()=>scrapeMendaza(client,now,warn),
          mendigorria:()=>scrapeMendigorria(client,now,warn),
          metauten:()=>scrapeMetauten(client,now,warn),
          milagro:()=>scrapeMilagro(client,now,warn),
          'milagro-ivap':()=>scrapeMilagroIvap(client,now,warn),
          mirafuentes:()=>scrapeMirafuentes(client,now,warn),
          monreal:()=>scrapeMonreal(client,now,warn),
          morentin:()=>scrapeMorentin(client,now,warn),
          'morentin-ivap':()=>scrapeMorentinIvap(client,now,warn),
          murieta:()=>scrapeMurieta(client,now,warn),
          'murillo-el-cuende':()=>scrapeMurilloElCuende(client,now,warn),
          muruzabal:()=>scrapeMuruzabal(client,now,warn),
          navascues:()=>scrapeNavascues(client,now,warn),
          nazar:()=>scrapeNazar(client,now,warn),
          oco:()=>scrapeOco(client,now,warn),
          odieta:()=>scrapeOdieta(client,now,warn),
          oiz:()=>scrapeOiz(client,now,warn),
          olaibar:()=>scrapeOlaibar(client,now,warn),
          olejua:()=>scrapeOlejua(client,now,warn),
          orbara:()=>scrapeOrbara(client,now,warn),
          hiriberri:()=>scrapeHiriberri(client,now,warn),
          orisoain:()=>scrapeOrisoain(client,now,warn),
          oronz:()=>scrapeOronz(client,now,warn),
          'oroz-betelu':()=>scrapeOrozBetelu(client,now,warn),
          oteiza:()=>scrapeOteiza(client,now,warn),
          piedramillera:()=>scrapePiedramillera(client,now,warn),
          pueyo:()=>scrapePueyo(client,now,warn),
          'orreaga-roncesvalles':()=>scrapeOrreagaRoncesvalles(client,now,warn),
          sada:()=>scrapeSada(client,now,warn),
          saldias:()=>scrapeSaldias(client,now,warn),
          'salinas-de-oro':()=>scrapeSalinasDeOro(client,now,warn),
          'san-martin-de-unx':()=>scrapeSanMartinDeUnx(client,now,warn),
          sansol:()=>scrapeSansol(client,now,warn),
          sarries:()=>scrapeSarries(client,now,warn),
          tirapu:()=>scrapeTirapu(client,now,warn),
          ucar:()=>scrapeUcar(client,now,warn),
          unciti:()=>scrapeUnciti(client,now,warn),
          unzue:()=>scrapeUnzue(client,now,warn),
          'urraul-bajo':()=>scrapeUrraulBajo(client,now,warn),
          'urroz-villa':()=>scrapeUrrozVilla(client,now,warn),
          urroz:()=>scrapeUrroz(client,now,warn),
          urzainqui:()=>scrapeUrzainqui(client,now,warn),
          bidaurreta:()=>scrapeBidaurreta(client,now,warn),
          zabalza:()=>scrapeZabalza(client,now,warn),
          zubieta:()=>scrapeZubieta(client,now,warn),
          zuniga:()=>scrapeZuniga(client,now,warn),
          'zizur-mayor':()=>scrapeZizurMayor(client,now,warn),
          uterga:()=>scrapeUterga(client,now,warn),
          vidangoz:()=>scrapeVidangoz(client,now,warn),
          'villamayor-de-monjardin':()=>scrapeVillamayorDeMonjardin(client,now,warn),
          leoz:()=>scrapeLeoz(client,now,warn),
          'lizoain-arriasgoiti':()=>scrapeLizoainArriasgoiti(client,now,warn),
          garaioa:()=>scrapeGaraioa(client,now,warn),
          garde:()=>scrapeGarde(client,now,warn),
          garinoain:()=>scrapeGarinoain(client,now,warn),
          garralda:()=>scrapeGarralda(client,now,warn),
          'val-de-goni':()=>scrapeValDeGoni(client,now,warn),
          cirauqui:()=>scrapeCirauqui(client,now,warn),
          longuida:()=>scrapeLonguida(client,now,warn),
          'tiebas-muruarte':()=>scrapeTiebasMuruarte(client,now,warn),
          oloriz:()=>scrapeOloriz(client,now,warn),
          abaigar:()=>scrapeAbaigar(client,now,warn),
          adios:()=>scrapeAdios(client,now,warn),
          ancin:()=>scrapeAncin(client,now,warn),
          ansoain:()=>scrapeAnsoain(client,now,warn),
          anue:()=>scrapeAnue(client,now,warn),
          aranarache:()=>scrapeAranarache(client,now,warn),
          arantza:()=>scrapeArantza(client,now,warn),
          abaurreagaina:()=>scrapeAbaurregaina(client,now,warn),
          abaurrepea:()=>scrapeAbaurrepea(client,now,warn),
          azkoitia:()=>scrapeAzkoitia(client,now,warn),
          aizarnazabal:()=>scrapeAizarnazabal(client,now,warn),
          'abanto-zierbena':()=>scrapeAbantoZierbena(client,now,warn),
          'zierbena-operario-2026':()=>scrapeZierbenaOperario2026(client,now),
          'legazpi-peons-2026':()=>scrapeLegazpiPeons2026(client,now),
          'elorrio-library-technician-2026':()=>scrapeElorrioLibraryTechnician2026(client,now),
          'arratzu-services-2025':()=>scrapeArratzuServices2025(client,now),
          'altzaga-culture-2026':()=>scrapeAltzagaCulture2026(client,now),
          'ziortza-bolibar-museum-2019':()=>scrapeZiortzaBolibarMuseum2019(client,now),
          'usansolo-services-2026':()=>scrapeUsansoloServices2026(client,now),
          'berriz-services-2026':()=>scrapeBerrizServices2026(client,now),
          'basauri-maintenance-2026':()=>scrapeBasauriMaintenance2026(client,now),
          'bermeo-secretary-2025':()=>scrapeBermeoSecretary2025(client,now),
          'muskiz-architect-2026':()=>scrapeMuskizArchitect2026(client,now),
          'ispaster-cleaner-2023':()=>scrapeIspasterCleaner2023(client,now),
          'mendexa-ota-2026':()=>scrapeMendexaOta2026(client,now),
          'mendexa-ota-2023':()=>scrapeMendexaOta2023(client,now),
          'menaka-stabilization-2023':()=>scrapeMenakaStabilization2023(client,now),
          'muxika-pools-2021':()=>scrapeMuxikaPools2021(client,now),
          'busturia-animador-2025':()=>scrapeBusturiaAnimador2025(client,now),
          'portugalete-dumper-2026':()=>scrapePortugaleteDumper2026(client,now),
          'plentzia-auxiliar-2023':()=>scrapePlentziaAuxiliar2023(client,now),
          'errigoiti-operario-2026':()=>scrapeErrigoitiOperario2026(client,now),
          'trapagaran-auxiliar-2026':()=>scrapeTrapagaranAuxiliar2026(client,now),
          'ortuella-innovation-2026':()=>scrapeOrtuellaInnovation2026(client,now),
          'lezama-aparejador-2022':()=>scrapeLezamaAparejador2022(client,now),
          'sondika-oficios-2025':()=>scrapeSondikaOficios2025(client,now),
          'zamudio-administrativo-2022':()=>scrapeZamudioAdministrativo2022(client,now),
          'mundaka-coordinator-2025':()=>scrapeMundakaCoordinator2025(client,now),
          'karrantza-tractor-2025':()=>scrapeKarrantzaTractor2025(client,now),
          'arrankudiaga-secretary-2025':()=>scrapeArrankudiagaSecretary2025(client,now),
          'arrieta-admin-2022':()=>scrapeArrietaAdmin2022(client,now),
          'arrigorriaga-tag-2026':()=>scrapeArrigorriagaTag2026(client,now),
          'ubide-admin-pool-2016':()=>scrapeUbideAdminPool2016(client,now),
          'aulesti-peon-2022':()=>scrapeAulestiPeon2022(client,now),
          'laukiz-cleaner-2022':()=>scrapeLaukizCleaner2022(client,now),
          'bakio-operario-2026':()=>scrapeBakioOperario2026(client,now),
          'larrabetzu-services-2018':()=>scrapeLarrabetzuServices2018(client,now),
          berrioplano:()=>scrapeBerrioplano(client,now,warn),
          orkoien:()=>scrapeOrkoien(client,now,warn),
          osatek:()=>scrapeOsatek(client,now,warn),
          'la-secu-recrute':()=>scrapeLaSecuRecrute(client,now,warn),
          baluarte:()=>scrapeBaluarte(client,now),
          'miguel-indurain':()=>scrapeMiguelIndurain(client,now),
          'navarra-parliament':()=>scrapeNavarraParliament(client,now,warn),
          itelazpi:()=>scrapeItelazpi(client,now),
          aeat:()=>scrapeAeat(client,now,warn),
          'inclusion-laboral':()=>scrapeInclusionLaboral(client,now,warn),
          tgss:()=>scrapeTgss(client,now,warn),
          ddfip:()=>scrapeDdfip(client,now,warn),
          gizain:()=>scrapeGizain(client,now,warn),
          navarrabiomed:()=>scrapeNavarrabiomed(client,now,warn),
          'choisir-public':()=>scrapeChoisirPublic(client,now,warn),
          gendarmerie:()=>scrapeGendarmerie(client,now,warn),
          renfe:()=>scrapeRenfe(client,now,warn),
          correos:()=>scrapeCorreos(client,now,warn),
          biogipuzkoa:()=>scrapeBiogipuzkoa(client,now,warn),
          musikene:()=>scrapeMusikene(client,now),
          kabia:()=>scrapeKabia(client,now),alokabide:()=>scrapeAlokabide(client,now,warn),
          ...Object.fromEntries(Object.keys(municipalPortals).map(id=>[id,()=>scrapeMunicipalGipuzkoa(client,id as MunicipalPortal,now)])),
          ifas:()=>scrapeIfas(client,now),
          uliazpi:()=>scrapeUliazpi(client,now),lantik:()=>scrapeLantik(client,now,warn),
          uppa:()=>scrapeUppa(client,now),
          tracasa:()=>scrapeTracasa(client,now,warn),chcb:()=>scrapeChcb(client,now),'ght-navarre-cote-basque':()=>scrapeGhtNavarreCoteBasque(client,now),
          'cma-nouvelle-aquitaine':()=>scrapeCmaNouvelleAquitaine(client,now),
          'ars-nouvelle-aquitaine':()=>scrapeArsNouvelleAquitaine(client,now,warn),
          'msa-sud-aquitaine':()=>scrapeMsaSudAquitaine(client,now,warn),
          'banque-de-france':()=>scrapeBanqueDeFrance(client,now,warn),
          'france-travail':()=>scrapeFranceTravail(client,now,warn),
          ejie:()=>scrapeEjie(client,now,warn),
          bizkaia:()=>scrapeBizkaia(client,now,warn),
          bizkaikoa:()=>scrapeBizkaikoa(client,now,warn),
          gaikuntza:()=>scrapeGaikuntza(client,now,warn),
          zugaztel:()=>scrapeZugaztel(client,now,warn),
          azpiegiturak:()=>scrapeAzpiegiturak(client,now,warn),
          'crowdfunding-bizkaia':()=>scrapeCrowdfundingBizkaia(client,now,warn),
          'seed-capital':()=>scrapeSeedCapital(client,now,warn),
          azkue:()=>scrapeAzkue(client,now,warn),
          garbiker:()=>scrapeGarbiker(client,now,warn),
          'palacio-euskalduna':()=>scrapePalacioEuskalduna(client,now,warn),
          sueskola:()=>scrapeSueskola(client,now,warn),
          'gobierno-vasco':()=>scrapeGobiernoVasco(client,now,warn),'emploi-territorial':()=>scrapeEmploiTerritorial(client,now,warn),'biarritz':()=>scrapeBiarritz(client,now,warn),
          cpen:()=>scrapeCpen(client,now,warn),gipuzkoa:()=>scrapeGipuzkoa(client,now,warn),
          capb:()=>scrapeCapb(client,now,warn),
          lanbide:()=>scrapeLanbide(client,now,warn),vitoria:()=>scrapeVitoria(client,now,warn),euskotren:()=>scrapeEuskotren(client,now),euskadi:()=>scrapeEuskadi(client,now,since,warn),'basque-trade':()=>scrapeBasqueTrade(client,now,warn),navarra:()=>scrapeNavarra(client,now,warn),cdg64:()=>scrapeCdg64(client,now,warn),sdis64:()=>scrapeSdis64(client,now,warn),
          eitb:()=>scrapeEitb(client,now,warn),araba:()=>scrapeAraba(client,now,warn),donostia:()=>scrapeDonostia(client,now,warn),
          ehu:()=>scrapeEhu(client,now,warn),ivap:()=>scrapeIvap(client,now,warn),osakidetza:()=>scrapeOsakidetza(client,now,warn),
        };
        const extracted=await extractors[source.id]();
        const unique=catalogueSchema.parse([...new Map(extracted.map(call=>[call.id,call])).values()]);
        if(process.env.DATABASE_URL)await saveCalls(unique);
        calls.push(...unique);report.count=unique.length;report.succeededAt=new Date().toISOString();report.status=report.warningCount?'partial':'ok';
        console.log(`[${source.id}] ${unique.length} fichas incorporadas; ${report.warningCount} incidencias.`);
      }catch(error){report.error=error instanceof Error?error.message:'Error desconocido';console.error(`[${source.id}] ${report.error}`);}
      reports.push(report);await recordReport(report);
    }
  } finally {await client.close();}
  // A per-run export, never used to delete records from failed sources.
  await writeFile(join(dir,'catalogue.json.tmp'),JSON.stringify(calls,null,2));await rename(join(dir,'catalogue.json.tmp'),join(dir,'catalogue.json'));
  await writeFile(join(dir,'scrape-report.json.tmp'),JSON.stringify({startedAt:now,finishedAt:new Date().toISOString(),requests:client.requests,sources:reports},null,2));await rename(join(dir,'scrape-report.json.tmp'),join(dir,'scrape-report.json'));
  return reports;
}
if(['scrape.ts','scrape.js'].includes(basename(process.argv[1]??''))){
  runScrape().then(reports=>{if(reports.some(r=>r.status==='error'))process.exitCode=1;}).catch(error=>{console.error(error instanceof Error?error.message:'Error de scraping');process.exitCode=1;});
}
