const base = require('@playwright/test');
const path = require('node:path');
const AxeBuilder = require('@axe-core/playwright').default;

const BRANDON = {uid: 'brandon-uid', email: 'brandonjeppson7@gmail.com'};
const FAKE = path.join(__dirname, 'fake-firebase.js');

// `signedIn` (default true) decides whether the fake account is already signed in.
// `cloud` seeds the fake Firestore with documents keyed by path.
const test = base.test.extend({
  signedIn: [true, {option: true}],
  cloud: [{}, {option: true}],
  page: async ({page, signedIn, cloud}, use) => {
    await page.route('**/firebase.js', route => route.fulfill({path: FAKE, contentType: 'text/javascript'}));
    await page.route('https://www.gstatic.com/**', route => route.abort());
    await page.addInitScript(([user, seed]) => {
      window.__fakeUser = user;
      window.__popupUser = null;
      window.__cloud = seed;
    }, [signedIn ? BRANDON : null, cloud]);
    await use(page);
  },
});

// WCAG 2.1 A and AA checks on the current page.
async function expectNoA11yViolations(page) {
  const results = await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const summary = results.violations.map(v => `${v.id}: ${v.help} (${v.nodes.map(n => n.target.join(' ')).join(', ')})`);
  base.expect(summary, 'accessibility violations').toEqual([]);
}

const cloudDocs = page => page.evaluate(() => window.__cloud);

module.exports = {test, expect: base.expect, BRANDON, expectNoA11yViolations, cloudDocs};
