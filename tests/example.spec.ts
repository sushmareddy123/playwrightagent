import { test, expect } from '@playwright/test';
import { analyzeFailure } from '../utils/analyzeFailure.js';
import { healLocator, toLocator } from '../utils/healLocator.js';

async function clickWithSelfHealing(page, selector, candidates) {
    try {
        await page.locator(selector).click({ timeout: 5000, noWaitAfter: true });
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        const locatorCount = await page.locator(selector).count();
        const analysis = analyzeFailure({
            locator: selector,
            error: errorMessage,
            locatorCount
        });

        console.log('Locator failure analysis:', analysis);

        const healed = await healLocator(page, candidates);
        expect(healed.healed, healed.reason).toBe(true);
        await toLocator(page, healed.candidate).click();
    }
}

test('navigate About Us and click the left-side house icon', async ({ page }) => {
    await page.goto('https://registration.telangana.gov.in/index.htm', {
        waitUntil: 'domcontentloaded'
    });

    await clickWithSelfHealing(page, 'a[href="/aboutus.htm"]', [
        {
            type: 'role',
            value: { role: 'link', name: 'About Us' }
        },
        {
            type: 'text',
            value: 'About Us'
        }
    ]);
    await expect(page).toHaveURL(/\/aboutus\.htm$/);

    await clickWithSelfHealing(page, 'a:has(img[alt="houseicon"])', [
        {
            type: 'css',
            value: 'a[href="/propertyRegistration.htm"]'
        },
        {
            type: 'role',
            value: { role: 'link', name: 'houseicon' }
        }
    ]);
    await expect(page).toHaveURL(/\/propertyRegistration\.htm$/);
});
