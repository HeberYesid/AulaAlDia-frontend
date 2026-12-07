import { readFileSync } from 'node:fs';
import process from 'node:process';
import { expect, test } from '@playwright/test';

const loginPath = '/api/v1/auth/login/';
const assignmentsPath = '/api/v1/courses/course-subjects/';
const apiOrigin = process.env.VITE_API_BASE_URL;
const password = process.env.AULA_E2E_PASSWORD;
let institutions;

function waitForApi(page, path, method = 'GET') {
  return page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.origin === apiOrigin && url.pathname === path && response.request().method() === method;
  }, { timeout: 25_000 });
}

async function submitLogin(page, email, credential) {
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(credential);
  const [response] = await Promise.all([
    waitForApi(page, loginPath, 'POST'),
    page.getByRole('button', { name: 'Entrar', exact: true }).click(),
  ]);
  return response;
}

async function login(page, institution, returnPath) {
  await expect(page).toHaveURL('/login');
  const response = await submitLogin(page, institution.email, password);
  expect(response.status()).toBe(200);
  const { active_tenant_id: activeTenantId } = await response.json();
  expect(activeTenantId).toBe(institution.tenantId);
  await expect(page).toHaveURL(returnPath);
}

async function expectOwnAssignment(page, response, own, other) {
  expect(response.status()).toBe(200);
  const data = await response.json();
  const ids = (Array.isArray(data) ? data : data.results).map(({ id }) => id);
  expect(ids).toContain(own.assignmentId);
  expect(ids).not.toContain(other.assignmentId);
  await expect(page.getByText(own.subjectName, { exact: true })).toBeVisible();
  await expect(page.getByText(other.subjectName, { exact: true })).toHaveCount(0);
}

test.beforeAll(async ({ request }) => {
  const manifest = process.env.AULA_E2E_MANIFEST;
  if (!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(apiOrigin || '') || !manifest || !password || password.length < 20) {
    throw new Error('El E2E requiere API local, manifiesto sintético y contraseña efímera.');
  }
  institutions = JSON.parse(readFileSync(manifest, 'utf8'));
  expect(institutions.a.tenantId).not.toBe(institutions.b.tenantId);
  expect(institutions.a.assignmentId).not.toBe(institutions.b.assignmentId);
  const health = await request.get(`${apiOrigin}/health/`, { maxRedirects: 0, timeout: 5_000 });
  expect(health.status()).toBe(200);
});

test('una ruta protegida requiere iniciar sesión y vuelve a quedar cerrada al salir', async ({ page }) => {
  const { a, b } = institutions;
  await page.goto('/subjects');
  await expect(page).toHaveURL('/login');

  const denied = await submitLogin(page, a.email, `${password}-incorrecta`);
  expect(denied.status()).toBe(401);
  await expect(page.getByRole('alert')).toContainText(/credenciales inválidas/i);
  await expect(page).toHaveURL('/login');

  const [assignments] = await Promise.all([
    waitForApi(page, assignmentsPath),
    login(page, a, '/subjects'),
  ]);
  await expectOwnAssignment(page, assignments, a, b);
  const [logout] = await Promise.all([
    waitForApi(page, '/api/v1/auth/logout/', 'POST'),
    page.getByRole('button', { name: 'Cerrar sesión' }).click(),
  ]);
  expect(logout.status()).toBe(200);
  await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toHaveCount(0);

  await page.goto('/subjects');
  await expect(page).toHaveURL('/login');
  await expect(page.getByText(a.subjectName, { exact: true })).toHaveCount(0);
});

test('la misma materia es invisible para otra institución y abre para su dueña', async ({ page, browser, baseURL }) => {
  const { a, b } = institutions;
  const detailPath = `/subjects/-${b.assignmentId}`;
  const detailApiPath = `/api/v1/courses${detailPath}/`;

  await page.goto(detailPath);
  const [denied] = await Promise.all([
    waitForApi(page, detailApiPath),
    login(page, a, detailPath),
  ]);
  expect(denied.status()).toBe(404);
  await expect(page.getByText('Materia no encontrada', { exact: true })).toBeVisible();
  await expect(page.getByText(b.subjectName, { exact: true })).toHaveCount(0);

  const context = await browser.newContext({ baseURL });
  try {
    const ownerPage = await context.newPage();
    await ownerPage.goto('/login');
    await login(ownerPage, b, '/admin/dashboard');
    const [assignments] = await Promise.all([
      waitForApi(ownerPage, assignmentsPath),
      ownerPage.getByRole('link', { name: 'Gestionar materias', exact: true }).click(),
    ]);
    await expectOwnAssignment(ownerPage, assignments, b, a);
    const [allowed] = await Promise.all([
      waitForApi(ownerPage, detailApiPath),
      ownerPage.getByRole('row').filter({ hasText: b.subjectName }).getByRole('link', { name: 'Ver' }).click(),
    ]);
    expect(allowed.status()).toBe(200);
    await expect(ownerPage.getByRole('heading', { name: b.subjectName, exact: true })).toBeVisible();
  } finally {
    await context.close();
  }
});
