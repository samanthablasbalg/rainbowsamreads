import type { Locator, Page } from '@playwright/test';

export class LibraryNavigation {
  readonly finishedLink: Locator;

  constructor(page: Page) {
    const navigation = page.getByRole('navigation', { name: 'Library', exact: true });
    this.finishedLink = navigation.getByRole('link', { name: 'Finished', exact: true });
  }
}
