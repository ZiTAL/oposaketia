import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CPEN_REVIEWED_ARCHIVE,parseCpenList,parseCpenDetail } from '../scripts/scrapers/cpen';
import { parseGipuzkoaList } from '../scripts/scrapers/gipuzkoa';
import { parseBizkaiaList } from '../scripts/scrapers/bizkaia';
import { parseTerritorialDetail } from '../scripts/scrapers/emploi-territorial';
import { parseIvapList } from '../scripts/scrapers/ivap';
import {BUSTURIA_BASES,BUSTURIA_DETAIL,parseBusturiaAnimador2025} from '../scripts/scrapers/busturia-animador-2025';
import {PORTUGALETE_BASES,PORTUGALETE_DETAIL,parsePortugaleteDumper2026} from '../scripts/scrapers/portugalete-dumper-2026';
import {PLENTZIA_AUXILIAR,PLENTZIA_BOE,PLENTZIA_RESULTS,parsePlentziaAuxiliar2023} from '../scripts/scrapers/plentzia-auxiliar-2023';
import {ERRIGOITI_BASES,ERRIGOITI_DETAIL,parseErrigoitiOperario2026} from '../scripts/scrapers/errigoiti-operario-2026';
import {TRAPAGARAN_BASES,TRAPAGARAN_DETAIL,parseTrapagaranAuxiliar2026} from '../scripts/scrapers/trapagaran-auxiliar-2026';
import {ORTUELLA_BASES,ORTUELLA_DETAIL,parseOrtuellaInnovation2026} from '../scripts/scrapers/ortuella-innovation-2026';
import {LEZAMA_BASES,LEZAMA_CORRECTION,LEZAMA_BOE,parseLezamaAparejador2022} from '../scripts/scrapers/lezama-aparejador-2022';
import {KARRANTZA_ANNOUNCEMENT,KARRANTZA_DETAIL,parseKarrantzaTractor2025} from '../scripts/scrapers/karrantza-tractor-2025';
import {SAINT_JUST_IBARRE_NOTICE,parseSaintJustIbarreSecretary2020} from '../scripts/scrapers/saint-just-ibarre-secretary-2020';
import {MENDIONDE_NOTICE,parseMendiondeCook2026} from '../scripts/scrapers/mendionde-cook-2026';
import {IDAUX_MENDY_NOTICE,parseIdauxMendySecretary2024} from '../scripts/scrapers/idaux-mendy-secretary-2024';
import {LARRESSORE_NOTICE,parseLarressoreTechnical2025} from '../scripts/scrapers/larressore-technical-2025';
import {CIBOURE_CENSUS_PDF,CIBOURE_SEASONAL_PDF,parseCiboureEmployment} from '../scripts/scrapers/ciboure-employment-2026-2027';
const now='2026-11-17T00:00:00.000Z';

test('Plentzia imports only the documented closed auxiliary-administrative call',()=>{
  const index=`<a href="${PLENTZIA_AUXILIAR}">Documentación</a>`;
  const detail=`<main>Auxiliar administrativo/a Fecha inicio: 28/03/2023 Fecha fin: 27/04/2023 <a href="${PLENTZIA_BOE}">Bases BOE</a><a href="${PLENTZIA_RESULTS.replace('https:','http:')}">Calificaciones definitivas</a></main>`;
  const boe='Resolución del Ayuntamiento de Plentzia (Bizkaia). Dos plazas de Auxiliar Administrativo, mediante el sistema de concurso, en turno libre.';
  const results='PROPUESTA DE CALIFICACIONES DEFINITIVAS CORRESPONDIENTES A LA CONVOCATORIA DE DOS PLAZAS DE AUXILIAR ADMINISTRATIVO';
  const boeHash='2ca08d953aa388a56bf998dd72281c7b996e970e99b2364c3649a8d576c8bfcf';
  const resultsHash='032eb438f74ca34b43b4dfc7070237f64f9938e3bf68b5754bf5b333ae2aaede';
  const parse=(i=index,d=detail,b=boe,bh=boeHash,r=results,rh=resultsHash)=>parsePlentziaAuxiliar2023(i,d,b,bh,r,rh,now);
  const call=parse();
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,'2023-04-27');assert.equal(call.places,2);
  assert.deepEqual(call.acceptedQualifications,[]);assert.deepEqual(call.topics,[]);
  assert.deepEqual(call.documents.map(document=>document.sha256),[boeHash,resultsHash]);
  assert.throws(()=>parse(index.replace(PLENTZIA_AUXILIAR,'/other')));
  assert.throws(()=>parse(index,detail.replace('27/04/2023','28/04/2023')));
  assert.throws(()=>parse(index,detail,boe,'changed'));
  assert.throws(()=>parse(index,detail,boe,boeHash,results,'changed'));
});

