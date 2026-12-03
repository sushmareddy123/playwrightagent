import { Page } from '@playwright/test';

export async function generateLocatorCandidates(
  page: Page,
  searchText: string
) {

  const candidates = [];

  const buttons = page.locator('button');

  const count = await buttons.count();

  for (let i = 0; i < count; i++) {

    const button = buttons.nth(i);

    const text = await button.textContent();

    if (text?.toLowerCase().includes(searchText.toLowerCase())) {

      candidates.push({
        type: 'text',
        locator: `button:has-text("${text}")`
      });

      candidates.push({
        type: 'role',
        locator: `getByRole(button, { name: "${text}" })`
      });
    }
  }

  return candidates;
}