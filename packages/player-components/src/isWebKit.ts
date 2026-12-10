// Whether the page is running on the WebKit engine. The Chrome and Firefox
// builds can end up there too: Orion installs them but renders with WebKit.
// Orion gives extension scripts Chrome's user agent and vendor (the page's
// own console still reports Apple), so neither says which engine this is.
// `GestureEvent` only exists in WebKit.
const isWebKit = (): boolean =>
  typeof window !== 'undefined' && 'GestureEvent' in window;

export default isWebKit;