test('Ciboure imports only its two reviewed municipal notices and documents',()=>{
  const offers=`<div id="texte"><h2>OFFRE Agents recenseurs (h/f)</h2><p>Date limite de candidature : 9 novembre 2026</p><a href="${CIBOURE_CENSUS_PDF}">Fiche de poste</a></div>`;
  const seasonal=`<div id="texte"><h2>La Ville de Ciboure recrute son personnel saisonnier pour l'été 2027</h2><p>avant le 19 février 2027</p><a href="${CIBOURE_SEASONAL_PDF}">Fiche de renseignement</a></div>`;
  const census='Objet : offre d’emploi d’agents recenseurs. Avoir le permis B et/ou BSR et disposer d’un véhicule. Candidatures avant le 9 novembre 2026.';
  const form='EMPLOIS SAISONNIERS – ETE 2027. BAFA et/ou BPJEPS obligatoire. Agent de surveillance de la voie publique (ASVP). Candidatures avant le 19 février 2027.';
  const hashes=['0ce564ef8ae207e90bcae083943ad880d599148327979fbecb839d76aaa6ea99','e6972d98c2e62ea14396fee90401d67b796a38084ac4cc7a99a7fee7fc40b071'];
  const parse=(a=offers,b=census,c=hashes[0],d=seasonal,e=form,f=hashes[1])=>parseCiboureEmployment(a,b,c,d,e,f,'2026-12-15T00:00:00Z');
  const calls=parse();
  assert.equal(calls.length,2);assert.equal(calls[0].status,'Cerrada');assert.equal(calls[0].deadline,'2026-11-09');
  assert.equal(calls[1].status,'Pendiente de confirmar');assert.equal(calls[1].deadline,null);
  assert.deepEqual(calls.map(call=>call.places),[null,null]);
  assert.deepEqual(calls.map(call=>call.documents[0].sha256),hashes);
  assert.throws(()=>parse(offers.replace(CIBOURE_CENSUS_PDF,'/other.pdf')));
  assert.throws(()=>parse(offers,census,'changed'));
  assert.throws(()=>parse(offers,census,hashes[0],seasonal,form,'changed'));
  assert.throws(()=>parse(offers,census,hashes[0],seasonal.replace('19 février','20 février')));
});

test('Larressore imports only its reviewed closed municipal technical notice',()=>{
  const notice='LA COMMUNE DE LARRESSORE RECRUTE UN AGENT TECHNIQUE POLYVALENT REFERENT DES SERVICES TECHNIQUES (H/F) Poste à temps complet Formation requise : CAP, Brevet professionnel Permis B exigé. Date limite de dépôt des candidatures : le 7 mars 2025 à 8 heures.';
  const sha='674aa50e79a1cf0f49c598c85718b24c636ac0cb6c39668ecddf5d038b5af2a5';
  const call=parseLarressoreTechnical2025(notice,sha,now);
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,'2025-03-07');assert.equal(call.places,1);
  assert.equal(call.sourceUrl,LARRESSORE_NOTICE);assert.equal(call.documents[0].sha256,sha);
  assert.deepEqual(call.acceptedQualifications,[]);assert.deepEqual(call.topics,[]);
  assert.throws(()=>parseLarressoreTechnical2025(notice,'changed',now));
  assert.throws(()=>parseLarressoreTechnical2025(notice.replace('7 mars','8 mars'),sha,now));
});

