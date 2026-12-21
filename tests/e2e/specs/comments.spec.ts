import { expect, test, type FakeHn, type FakeItem, type Page } from '../fixtures.js';
import { AppPage, PAGE_SIZE, THEME_KEY } from '../app-page.js';

const PHONE = { width: 390, height: 844 };
const DISCUSSION_HOST = 'news.ycombinator.com';
const COMMENT_LIMIT = 3;
const MANY_KIDS = 3;
const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 1100, height: 800 },
];
const THEMES = ['light', 'dark'];

interface Picks {
  main: FakeItem;
  failing: FakeItem;
  firstPage: FakeItem[];
}

async function pick(fakeHn: FakeHn): Promise<Picks> {
  const firstPage = (await fakeHn.stories()).slice(0, PAGE_SIZE);
  const withComments = firstPage.filter((story) => (story.descendants ?? 0) > 0);
  const failing = withComments[withComments.length - 1];
  const main = withComments.find(
    (story) => (story.kids?.length ?? 0) > MANY_KIDS && story.id !== failing.id,
  );
  if (main === undefined) {
    throw new Error('The first page of the fake set has no story with more than three comments.');
  }
  return { main, failing, firstPage };
}

async function openList(app: AppPage): Promise<void> {
  await app.open();
  await expect(app.rows).toHaveCount(PAGE_SIZE);
}

function rowOf(app: AppPage, story: FakeItem) {
  return app.rows.filter({ has: app.page.locator('a.title', { hasText: story.title }) });
}

function arrowOf(app: AppPage, story: FakeItem) {
  return rowOf(app, story).locator('button.expand');
}

function detailsOf(page: Page) {
  return page.locator('tr.details.open');
}

async function expectedComments(fakeHn: FakeHn, story: FakeItem): Promise<FakeItem[]> {
  const kids = (story.kids ?? []).slice(0, COMMENT_LIMIT);
  const items = await Promise.all(kids.map((id) => fakeHn.item(id)));
  return items.filter((item) => item.deleted !== true && item.dead !== true);
}

function plainText(html: string | undefined): string {
  return (html ?? '').replace(/<\/?p>/g, '');
}

test('Only a story with comments has an arrow @e2e', async ({ page, fakeHn }) => {
  const { firstPage } = await pick(fakeHn);
  const app = new AppPage(page);
  await openList(app);

  for (const story of firstPage) {
    let expected = 0;
    if ((story.descendants ?? 0) > 0) {
      expected = 1;
    }
    await expect(arrowOf(app, story), story.title).toHaveCount(expected);
  }
  await expect(app.rows.locator('button.expand').first()).toHaveAttribute('aria-expanded', 'false');
  await expect(app.rows.locator('button.expand').first()).toHaveAccessibleName('Show comments');
  await expect(detailsOf(page)).toHaveCount(0);
});

test('A story without comments has a disabled arrow @e2e', async ({ page, fakeHn }) => {
  const stories = await fakeHn.stories();
  const index = stories.findIndex(
    (story) => (story.descendants ?? 0) === 0 && story.type !== 'poll',
  );
  if (index < 0) {
    throw new Error('The fake set has no story without comments.');
  }
  const silent = stories[index];
  expect(silent.kids).toBeUndefined();
  const app = new AppPage(page);
  await app.open(`/?page=${Math.floor(index / PAGE_SIZE) + 1}`);

  await expect(rowOf(app, silent).locator('a.comments')).toHaveText('0');
  await expect(rowOf(app, silent).locator('button.expand')).toBeDisabled();
});

test('The arrow shows the first three comments @e2e', async ({ page, fakeHn }) => {
  const { main } = await pick(fakeHn);
  const expected = await expectedComments(fakeHn, main);
  expect((main.kids ?? []).length).toBeGreaterThan(COMMENT_LIMIT);
  expect(expected.length).toBeGreaterThan(0);
  const app = new AppPage(page);
  await openList(app);

  const arrow = arrowOf(app, main);
  await arrow.click();

  await expect(arrow).toHaveAttribute('aria-expanded', 'true');
  await expect(arrow).toHaveAccessibleName('Hide comments');
  const details = detailsOf(page);
  await expect(details).toHaveCount(1);
  await expect(details).toHaveAttribute('id', (await arrow.getAttribute('aria-controls')) ?? '');
  const items = details.locator('.item');
  await expect(items).toHaveCount(expected.length);
  for (const [index, comment] of expected.entries()) {
    await expect(items.nth(index).locator('.byline')).toContainText(comment.by ?? '');
    await expect(items.nth(index).locator('.text')).toHaveText(plainText(comment.text));
  }
  await arrow.click();
  await expect(arrow).toHaveAttribute('aria-expanded', 'false');
  await expect(details).toHaveCount(0);
});

