const { expect, test } = require('@playwright/test');

test.use({ baseURL: 'https://blomkampen.joakimgrunander.workers.dev' });


test.beforeEach(async ({ page }) => {
  for (const endpoint of ['https://ipapi.co/json/', 'https://ipwho.is/**']) {
    await page.route(endpoint, route => route.fulfill({ json: { country_code: 'SE' } }));
  }
});

async function openStartMenu(page) {
  const response = await page.goto('/?lang=sv', { waitUntil: 'domcontentloaded' });
  expect(response?.ok()).toBe(true);
  await expect(page.getByRole('heading', { name: 'Hur gammal är du?' })).toBeVisible();
}

test('Startsidan erbjuder både Blomkampen och Språklekar', async ({ page }) => {
  await openStartMenu(page);
  await expect(page.getByRole('button', { name: /^Språklekar/ })).toBeVisible();
  await page.getByRole('button', { name: /^Blomkampen Lätt/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Blomkampen/i })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nytt ord', exact: true })).toBeVisible();
});

test.describe('Mobil i stående läge', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('Tangentbord och spelknapp ryms på skärmen', async ({ page }) => {
    await openStartMenu(page);
    await page.getByRole('button', { name: /^Blomkampen Lätt/ }).tap();

    const controls = [
      page.getByRole('button', { name: 'Nytt ord', exact: true }),
      page.getByRole('button', { name: 'A', exact: true }),
      page.getByRole('button', { name: 'Ö', exact: true }),
    ];
    const width = await page.evaluate(() => window.innerWidth);

    for (const control of controls) {
      await expect(control).toBeVisible();
      const bounds = await control.boundingBox();
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
    }

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
});
