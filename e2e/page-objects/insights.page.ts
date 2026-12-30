import type { Locator, Page } from '@playwright/test';

export class InsightsPage {
  readonly main: Locator;
  readonly year: Locator;
  readonly summaryHeading: Locator;

  constructor(readonly page: Page) {
    this.main = page.getByRole('main');
    this.year = this.main.getByRole('combobox', { name: 'Year' });
    this.summaryHeading = this.main.getByRole('heading', { level: 2, name: / Totals$/ });
  }

  async goto() {
    await this.page.goto('/insights');
  }

  async selectYear(year: number) {
    await this.year.click();
    await this.page.getByRole('option', { name: String(year), exact: true }).click();
  }

  getTotal(metric: 'pages' | 'books', value: number): Locator {
    return this.main
      .getByRole('group', { name: metric, exact: true })
      .getByText(String(value), { exact: true });
  }
}
