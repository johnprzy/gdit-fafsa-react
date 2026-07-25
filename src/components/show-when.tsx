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
 * Renders `children` only while `when(app)` is true, re-evaluated on every
 * context change (e.g. spouse fields appear/disappear the instant marital
 * status changes, not just at submit time). Hiding a section only stops
 * rendering it — stored values and errors are untouched, so re-showing it
 * restores exactly what was there; safe because the cross-section rules
 * already ignore a hidden field's value once its gating condition no
 * longer holds. A visually-hidden `role="status"` region is rendered
 * unconditionally (never unmounts) with text set to "{label} shown"/
 * "hidden" whenever `when(app)` flips, since a live region has to already
 * exist in the DOM *before* it changes for most AT to announce it — one
 * created and populated in the same paint (i.e. `children` itself) isn't
 * reliably announced.
 */
export const ShowWhen: React.FunctionComponent<ShowWhenProps> = ({
  when,
  label,
  children,
}) => {
  const { app } = useFafsaAppContext('ShowWhen');
  const visible = when(app);

  // React's "adjusting state when a prop changes" pattern: compare against
  // state mirroring the previous render and call setState conditionally
  // during render (not in an effect) — React bails out and re-renders
  // before committing, so this costs an extra render pass, not an extra
  // paint. A ref won't do here: react-hooks/refs correctly rejects
  // mutating one during render, since it isn't guaranteed to be reflected
  // in that render's own output.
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
