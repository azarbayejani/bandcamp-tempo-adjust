import browser from 'webextension-polyfill';

// The tempo panel asks for a review or a donation on every Nth "Detect BPM"
// click, until the user follows one of the links or dismisses the prompt. A
// prompt that is ignored just goes away with the page and comes back N
// detections later.
export const SUPPORT_PROMPT_INTERVAL = 10;

// Lives in storage.local next to the saved BPMs, which are keyed by track URL
// (always starting with "/"), so the names can't collide.
const STORAGE_KEY = 'supportPrompt';

type SupportPromptState = {
  detections: number;
  done: boolean;
};

async function readState(): Promise<SupportPromptState> {
  const stored = (await browser.storage.local.get(STORAGE_KEY)) as {
    [STORAGE_KEY]?: Partial<SupportPromptState>;
  };
  return { detections: 0, done: false, ...stored[STORAGE_KEY] };
}

// Counts a "Detect BPM" click and resolves to whether this is one to ask for
// support on.
export async function recordBpmDetection(): Promise<boolean> {
  const state = await readState();
  if (state.done) {
    return false;
  }
  const detections = state.detections + 1;
  await browser.storage.local.set({ [STORAGE_KEY]: { ...state, detections } });
  return detections % SUPPORT_PROMPT_INTERVAL === 0;
}

export async function stopSupportPrompts(): Promise<void> {
  const state = await readState();
  await browser.storage.local.set({ [STORAGE_KEY]: { ...state, done: true } });
}
