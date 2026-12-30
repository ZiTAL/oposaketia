import { test, expect } from '@playwright/test';

test('source details are requested only when a group is opened', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', request => { if (request.url().includes('/api/v1/sources')) requests.push(new URL(request.url()).search); });
  await page.goto('/es/fuentes');
  const group = page.locator('.source-group').filter({ has: page.getByRole('heading', { name: 'Osakidetza', exact: true }) });
  await expect(group).toBeVisible();
  expect(requests.every(query => query === '?view=summary')).toBe(true);
  await group.locator('summary').click();
  await expect(group.getByRole('link', { name: 'Consultar fuente oficial' }).first()).toBeVisible();
  const loaded = requests.length;
  expect(requests.at(-1)).toContain('id=osakidetza');
  await group.locator('summary').click();
  await group.locator('summary').click();
  await expect(group.getByRole('link', { name: 'Consultar fuente oficial' }).first()).toBeVisible();
  expect(requests).toHaveLength(loaded);
});

test('sources list institutions before municipalities grouped by province, with text search only', async ({ page }) => {
  await page.goto('/es');
  await expect(page.getByRole('group', { name: 'Organismos' })).toHaveCount(0);
  await page.goto('/es/fuentes');
  const sections = page.locator('.source-directory-section > h2');
  await expect(sections).toHaveText(['Instituciones públicas', 'Ayuntamientos y pueblos por provincia']);
  await expect(page.getByRole('group', { name: 'Provincias' })).toHaveCount(0);
  const search = page.getByRole('searchbox', { name: 'Buscar organismo o fuente' });
  await search.fill('Osakidetza');
  await expect(page.getByRole('heading', { name: 'Osakidetza', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ayuntamientos y pueblos por provincia' })).toHaveCount(0);
  await search.fill('Bilbao');
  await expect(page.getByRole('heading', { name: 'Bizkaia', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ayuntamiento de Bilbao', exact: true })).toBeVisible();
  await page.goto('/eu/iturriak');
  await expect(page.locator('.source-directory-section > h2')).toHaveText(['Erakunde publikoak', 'Udalak eta herriak probintziaka']);
});
