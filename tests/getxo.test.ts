import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GETXO_PORTALS,parseGetxoList,parseGetxoDetail,scrapeGetxo} from '../scripts/scrapers/getxo';

const now='2026-12-22T00:00:00.000Z';
const portal=GETXO_PORTALS[0];
const row=(code:string,title:string,year:string,published:string,deadline:string)=>`<tr class="rgRow"><td style="display:none">${code}</td><td>${title}</td><td>${year}</td><td>${published}</td><td>${deadline}</td><td></td><td></td><td><input type="image" name="RadGridPlazas:_ctl0:_ctl4:gbcVisualizar"/></td><td></td></tr>`;
const list=(rows:string,pages=1,total=2)=>`<div id="RadGridPlazas"><table class="rgMasterTable"><tbody>${rows}</tbody></table><div class="rgInfoPart"> Pagina <strong>1</strong> de <strong>${pages}</strong> (<strong>${total}</strong> Elementos).</div></div>`;
const detail=(title:string,docs:string[])=>`<span id="TituloPagina">${title}</span><div id="RadGridPlazas"><table class="rgMasterTable"><tbody>${docs.map((doc,i)=>`<tr class="rgRow"><td>${8900+i}</td><td></td><td>${doc}</td><td>01/01/2026</td><td></td></tr>`).join('')}</tbody></table></div>`;

test('Getxo listing keeps printed deadlines, builds official detail links and detects pagination',()=>{
  const html=list(row('02131','Administrativo-a','2023-TRE 2025','18/07/2026','17/08/2026')+row('00021','BOLSA DE TRABAJO DE MONITORES/AS DE TIEMPO LIBRE','Otros procesos selectivos','','31/12/2026'),3,30);
  const parsed=parseGetxoList(html,portal);
  assert.equal(parsed.listings.length,2);assert.equal(parsed.pages,3);assert.equal(parsed.total,30);
  assert.equal(parsed.listings[0].deadline,'2026-08-17');assert.equal(parsed.listings[1].deadline,'2026-12-31');
  assert.equal(parsed.listings[0].detailUrl,'https://eudala.getxo.eus/ope/documentacion.aspx?ChangeIdioma=CA&IdCod=02131&o=AG');
  assert.equal(parsed.listings[1].portal.code,'AG');
});

test('Getxo detail requires matching title and takes the phase from its official documents',()=>{
  const listing=parseGetxoList(list(row('02131','Administrativo-a','2023-TRE 2025','18/07/2026','17/08/2026'),1,1),portal).listings[0];
  const ongoing=parseGetxoDetail(detail('Administrativo-a',['Bases reguladoras y convocatoria.','Resultados definitivos del segundo ejercicio.']),listing,now);
  assert.equal(ongoing.organization,'Ayuntamiento de Getxo');assert.equal(ongoing.province,'Bizkaia');assert.equal(ongoing.location,'Getxo');
  assert.equal(ongoing.deadline,'2026-08-17');assert.equal(ongoing.status,'En curso');assert.equal(ongoing.sourceUrl,listing.detailUrl);
  assert.deepEqual(ongoing.documents,[]);assert.match(ongoing.description,/postbacks ASP\.NET/);
  assert.throws(()=>parseGetxoDetail(detail('Otra plaza',[]),listing,now),/título/i);
  const openListing={...listing,deadline:'2026-12-31',title:'Bolsa de monitores'};
  assert.equal(parseGetxoDetail(detail('Bolsa de monitores',['Bases reguladoras y convocatoria.']),openListing,now).status,'Abierta');
  const closedListing={...listing,deadline:'2026-08-17',title:'Conserje'};
  assert.equal(parseGetxoDetail(detail('Conserje',['Bases reguladoras y convocatoria.']),closedListing,now).status,'Cerrada');
});

test('Getxo discovery reads all organism sections, warns on inaccessible pagination and still returns future calls',async()=>{
  const warnings:string[]=[];
  const date='31/12/2026';
  const responses=new Map<string,string>();
  for(const p of GETXO_PORTALS){
    const code=p.code==='AG'?'02131':String(1000+GETXO_PORTALS.indexOf(p));
    const r=row(code,'Plaza oficial de prueba','2026',p.code==='AG'?'18/07/2026':'',date);
    responses.set(p.url,list(r,p.code==='AG'?3:1,p.code==='AG'?30:1));
    const url=`https://eudala.getxo.eus/ope/documentacion.aspx?ChangeIdioma=CA&IdCod=${code}&o=${p.code}`;
    responses.set(url,detail('Plaza oficial de prueba',['Bases reguladoras y convocatoria.']));
  }
  let requests=0;
  const client={text:async (url:string)=>{requests++;const value=responses.get(url);if(!value)throw new Error('HTTP 404');return value;}};
  const result=await scrapeGetxo(client as never,now,message=>warnings.push(message));
  assert.equal(result.length,5);
  assert.ok(result.some(call=>call.status==='Abierta'&&call.organization.includes('Residencia Municipal')));
  assert.ok(warnings.some(message=>/3 páginas/.test(message)));
  assert.equal(requests,10);
  await assert.rejects(()=>scrapeGetxo({text:async()=>{throw new Error('HTTP 503');}} as never,now,()=>{}),/Getxo/);
});