test('Idaux-Mendy imports only its reviewed closed municipal notice',()=>{
  const notice='LA COMMUNE DE IDAUX-MENDY RECRUTE UN SECRÉTAIRE GENERAL DE MAIRIE (H/F) Poste à temps non complet : 21h/semaine Date limite de dépôt des candidatures : le 11 février 2024, à 8 heures.';
  const sha='b7d17efd590ad04b15c0e36babec273f22369cc5d53900e90354ba4d5b15bdb3';
  const call=parseIdauxMendySecretary2024(notice,sha,now);
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,'2024-02-11');assert.equal(call.places,1);
  assert.equal(call.sourceUrl,IDAUX_MENDY_NOTICE);assert.equal(call.documents[0].sha256,sha);
  assert.deepEqual(call.acceptedQualifications,[]);assert.deepEqual(call.topics,[]);
  assert.throws(()=>parseIdauxMendySecretary2024(notice,'changed',now));
  assert.throws(()=>parseIdauxMendySecretary2024(notice.replace('11 février','12 février'),sha,now));
});

test('Mendionde imports only its reviewed municipal school cook offer',()=>{
  const html=`<h2>Offre d’emploi – commune de Mendionde</h2><a href="${MENDIONDE_NOTICE}">Offre d’emploi – Chef cuisinier de restauration scolaire</a>`;
  const sha='bf7d0a53141707d3bbc7a0766eaaa87283225c9d8e09f66c924c74eed79f8ea4';
  const call=parseMendiondeCook2026(html,sha,now);
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,'2026-10-11');assert.equal(call.places,1);
  assert.equal(call.documents[0].sha256,sha);assert.equal(call.documents[0].url,MENDIONDE_NOTICE);
  assert.deepEqual(call.acceptedQualifications,[]);assert.deepEqual(call.topics,[]);
  assert.throws(()=>parseMendiondeCook2026(html,'changed',now));
  assert.throws(()=>parseMendiondeCook2026(html.replace(MENDIONDE_NOTICE,'/other.pdf'),sha,now));
});

test('Saint-Just-Ibarre imports only its verified closed CDG 64 notice',()=>{
  const notice='LA COMMUNE DE SAINT-JUST-IBARRE RECRUTE UN(E) SECRÉTAIRE DE MAIRIE Cadre d’emplois des ADJOINTS ADMINISTRATIFS TERRITORIAUX Date limite de dépôt des candidatures : le 3 SEPTEMBRE 2020, à 12 heures. VI. POSTE À POURVOIR OCTOBRE 2020.';
  const sha='af94a9f8281b195f44ce0075fa1f7a4236af8ee168de22cd27c79e1a397fb7e5';
  const call=parseSaintJustIbarreSecretary2020(notice,sha,now);
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,'2020-09-03');assert.equal(call.places,1);
  assert.equal(call.sourceUrl,SAINT_JUST_IBARRE_NOTICE);assert.equal(call.documents[0].sha256,sha);
  assert.deepEqual(call.acceptedQualifications,[]);assert.deepEqual(call.topics,[]);
  assert.throws(()=>parseSaintJustIbarreSecretary2020(notice,'changed',now));
  assert.throws(()=>parseSaintJustIbarreSecretary2020(notice.replace('3 SEPTEMBRE','4 SEPTEMBRE'),sha,now));
});

test('Ortuella requires the indexed municipal call, published dates and original bases',()=>{
  const index=`<a href="${ORTUELLA_DETAIL}">Convocatoria de un/a agente de innovación para la ejecución de programa temporal</a>`;
  const detail=`<p>El plazo de inscripción es desde el 24 de octubre hasta el 13 de noviembre de 2026, ambos inclusive.</p><a href="${ORTUELLA_BASES}">Bases reguladoras proceso selectivo Agente de Innovación</a>`;
  const bases='BOB-2026a204-(II-5441) Ayuntamiento de Ortuella selección, mediante el sistema de concurso, de un/una funcionario/a interino/a, encuadrado en el subgrupo de titulación A2';
  const sha='f9a8fd0d18184437dbec271e39e987e1db7ed1ae52e5047ffa34938c557f553f';
  const parse=(list=index,page=detail,pdf=bases,digest=sha)=>parseOrtuellaInnovation2026(list,page,pdf,digest,'2026-12-14T00:00:00Z');
  const call=parse();
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,'2026-11-13');assert.equal(call.places,1);
  assert.equal(call.documents[0].sha256,sha);assert.deepEqual(call.topics,[]);
  assert.throws(()=>parse('<a href="/other">Other</a>'));
  assert.throws(()=>parse(index,detail.replace('13 de noviembre','14 de noviembre')));
  assert.throws(()=>parse(index,detail,bases,'changed'));
});

