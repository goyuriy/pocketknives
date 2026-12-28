import { Component, type ReactNode } from 'react';
import { failureFor } from './failure.js';
import { Sheet } from './parts/Sheet.js';

type FailSafeState = { readonly error: unknown; readonly failed: boolean };

/**
 * Catches whatever breaks below it and says so, with a way on. Without it
 * React takes the whole page down and leaves it blank.
 *
 * A class because React offers this to nothing else.
 */
export class FailSafe extends Component<{ readonly children: ReactNode }, FailSafeState> {
  override state: FailSafeState = { error: null, failed: false };

  static getDerivedStateFromError = (error: unknown): FailSafeState => ({ error, failed: true });

  override render() {
    if (!this.state.failed) return this.props.children;
    const { title, advice } = failureFor(this.state.error);
    return (
      <div className="app">
        <Sheet
          title={title}
          foot={
            <button type="button" className="primary" onClick={() => window.location.reload()}>
              Reload
            </button>
          }
        >
          <p>{advice}</p>
        </Sheet>
      </div>
    );
  }
}
