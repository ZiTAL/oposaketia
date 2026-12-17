import { readFileSync, writeFileSync } from 'node:fs';

const inventory = JSON.parse(readFileSync(new URL('../docs/inventory/municipalities.json', import.meta.url), 'utf8'));
const index = inventory.filter(item => item.province).map(({ name, aliases, province }) => ({ name, aliases, province }));
writeFileSync(new URL('../src/lib/municipality-index.json', import.meta.url), JSON.stringify(index));