test('Lezama requires the linked original, corrected bases and BOE notice',()=>{
  const page=`<main id="main-content">Convocatoria de estabilización de empleo temporal para el nombramiento mediante el sistema de concurso-oposición de un/a Aparejador/a<a href="${LEZAMA_BASES}">Bases</a><a href="${LEZAMA_CORRECTION}">Rectificación</a><a href="${LEZAMA_BOE}">Resolución</a></main>`;
  const bases='BOB-2022a244-(II-5769) para la provisión de 1 plaza de Aparejador/a, pertenecientes a la Escala de Administración Especial, Grupo A, Subgrupo A2';
  const correction='BOB-2023a006-(II-6462) error material observado en el texto en euskera';
  const boe='BOE-A-2024-8101 Una plaza de Aparejador/a. veinte días hábiles';
  const hashes=['74fc27aea065489b5c3656be6aa8c1db9396052084a3aa1e024b147e0db091b1','f34111187e25dff7d85fe18b9ea84d4435fc381f1a286ae28a83d4e706b744be','2e255860e7778a0ed5194eb3e84710f139078516da61db97ada389c3abe30e9d'];
  const parse=(html=page,baseHash=hashes[0],correctedHash=hashes[1],noticeHash=hashes[2])=>parseLezamaAparejador2022(html,bases,baseHash,correction,correctedHash,boe,noticeHash,now);
  const call=parse();
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);assert.equal(call.places,1);
  assert.equal(call.documents.length,3);assert.deepEqual(call.topics,[]);
  assert.throws(()=>parse(page.replace(LEZAMA_CORRECTION,'/missing')));
  assert.throws(()=>parse(page,'changed'));
  assert.throws(()=>parse(page,hashes[0],'changed'));
  assert.throws(()=>parse(page,hashes[0],hashes[1],'changed'));
});

test('Trapagaran accepts only its indexed call and verified original bases',()=>{
  const index=`<a href="${TRAPAGARAN_DETAIL}">Concurso-oposición: Auxiliar administrativo de servicios generales</a>`;
  const detail=`<h3>Concurso-oposición: Auxiliar administrativo de servicios generales</h3><p>plazo de presentación de solicitudes, comprendido entre el 3 de diciembre de 2026 y el 4 de enero de 2027</p><a href="${TRAPAGARAN_BASES}">Bases de convocatoria (PDF)</a>`;
  const bases='Ayuntamiento de Valle de Trápaga-Trapagaran. Bases para una (1) plaza de Auxiliar Administrativo de Registro de Entrada y Servicios Generales por concurso-oposición libre.';
  const sha='489b2b5ad365ff85b15b5e15e85690335852623d5a261843021afbbf4dc8d865';
  const call=parseTrapagaranAuxiliar2026(index,detail,bases,sha,'2026-12-14T00:00:00Z');
  assert.equal(call.status,'Abierta');assert.equal(call.deadline,'2027-01-04');assert.equal(call.places,1);
  assert.equal(call.documents[0].sha256,sha);assert.deepEqual(call.topics,[]);
  assert.equal(parseTrapagaranAuxiliar2026(index,detail,bases,sha,'2027-01-05T00:00:00Z').status,'Cerrada');
  assert.throws(()=>parseTrapagaranAuxiliar2026(index,detail,bases,'changed','2026-12-14T00:00:00Z'));
  assert.throws(()=>parseTrapagaranAuxiliar2026(index,detail.replace('4 de enero','5 de enero'),bases,sha,'2026-12-14T00:00:00Z'));
  assert.throws(()=>parseTrapagaranAuxiliar2026('<a href="/other">Other</a>',detail,bases,sha,'2026-12-14T00:00:00Z'));
});

