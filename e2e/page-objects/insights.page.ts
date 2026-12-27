import type { Locator, Page } from '@playwright/test';

export class InsightsPage {
  readonly main: Locator;
  readonly summaryHeading: Locator;

  constructor(readonly page: Page) {
    this.main = page.getByRole('main');
    this.summaryHeading = this.main.getByRole('heading', { level: 2, name: / Totals$/ });
  }

  async goto() {
    await this.page.goto('/insights');
  }

  getTotal(metric: 'pages' | 'books', value: number): Locator {
    return this.main
      .getByRole('group', { name: metric, exact: true })
      .getByText(String(value), { exact: true });
  }
}
