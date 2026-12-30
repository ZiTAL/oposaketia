import {test} from 'node:test';
import assert from 'node:assert/strict';
import {archiveExtractors} from '../scripts/scraper-registry/archive';
import {recurringExtractors} from '../scripts/scraper-registry/recurring';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';
import type {ExtractorContext} from '../scripts/scraper-registry/types';

test('every source has exactly one extractor and scheduled sources live in the recurring module',()=>{
 const context={} as ExtractorContext; // Building the registry must not contact any source.
 const recurring=Object.keys(recurringExtractors(context)),archive=Object.keys(archiveExtractors(context));
 assert.deepEqual(recurring.filter(id=>archive.includes(id)),[]);
 const registered=new Set([...recurring,...archive]);
 assert.deepEqual(sources.map(source=>source.id).filter(id=>!registered.has(id)),[]);
 assert.deepEqual(recurringSourceIds.filter(id=>!recurring.includes(id)),[]);
});