test('Errigoiti accepts only the indexed call with its verified municipal bases',()=>{
  const index=`<a href="${ERRIGOITI_DETAIL}">Una plaza de operario de servicios múltiples</a>`;
  const detail=`<a href="${ERRIGOITI_BASES}">Bases (PDF 711KB)</a>`;
  const bases='Ayuntamiento de Errigoiti BOB-2026a151-(II-4318) 1 plaza de Empleado/a de servicios múltiples Concurso-oposición libre';
  const sha='1fa5c3d6cca90082c36b68ca1284388406ba04b0a64048c8ea0e90159f232333';
  const call=parseErrigoitiOperario2026(index,detail,bases,sha,now);
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);assert.equal(call.places,1);
  assert.equal(call.documents[0].sha256,sha);assert.deepEqual(call.topics,[]);
  assert.throws(()=>parseErrigoitiOperario2026(index,detail,bases,'changed',now));
  assert.throws(()=>parseErrigoitiOperario2026('<a href="/other">Other</a>',detail,bases,sha,now));
});

test('Portugalete keeps the Dumper application closed and requires its original bases',()=>{
  const index=`<a href="${PORTUGALETE_DETAIL}">Operario/a Conductor/a Dumper</a>`;
  const detail=`<h3 class="ms-WPTitle">Operario/a Conductor/a Dumper PL1NP</h3><div>Turno libre PL1NP 1</div><div>Fecha inicio: 11/05/2026 Fecha fin: 08/06/2026</div><a href="${PORTUGALETE_BASES}">Bases (PDF 1,27MB)</a>`;
  const sha='167cb755839c0ef6cd476c6a5679ae5aa9c3f372058dcd9e3c56da29e98d1fdf';
  const call=parsePortugaleteDumper2026(index,detail,sha,now);
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,'2026-06-08');assert.equal(call.places,1);
  assert.equal(call.documents[0].sha256,sha);assert.deepEqual(call.topics,[]);
  assert.throws(()=>parsePortugaleteDumper2026(index,detail,'changed',now));
  assert.throws(()=>parsePortugaleteDumper2026(index,detail.replace('08/06/2026','08/07/2026'),sha,now));
  assert.throws(()=>parsePortugaleteDumper2026('<a href="/other">Other</a>',detail,sha,now));
});

test('Karrantza includes only its verified completed tractor offer',()=>{
  const list=`<a href="${KARRANTZA_DETAIL}">Puesto conductor/a tractor desbrozadora</a>`;
  const detail=`<h3>Puesto conductor/a tractor desbrozadora</h3><a href="${KARRANTZA_ANNOUNCEMENT}">Inscripción (PDF 177KB)</a>`;
  const announcement='OFERTA NÚMERO: 162025004126. Periodo de inscripción: desde 14 de abril hasta el 24 de abril, incluido. En Karrantza, a 14 de abril de 2025.';
  const verified='0137bd488d08552db9728ac6ae09f2c74270c7cbdf6d0dfe3edd014ed4e117e0';
  const call=parseKarrantzaTractor2025(list,detail,announcement,verified,now);
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,'2025-04-24');assert.equal(call.places,1);
  assert.deepEqual(call.acceptedQualifications,[]);assert.deepEqual(call.topics,[]);
  assert.throws(()=>parseKarrantzaTractor2025(list,detail,announcement,'changed',now));
  assert.throws(()=>parseKarrantzaTractor2025('<a href="/other">Other</a>',detail,announcement,verified,now));
});

test('Busturia includes only the verified historical process and rejects changed bases',()=>{
  const list=`<a href="${BUSTURIA_DETAIL}">Proceso animador sociocultural/bibliotecario</a>`;
  const detail=`<h3>Proceso animador sociocultural/bibliotecario</h3><a href="${BUSTURIA_BASES}">Convocatoria y bases para la provisión en propiedad de una plaza de Animador/a Socio-Cultural/Bibliotecario/a</a>`;
  const bases='Ayuntamiento de Busturia. BOB-2025a147-(II-4704). Convocatoria y bases para la provisión en propiedad de una plaza de Animador/a Socio-Cultural/Bibliotecario/a. acceso libre por Concurso-Oposición';
  const verified='9d53cd6bc73600b49926dba8a31a7bf1a289b0f4f9bfe522ed7f53baac9cb311';
  const call=parseBusturiaAnimador2025(list,detail,bases,verified,now);
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);assert.equal(call.places,1);
  assert.deepEqual(call.acceptedQualifications,[]);assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].sha256,verified);
  assert.throws(()=>parseBusturiaAnimador2025(list,detail,bases,'changed',now));
  assert.throws(()=>parseBusturiaAnimador2025('<a href="/other">Other</a>',detail,bases,verified,now));
});

