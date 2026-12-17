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

// Production recovery for blomkampen #771; exact eight game QA cases (JS annotations removed).
/** Stable entry IDs are essential: the one-step image and the three-step
 * strip use different accessible triggers, dialogs and mobile media. */
for (const viewport of [{ width: 1024, height: 768 }, { width: 390, height: 844 }]) {
  for (const route of ['/', '/dela/teckensprak/vanliga-tecken']) {
    test(`one-step sign zoom preserves SJÖHÄST on ${route} at ${viewport.width}×${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.addInitScript(() => localStorage.setItem('blomkampen.audioIntroSeen', '1'));
      await page.goto(route + '?lang=sv&entry=sv.sign.common.sjohast');
      const source = '/sign-language/words/sjohast.webp';
      const original = page.getByTestId('word-sign-image');
      const trigger = page.getByRole('button', { name: 'Förstora teckenbild', exact: true });
      const dialog = page.getByTestId('sign-image-zoom');
      const enlarged = dialog.getByRole('img', { name: 'Svenskt ordtecken i förstoring', exact: true });
      await expect(original).toBeVisible();
      await expect(original).toHaveAttribute('src', source);
      await expect.poll(() => original.evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true);
      await trigger.click();
      await expect(dialog).toBeVisible();
      await expect(enlarged).toHaveAttribute('src', source);
      // Keep the exact acceptance bounds; retain geometry and CSS diagnostics on failure.
      try {
        await expect.poll(() => enlarged.evaluate((el) => {
          if (!el.complete || !el.naturalWidth || !el.naturalHeight) return false;
          const r = el.getBoundingClientRect();
          return r.height > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight
            && Math.abs(r.width / r.height - el.naturalWidth / el.naturalHeight) < 0.03;
        })).toBe(true);
      } catch (error) {
        console.error('Word-sign zoom geometry', await enlarged.evaluate((el) => {
          const r = el.getBoundingClientRect(), css = getComputedStyle(el);
          return JSON.stringify({ rect: r.toJSON(), viewport: [innerWidth, innerHeight],
            natural: [el.naturalWidth, el.naturalHeight], complete: el.complete,
            css: { width: css.width, height: css.height, maxWidth: css.maxWidth,
              maxHeight: css.maxHeight, aspectRatio: css.aspectRatio, objectFit: css.objectFit } });
        }));
        throw error;
      }
      await dialog.getByRole('button', { name: 'Stäng förstoring', exact: true }).click();
      await expect(dialog).toBeHidden();
      await expect(original).toHaveAttribute('src', source);
      await original.click();
      await expect(dialog).toBeVisible();
      await expect(enlarged).toHaveAttribute('src', source);
      await page.getByTestId('sign-image-zoom-overlay').click({ position: { x: 4, y: 4 } });
      await expect(dialog).toBeHidden();
      await expect(original).toHaveAttribute('src', source);
    });

    test(`three-step sign zoom preserves SJÖSTJÄRNA on ${route} at ${viewport.width}×${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.addInitScript(() => localStorage.setItem('blomkampen.audioIntroSeen', '1'));
      await page.goto(route + '?lang=sv&entry=sv.sign.common.sjostjarna');
      const source = '/sign-language/words/sjostjarna.webp';
      const mobileSource = '/sign-language/sjostjarna-mobile.webp';
      const original = page.getByTestId('word-sign-image');
      const trigger = page.getByRole('button', { name: 'Förstora tecknet', exact: true });
      const dialog = page.getByRole('dialog', { name: 'Svenskt ordtecken', exact: true });
      const small = viewport.width < 600;
      const preview = original.getByRole('button', { name: 'Steg 1 av 3, visa nästa', exact: true });
      const image = original.getByRole('img', { name: 'Tecknets tre steg', exact: true });
      await expect(original).toBeVisible();
      if (small) {
        await expect(preview).toBeVisible();
        expect(await preview.evaluate(el => getComputedStyle(el).backgroundImage)).toContain(mobileSource);
      } else {
        await expect(image).toHaveAttribute('src', source);
        await expect.poll(() => image.evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true);
      }
      await trigger.click();
      await expect(dialog).toBeVisible();
      if (small) {
        const first = dialog.getByRole('button', { name: 'Steg 1 av 3, visa nästa', exact: true });
        await expect(first).toBeVisible();
        expect(await first.evaluate(el => getComputedStyle(el).backgroundImage)).toContain(mobileSource);
        await expect.poll(() => first.evaluate(el => {
          const r = el.getBoundingClientRect();
          return r.height > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight
            && Math.abs(r.width / r.height - 1) < 0.03;
        })).toBe(true);
        await dialog.getByRole('button', { name: 'Nästa steg', exact: true }).click();
        await expect(dialog.getByRole('button', { name: 'Steg 2 av 3, visa nästa', exact: true })).toBeVisible();
        await dialog.getByRole('button', { name: 'Föregående steg', exact: true }).click();
        await expect(first).toBeVisible();
      } else {
        const enlarged = dialog.getByRole('img', { name: 'Tecknets tre steg', exact: true });
        await expect(enlarged).toHaveAttribute('src', source);
        await expect.poll(() => enlarged.evaluate((el) => {
          if (!el.complete || !el.naturalWidth || !el.naturalHeight) return false;
          const r = el.getBoundingClientRect();
          return r.height > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight
            && Math.abs(r.width / r.height - el.naturalWidth / el.naturalHeight) < 0.03;
        })).toBe(true);
      }
      await dialog.getByRole('button', { name: 'Close', exact: true }).click();
      await expect(dialog).toBeHidden();
      if (small) {
        await expect(preview).toBeVisible();
        expect(await preview.evaluate(el => getComputedStyle(el).backgroundImage)).toContain(mobileSource);
      } else await expect(image).toHaveAttribute('src', source);
      await trigger.click();
      await expect(dialog).toBeVisible();
      if (small) {
        const first = dialog.getByRole('button', { name: 'Steg 1 av 3, visa nästa', exact: true });
        await expect(first).toBeVisible();
        expect(await first.evaluate(el => getComputedStyle(el).backgroundImage)).toContain(mobileSource);
      } else await expect(dialog.getByRole('img', { name: 'Tecknets tre steg', exact: true })).toHaveAttribute('src', source);
      await page.mouse.click(4, 4);
      await expect(dialog).toBeHidden();
      if (small) {
        await expect(preview).toBeVisible();
        expect(await preview.evaluate(el => getComputedStyle(el).backgroundImage)).toContain(mobileSource);
      } else await expect(image).toHaveAttribute('src', source);
    });
  }
}
