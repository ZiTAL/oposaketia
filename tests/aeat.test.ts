import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {parseAeatListing,parseAeatDetail,parseAeatBoe,parseAeatOepYears,parseAeatOepListing,parseAeatOepDetail,scrapeAeat,AEAT_HOME,AEAT_LABOUR} from '../scripts/scrapers/aeat';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';
import type {OfficialClient} from '../scripts/scrapers/http';

const now='2026-12-30T00:00:00.000Z';

test('discovers free entry calls from the reusable AEAT labour listing',()=>{
  const html='<h1>Personal laboral. Convenio colectivo AEAT</h1><a href="/Sede/trabajar-agencia-tributaria/personal-laboral-convenio-colectivo-aeat/turno-libre-future.html">Turno libre. Grupos nuevos. OEP futura</a><a href="/Sede/trabajar-agencia-tributaria/personal-laboral-convenio-colectivo-aeat/promocion-interna.html">Promoción interna</a>';
  assert.deepEqual(parseAeatListing(html),[new URL('/Sede/trabajar-agencia-tributaria/personal-laboral-convenio-colectivo-aeat/turno-libre-future.html',AEAT_LABOUR).href]);
});

test('discovers current and future funcionario OEP listings and their BOE convocatoria links',()=>{
  const home='<h1>Trabajar en la Agencia Tributaria</h1><a href="/Sede/trabajar-agencia-tributaria/convocatorias-ofertas-empleo-publico-2026.html">2026</a><a href="/Sede/trabajar-agencia-tributaria/convocatorias-ofertas-empleo-publico-2027.html">2027</a><a href="/Sede/trabajar-agencia-tributaria/convocatorias-ofertas-empleo-publico-2025.html">2025</a>';
  assert.deepEqual(parseAeatOepYears(home),[new URL('/Sede/trabajar-agencia-tributaria/convocatorias-ofertas-empleo-publico-2027.html',AEAT_HOME).href,new URL('/Sede/trabajar-agencia-tributaria/convocatorias-ofertas-empleo-publico-2026.html',AEAT_HOME).href]);
  const yearUrl=new URL('/Sede/trabajar-agencia-tributaria/convocatorias-ofertas-empleo-publico-2025.html',AEAT_HOME).href;
  const year='<h1>Convocatorias Ofertas de Empleo Público 2025</h1><a href="/Sede/trabajar-agencia-tributaria/convocatorias-ofertas-empleo-publico-2025/cuerpo-tecnico-hacienda-turno-libre.html">Cuerpo Técnico</a><a href="/Sede/trabajar-agencia-tributaria/convocatorias-ofertas-empleo-publico-2025/cuerpo-tecnico-hacienda-turno-libre/segundo-ejercicio.html">Segundo ejercicio</a><a href="/Sede/trabajar-agencia-tributaria/convocatorias-ofertas-empleo-publico-2024/otro.html">Otro año</a>';
  const pages=parseAeatOepListing(year,yearUrl);
  assert.deepEqual(pages,[new URL('/Sede/trabajar-agencia-tributaria/convocatorias-ofertas-empleo-publico-2025/cuerpo-tecnico-hacienda-turno-libre.html',AEAT_HOME).href]);
  const detail=parseAeatOepDetail('<h1>Cuerpo Técnico de Hacienda. Turno Libre</h1><a href="https://www.boe.es/diario_boe/txt.php?id=BOE-A-2025-27149">Convocatoria. Turno libre y promoción interna</a><a href="https://www.boe.es/diario_boe/txt.php?id=BOE-A-2026-2494">Modificación y corrección de errores convocatoria</a>',pages[0]);
  assert.equal(detail?.title,'Cuerpo Técnico de Hacienda. Turno Libre');
  assert.equal(detail?.boeUrl,'https://www.boe.es/diario_boe/txt.php?id=BOE-A-2025-27149');
  assert.equal(detail?.pdfUrl,null);
  assert.equal(parseAeatOepDetail('<h1>Cuerpo Técnico de Hacienda</h1><a href="https://www.boe.es/diario_boe/txt.php?id=BOE-A-2026-2494">Modificación y corrección de errores convocatoria</a>',pages[0]),null);
});

test('retains a call only when the BOE annex identifies Basque locations',()=>{
  const detail=parseAeatDetail('<h1>Turno libre. Grupos T3 y T5</h1><a href="https://www.boe.es/diario_boe/txt.php?id=BOE-A-2025-27151">Reseña Convocatoria</a><a href="https://sede.agenciatributaria.gob.es/bases.pdf">Convocatoria. Bases</a>',AEAT_LABOUR);
  assert.equal(detail?.boeUrl,'https://www.boe.es/diario_boe/txt.php?id=BOE-A-2025-27151');
  assert.deepEqual(parseAeatBoe('<div id="texto">Agencia Estatal de Administración Tributaria. Distribución geográfica de las plazas convocadas. Delegación Especial de País Vasco. | Bizkaia. | 1 Delegación Especial de País Vasco. | Gipuzkoa. | 1</div>')?.provinces,['Bizkaia','Gipuzkoa']);
  assert.deepEqual(parseAeatBoe('<div id="texto">Agencia Estatal de Administración Tributaria. Distribución geográfica de las plazas convocadas. Delegación Especial del País Vasco. | Araba/Álava. | 1 Delegación Especial del País Vasco. | Bizkaia. | 1</div>')?.provinces,['Araba / Álava','Bizkaia']);
  assert.equal(parseAeatBoe('<div id="texto">Agencia Estatal de Administración Tributaria. Distribución geográfica. Madrid. | 3</div>'),null);
  assert.equal(parseAeatBoe('<div id="texto">Agencia Estatal de Administración Tributaria. La financiación de las Comunidades Autónomas de régimen foral: País Vasco y Navarra. Distribución de competencias. Madrid. | 3</div>'),null);
});

