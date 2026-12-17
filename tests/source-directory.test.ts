import { test } from 'node:test';
import assert from 'node:assert/strict';
import { directoryProvinceOrder, sourceInstitution, sourceMunicipality } from '../src/lib/source-directory';

test('official municipality names place municipal sources under the requested province order', () => {
  assert.deepEqual(directoryProvinceOrder, ['Bizkaia', 'Gipuzkoa', 'Araba / Álava', 'Navarra', 'Lapurdi', 'Baja Navarra', 'Zuberoa']);
  assert.equal(sourceMunicipality('Ayuntamiento de Bilbao')?.province, 'Bizkaia');
  assert.equal(sourceMunicipality('Legazpi · peones 2026')?.province, 'Gipuzkoa');
  assert.equal(sourceMunicipality('Commune de Macaye · emploi')?.province, 'Lapurdi');
  assert.equal(sourceMunicipality('Eulateko Udala · convocatoria')?.province, 'Navarra');
  assert.equal(sourceMunicipality('Osakidetza · OPE 2023-2024-2025'), null);
  assert.equal(sourceInstitution('Osakidetza · OPE 2023-2024-2025'), 'Osakidetza');
});
