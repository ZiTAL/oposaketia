import type {ExtractorFactory} from './types';
import { scrapeEuskadi } from '../scrapers/euskadi';
import { scrapeBasqueTrade } from '../scrapers/basque-trade';
import { scrapeNavarra } from '../scrapers/navarra';
import { scrapeCdg64 } from '../scrapers/cdg64';
import { scrapeSdis64 } from '../scrapers/sdis64';
import { scrapeGendarmerie } from '../scrapers/gendarmerie';
import { scrapeRenfe } from '../scrapers/renfe';
import { scrapeCorreos } from '../scrapers/correos';
import { scrapeEitb } from '../scrapers/eitb';
import { scrapeAraba } from '../scrapers/araba';
import { scrapeDonostia } from '../scrapers/donostia';
import { scrapeIvap } from '../scrapers/ivap';
import { scrapeEuskotren } from '../scrapers/euskotren';
import { scrapeLanbide } from '../scrapers/lanbide';
import { scrapeCapb } from '../scrapers/capb';
import { scrapeCpen } from '../scrapers/cpen';
import { scrapeGipuzkoa } from '../scrapers/gipuzkoa';
import { scrapeGobiernoVasco } from '../scrapers/gobierno-vasco';
import {scrapeBiarritz} from '../scrapers/biarritz';
import { scrapeEmploiTerritorial } from '../scrapers/emploi-territorial';
import {scrapeEspelette} from '../scrapers/espelette';
import {scrapeSaintPalais} from '../scrapers/saint-palais';
import {scrapeGuethary} from '../scrapers/guethary';
import {scrapeGuiche} from '../scrapers/guiche';
import {scrapeHendaye} from '../scrapers/hendaye';
import {scrapeAscain} from '../scrapers/ascain';
import {scrapeMouguerre} from '../scrapers/mouguerre';
import {scrapeBriscous} from '../scrapers/briscous';
import {scrapeAinhoa} from '../scrapers/ainhoa';
import {scrapeBaigorry} from '../scrapers/baigorry';
import {scrapeArcangues} from '../scrapers/arcangues';
import {scrapeMauleon} from '../scrapers/mauleon-licharre';
import {scrapeAhetze} from '../scrapers/ahetze';
import {scrapeLabastide} from '../scrapers/labastide-clairence';
import {scrapeHasparren} from '../scrapers/hasparren';
import {scrapeIholdy} from '../scrapers/iholdy';
import {scrapeArancou} from '../scrapers/arancou';
import {scrapeSouraide} from '../scrapers/souraide';
import {scrapeSaintJeanDeLuz} from '../scrapers/saint-jean-de-luz';
import {scrapeVillefranque} from '../scrapers/villefranque';
import {scrapeBassussarry} from '../scrapers/bassussarry';
import {scrapeSaintPierreDirube} from '../scrapers/saint-pierre-dirube';
import { scrapeBizkaia } from '../scrapers/bizkaia';
import { scrapeBizkaikoa } from '../scrapers/bizkaikoa';
import { scrapeGaikuntza } from '../scrapers/gaikuntza';
import { scrapeZugaztel } from '../scrapers/zugaztel';
import { scrapeAzpiegiturak } from '../scrapers/azpiegiturak';
import { scrapeCrowdfundingBizkaia } from '../scrapers/crowdfunding-bizkaia';
import { scrapeSeedCapital } from '../scrapers/seed-capital';
import { scrapeAzkue } from '../scrapers/azkue';
import { scrapeGarbiker } from '../scrapers/garbiker';
import { scrapePalacioEuskalduna } from '../scrapers/palacio-euskalduna';
import { scrapeSueskola } from '../scrapers/sueskola';
import { scrapeEjie } from '../scrapers/ejie';
import { scrapeTracasa } from '../scrapers/tracasa';
import { scrapeChcb } from '../scrapers/chcb';
import { scrapeGhtNavarreCoteBasque } from '../scrapers/ght-navarre-cote-basque';
import { scrapeCmaNouvelleAquitaine } from '../scrapers/cma-nouvelle-aquitaine';
import { scrapeArsNouvelleAquitaine } from '../scrapers/ars-nouvelle-aquitaine';
import { scrapeMsaSudAquitaine } from '../scrapers/msa-sud-aquitaine';
import { scrapeBanqueDeFrance } from '../scrapers/banque-de-france';
import { scrapeFranceTravail } from '../scrapers/france-travail';
import { scrapeUppa } from '../scrapers/uppa';
import { scrapeUliazpi } from '../scrapers/uliazpi';
import { scrapeLantik } from '../scrapers/lantik';
import { scrapeIfas } from '../scrapers/ifas';
import { scrapeKabia } from '../scrapers/kabia';
import { scrapeAlokabide } from '../scrapers/alokabide';
import { scrapeMusikene } from '../scrapers/musikene';
import { scrapeBiogipuzkoa } from '../scrapers/biogipuzkoa';
import { scrapeMunicipalGipuzkoa } from '../scrapers/municipal-gipuzkoa';
import {municipalPortals,type MunicipalPortal} from '../municipal-portals';
import {scrapeChoisirPublic} from '../scrapers/choisir-public';
import {scrapeNavarrabiomed} from '../scrapers/navarrabiomed';
import {scrapeGizain} from '../scrapers/gizain';
import {scrapeItelazpi} from '../scrapers/itelazpi';
import {scrapeAeat} from '../scrapers/aeat';
import {scrapeInclusionLaboral} from '../scrapers/inclusion-laboral';
import {scrapeTgss} from '../scrapers/tgss';
import {scrapeDdfip} from '../scrapers/ddfip';
import {scrapeBaluarte} from '../scrapers/baluarte';
import {scrapeMiguelIndurain} from '../scrapers/miguel-indurain';
import {scrapeNavarraParliament} from '../scrapers/navarra-parliament';
import {scrapeOsatek} from '../scrapers/osatek';
import {scrapeLaSecuRecrute} from '../scrapers/la-secu-recrute';
import {scrapeLeioa} from '../scrapers/leioa';
import {scrapeGetxo} from '../scrapers/getxo';
import {scrapeAbantoZierbena} from '../scrapers/abanto-zierbena';
import {scrapeAulesti} from '../scrapers/aulesti';
import {scrapeOndarroa} from '../scrapers/ondarroa';
import {scrapeOrduna} from '../scrapers/orduna';
import {scrapeOtxandio} from '../scrapers/otxandio';
import {scrapeOrozko} from '../scrapers/orozko';
import {scrapeAbadino} from '../scrapers/abadino';
import {scrapeAmorebietaEtxano} from '../scrapers/amorebieta-etxano';
import {scrapeAmoroto} from '../scrapers/amoroto';
import {scrapeArakaldo} from '../scrapers/arakaldo';
import {scrapeArantzazu} from '../scrapers/arantzazu';
import {scrapeArtea} from '../scrapers/artea';
import {scrapeBerriatua} from '../scrapers/berriatua';
import {scrapeBilbao} from '../scrapers/bilbao';
import {scrapeEa} from '../scrapers/ea';
import {scrapeElantxobe} from '../scrapers/elantxobe';
import {scrapeEreno} from '../scrapers/ereno';
import {scrapeErmua} from '../scrapers/ermua';
import {scrapeEtxebarri} from '../scrapers/etxebarri';
import {scrapeForua} from '../scrapers/forua';
import {scrapeFruiz} from '../scrapers/fruiz';
import {scrapeGamizFika} from '../scrapers/gamiz-fika';
import {scrapeGautegizArteaga} from '../scrapers/gautegiz-arteaga';
import {scrapeGizaburuaga} from '../scrapers/gizaburuaga';
import {scrapeGordexola} from '../scrapers/gordexola';
import {scrapeIbarrangelu} from '../scrapers/ibarrangelu';
import {scrapeManaria} from '../scrapers/manaria';
import {scrapeMaruriJatabe} from '../scrapers/maruri-jatabe';
import {scrapeMorga} from '../scrapers/morga';
import {scrapeMundaka} from '../scrapers/mundaka';
import {scrapeSukarrieta} from '../scrapers/sukarrieta';
import {scrapeSanturtzi} from '../scrapers/santurtzi';
import {scrapeSestao} from '../scrapers/sestao';
import {scrapeBalmaseda} from '../scrapers/balmaseda';
import {scrapeAtxondo} from '../scrapers/atxondo';
import {scrapeUrduliz} from '../scrapers/urduliz';
import {scrapeKortezubi} from '../scrapers/kortezubi';
import {scrapeMurueta} from '../scrapers/murueta';
import {scrapeNabarniz} from '../scrapers/nabarniz';
import {scrapeIurreta} from '../scrapers/iurreta';
import {scrapeSopela} from '../scrapers/sopela';
import {scrapeBedia} from '../scrapers/bedia';
import {scrapeZalla} from '../scrapers/zalla';
import {scrapeOlaberria} from '../scrapers/olaberria';
import {scrapeDonemiliaga} from '../scrapers/donemiliaga';
import {scrapeAnorbe} from '../scrapers/anorbe';
import {scrapeAria} from '../scrapers/aria';
import {scrapeAribe} from '../scrapers/aribe';
import {scrapeArtazu} from '../scrapers/artazu';
import {scrapeElBusto} from '../scrapers/el-busto';
import {scrapeCabanillas} from '../scrapers/cabanillas';
import {scrapeBeire} from '../scrapers/beire';
import {scrapeBelascoain} from '../scrapers/belascoain';
import {scrapeBetelu} from '../scrapers/betelu';
import {scrapeBiurrunOlcoz} from '../scrapers/biurrun-olcoz';
import {scrapeAuritzBurguete} from '../scrapers/auritz-burguete';
import {scrapeCabredo} from '../scrapers/cabredo';
import {scrapeCaparroso} from '../scrapers/caparroso';
import {scrapeCarcar} from '../scrapers/carcar';
import {scrapeCarcastillo} from '../scrapers/carcastillo';
import {scrapeCascante} from '../scrapers/cascante';
import {scrapeCastillonuevo} from '../scrapers/castillonuevo';
import {scrapeCiriza} from '../scrapers/ciriza';
import {scrapeCizur} from '../scrapers/cizur';
import {scrapeCorella} from '../scrapers/corella';
import {scrapeDesojo} from '../scrapers/desojo';
import {scrapeDonamaria} from '../scrapers/donamaria';
import {scrapeEcharri} from '../scrapers/echarri';
import {scrapeElgorriaga} from '../scrapers/elgorriaga';
import {scrapeEneriz} from '../scrapers/eneriz';
import {scrapeEtayo} from '../scrapers/etayo';
import {scrapeEratsun} from '../scrapers/eratsun';
import {scrapeEslava} from '../scrapers/eslava';
import {scrapeEsparza} from '../scrapers/esparza';
import {scrapeEspronceda} from '../scrapers/espronceda';
import {scrapeEsproncedaIvap} from '../scrapers/espronceda-ivap';
import {scrapeEzcaroz} from '../scrapers/ezcaroz';
import {scrapeEzkurra} from '../scrapers/ezkurra';
import {scrapeGallues} from '../scrapers/gallues';
import {scrapeGuesa} from '../scrapers/guesa';
import {scrapeGuesalaz} from '../scrapers/guesalaz';
import {scrapeGuirguillano} from '../scrapers/guirguillano';
import {scrapeIbargoiti} from '../scrapers/ibargoiti';
import {scrapeIguzquiza} from '../scrapers/iguzquiza';
import {scrapeIraneta} from '../scrapers/iraneta';
import {scrapeIturen} from '../scrapers/ituren';
import {scrapeIza} from '../scrapers/iza';
import {scrapeIzagaondoa} from '../scrapers/izagaondoa';
import {scrapeIzalzu} from '../scrapers/izalzu';
import {scrapeJuslapena} from '../scrapers/juslapena';
import {scrapeBeintzaLabaien} from '../scrapers/beintza-labaien';
import {scrapeLantz} from '../scrapers/lantz';
import {scrapeLazagurria} from '../scrapers/lazagurria';
import {scrapeLeache} from '../scrapers/leache';
import {scrapeLegarda} from '../scrapers/legarda';
import {scrapeLegaria} from '../scrapers/legaria';
import {scrapeMaranon} from '../scrapers/maranon';
import {scrapeMendaza} from '../scrapers/mendaza';
import {scrapeMendigorria} from '../scrapers/mendigorria';
import {scrapeMetauten} from '../scrapers/metauten';
import {scrapeMilagro} from '../scrapers/milagro';
import {scrapeMilagroIvap} from '../scrapers/milagro-ivap';
import {scrapeMirafuentes} from '../scrapers/mirafuentes';
import {scrapeMonreal} from '../scrapers/monreal';
import {scrapeMorentin} from '../scrapers/morentin';
import {scrapeMorentinIvap} from '../scrapers/morentin-ivap';
import {scrapeMurieta} from '../scrapers/murieta';
import {scrapeMurilloElCuende} from '../scrapers/murillo-el-cuende';
import {scrapeMuruzabal} from '../scrapers/muruzabal';
import {scrapeNavascues} from '../scrapers/navascues';
import {scrapeNazar} from '../scrapers/nazar';
import {scrapeOco} from '../scrapers/oco';
import {scrapeOdieta} from '../scrapers/odieta';
import {scrapeOiz} from '../scrapers/oiz';
import {scrapeOlaibar} from '../scrapers/olaibar';
import {scrapeOlejua} from '../scrapers/olejua';
import {scrapeOrbara} from '../scrapers/orbara';
import {scrapeOrisoain} from '../scrapers/orisoain';
import {scrapeOronz} from '../scrapers/oronz';
import {scrapeOrozBetelu} from '../scrapers/oroz-betelu';
import {scrapeOteiza} from '../scrapers/oteiza';
import {scrapePiedramillera} from '../scrapers/piedramillera';
import {scrapePueyo} from '../scrapers/pueyo';
import {scrapeOrreagaRoncesvalles} from '../scrapers/orreaga-roncesvalles';
import {scrapeSada} from '../scrapers/sada';
import {scrapeSaldias} from '../scrapers/saldias';
import {scrapeSalinasDeOro} from '../scrapers/salinas-de-oro';
import {scrapeSanMartinDeUnx} from '../scrapers/san-martin-de-unx';
import {scrapeSansol} from '../scrapers/sansol';
import {scrapeSarries} from '../scrapers/sarries';
import {scrapeTirapu} from '../scrapers/tirapu';
import {scrapeUcar} from '../scrapers/ucar';
import {scrapeUnciti} from '../scrapers/unciti';
import {scrapeUnzue} from '../scrapers/unzue';
import {scrapeUrraulBajo} from '../scrapers/urraul-bajo';
import {scrapeUrroz} from '../scrapers/urroz';
import {scrapeUrrozVilla} from '../scrapers/urroz-villa';
import {scrapeUrzainqui} from '../scrapers/urzainqui';
import {scrapeBidaurreta} from '../scrapers/bidaurreta';
import {scrapeZabalza} from '../scrapers/zabalza';
import {scrapeZubieta} from '../scrapers/zubieta';
import {scrapeZuniga} from '../scrapers/zuniga';
import {scrapeZizurMayor} from '../scrapers/zizur-mayor';
import {scrapeHiriberri} from '../scrapers/hiriberri';
import {scrapeUterga} from '../scrapers/uterga';
import {scrapeVidangoz} from '../scrapers/vidangoz';
import {scrapeVillamayorDeMonjardin} from '../scrapers/villamayor-de-monjardin';
import {scrapeLeoz} from '../scrapers/leoz';
import {scrapeLizoainArriasgoiti} from '../scrapers/lizoain-arriasgoiti';
import {scrapeGaraioa} from '../scrapers/garaioa';
import {scrapeGarde} from '../scrapers/garde';
import {scrapeGarinoain} from '../scrapers/garinoain';
import {scrapeGarralda} from '../scrapers/garralda';
import {scrapeValDeGoni} from '../scrapers/val-de-goni';
import {scrapeCirauqui} from '../scrapers/cirauqui';
import {scrapeLonguida} from '../scrapers/longuida';
import {scrapeTiebasMuruarte} from '../scrapers/tiebas-muruarte';
import {scrapeOloriz} from '../scrapers/oloriz';
import {scrapeAbaigar} from '../scrapers/abaigar';
import {scrapeAdios} from '../scrapers/adios';
import {scrapeAncin} from '../scrapers/ancin';
import {scrapeAnsoain} from '../scrapers/ansoain';
import {scrapeAnue} from '../scrapers/anue';
import {scrapeAranarache} from '../scrapers/aranarache';
import {scrapeArantza} from '../scrapers/arantza';
import {scrapeAbaurregaina} from '../scrapers/abaurreagaina';
import {scrapeAbaurrepea} from '../scrapers/abaurrepea';
import {scrapeAzkoitia} from '../scrapers/azkoitia';
import {scrapeAizarnazabal} from '../scrapers/aizarnazabal';
import {scrapeBerrioplano} from '../scrapers/berrioplano';
import {scrapeOrkoien} from '../scrapers/orkoien';
import {scrapeManeru} from '../scrapers/maneru';
import {scrapeEuskalmet} from '../scrapers/euskalmet';
import {scrapeNeiker} from '../scrapers/neiker';
import {scrapeMunicipalAccordions} from '../scrapers/municipal-accordions';
import {accordionMunicipalities,type AccordionMunicipality} from '../accordion-municipalities';
import {scrapeRibera} from '../scrapers/ribera';
import {scrapeMairaga} from '../scrapers/mairaga';
import {scrapeMontejurra} from '../scrapers/montejurra';
import {scrapeMptmdNavarra} from '../scrapers/mptmd-navarra';
import {scrapeMptmdPaisVasco} from '../scrapers/mptmd-pais-vasco';
import {scrapeDefensorNavarra} from '../scrapers/defensor-navarra';
import {scrapeHazi} from '../scrapers/hazi';
import {scrapeBidart} from '../scrapers/bidart';
import {scrapeBoucauCcas} from '../scrapers/boucau-ccas';
import {scrapeBonLocal} from '../scrapers/bon-local';
import {scrapeOanaBon} from '../scrapers/oana-bon';
import {scrapeConsejoNavarraBon} from '../scrapers/consejo-navarra-bon';
import {scrapeKontsumobide} from '../scrapers/kontsumobide';
import {scrapeAvc} from '../scrapers/avc';
import {scrapeAukerak} from '../scrapers/aukerak';
import {scrapeEmakunde} from '../scrapers/emakunde';
import {scrapeEustat} from '../scrapers/eustat';
import {scrapeAvpd} from '../scrapers/avpd';
import {scrapeCyberzaintza} from '../scrapers/cyberzaintza';
import {scrapeValdizarbe} from '../scrapers/valdizarbe';
import {scrapeComptos} from '../scrapers/comptos';
import {scrapeMcp} from '../scrapers/mcp';
import {scrapeEgues} from '../scrapers/egues';
import {scrapeArkaute} from '../scrapers/arkaute';
import {scrapeTafalla} from '../scrapers/tafalla';
import {scrapeBaranain} from '../scrapers/baranain';
import {scrapeVillava} from '../scrapers/villava';
import {scrapeLekunberri} from '../scrapers/lekunberri';
import {scrapeOrkestra} from '../scrapers/orkestra';
import {scrapeUnibasq} from '../scrapers/unibasq';
import {scrapeUra} from '../scrapers/ura';
import {scrapeTvcp} from '../scrapers/tvcp';
import {scrapeBos} from '../scrapers/bos';
import {scrapeLosArcos} from '../scrapers/los-arcos';