test('AEAT scraper discovers both labour and funcionario listings and deduplicates shared BOE calls',async()=>{
  const yearUrl=new URL('/Sede/trabajar-agencia-tributaria/convocatorias-ofertas-empleo-publico-2027.html',AEAT_HOME).href;
  const pageTl=new URL('/Sede/trabajar-agencia-tributaria/convocatorias-ofertas-empleo-publico-2027/cuerpo-tecnico-turno-libre.html',AEAT_HOME).href;
  const pagePi=new URL('/Sede/trabajar-agencia-tributaria/convocatorias-ofertas-empleo-publico-2027/cuerpo-tecnico-promocion-interna.html',AEAT_HOME).href;
  const labourUrl=new URL('/Sede/trabajar-agencia-tributaria/personal-laboral-convenio-colectivo-aeat/turno-libre-futuro.html',AEAT_LABOUR).href;
  const boeUrl='https://www.boe.es/diario_boe/txt.php?id=BOE-A-2027-1001';
  const noBasqueUrl='https://www.boe.es/diario_boe/txt.php?id=BOE-A-2027-1002';
  const requested:string[]=[];
  const client={
    text:async(url:string)=>{
      requested.push(url);
      if(url===AEAT_LABOUR)return `<h1>Personal laboral. Convenio colectivo AEAT</h1><a href="${labourUrl}">Turno libre. Grupos T3 y T5. OEP 2027</a>`;
      if(url===labourUrl)return `<h1>Turno libre. Grupos T3 y T5. OEP 2027</h1><a href="${noBasqueUrl}">Reseña Convocatoria</a>`;
      if(url===AEAT_HOME)return `<h1>Trabajar en la Agencia Tributaria</h1><a href="${yearUrl}">Convocatorias Ofertas de Empleo Público 2027</a>`;
      if(url===yearUrl)return `<h1>Convocatorias Ofertas de Empleo Público 2027</h1><a href="${pageTl}">Cuerpo Técnico de Hacienda. Turno libre</a><a href="${pagePi}">Cuerpo Técnico de Hacienda. Promoción interna</a>`;
      if(url===pageTl)return `<h1>Cuerpo Técnico de Hacienda. Turno libre</h1><a href="${boeUrl}">Convocatoria. Turno libre y promoción interna</a>`;
      if(url===pagePi)return `<h1>Cuerpo Técnico de Hacienda. Promoción interna</h1><a href="${boeUrl}">Convocatoria. Turno libre y promoción interna</a>`;
      if(url===boeUrl)return '<div id="texto">Agencia Estatal de Administración Tributaria. Distribución geográfica de las plazas convocadas. Delegación Especial de País Vasco. | Bizkaia. | 2</div>';
      if(url===noBasqueUrl)return '<div id="texto">Agencia Estatal de Administración Tributaria. Distribución geográfica de las plazas convocadas. Madrid. | 3</div>';
      throw Error(url);
    },
  } as unknown as OfficialClient;
  const warnings:string[]=[];
  const calls=await scrapeAeat(client,now,message=>warnings.push(message));
  assert.deepEqual(warnings,[]);
  assert.equal(calls.length,1);
  assert.equal(calls[0].title,'Cuerpo Técnico de Hacienda. Turno libre');
  assert.equal(calls[0].location,'Bizkaia');
  assert.equal(calls[0].province,'Bizkaia');
  assert.equal(calls[0].sourceUrl,pageTl);
  assert.equal(calls[0].documents[0].url,boeUrl);
  assert.equal(requested.filter(url=>url===boeUrl).length,1);
});

test('AEAT scraper is registered and its coverage follow-up is recorded in the inventory',()=>{
  assert.ok(recurringSourceIds.includes('aeat'));
  const source=sources.find(item=>item.id==='aeat');
  assert.equal(source?.url,AEAT_HOME);
  assert.match(source?.coverage??'',/funcionarios/i);
  const entries=JSON.parse(readFileSync('docs/inventory/institutions.json','utf8')) as Array<{id:string;status:string;sourceIds?:string[];employmentFollowup?:Record<string,unknown>}>;
  const entry=entries.find(item=>item.id==='institution-aeat');
  assert.equal(entry?.status,'connected-partial');
  assert.deepEqual(entry?.sourceIds,['aeat']);
  const review=entry?.employmentFollowup as {listingUrl?:string;funcionarioListingUrl?:string;scraper?:{id?:string;registration?:string;tests?:string}}|undefined;
  assert.equal(review?.funcionarioListingUrl,AEAT_HOME);
  assert.equal(review?.scraper?.id,'aeat');
  assert.equal(review?.scraper?.registration,'scripts/recurring-sources.ts');
  assert.equal(review?.scraper?.tests,'tests/aeat.test.ts');
});
