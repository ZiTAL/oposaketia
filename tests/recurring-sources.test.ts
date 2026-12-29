import assert from 'node:assert/strict';
import {test} from 'node:test';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

test('scheduled sources are registered once and exclude single-call archives', () => {
  const known = new Set(sources.map(source => source.id));
  assert.equal(new Set(recurringSourceIds).size, recurringSourceIds.length);
  assert.ok(recurringSourceIds.every(id => known.has(id)));
  assert.ok(recurringSourceIds.includes('bon-local'));
  assert.ok(recurringSourceIds.includes('oana-bon'));
  assert.ok(recurringSourceIds.includes('consejo-navarra-bon'));
  assert.ok(recurringSourceIds.includes('boucau-ccas'));
  assert.ok(recurringSourceIds.includes('navarra'));
  assert.ok(recurringSourceIds.includes('bizkaia'));
  assert.ok(!recurringSourceIds.includes('areatza-oficios-2022'));
  assert.ok(!recurringSourceIds.includes('ziortza-bolibar-museum-2019'));
  assert.ok(!recurringSourceIds.includes('ehu'));
  assert.ok(!recurringSourceIds.includes('osakidetza'));
  assert.ok(recurringSourceIds.includes('bos'));
  assert.ok(recurringSourceIds.includes('tvcp'));
  assert.ok(!recurringSourceIds.includes('beaz'));
  assert.ok(!recurringSourceIds.includes('vitoria'));
});
