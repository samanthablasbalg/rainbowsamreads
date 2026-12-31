import type { ApiClient } from '../../api/api-client';
import { E2E_CATALOG } from '../../catalog/e2e-catalog';
import { test, expect } from '../../fixtures/api-client';
import { CardMenuPage } from '../../page-objects/card-menu.page';
import { ConfirmSheetPage } from '../../page-objects/confirm-sheet.page';
import { CurrentlyReadingPage } from '../../page-objects/currently-reading.page';
import { EntryEditSheetPage } from '../../page-objects/entry-edit-sheet.page';
import { FinishReadSheetPage } from '../../page-objects/finish-read-sheet.page';
import { FinishedBooksPage } from '../../page-objects/finished-books.page';
import { InsightsPage } from '../../page-objects/insights.page';
import { LibraryNavigation } from '../../page-objects/library-navigation.page';
import { MainNavigation } from '../../page-objects/main-navigation.page';
import { ProgressLogSheetPage } from '../../page-objects/progress-log-sheet.page';
import { ReadHistoryPage } from '../../page-objects/read-history.page';
import { SearchPanelPage } from '../../page-objects/search-panel.page';
import { StartReadingSheetPage } from '../../page-objects/start-reading-sheet.page';

const { piranesi } = E2E_CATALOG;

async function startPiranesi(apiClient: ApiClient) {
  const read = await apiClient.markAsReading(piranesi.id);
  await apiClient.patchEngagementDates(read, { started_on: '2024-12-01' });
  return read;
}

test.beforeEach(async ({ page }) => {
  await test.step('Freeze time so the cached total cannot expire during navigation', async () => {
    await page.clock.setFixedTime(new Date('2024-12-15T12:00:00Z'));
  });
});

test('Returning to Insights after logging progress on Home shows the updated page total', async ({
  page,
  apiClient,
}) => {
  const navigation = new MainNavigation(page);
  const insights = new InsightsPage(page);
  const home = new CurrentlyReadingPage(page);
  const sheet = new ProgressLogSheetPage(page);

  await test.step('Start Piranesi and open Insights before logging any pages', async () => {
    await startPiranesi(apiClient);
    await insights.goto();
    await expect(insights.getTotal('pages', 0)).toBeVisible();
  });

  await test.step('Go to Home and log 42 pages', async () => {
    await navigation.homeLink.click();
    await home.openLogSheet(piranesi.title);
    await sheet.enterPosition('42');
    await sheet.save(piranesi.title);
    await expect(sheet.sheet).toHaveCount(0);
  });

  await test.step('Return to Insights through the navigation', async () => {
    await navigation.insightsLink.click();
  });

  await test.step('Check that the annual total includes the new log', async () => {
    await expect(insights.summaryHeading).toHaveText('2024 Totals');
    await expect(insights.getTotal('pages', 42)).toBeVisible();
  });
});

test('Finishing a partially read book adds the remaining pages and one book to Insights', async ({
  page,
  apiClient,
}) => {
  const insights = new InsightsPage(page);
  const navigation = new MainNavigation(page);
  const home = new CurrentlyReadingPage(page);
  const menu = new CardMenuPage(page);
  const sheet = new FinishReadSheetPage(page);

  await test.step('Open Insights with 72 pages read and no finished books', async () => {
    const read = await startPiranesi(apiClient);
    await apiClient.logProgress(read, 72, '2024-12-14');
    await insights.goto();
    await expect(insights.getTotal('pages', 72)).toBeVisible();
    await expect(insights.getTotal('books', 0)).toBeVisible();
  });

  await test.step('Finish Piranesi from Home and return to Insights', async () => {
    await navigation.homeLink.click();
    await home.openCardMenu(piranesi.title);
    await menu.getMarkFinishedItem(piranesi.title).click();
    await sheet.getConfirmButton(piranesi.title).click();
    await expect(sheet.sheet).toHaveCount(0);
    await navigation.insightsLink.click();
  });

  await test.step('Check the full 272 pages and the finished book are counted', async () => {
    await expect(insights.getTotal('pages', 272)).toBeVisible();
    await expect(insights.getTotal('books', 1)).toBeVisible();
  });
});

test('Correcting a progress log replaces its contribution to the Insights page total', async ({
  page,
  apiClient,
}) => {
  const insights = new InsightsPage(page);
  const navigation = new MainNavigation(page);
  const home = new CurrentlyReadingPage(page);
  const menu = new CardMenuPage(page);
  const history = new ReadHistoryPage(page);
  const sheet = new EntryEditSheetPage(page);

  await test.step('Open Insights with a 50-page log', async () => {
    const read = await startPiranesi(apiClient);
    await apiClient.logProgress(read, 50, '2024-12-14');
    await insights.goto();
    await expect(insights.getTotal('pages', 50)).toBeVisible();
  });

  await test.step('Correct the end page in read history and return to Insights', async () => {
    await navigation.homeLink.click();
    await home.openCardMenu(piranesi.title);
    await menu.getViewHistoryItem(piranesi.title).click();
    await history.openEntry('Sat, Dec 14, 2024');
    await sheet.setEndPage(35);
    await sheet.save();
    await expect(sheet.sheet).toHaveCount(0);
    await navigation.insightsLink.click();
  });

  await test.step('Check the total has fallen to 35 pages', async () => {
    await expect(insights.getTotal('pages', 35)).toBeVisible();
  });
});