test('CPEN follows only its own job links and pagination, and reads the actual employer and requirements',()=>{
  const list=parseCpenList('<a class="job-card" href="/jobs/architect">Arquitecto</a><a class="job-card" href="https://example.com/jobs/other">Other</a><a class="next" rel="next" href="/jobs?page=2">Next</a>');
  assert.equal(list.links.length,1);assert.match(list.next!,/page=2$/);
  assert.throws(()=>parseCpenList('<a class="next" rel="next" href="https://example.com/jobs">Next</a>'));
  const call=parseCpenDetail('<meta name="author" content="NASUVINSA"><h1>Arquitecto/a</h1><div title="Ubicación">Pamplona/Iruña</div><p>Requisitos mínimos</p><div class="general-content"><p>Grado en Arquitectura</p><p>Experiencia de dos años</p></div>',list.links[0].url,now);
  assert.equal(call.organization,'NASUVINSA');assert.equal(call.province,'Navarra');
  assert.deepEqual(call.acceptedQualifications,['arquitectura']);assert.equal(call.status,'Pendiente de confirmar');assert.equal(call.deadline,null);assert.deepEqual(call.topics,[]);
  assert.throws(()=>parseCpenDetail('<h1>Not a job</h1>',list.links[0].url,now));
  const closed=parseCpenDetail('<meta name="author" content="INTIA, Instituto Navarro de Tecnología e Infraestructuras Agroalimentarias, S.A."><p>Oferta cerrada</p><h1>Personal técnico de gestión de personas</h1><p>Requisitos mínimos</p><div class="general-content"><p>Grado en Relaciones Laborales</p></div>',CPEN_REVIEWED_ARCHIVE[0],now);
  assert.equal(closed.organization.startsWith('INTIA'),true);
  assert.equal(closed.status,'Cerrada');assert.equal(closed.deadline,null);
  const nafarbide=parseCpenDetail('<meta name="author" content="NAFARBIDE, El Camino de los Navarros S.L."><p>Oferta cerrada</p><h1>Personal técnico sistemas de gestión</h1><p>Requisitos mínimos</p><div class="general-content"><p>Grado o Ingeniería en Organización Industrial</p></div>',CPEN_REVIEWED_ARCHIVE[1],now);
  assert.equal(nafarbide.organization.startsWith('NAFARBIDE'),true);
  assert.equal(nafarbide.status,'Cerrada');assert.equal(nafarbide.deadline,null);
  const ini=parseCpenDetail('<meta name="author" content="INI, Instituto Navarro de Inversiones, S.L."><p>Oferta cerrada</p><h1>Analista de inversiones</h1><p>Requisitos mínimos</p><div class="general-content"><p>Grado en Administración y Dirección de Empresas o Economía</p></div>',CPEN_REVIEWED_ARCHIVE[2],now);
  assert.match(ini.organization,/Instituto Navarro de Inversiones/);
  assert.equal(ini.status,'Cerrada');assert.equal(ini.deadline,null);
  const nasertic=parseCpenDetail('<meta name="author" content="NASERTIC, Navarra de Servicios y Tecnologías, S.A."><p>Oferta cerrada</p><h1>Personal técnico atención ciudadana</h1><p>Requisitos mínimos</p><div class="general-content"><p>Bachiller o FP Grado Medio Administrativo</p><p>Euskera nivel B2</p><p>Se ofrece</p><p>Contrato eventual</p></div>',CPEN_REVIEWED_ARCHIVE[3],now);
  assert.match(nasertic.organization,/NASERTIC/);
  assert.equal(nasertic.status,'Cerrada');assert.equal(nasertic.deadline,null);
  assert(nasertic.requirements.some(requirement=>requirement.includes('Euskera nivel B2')));
  assert(!nasertic.requirements.some(requirement=>requirement.includes('Contrato eventual')));
  const orekan=parseCpenDetail('<meta name="author" content="OREKAN (GAN-NIK, Gestión Ambiental de Navarra, S.A.)"><p>Oferta cerrada</p><h1>Técnico superior de biodiversidad</h1><p>Requisitos mínimos</p><div class="general-content"><p>Biología o Ciencias Ambientales</p></div>',CPEN_REVIEWED_ARCHIVE[4],now);
  assert.match(orekan.organization,/OREKAN \(GAN-NIK/);
  assert.equal(orekan.status,'Cerrada');assert.equal(orekan.deadline,null);
  const sodena=parseCpenDetail('<meta name="author" content="SODENA, Sociedad de Desarrollo de Navarra, S.L."><p>Oferta cerrada</p><h1>Técnico/a Invest in Navarra</h1><p>Requisitos mínimos</p><div class="general-content"><p>Grado universitario</p></div>',CPEN_REVIEWED_ARCHIVE[5],now);
  assert.match(sodena.organization,/SODENA/);
  assert.equal(sodena.status,'Cerrada');assert.equal(sodena.deadline,null);
  const cat=parseCpenDetail('<meta name="author" content="CAT, Ciudad Agroalimentaria de Tudela, S.L."><p>Oferta cerrada</p><h1>Responsable de operaciones</h1><p>Requisitos mínimos</p><div class="general-content"><p>Grado en Ingeniería Industrial</p></div>',CPEN_REVIEWED_ARCHIVE[6],now);
  assert.match(cat.organization,/Ciudad Agroalimentaria de Tudela/);
  assert.equal(cat.status,'Cerrada');assert.equal(cat.deadline,null);
});
test('Gipuzkoa excludes internal appointments and duplicates, and never invents dates',()=>{
  const calls=parseGipuzkoaList('<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/convocatorias/OP01-2026/lista/-1">Administrativo</a><a href="/WAS/CORP/LLEHautaketaProzesuakWEB/convocatorias/OP01-2026/lista/-1">Duplicated</a><a href="/WAS/CORP/LLEHautaketaProzesuakWEB/convocatorias/LD01-2026/lista/0">Internal</a>',now);
  assert.equal(calls.length,1);assert.equal(calls[0].province,'Gipuzkoa');assert.equal(calls[0].deadline,null);assert.match(calls[0].sourceUrl,/locale=es/);
});
test('Bizkaia preserves vacancies without treating a publication date as an application deadline',()=>{
  const calls=parseBizkaiaList('<table class="ope_tabla90"><tr><td headers="Nombre"><a href="convocatoria.asp?Idioma=CA&id=100" title="Fecha: 12/11/2026">Arquitecto/a</a></td><td headers="Plazas">13</td></tr></table>',now);
  assert.equal(calls.length,1);assert.equal(calls[0].places,13);assert.equal(calls[0].province,'Bizkaia');assert.equal(calls[0].deadline,null);assert.deepEqual(calls[0].acceptedQualifications,[]);
});
test('Emploi territorial excludes Béarn and only imports an explicitly confirmed Iparralde workplace',()=>{
  const field=(label:string,value:string)=>`<div class="offre-item"><div class="offre-item-label">${label}</div><div class="offre-item-value">${value}</div></div>`;
  const html=(town:string)=>'<h2 class="set-font-weight-bold">Gestionnaire</h2>'+field('Employeur','Syndicat mixte bil ta garbi')+field('Lieu de travail',`7 rue Joseph Latxague, ${town} (Pyrénées-Atlantiques (64))`)+field('Date limite de candidature','13/12/2026');
  const url='https://www.emploi-territorial.fr/offre/test';
  assert.equal(parseTerritorialDetail(html('Pau'),url,now),null);
  const call=parseTerritorialDetail(html('Bayonne'),url,now)!;
  assert.equal(call.organization,'Syndicat mixte bil ta garbi');assert.equal(call.province,'Lapurdi');assert.equal(call.deadline,'2026-12-13');assert.equal(call.status,'Abierta');
});
test('shared Euskadi search parser resolves relative links against the actual official portal',()=>{
  const html='<div class="r01srItem"><div class="r01srItemDocName"><a href="/empleo_publico/test">Test</a></div></div>';
  assert.equal(new URL(parseIvapList(html,'https://www.ejie.euskadi.eus/')[0].url).hostname,'www.ejie.euskadi.eus');
});
