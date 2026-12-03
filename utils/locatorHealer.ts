import { Page } from '@playwright/test';
import { generateLocatorCandidates } from './locatorGenerator';

export async function healLocator(
  page: Page,
  failedLocator: string
) {

  const keyword =
    failedLocator
      .replace('#', '')
      .replace('.', '');

  const suggestions =
    await generateLocatorCandidates(
      page,
      keyword
    );

  return suggestions;

}