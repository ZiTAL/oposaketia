import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseCmaPage} from '../scripts/scrapers/cma-nouvelle-aquitaine';

test('CMA listing keeps explicit Iparralde jobs and rejects malformed pages',()=>{
  const result=parseCmaPage({numFound:2,jobs:[{id:'117306',title:'Chargé des relations entreprises',city:'Bayonne',descriptionProfile:'<p>Niveau de formation : Bac + 2</p>',contractType:'CDD'},{id:'3',title:'Agent',city:'Bordeaux'}]},'2026-12-22T00:00:00Z');
  assert.equal(result.count,2);assert.equal(result.calls.length,1);
  assert.equal(result.calls[0].sourceUrl,'https://cma-nouvelle-aquitaine.nos-recrutements.fr/job/117306');
  assert.match(result.calls[0].educationText,/Bac \+ 2/);
  assert.throws(()=>parseCmaPage({numFound:2,jobs:[{title:'Missing ID',city:'Bayonne'}]},'2026-12-22T00:00:00Z'));
});
