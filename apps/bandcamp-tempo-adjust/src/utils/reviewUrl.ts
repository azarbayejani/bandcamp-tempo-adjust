// Each build is published to a different store, so "leave a review" has to
// point at the listing the user installed from.
export const CHROME_REVIEW_URL =
  'https://chromewebstore.google.com/detail/iniomjoihcjgakkfaebmcbnhmiobppel/reviews';

// No /firefox/ or /android/ segment: AMO adds the right one for the browser,
// which keeps the link working in Firefox for Android.
export const FIREFOX_REVIEW_URL =
  'https://addons.mozilla.org/addon/bandcamp-tempo-adjust/reviews/';

// Opens the App Store's review sheet for the app, on both iOS and macOS.
export const APP_STORE_REVIEW_URL =
  'https://apps.apple.com/app/id6746218641?action=write-review';

// A function rather than a constant so tests can stub the env after importing.
export function reviewUrl(): string {
  if (import.meta.env.SAFARI) {
    return APP_STORE_REVIEW_URL;
  }
  return import.meta.env.FIREFOX ? FIREFOX_REVIEW_URL : CHROME_REVIEW_URL;
}
