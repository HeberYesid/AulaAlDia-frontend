import { readFileSync } from 'node:fs';
import process from 'node:process';
import { expect, test } from '@playwright/test';

test('conserva la sesión y la institución después de dos recargas', async ({ page }) => {
  test.setTimeout(45_000);
  const origin = process.env.VITE_API_BASE_URL;
  const password = process.env.AULA_E2E_PASSWORD;
  const manifest = process.env.AULA_E2E_MANIFEST;
  if (!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin || '') || !manifest || !password || password.length < 20) {
    throw new Error('El E2E requiere API local, manifiesto sintético y contraseña efímera.');
  }
  const { a, b } = JSON.parse(readFileSync(manifest, 'utf8'));

  await page.goto('/subjects');
  await expect(page).toHaveURL('/login');
  await page.getByLabel('Correo electrónico').fill(a.email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL('/subjects');
  await expect(page.getByText(a.subjectName, { exact: true })).toBeVisible();

  for (const reload of [1, 2]) {
    await test.step(`Recarga ${reload} de la página de materias`, async () => {
      const [renewed] = await Promise.all([
        page.waitForResponse((response) => (
          response.url() === `${origin}/api/v1/auth/token/refresh/` && response.request().method() === 'POST'
        ), { timeout: 15_000 }),
        page.reload(),
      ]);
      expect(renewed.status()).toBe(200);
      expect((await renewed.json()).active_tenant_id).toBe(a.tenantId);
      await expect(page).toHaveURL('/subjects');
      await expect(page.getByText(a.subjectName, { exact: true })).toBeVisible();
      await expect(page.getByText(b.subjectName, { exact: true })).toHaveCount(0);
    });
  }
});
