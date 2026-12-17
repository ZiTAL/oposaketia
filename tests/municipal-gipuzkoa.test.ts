import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseMunicipalGipuzkoa,isEmptyMunicipalSeat} from '../scripts/scrapers/municipal-gipuzkoa';
const now='2026-11-18T00:00:00.000Z';
const link=(host:string,code:string,title='Administrari plaza',process='6914')=>`<a href="https://${host}/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/${process}/0/${code}/ver">${title}</a>`;
test('municipal lists enforce the published seat and municipality and deduplicate seat aliases',()=>{
  const html=link('uzt.gipuzkoa.eus','9')+link('udal.egoitza.gipuzkoa.eus','9')+link('uzt.gipuzkoa.eus','40')+link('evil.example','9')+link('uzt.gipuzkoa.eus','9','Udaltzaingoa: zerbitzu eginkizunak','100');
  const calls=parseMunicipalGipuzkoa(html,'andoain',now);
  assert.equal(calls.length,1);assert.equal(calls[0].organization,'Ayuntamiento de Andoain');assert.equal(calls[0].province,'Gipuzkoa');
  assert.equal(calls[0].status,'Pendiente de confirmar');assert.equal(calls[0].deadline,null);assert.equal(calls[0].places,null);assert.deepEqual(calls[0].acceptedQualifications,[]);assert.deepEqual(calls[0].documents,[]);
  assert.equal(parseMunicipalGipuzkoa(link('uzt.gipuzkoa.eus','40'),'hernani',now)[0].organization,'Ayuntamiento de Hernani');
  assert.equal(parseMunicipalGipuzkoa(link('uzt.gipuzkoa.eus','61'),'orio',now)[0].location,'Orio');
  assert.deepEqual(parseMunicipalGipuzkoa(link('uzt.gipuzkoa.eus','62'),'orio',now),[]);
});
test('municipal seat relative links stay scoped to their published municipality',()=>{
  const root='https://uzt.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/014?idioma=eu';
  const relative='<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/6115/0/14/ver">Gizarte laguntzailea</a>';
  assert.equal(parseMunicipalGipuzkoa(relative,'asteasu',now,root).length,1);
  assert.deepEqual(parseMunicipalGipuzkoa(relative,'arama',now,root),[]);
  assert.equal(parseMunicipalGipuzkoa(link('erakunde.egoitza.gipuzkoa.eus','8'),'amezketa',now).length,1);
  assert.equal(parseMunicipalGipuzkoa(link('udal.egoitza.gipuzkoa.eus','47','GAZTERIA-KULTURA TEKNIKARIA OP01/2026','6986'),'itsasondo',now).length,1);
  assert.deepEqual(parseMunicipalGipuzkoa(link('udal.egoitza.gipuzkoa.eus','48','GAZTERIA-KULTURA TEKNIKARIA OP01/2026','6986'),'itsasondo',now),[]);
});
test('empty municipal seats require the specific employment module and municipality identity',()=>{
  const html='<div class="textoAyuntamiento">ARAMA<span>Zerbitzu Telematikoak</span></div><div class="actualidad"><h2>ENPLEGU PUBLIKOAREN ESKAINTZA</h2><div class="panel-body noticiaHome"><p></p></div></div>';
  assert.equal(isEmptyMunicipalSeat(html,'arama'),true);assert.equal(isEmptyMunicipalSeat(html,'asteasu'),false);
  assert.equal(isEmptyMunicipalSeat(html.replace('<p></p>','<p>Connection error</p>'),'arama'),false);assert.equal(isEmptyMunicipalSeat('<h1>ARAMA</h1>','arama'),false);
});
test('Errenteria seat index accepts its public calls and excludes internal provision',()=>{
  const index='https://udal.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/67?idioma=es';
  const publicCall='<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/7148/0/67/ver">ORDINARIA - Concurso-oposición (turno libre) - Subcomisario/a</a>';
  const internal='<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/6878/0/67/ver">PROVISIÓN DE PUESTOS - Concurso específico - Agentes</a>';
  const calls=parseMunicipalGipuzkoa(publicCall+internal,'errenteria',now,index);
  assert.equal(calls.length,1);
  assert.equal(calls[0].sourceUrl,'https://udal.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/7148/0/67/ver');
  assert.match(calls[0].description,/índice de selección/);
  assert.deepEqual(parseMunicipalGipuzkoa(publicCall.replace('/67/ver','/68/ver'),'errenteria',now,index),[]);
});
test('Zarautz seat index keeps only its public processes',()=>{
  const index='https://udal.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/079?idioma=eu';
  const publicCall='<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/6944/0/79/ver">ARRUNTA. ARKITEKTOA (OP01/2025)</a>';
  const internal='<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/6700/0/79/ver">BARNE SUSTAPENA. Ofizialordea</a>';
  const careerCivilServants='<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/7205/0/79/ver">LEHIAKETA - Hirigintza eta Ingurumen Arduraduna (OP10/2026)</a>';
  const calls=parseMunicipalGipuzkoa(publicCall+internal+careerCivilServants,'zarautz',now,index);
  assert.equal(calls.length,1);
  assert.equal(calls[0].sourceUrl,'https://udal.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/6944/0/79/ver');
  assert.equal(calls[0].organization,'Ayuntamiento de Zarautz');
  assert.equal(calls[0].deadline,null);
  assert.deepEqual(calls[0].documents,[]);
  assert.match(calls[0].description,/índice de selección/);
  assert.deepEqual(parseMunicipalGipuzkoa(publicCall.replace('/79/ver','/78/ver'),'zarautz',now,index),[]);
});
test('Zumarraga seat index stays scoped to municipality code 80',()=>{
  const index='https://udal.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/080?idioma=es';
  const publicCall='<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/5850/0/80/ver">Técnico/a Superior de Servicios y Urbanismo (2022PEEA0001)</a>';
  const calls=parseMunicipalGipuzkoa(publicCall,'zumarraga',now,index);
  assert.equal(calls.length,1);
  assert.equal(calls[0].sourceUrl,'https://udal.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/5850/0/80/ver');
  assert.equal(calls[0].organization,'Ayuntamiento de Zumarraga');
  assert.equal(calls[0].deadline,null);
  assert.deepEqual(calls[0].documents,[]);
  assert.match(calls[0].description,/índice de selección/);
  assert.deepEqual(parseMunicipalGipuzkoa(publicCall.replace('/80/ver','/79/ver'),'zumarraga',now,index),[]);
});
test('Ezkio-Itsaso seat index recognizes only municipality code 35',()=>{
  const index='https://udal.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/035?idioma=eu';
  const publicCall='<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/6830/0/35/ver">Administrazio Orokorreko Administraria (OP01/2023)</a>';
  const calls=parseMunicipalGipuzkoa(publicCall,'ezkio-itsaso',now,index);
  assert.equal(calls.length,1);
  assert.equal(calls[0].organization,'Ayuntamiento de Ezkio-Itsaso');
  assert.equal(calls[0].sourceUrl,'https://udal.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/6830/0/35/ver');
  assert.match(calls[0].description,/índice de selección/);
  assert.equal(calls[0].deadline,null);
  assert.deepEqual(calls[0].documents,[]);
  assert.deepEqual(parseMunicipalGipuzkoa(publicCall.replace('/35/ver','/36/ver'),'ezkio-itsaso',now,index),[]);
});