async function sampleHeights(page: Page, id: string, clickFirst: boolean): Promise<number[]> {
  return page.evaluate(
    async ([detailsId, shouldClick]) => {
      const button = document.querySelector<HTMLButtonElement>(
        `button[aria-controls="${detailsId}"]`,
      )!;
      if (shouldClick) {
        button.click();
      }
      const heights: number[] = [];
      const end = performance.now() + 900;
      while (performance.now() < end) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        const reveal = document.querySelector(`#${detailsId} .reveal`);
        if (reveal !== null) {
          heights.push(reveal.getBoundingClientRect().height);
        }
      }
      return heights;
    },
    [id, clickFirst] as const,
  );
}

test('A reduced motion reader gets a fade without a size change @e2e', async ({ page, fakeHn }) => {
  const { main } = await pick(fakeHn);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const app = new AppPage(page);
  await openList(app);
  const id = (await arrowOf(app, main).getAttribute('aria-controls')) ?? '';
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/v1/stories/*/comments', async (route) => {
    await held;
    await route.continue();
  });

  const heights = await sampleHeights(page, id, true);
  release();

  const full = heights[heights.length - 1];
  expect(heights.every((height) => height === full)).toBe(true);
});

test('The discussion link opens the story page @e2e', async ({ page, fakeHn }) => {
  const { main } = await pick(fakeHn);
  const hnPage = `https://${DISCUSSION_HOST}/item?id=${main.id}`;
  await page.context().route(hnPage, (route) => route.fulfill({ body: 'discussion' }));
  const app = new AppPage(page);
  await openList(app);
  await arrowOf(app, main).click();

  const link = detailsOf(page).getByRole('link', { name: 'Read full discussion' });
  await expect(link).toHaveAttribute('href', hnPage);
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(rowOf(app, main).locator('a.comments')).toHaveAttribute('href', hnPage);
  const popup = page.waitForEvent('popup');
  await link.click();
  expect((await popup).url()).toBe(hnPage);
});

test('A failing comments call shows an error and Retry loads the comments @e2e', async ({
  page,
  fakeHn,
}) => {
  const { failing } = await pick(fakeHn);
  const expected = await expectedComments(fakeHn, failing);
  await fakeHn.failItems([failing.id]);
  const app = new AppPage(page);
  await openList(app);
  await arrowOf(app, failing).click();

  const details = detailsOf(page);
  await expect(details.getByText('Could not load the comments.')).toBeVisible();
  await expect(details.locator('.item')).toHaveCount(0);
  await expect(details.getByRole('link', { name: 'Read full discussion' })).toBeVisible();

  await fakeHn.failItems([]);
  await details.getByRole('button', { name: 'Retry' }).click();

  await expect(details.locator('.item')).toHaveCount(expected.length);
  await expect(details.getByText('Could not load the comments.')).toHaveCount(0);
});

test('Enter on the arrow opens and closes the comments @e2e', async ({ page, fakeHn }) => {
  const { main } = await pick(fakeHn);
  const app = new AppPage(page);
  await openList(app);

  const arrow = arrowOf(app, main);
  await arrow.focus();
  await page.keyboard.press('Enter');
  await expect(arrow).toHaveAttribute('aria-expanded', 'true');
  await expect(detailsOf(page).locator('.item').first()).toBeVisible();
  await expect(arrow).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(arrow).toHaveAttribute('aria-expanded', 'false');
  await expect(detailsOf(page)).toHaveCount(0);
  await expect(arrow).toBeFocused();
});

for (const viewport of VIEWPORTS) {
  for (const theme of THEMES) {
    const name = `Accessibility: an expanded row at ${viewport.width}x${viewport.height} in the ${theme} theme @e2e`;
    test(name, async ({ page, fakeHn }) => {
      const { main } = await pick(fakeHn);
      await page.setViewportSize(viewport);
      await page.addInitScript(
        ([key, value]) => localStorage.setItem(key, value),
        [THEME_KEY, theme],
      );
      const app = new AppPage(page);
      await openList(app);
      await arrowOf(app, main).click();
      await expect(detailsOf(page).locator('.item').first()).toBeVisible();

      await app.expectNoAxeViolations();
    });
  }
}

test('A phone reaches the arrow @e2e', async ({ page, fakeHn }) => {
  const { main } = await pick(fakeHn);
  await page.setViewportSize(PHONE);
  const app = new AppPage(page);
  await openList(app);

  const arrow = arrowOf(app, main);
  await expect(arrow).toBeVisible();
  await expect(arrow).toBeInViewport({ ratio: 1 });
  await arrow.click();
  await expect(arrow).toHaveAttribute('aria-expanded', 'true');
  await expect(detailsOf(page).locator('.item').first()).toBeVisible();
  await expect(detailsOf(page)).toBeInViewport();
});