export const recurringExtractors:ExtractorFactory=({client,now,since,warn})=>({
    'los-arcos':()=>scrapeLosArcos(client,now,warn),
    ...Object.fromEntries(Object.keys(accordionMunicipalities).map(id=>[id,()=>scrapeMunicipalAccordions(client,id as AccordionMunicipality,now,warn)])),
    ribera:()=>scrapeRibera(client,now,warn),
    mairaga:()=>scrapeMairaga(client,now,warn),
    montejurra:()=>scrapeMontejurra(client,now,warn),
    'mptmd-navarra':()=>scrapeMptmdNavarra(client,now,warn),
    'mptmd-pais-vasco':()=>scrapeMptmdPaisVasco(client,now,warn),
    'defensor-navarra':()=>scrapeDefensorNavarra(client,now,warn),
    hazi:()=>scrapeHazi(client,now,warn),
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
    bos:()=>scrapeBos(client,now,warn),
    'boucau-ccas':()=>scrapeBoucauCcas(client,now),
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
    kabia:()=>scrapeKabia(client,now),
    alokabide:()=>scrapeAlokabide(client,now,warn),
    ...Object.fromEntries(Object.keys(municipalPortals).map(id=>[id,()=>scrapeMunicipalGipuzkoa(client,id as MunicipalPortal,now)])),
    ifas:()=>scrapeIfas(client,now),
    uliazpi:()=>scrapeUliazpi(client,now),
    lantik:()=>scrapeLantik(client,now,warn),
    uppa:()=>scrapeUppa(client,now),
    tracasa:()=>scrapeTracasa(client,now,warn),
    chcb:()=>scrapeChcb(client,now),
    'ght-navarre-cote-basque':()=>scrapeGhtNavarreCoteBasque(client,now),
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
    'gobierno-vasco':()=>scrapeGobiernoVasco(client,now,warn),
    'emploi-territorial':()=>scrapeEmploiTerritorial(client,now,warn),
    'biarritz':()=>scrapeBiarritz(client,now,warn),
    cpen:()=>scrapeCpen(client,now,warn),
    gipuzkoa:()=>scrapeGipuzkoa(client,now,warn),
    capb:()=>scrapeCapb(client,now,warn),
    lanbide:()=>scrapeLanbide(client,now,warn),
    euskotren:()=>scrapeEuskotren(client,now),
    euskadi:()=>scrapeEuskadi(client,now,since,warn),
    'basque-trade':()=>scrapeBasqueTrade(client,now,warn),
    navarra:()=>scrapeNavarra(client,now,warn),
    cdg64:()=>scrapeCdg64(client,now,warn),
    sdis64:()=>scrapeSdis64(client,now,warn),
    eitb:()=>scrapeEitb(client,now,warn),
    araba:()=>scrapeAraba(client,now,warn),
    donostia:()=>scrapeDonostia(client,now,warn),
    ivap:()=>scrapeIvap(client,now,warn),
});
