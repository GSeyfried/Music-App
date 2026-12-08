// Keeps one broken page from taking down the app: a render error inside shows a
// restart card for that page only. Used around every game and practice page
// (“no failure causes the whole game to crash”).

import { Component, type ReactNode } from "react";
import { Button } from "./ui/controls";

interface Props {
  /** What the user was doing, e.g. "Beat Lab". */
  label: string;
  /** Changing this remounts the children (e.g. the page id). */
  resetKey?: string;
  children: ReactNode;
}

export class ErrorBoundary extends Component<Props, { error: Error | null; resetKey?: string }> {
  state: { error: Error | null; resetKey?: string } = { error: null, resetKey: this.props.resetKey };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  static getDerivedStateFromProps(props: Props, state: { error: Error | null; resetKey?: string }) {
    return props.resetKey !== state.resetKey ? { error: null, resetKey: props.resetKey } : null;
  }

  componentDidCatch(error: Error) {
    // Not swallowed: still visible in the developer console and test output.
    console.error(`[${this.props.label}]`, error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <section className="card error-boundary" role="alert" aria-label={`${this.props.label} stopped`}>
        <h3>{this.props.label} hit a problem</h3>
        <p className="hint">Nothing else was affected. Your settings and saved work are safe.</p>
        <Button variant="solid" icon="restart" onPress={() => this.setState({ error: null })}>
          Restart {this.props.label}
        </Button>
      </section>
    );
  }
}
