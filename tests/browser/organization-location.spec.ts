import { test, expect } from '@playwright/test';
test.skip(process.env.TEST_CATALOGUE === 'official', 'Uses the demo catalogue.');

test('organism and destination filters persist, and sources expose specific coverage', async ({ page }) => {
  await page.goto('/es');
  const organism = page.getByRole('group', { name: 'Organismos' });
  await organism.getByRole('searchbox', { name: 'Filtrar opciones' }).fill('Administración local');
  await organism.getByRole('checkbox', { name: 'Administración local · ejemplo' }).check();
  const destinations = page.getByRole('group', { name: 'Localidades y destinos' });
  await destinations.getByRole('searchbox', { name: 'Filtrar opciones' }).fill('Bilbao');
  await destinations.getByRole('checkbox', { name: 'Bilbao', exact: true }).check();
  await expect(page.locator('.result-count strong')).toHaveText('1');
  await page.reload();
  await expect(page.getByRole('group', { name: 'Organismos' }).getByRole('checkbox', { name: 'Administración local · ejemplo' })).toBeChecked();
  await expect(page.getByRole('group', { name: 'Localidades y destinos' }).getByRole('checkbox', { name: 'Bilbao', exact: true })).toBeChecked();

  await page.goto('/es/fuentes');
  const osakidetza = page.locator('.source-group').filter({ has: page.getByRole('heading', { name: 'Osakidetza', exact: true }) });
  await expect(osakidetza).toBeVisible();
  await osakidetza.locator('summary').click();
  await expect(osakidetza.getByRole('heading', { name: 'Osakidetza · OPE 2023-2024-2025' })).toBeVisible();
});
