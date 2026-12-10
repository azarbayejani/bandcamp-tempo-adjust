import { extensionName } from '@/utils/extensionName';
import { reviewUrl } from '@/utils/reviewUrl';
import { DONATE_URL, TIP_JAR_URL } from '@/utils/tipJar';

import { useBpm } from '../BpmContext';
import { useCurrentTrackInfo } from './useCurrentTrackInfo';

import * as styles from './TralbumPage.module.scss';

// A one-line ask for a review or a donation under the tempo controls, shown
// on every Nth "Detect BPM" (see utils/supportPrompt.ts) once that detection
// has produced a BPM, so it never sits next to a spinner or an error.
export default function SupportPrompt() {
  const { supportPromptDue, dismissSupportPrompt } = useBpm();
  const { trackInfo } = useCurrentTrackInfo();

  if (!supportPromptDue || !trackInfo?.bpm || trackInfo.loading) {
    return null;
  }

  // Following either link counts as answered, like dismissing. Deferred
  // because the browser won't follow a link that React has already removed
  // from the page by the time the click finishes dispatching.
  const dismissAfterClick = () => setTimeout(dismissSupportPrompt);

  return (
    <div className={styles.supportPrompt}>
      <span>
        <span className={styles.supportPromptText}>
          Enjoying {extensionName()}?
        </span>{' '}
        <a
          href={reviewUrl()}
          target="_blank"
          rel="noreferrer"
          onClick={dismissAfterClick}
        >
          Leave a review
        </a>
        <span className={styles.supportPromptText}> or </span>
        {import.meta.env.SAFARI ? (
          // The tip jar is the app's own URL scheme, which Safari hands to
          // the app from this tab; a new tab would be left behind empty.
          <a href={TIP_JAR_URL} onClick={dismissAfterClick}>
            leave a tip
          </a>
        ) : (
          <a
            href={DONATE_URL}
            target="_blank"
            rel="noreferrer"
            onClick={dismissAfterClick}
          >
            donate
          </a>
        )}
      </span>
      <button
        type="button"
        className={styles.supportPromptDismiss}
        aria-label="Don't ask again"
        title="Don't ask again"
        onClick={dismissSupportPrompt}
      >
        ×
      </button>
    </div>
  );
}
