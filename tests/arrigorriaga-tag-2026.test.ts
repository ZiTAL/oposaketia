import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BOE,RESULTS,parseArrigorriagaTag2026} from '../scripts/scrapers/arrigorriaga-tag-2026';

const now='2026-12-16T13:03:35Z';
const page='<script type="application/json" class="file-list-widget-config">{"base_url":"/api/v1/","folder_id":512}</script>';
const folder=JSON.stringify({id:512,children:[{id:704,name:'AOT (Bulego Teknikoa)'}]});
const files=JSON.stringify({results:[
  {id:5211,url:BASES,description:'Hautaketa prozesuaren oinarriak'},
  {id:5213,url:BOE,description:'Eskariak aurkezteko epea: 2026-07-09tik 2026-08-07ra arte'},
  {id:5263,url:RESULTS,description:'Behin betiko emaitzak 1. ariketa'},
]});
const bases='BAO-2026a122-(II-3480) Administrazio orokorreko teknikaria Sailkapen-taldea: A1 4. hizkuntza-eskakizuna Unibertsitateko gradu-titulua edo baliokidea GAI-ZERRENDA';
const boe='BOE-A-2026-14822 Técnico/a Administración General (Oficina Técnica)';
const results='RESULTADOS DEFINITIVOS DEL PRIMER EJERCICIO DEL AYUNTAMIENTO DE ARRIGORRIAGA';
const digests=['9d59a69ef13dc0d77d5b8649ac965e56d1986c8757706bfeb55ac416b3b77200','63b3eb76e8f2139ca16f82371700702698ae8f23272626553d47762fd46471e2','c7fd2ebe30d12f63817d068b26a04bdbccc94bbc40cfef43738c7fc5486c6bc3'];
const parse=(listing=files,hashes=digests)=>parseArrigorriagaTag2026(page,folder,listing,bases,hashes[0],boe,hashes[1],results,hashes[2],now);

test('Arrigorriaga imports only the verified 2026 Technical Office call',()=>{
  const call=parse();
  assert.equal(call.organization,'Ayuntamiento de Arrigorriaga');
  assert.equal(call.places,1);
  assert.equal(call.group,'A1');
  assert.equal(call.deadline,'2026-08-07');
  assert.equal(call.status,'En curso');
  assert.equal(call.language?.level,'C2');
  assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.documents.length,3);
});

test('Arrigorriaga requires linked official files, stated dates and reviewed PDFs',()=>{
  assert.throws(()=>parse(files.replace('2026-08-07ra','2026-08-08ra')));
  assert.throws(()=>parse(files.replace(BASES,'https://example.com/other.pdf')));
  assert.throws(()=>parse(files,[...digests.slice(0,2),'0'.repeat(64)]));
});
