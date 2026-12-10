import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeBrowser } from '@webext-core/fake-browser';

import { BpmProvider, useBpm } from '../BpmContext';
import useAudio from '../AudioStore';
import SupportPrompt from './SupportPrompt';
import { analyzeAudio } from '@/utils/analyzeAudio';
import { hasAllPermissions } from '@/utils/hasAllPermissions';
import { SUPPORT_PROMPT_INTERVAL } from '@/utils/supportPrompt';
import { CHROME_REVIEW_URL } from '@/utils/reviewUrl';
import { DONATE_URL, TIP_JAR_URL } from '@/utils/tipJar';

// The polyfill alias has no default export, so BpmContext's `browser`
// would be undefined without this. The alias resolves fake-browser to
// this same mocked module, so its named export has to be kept too.
vi.mock('webextension-polyfill', async (importOriginal) => {
  const { fakeBrowser } = await importOriginal<
    typeof import('@webext-core/fake-browser')
  >();
  return { fakeBrowser, default: fakeBrowser };
});
vi.mock('@/utils/analyzeAudio', () => ({ analyzeAudio: vi.fn() }));
vi.mock('@/utils/hasAllPermissions', () => ({ hasAllPermissions: vi.fn() }));

const DetectButton = () => {
  const { loadCurrentBpm } = useBpm();
  return <button onClick={loadCurrentBpm}>Detect BPM</button>;
};

const renderPrompt = () =>
  render(
    <BpmProvider
      initialTrackInfoStore={{
        '/track/one': {
          url: '/track/one',
          trackNumber: 1,
          audioPath: '/track/one.mp3',
          loading: false,
          error: false,
        },
      }}
    >
      <DetectButton />
      <SupportPrompt />
    </BpmProvider>
  );

const detect = () =>
  userEvent.click(screen.getByRole('button', { name: 'Detect BPM' }));

const reviewLink = () => screen.queryByRole('link', { name: 'Leave a review' });

describe('SupportPrompt', () => {
  beforeEach(async () => {
    fakeBrowser.reset();
    vi.mocked(analyzeAudio).mockReset().mockResolvedValue(120);
    vi.mocked(hasAllPermissions).mockReset().mockResolvedValue(true);
    act(() => useAudio.getState().setCurrTrackUrl('/track/one'));
    await fakeBrowser.storage.local.set({
      supportPrompt: { detections: SUPPORT_PROMPT_INTERVAL - 2, done: false },
    });
  });

  it('stays hidden until the tenth detection', async () => {
    renderPrompt();

    await detect();
    await waitFor(() => expect(analyzeAudio).toHaveBeenCalledOnce());

    expect(reviewLink()).not.toBeInTheDocument();
  });

  it('asks for a review or a donation on the tenth detection', async () => {
    renderPrompt();
    await detect();
    await detect();

    await waitFor(() =>
      expect(reviewLink()).toHaveAttribute('href', CHROME_REVIEW_URL)
    );
    expect(
      screen.getByText('Enjoying Bandcamp Tempo Adjust?')
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'donate' })).toHaveAttribute(
      'href',
      DONATE_URL
    );
  });

  describe('on Safari', () => {
    beforeEach(() => {
      vi.stubEnv('SAFARI', 'true');
    });

    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it('asks for a tip instead of a donation', async () => {
      renderPrompt();
      await detect();
      await detect();

      expect(
        await screen.findByRole('link', { name: 'leave a tip' })
      ).toHaveAttribute('href', TIP_JAR_URL);
      expect(screen.getByText('Enjoying Tempo Adjust?')).toBeInTheDocument();
      expect(
        screen.queryByRole('link', { name: 'donate' })
      ).not.toBeInTheDocument();
    });
  });

  it('waits for the detection to finish', async () => {
    let finish: (bpm: number) => void = () => {};
    renderPrompt();
    await detect();
    vi.mocked(analyzeAudio).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    await detect();
    await waitFor(() => expect(analyzeAudio).toHaveBeenCalledTimes(2));

    expect(reviewLink()).not.toBeInTheDocument();

    await act(async () => finish(120));

    expect(reviewLink()).toBeInTheDocument();
  });

  it('goes away for good when dismissed', async () => {
    renderPrompt();
    await detect();
    await detect();
    await waitFor(() => expect(reviewLink()).toBeInTheDocument());

    await userEvent.click(
      screen.getByRole('button', { name: "Don't ask again" })
    );

    expect(reviewLink()).not.toBeInTheDocument();
    await waitFor(async () =>
      expect(
        (
          await fakeBrowser.storage.local.get('supportPrompt')
        ).supportPrompt
      ).toMatchObject({ done: true })
    );
  });
});