test('Deleting an in-progress read from Home removes its logged pages from Insights', async ({
  page,
  apiClient,
}) => {
  const insights = new InsightsPage(page);
  const navigation = new MainNavigation(page);
  const home = new CurrentlyReadingPage(page);
  const menu = new CardMenuPage(page);
  const confirm = new ConfirmSheetPage(page);

  await test.step('Open Insights with 42 pages logged for Piranesi', async () => {
    const read = await startPiranesi(apiClient);
    await apiClient.logProgress(read, 42, '2024-12-14');
    await insights.goto();
    await expect(insights.getTotal('pages', 42)).toBeVisible();
  });

  await test.step('Delete Piranesi from Home and return to Insights', async () => {
    await navigation.homeLink.click();
    await home.openCardMenu(piranesi.title);
    await menu.getDeleteItem(piranesi.title).click();
    await confirm.getConfirmButton('Delete').click();
    await expect(confirm.sheet).toHaveCount(0);
    await expect(home.getBookCard(piranesi.title)).toHaveCount(0);
    await navigation.insightsLink.click();
  });

  await test.step('Check the annual page total has returned to zero', async () => {
    await expect(insights.summaryHeading).toHaveText('2024 Totals');
    await expect(insights.getTotal('pages', 0)).toBeVisible();
  });
});

test('Deleting a finished read removes its pages and book from Insights', async ({
  page,
  apiClient,
}) => {
  const insights = new InsightsPage(page);
  const navigation = new MainNavigation(page);
  const library = new LibraryNavigation(page);
  const finished = new FinishedBooksPage(page);
  const confirm = new ConfirmSheetPage(page);

  await test.step('Open Insights with Piranesi finished', async () => {
    const read = await startPiranesi(apiClient);
    await apiClient.markAsFinished(read, '2024-12-14');
    await insights.goto();
    await expect(insights.getTotal('pages', 272)).toBeVisible();
    await expect(insights.getTotal('books', 1)).toBeVisible();
  });

  await test.step('Delete Piranesi from the Finished shelf and return to Insights', async () => {
    await navigation.libraryLink.click();
    await library.finishedLink.click();
    await finished.deleteEngagement(piranesi.title);
    await expect(confirm.sheet).toHaveCount(0);
    await expect(finished.getEntry(piranesi.title)).toHaveCount(0);
    await navigation.insightsLink.click();
  });

  await test.step('Check both totals have returned to zero', async () => {
    await expect(insights.getTotal('pages', 0)).toBeVisible();
    await expect(insights.getTotal('books', 0)).toBeVisible();
  });
});

test('Adding a finished book from global search updates Insights while it stays open', async ({
  page,
}) => {
  const insights = new InsightsPage(page);
  const search = new SearchPanelPage(page);
  const sheet = new StartReadingSheetPage(page);
  const { title } = E2E_CATALOG.cartographersQuietRoom;

  await test.step('Open Insights with no pages or finished books', async () => {
    await insights.goto();
    await expect(insights.getTotal('pages', 0)).toBeVisible();
    await expect(insights.getTotal('books', 0)).toBeVisible();
  });

  await test.step('Add a book through global search with a finish date this year', async () => {
    await search.searchFor(title);
    await search.addBook(title);
    await sheet.chooseStatus(title, 'Finished');
    await sheet.addAs(title, 'Print', 'Finished', { endedOn: '2024-12-14' });
    await expect(sheet.sheet).toHaveCount(0);
    await insights.summaryHeading.hover();
  });

  await test.step('Check the book count increases without adding any pages', async () => {
    await expect(insights.summaryHeading).toHaveText('2024 Totals');
    await expect(insights.getTotal('books', 1)).toBeVisible();
    await expect(insights.getTotal('pages', 0)).toBeVisible();
  });
});

test('Adding a past finish while Insights is open makes its year and book total available', async ({
  page,
}) => {
  const insights = new InsightsPage(page);
  const search = new SearchPanelPage(page);
  const sheet = new StartReadingSheetPage(page);
  const { title } = E2E_CATALOG.cartographersQuietRoom;

  await test.step('Open Insights in the current year with no history', async () => {
    await insights.goto();
    await expect(insights.year).toHaveText('2024');
    await expect(insights.getTotal('books', 0)).toBeVisible();
  });

  await test.step('Add a book finished two years ago through global search', async () => {
    await search.searchFor(title);
    await search.addBook(title);
    await sheet.chooseStatus(title, 'Finished');
    await sheet.addAs(title, 'Print', 'Finished', { endedOn: '2022-12-14' });
    await expect(sheet.sheet).toHaveCount(0);
  });

  await test.step('Select the newly available finish year', async () => {
    await insights.selectYear(2022);
  });

  await test.step('Check the book is counted in its finish year', async () => {
    await expect(insights.summaryHeading).toHaveText('2022 Totals');
    await expect(insights.getTotal('books', 1)).toBeVisible();
  });
});
