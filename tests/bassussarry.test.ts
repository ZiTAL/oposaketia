import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseBassussarryArchive,parseBassussarryNotice} from '../scripts/scrapers/bassussarry';

const origin='https://www.bassussarry.fr';
test('Bassussarry archive discovers recruitment posts and validates pagination',()=>{
  const html=`<main><h1 class="archive-title">Agenda</h1><article><h1 class="entry-title"><a href="${origin}/future-call/">Avis d’appel à candidature</a></h1></article><article><h1 class="entry-title"><a href="${origin}/concert/">Concert</a></h1></article><a href="${origin}/category/agenda/page/2/">← Articles plus anciens</a></main>`;
  assert.deepEqual(parseBassussarryArchive(html,'agenda'),{urls:[`${origin}/future-call/`],next:`${origin}/category/agenda/page/2/`});
  assert.throws(()=>parseBassussarryArchive('<main></main>','agenda'));
});
test('Bassussarry keeps only municipal calls and does not invent a deadline',()=>{
  const notice=(body:string)=>`<main><article><h1 class="entry-title">Avis d’appel à candidature</h1><p>${body}</p></article></main>`;
  const call=parseBassussarryNotice(notice('La commune de Bassussarry recrute. Envoyez votre CV.'),`${origin}/future-call/`,'2026-12-21T00:00:00Z');
  assert.equal(call?.deadline,null);assert.equal(call?.organization,'Commune de Bassussarry');
  assert.equal(parseBassussarryNotice(notice('Une autre commune recrute.'),`${origin}/other/`,'2026-12-21T00:00:00Z'),null);
});
