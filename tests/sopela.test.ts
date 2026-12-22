import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SOPELA_API_CALLS, SOPELA_PORTAL, parseSopelaProcesses} from '../scripts/scrapers/sopela';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now = '2026-12-22T00:00:00Z';
const entityId = 'e5d976d0-4e01-418c-8f21-08db39960f9e';
const callId = '27f16852-52c2-4763-52b1-08df239c0053';
const bagId = '5975d960-b6b3-4617-440b-08defdd3fe01';

const row = (overrides: Record<string, unknown> = {}) => ({
  id: callId,
  entityOepId: entityId,
  title: {'es-ES': '1 plaza de Subalterno/a'},
  description: {'es-ES': 'Proceso selectivo de turno libre'},
  startDate: '2026-12-21T00:00:00',
  endDate: '2027-01-22T00:00:00',
  vacancies: {total: 1},
  type: 0,
  ...overrides,
});
const doc = (name: string, processTitle = '1 plaza de Subalterno/a', overrides: Record<string, unknown> = {}) => ({
  name: {'es-ES': name},
  processTitle: {'es-ES': processTitle},
  url: `api/files/public/${encodeURIComponent(name)}`,
  type: 2,
  ...overrides,
});

test('Sopela reads calls and bags from the official Convoca API and validates the entity', () => {
  assert.equal(new URL(SOPELA_API_CALLS).hostname, 'apigw.convoca.online');
  assert.equal(new URL(SOPELA_API_CALLS).searchParams.get('origin'), SOPELA_PORTAL);
  const bag = row({
    id: bagId,
    title: {'es-ES': 'Bolsa de Trabajo Puesto TESORERIA'},
    description: {'es-ES': 'Proceso selectivo para constituir una bolsa'},
    startDate: '2026-09-09T00:00:00',
    endDate: '2026-09-22T00:00:00',
    vacancies: undefined,
    type: 1,
  });
  const processes = parseSopelaProcesses([row()], [bag], [], now, entityId);
  assert.equal(processes.length, 2);
  const call = processes.find(item => item.title === '1 plaza de Subalterno/a')!;
  assert.equal(call.sourceId, 'sopela');
  assert.equal(call.organization, 'Ayuntamiento de Sopela');
  assert.equal(call.location, 'Sopela');
  assert.equal(call.province, 'Bizkaia');
  assert.equal(call.status, 'Abierta');
  assert.equal(call.deadline, '2027-01-22');
  assert.equal(call.places, 1);
  assert.equal(call.sourceUrl, `${SOPELA_PORTAL}/processDetail.html?id=${callId}&type=0`);
  const pool = processes.find(item => item.title === 'Bolsa de Trabajo Puesto TESORERIA')!;
  assert.equal(pool.status, 'Cerrada');
  assert.equal(pool.places, null);
  assert.equal(pool.sourceUrl, `${SOPELA_PORTAL}/processDetail.html?id=${bagId}&type=1`);
  assert.throws(() => parseSopelaProcesses([row({entityOepId: '00000000-0000-0000-0000-000000000000'})], [], [], now, entityId));
});

test('Sopela excludes explicit internal promotion and keeps future or closed state accurate', () => {
  const internal = row({id: '992f8ff5-e728-4133-83b0-08de68a777eb', title: {'es-ES': '1 plaza de Oficial de Policía Local'}, description: {'es-ES': 'Proceso selectivo mediante concurso-oposición promoción interna'}});
  const upcoming = row({id: 'f552e2e7-3bc6-48f6-83b2-08de68a777eb', startDate: '2027-01-07T00:00:00', endDate: '2027-02-03T00:00:00'});
  const closed = row({id: '84f59ae6-facc-492b-6b39-08def85bcd70', startDate: '2026-08-12T00:00:00', endDate: '2026-09-08T00:00:00'});
  const processes = parseSopelaProcesses([internal, upcoming, closed], [], [], now, entityId);
  assert.equal(processes.some(item => item.title.includes('Oficial')), false);
  assert.equal(processes.find(item => item.deadline === '2027-02-03')?.status, 'Próximamente');
  assert.equal(parseSopelaProcesses([upcoming], [], [], '2027-01-10T00:00:00Z', entityId)[0].status, 'Abierta');
  assert.equal(parseSopelaProcesses([upcoming], [], [], '2027-02-04T00:00:00Z', entityId)[0].status, 'Cerrada');
});

test('Sopela links official bases and corrections from the same process and excludes result lists or other processes', () => {
  const docs = [
    doc('Bases generales y específicas', undefined, {type: 2}),
    doc('BOB Correccion errores 18 03 2026', undefined, {type: 2}),
    doc('BOB Listado provisional 25 11 2026', undefined, {type: 3}),
    doc('Bases generales y específicas', 'Otro proceso'),
    doc('Bases generales y específicas', undefined, {url: 'https://example.com/bases.pdf'}),
  ];
  const [call] = parseSopelaProcesses([row()], [], docs, now, entityId);
  assert.equal(call.documents.length, 2);
  assert.deepEqual(call.documents.map(item => item.title), ['Bases generales y específicas', 'BOB Correccion errores 18 03 2026']);
  assert.ok(call.documents.every(item => item.url.startsWith('https://apigw.convoca.online/api/files/public/')));
  assert.ok(call.documents.every(item => new URL(item.url).searchParams.get('origin') === SOPELA_PORTAL));
  assert.equal(call.documents.some(item => /Listado/.test(item.title)), false);
  assert.equal(call.syllabusUrl, null);
});

test('Sopela scraper is registered as a recurring official source and inventory entry points to it', () => {
  assert.ok(recurringSourceIds.includes('sopela'));
  assert.equal(sources.find(source => source.id === 'sopela')?.url, `${SOPELA_PORTAL}/`);
  const entries = JSON.parse(readFileSync('docs/inventory/municipalities.json', 'utf8')) as Array<{id: string; status: string; sourceIds: string[]; employmentPageReview?: {sourceIds?: string[]}}>;
  const entry = entries.find(item => item.id === 'municipality-sopela');
  assert.equal(entry?.status, 'connected-partial');
  assert.ok(entry?.sourceIds.includes('sopela'));
  assert.deepEqual(entry?.employmentPageReview?.sourceIds, ['sopela']);
});
