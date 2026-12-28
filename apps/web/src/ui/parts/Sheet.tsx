import { useEffect, useRef, type ReactNode } from 'react';

/** A board of choices laid over the yard, with a way back. Takes the keyboard when it opens; Escape is the way back too. */
export const Sheet = ({ title, onBack, back = 'Back', children, foot }: { title: string; onBack?: () => void; back?: string; children: ReactNode; foot?: ReactNode }) => {
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => sheet.current?.focus({ preventScroll: true }), []);
  return (
    <div className="sheet-space">
      <div
        ref={sheet}
        className="sheet"
        role="dialog"
        aria-label={title}
        tabIndex={-1}
        onKeyDown={(event) => event.key === 'Escape' && onBack?.()}
      >
        <header className="sheet-head">
          <h2>{title}</h2>
          {onBack && (
            <button type="button" className="quiet" onClick={onBack}>
              {back}
            </button>
          )}
        </header>
        <div className="sheet-body">{children}</div>
        {foot && <footer className="sheet-foot">{foot}</footer>}
      </div>
    </div>
  );
};
