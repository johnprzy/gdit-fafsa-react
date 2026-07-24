import { useState, type ReactNode } from 'react';
import type { FafsaApplicationDraft } from '../schemas/fafsa-application.schema';
import { useFafsaAppContext } from '../hooks/use-fafsa-app-context';
import styles from './show-when.module.scss';

export interface ShowWhenProps {
  when: (app: FafsaApplicationDraft) => boolean;
  /**
   * Human-readable name for whatever `children` represents (e.g. "Spouse
   * information"), used only to build the screen-reader announcement when
   * visibility toggles — sighted users see the section appear/disappear;
   * this is what tells a screen reader user the same thing just happened.
   */
  label: string;
  children: ReactNode;
}

/**
 * Renders `children` only while `when(app)` is true, re-evaluated against
 * the live draft on every context change — so e.g. wrapping the spouse
 * fieldset in `<ShowWhen when={(app) => app.maritalStatus === 'married'}>`
 * makes it appear/disappear the instant marital status changes, not just
 * at submit time.
 *
 * Hiding a section does not clear any values already entered under it —
 * it only stops rendering; the underlying context state (and any errors
 * already recorded against it) is untouched, so re-showing it later
 * restores exactly what was there. This is safe because the cross-section
 * rules that gate those fields' required-ness (see
 * `fafsa-application.schema.ts`) already ignore a hidden field's stored
 * value once its own gating condition no longer holds — a stale
 * `spouse.firstName` sitting in state after switching back to "single"
 * produces no error, because `crossSectionRules` only looks at spouse
 * fields when `maritalStatus === 'married'` in the first place.
 *
 * A sighted user sees `children` appear/disappear, but nothing tells a
 * screen reader user the same thing happened unless it's announced
 * separately — the appearing/disappearing content itself can't announce
 * its own arrival, since a live region has to already exist in the DOM
 * *before* it changes for most assistive tech to pick the change up; one
 * that's created and populated in the same paint (which is exactly what
 * conditionally rendering `children` would do here) is unreliable. So a
 * small, visually-hidden `role="status"` region is rendered unconditionally
 * — it never unmounts — and only its text changes, to "{label} shown" /
 * "{label} hidden", whenever `when(app)`'s result flips.
 */
export const ShowWhen: React.FunctionComponent<ShowWhenProps> = ({
  when,
  label,
  children,
}) => {
  const { app } = useFafsaAppContext('ShowWhen');
  const visible = when(app);

  // React's documented "adjusting state when a prop changes" pattern:
  // comparing against a piece of *state* mirroring the previous render's
  // result, and calling setState conditionally, directly in the render
  // body (not in an effect). React bails out and re-renders immediately
  // with the update before committing anything to the DOM, so this is one
  // extra render pass, not an extra paint — and refs are deliberately not
  // used for this: reading/writing `ref.current` during render is exactly
  // what `eslint-plugin-react-hooks`'s `react-hooks/refs` rule (correctly)
  // rejects, since a ref mutation during render isn't guaranteed to be
  // reflected in that same render's output the way state is.
  const [previousVisible, setPreviousVisible] = useState(visible);
  const [announcement, setAnnouncement] = useState('');
  if (previousVisible !== visible) {
    setAnnouncement(`${label} ${visible ? 'shown' : 'hidden'}`);
    setPreviousVisible(visible);
  }

  return (
    <>
      <div role="status" aria-live="polite" className={styles.visuallyHidden}>
        {announcement}
      </div>
      {visible ? children : null}
    </>
  );
};
