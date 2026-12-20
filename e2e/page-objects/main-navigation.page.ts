import type { Locator, Page } from '@playwright/test';

export class MainNavigation {
  readonly homeLink: Locator;
  readonly libraryLink: Locator;
  readonly insightsLink: Locator;

  constructor(page: Page) {
    const navigation = page.getByRole('navigation', { name: 'Main', exact: true });
    this.homeLink = navigation.getByRole('link', { name: 'Home', exact: true });
    this.libraryLink = navigation.getByRole('link', { name: 'Library', exact: true });
    this.insightsLink = navigation.getByRole('link', { name: 'Insights', exact: true });
  }
}
