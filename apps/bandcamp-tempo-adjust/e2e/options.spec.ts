import { test, expect } from './fixtures';
import { openOptions } from './pages/options';

test('has correct title and buttons', async ({ page, extensionId }) => {
  const { getDonateButton, getReviewButton, getReportABugLink } =
    await openOptions(page, extensionId);
  await expect(page).toHaveTitle('Bandcamp Tempo Adjust');

  await expect(getDonateButton()).toBeInViewport();
  await expect(getReviewButton()).toBeInViewport();
  await expect(getReportABugLink()).toBeInViewport();
});
