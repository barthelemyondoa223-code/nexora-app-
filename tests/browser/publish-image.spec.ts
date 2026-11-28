import { test as base, expect, type Locator, type Page } from '@playwright/test';
import {
  controlledImage, imageBytes, originalImageUrl, originalVideoUrl, prompt,
  uploadedImageUrl,
} from './image-fixture';

const caption = 'Mon texte à conserver — édition manuelle.';
const hashtags = 'artisanat, #Nexora, été';

type Calls = { generations: number; uploads: number; writes: string[]; mode: 'success' | 'unavailable' };
const test = base.extend<{ calls: Calls }>({
  calls: [async ({ context }, use) => {
    const calls: Calls = { generations: 0, uploads: 0, writes: [], mode: 'success' };
    // Install guards BEFORE opening the app. No mutation can hit the real API,
    // even if the UI starts posting unexpectedly or changes endpoint.
    await context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (['generativelanguage.googleapis.com', 'api.openverse.org', 'pixabay.com', 'cdn.pixabay.com'].includes(url.hostname)) {
        calls.writes.push(`Appel fournisseur inattendu : ${url.hostname}`);
        return route.abort();
      }
      // Keep the unrelated home feed empty: otherwise opening the portal
      // records a view on an existing user's video before entering Publish.
      if (url.pathname === '/api/social/posts' && request.method() === 'GET') {
        return route.fulfill({ json: { posts: [] } });
      }
      if (url.pathname === '/api/generate-image') {
        expect(request.method()).toBe('POST');
        expect(request.postDataJSON()).toEqual({ prompt });
        calls.generations++;
        return route.fulfill(calls.mode === 'unavailable'
          ? { status: 503, json: { error: 'Service temporairement indisponible.' } }
          : { status: 200, json: controlledImage });
      }
      if (url.pathname === '/api/upload') {
        calls.uploads++;
        expect(request.method()).toBe('POST');
        return route.fulfill({
          status: 200,
          json: { url: uploadedImageUrl, mimeType: 'image/png', sizeBytes: imageBytes.length },
        });
      }
      if (url.pathname.startsWith('/api/') && !['GET', 'HEAD', 'OPTIONS'].includes(request.method())) {
        calls.writes.push(`${request.method()} ${url.pathname}`);
        return route.fulfill({ status: 409, json: { error: 'Écriture réelle interdite dans ce test navigateur.' } });
      }
      if (request.url() === originalImageUrl || url.pathname === uploadedImageUrl) {
        return route.fulfill({ contentType: 'image/png', body: imageBytes });
      }
      if (request.url() === originalVideoUrl) return route.fulfill({ status: 204 });
      return route.continue();
    });
    await use(calls);
    expect(calls.writes, 'Aucune publication, sauvegarde ou autre écriture automatique').toEqual([]);
  }, { auto: true }],
});

async function inViewport(locator: Locator) {
  await expect(locator).toBeVisible();
  await expect(locator).toBeInViewport({ ratio: 1 });
}

async function noHorizontalOverflow(locator: Locator) {
  expect(await locator.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
}

async function dialogFits(page: Page, preview = false) {
  const dialog = page.getByRole('dialog', { name: 'Générer une image', exact: true });
  await inViewport(dialog);
  await noHorizontalOverflow(dialog);
  await noHorizontalOverflow(page.locator('html'));
  for (const name of ['Fermer', 'Annuler', ...(preview
    ? ['Générer une autre image', 'Confirmer et ajouter']
    : ['Générer l’image'])]) {
    const action = dialog.getByRole('button', { name, exact: true });
    await inViewport(action);
    // Visibility alone misses overlapping/clipped buttons.
    await expect(action).toBeEnabled({ enabled: name !== 'Générer l’image' });
    if (name !== 'Générer l’image') await action.click({ trial: true });
  }
  return dialog;
}

async function draftIntact(page: Page) {
  await expect(page.getByLabel('Votre publication', { exact: true })).toHaveValue(caption);
  await expect(page.getByLabel('Hashtags', { exact: true })).toHaveValue(hashtags);
}

async function preview(page: Page) {
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Votre description').fill(prompt);
  await dialog.getByRole('button', { name: 'Générer l’image', exact: true }).click();
  const image = dialog.getByAltText('Aperçu du visuel généré ou de secours');
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0);
  await expect(dialog.getByText('Image générée par recherche intelligente · non ajouté')).toBeVisible();
  await image.scrollIntoViewIfNeeded();
  await inViewport(image);
  return dialogFits(page, true);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/user-portal');
  // Assert real API identity rather than replacing Clerk or /api/me.
  const me = await page.request.get('/api/me');
  expect(me.status(), 'Session Clerk requise; renouveler E2E_STORAGE_STATE si elle a expiré').toBe(200);
  expect((await me.json()).profile.clerkUserId).toBeTruthy();
  await page.getByRole('button', { name: 'Créer', exact: true }).filter({ visible: true }).click();
  await expect(page.getByRole('heading', { name: 'Créer une publication' })).toBeVisible();
  const trigger = page.getByRole('button', { name: 'Générer une image', exact: true });
  await trigger.scrollIntoViewIfNeeded();
  await inViewport(trigger);
  await trigger.click({ trial: true });
  await noHorizontalOverflow(page.locator('html'));
  await page.getByLabel('Votre publication', { exact: true }).fill(caption);
  await page.getByLabel('Hashtags', { exact: true }).fill(hashtags);
});

