const {test, expect, BRANDON, expectNoA11yViolations, cloudDocs} = require('./fixtures');

const NOTES = `users/${BRANDON.uid}/impressions`;
const seedNote = (id, extra = {}) => ({
  id, created: 'Sep 14, 2026', text: `Seeded note ${id}`, mode: 'Text', status: 'Raw impression',
  themes: ['Family'], people: [], context: '', reference: '', legacy: false,
  sync: 'Saved to your private cloud record', reflections: [], ...extra,
});

test.describe('signed out', () => {
  test.use({signedIn: false});

  test('shows only the sign-in screen', async ({page}) => {
    await page.goto('/');
    await expect(page.getByRole('heading', {name: 'Liahona'})).toBeVisible();
    await expect(page.getByRole('button', {name: 'Sign in with Google'})).toBeVisible();
    await expectNoA11yViolations(page);
  });

  test('refuses an account that is not Brandon\'s', async ({page}) => {
    await page.goto('/');
    await page.evaluate(() => { window.__popupUser = {uid: 'x', email: 'someone@example.com'}; });
    await page.getByRole('button', {name: 'Sign in with Google'}).click();
    await expect(page.getByRole('alert')).toHaveText('This private app is only available to Brandon.');
    await expect(page.getByRole('button', {name: 'Sign in with Google'})).toBeVisible();
  });
});

test.describe('signed in', () => {
  test('captures an impression, files it and saves it to the cloud record', async ({page}) => {
    await page.goto('/');
    await expect(page.getByRole('button', {name: 'Sign in with Google'})).toBeHidden();
    await page.getByRole('textbox', {name: 'New impression'}).fill('Prayed with Lorenzo about Alma 32 tonight');
    await page.getByRole('button', {name: 'Save impression'}).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Family · Parenting · Prayer');
    await expect(dialog).toContainText('People: Lorenzo');
    await expect(page.getByText('Saved to your private record.')).toBeVisible();
    await dialog.getByRole('button', {name: 'Looks right'}).click();

    await expect(page.locator('#recentList')).toContainText('Prayed with Lorenzo about Alma 32 tonight');
    await expect.poll(async () => Object.values(await cloudDocs(page)).map(d => d.text))
      .toContain('Prayed with Lorenzo about Alma 32 tonight');
    const saved = Object.entries(await cloudDocs(page))[0];
    expect(saved[0]).toMatch(new RegExp(`^${NOTES}/`));
    expect(saved[1]).toMatchObject({status: 'Raw impression', reference: 'Alma 32', sync: 'Saved to your private cloud record'});
  });

  test('will not save an empty impression', async ({page}) => {
    await page.goto('/');
    await page.getByRole('button', {name: 'Save impression'}).click();
    await expect(page.getByRole('status')).toHaveText('Write the impression first.');
    expect(await cloudDocs(page)).toEqual({});
  });

  test.describe('with a saved record', () => {
    test.use({cloud: {
      [`${NOTES}/a`]: seedNote('a', {text: 'Patience makes room for my children', themes: ['Family', 'Parenting']}),
      [`${NOTES}/b`]: seedNote('b', {text: 'Mosiah 4 and remembering dependence', themes: ['Scripture'], status: 'Finished impression', finished: 'Hold things loosely.'}),
      [`${NOTES}/c`]: seedNote('c', {text: 'An old journal page', themes: ['Faith'], legacy: true, entryNumber: 1, mode: 'Legacy import'}),
    }});

    test('loads the record and passes accessibility checks on Home', async ({page}) => {
      await page.goto('/');
      await expect(page.locator('#recentList .note-card')).toHaveCount(3);
      await expectNoA11yViolations(page);
    });

    test('searches and filters in Explore', async ({page}) => {
      await page.goto('/');
      await expect(page.locator('#recentList .note-card')).toHaveCount(3);
      await page.getByRole('navigation', {name: 'Primary'}).getByRole('button', {name: 'Explore'}).click();
      const results = page.locator('#searchList .note-card');
      await expect(results).toHaveCount(3);

      await page.getByRole('textbox', {name: 'Search impressions'}).fill('patience children');
      await expect(results).toHaveCount(1);
      await expect(results).toContainText('Patience makes room');

      await page.getByRole('textbox', {name: 'Search impressions'}).fill('');
      await page.locator('#filters').getByRole('button', {name: 'Finished'}).click();
      await expect(results).toHaveCount(1);
      await expect(results).toContainText('Mosiah 4');

      await page.locator('#filters').getByRole('button', {name: 'Legacy'}).click();
      await expect(results).toHaveCount(1);
      await expect(results).toContainText('An old journal page');

      await page.getByRole('textbox', {name: 'Search impressions'}).fill('nothing-matches-this');
      await expect(page.getByText('No impressions match this search.')).toBeVisible();
      await expectNoA11yViolations(page);
    });

    test('finishes a note and keeps the original wording', async ({page}) => {
      await page.goto('/');
      await page.locator('#recentList .note-card', {hasText: 'Patience makes room'}).click();
      await expectNoA11yViolations(page);
      page.once('dialog', d => d.accept('Patience is making room.'));
      await page.getByRole('button', {name: 'Finish impression'}).click();
      await expect(page.getByText('Finished version', {exact: true})).toBeVisible();
      await expect(page.locator('blockquote')).toHaveText('Patience makes room for my children');
      await expect.poll(async () => (await cloudDocs(page))[`${NOTES}/a`])
        .toMatchObject({status: 'Finished impression', finished: 'Patience is making room.', text: 'Patience makes room for my children'});
    });

    test('adds a later reflection', async ({page}) => {
      await page.goto('/');
      await page.locator('#recentList .note-card', {hasText: 'Mosiah 4'}).click();
      page.once('dialog', d => d.accept('This came back to me today.'));
      await page.getByRole('button', {name: 'Add reflection'}).click();
      await expect(page.locator('.reflection', {hasText: 'This came back to me today.'})).toBeVisible();
      await expect.poll(async () => (await cloudDocs(page))[`${NOTES}/b`].reflections).toEqual(['This came back to me today.']);
    });

    test('deletes a note from the cloud and the device', async ({page}) => {
      await page.goto('/');
      await page.locator('#recentList .note-card', {hasText: 'An old journal page'}).click();
      page.once('dialog', d => d.accept());
      await page.getByRole('button', {name: 'Delete'}).click();
      await expect(page.getByRole('status')).toHaveText('Impression deleted.');
      await expect(page.locator('#recentList')).not.toContainText('An old journal page');
      expect(Object.keys(await cloudDocs(page))).not.toContain(`${NOTES}/c`);
    });
  });
});

test.describe('dark mode', () => {
  test.use({colorScheme: 'dark', cloud: {
    [`${NOTES}/a`]: seedNote('a', {text: 'Patience makes room for my children', themes: ['Family'], reflections: ['Later thought']}),
  }});

  test('Home, Explore and a note pass accessibility checks in dark mode', async ({page}) => {
    await page.goto('/');
    await expect(page.locator('#recentList .note-card')).toHaveCount(1);
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).not.toBe('rgb(246, 243, 235)');
    await expectNoA11yViolations(page);
    await page.locator('[data-view=explore]:visible').first().click();
    await expectNoA11yViolations(page);
    await page.locator('#searchList .note-card').click();
    await expectNoA11yViolations(page);
  });
});
