import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalogueSchema,defaultProfile,filterCalls,profileSchema} from '../src/lib/catalogue';
import data from '../data/demo.json';

const calls=catalogueSchema.parse(data);

test('category remains searchable without a category filter',()=>{
 const matches=filterCalls(calls,{...defaultProfile,search:'Sanidad'});
 assert.ok(matches.length>0);
 assert.ok(matches.some(call=>call.category==='Sanidad'));
});

test('saved category selections are removed and cannot silently restrict results',()=>{
 const profile=profileSchema.parse({...defaultProfile,category:'Sanidad',categories:['Sanidad'],provinces:['Bizkaia']});
 assert.equal('category' in profile,false);
 assert.equal('categories' in profile,false);
 assert.deepEqual(filterCalls(calls,profile).map(call=>call.id),filterCalls(calls,{...defaultProfile,provinces:['Bizkaia']}).map(call=>call.id));
});