test('texte : aperçu seul, puis ajout explicite sans publier ni perdre le texte', async ({ page, calls }, testInfo) => {
  await expect(page.getByRole('button', { name: 'Texte', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Générer une image', exact: true }).click();
  await dialogFits(page);
  await preview(page);
  await testInfo.attach('Aperçu et actions accessibles', {
    body: await page.screenshot(),
    contentType: 'image/png',
  });
  expect(calls.generations).toBe(1);
  expect(calls.uploads).toBe(0);
  await draftIntact(page);
  await expect(page.getByRole('button', { name: 'Texte', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Confirmer et ajouter' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(calls.uploads).toBe(1);
  await expect(page.getByRole('button', { name: 'Photo', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('textbox', { name: 'Lien de la photo' })).toHaveValue(uploadedImageUrl);
  await expect(page.getByAltText('Aperçu de l’image importée')).toHaveAttribute('src', uploadedImageUrl);
  await draftIntact(page);
  await expect(page.getByRole('heading', { name: 'Créer une publication' })).toBeVisible();
});

for (const media of [
  { type: 'Photo', label: 'Lien de la photo', url: originalImageUrl, warning: 'Confirmer remplacera le média actuellement associé à cette publication.' },
  { type: 'Vidéo', label: 'Lien de la vidéo', url: originalVideoUrl, warning: 'Confirmer remplacera votre vidéo par cette image et changera le type de publication en Photo.' },
]) {
  test(`${media.type} : annuler préserve le média, confirmer seul le remplace`, async ({ page, calls }) => {
    await page.getByRole('button', { name: media.type, exact: true }).click();
    const link = page.getByRole('textbox', { name: media.label });
    await link.fill(media.url);
    const trigger = page.getByRole('button', { name: 'Générer une image', exact: true });
    await trigger.click();
    await expect(page.getByRole('dialog').getByText(media.warning)).toBeVisible();
    await preview(page);
    await expect(link).toHaveValue(media.url);
    expect(calls.uploads).toBe(0);
    await page.getByRole('dialog').getByRole('button', { name: 'Annuler', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(link).toHaveValue(media.url);
    await expect(page.getByRole('button', { name: media.type, exact: true })).toHaveAttribute('aria-pressed', 'true');
    await draftIntact(page);
    expect(calls.uploads).toBe(0);

    await trigger.click();
    await preview(page);
    await page.getByRole('button', { name: 'Confirmer et ajouter' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(calls.uploads).toBe(1);
    expect(calls.generations).toBe(2);
    await expect(page.getByRole('button', { name: 'Photo', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('textbox', { name: 'Lien de la photo' })).toHaveValue(uploadedImageUrl);
    await draftIntact(page);
  });
}

test('503 : le visuel local prend le relais, reste confirmable et garde le brouillon intact', async ({ page, calls }) => {
  calls.mode = 'unavailable';
  await page.getByRole('button', { name: 'Photo', exact: true }).click();
  await page.getByRole('textbox', { name: 'Lien de la photo' }).fill(originalImageUrl);
  await page.getByRole('button', { name: 'Générer une image', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Votre description').fill(prompt);
  await dialog.getByRole('button', { name: 'Générer l’image', exact: true }).click();
  const image = dialog.getByAltText('Aperçu du visuel généré ou de secours');
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0);
  await expect(dialog.getByText('Visuel de secours créé localement · non ajouté')).toBeVisible();
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  await noHorizontalOverflow(dialog);
  // Observe beyond common retry delays. The suite itself never retries.
  await page.waitForTimeout(1500);
  expect(calls.generations).toBe(1);
  expect(calls.uploads).toBe(0);
  await dialog.getByRole('button', { name: 'Confirmer et ajouter' }).click();
  await expect(dialog).toHaveCount(0);
  expect(calls.uploads).toBe(1);
  await expect(page.getByRole('textbox', { name: 'Lien de la photo' })).toHaveValue(uploadedImageUrl);
  await draftIntact(page);
});

test('clavier : focus contenu, Échap ferme et restitue le focus au bouton', async ({ page, calls }) => {
  const trigger = page.getByRole('button', { name: 'Générer une image', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Votre description')).toBeFocused();
  await dialog.getByRole('button', { name: 'Fermer', exact: true }).focus();
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.getByRole('button', { name: 'Annuler', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Fermer', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
  await draftIntact(page);
  expect(calls.generations).toBe(0);
  expect(calls.uploads).toBe(0);
});
