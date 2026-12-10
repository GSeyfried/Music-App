// The one external-store base for the app's hand-rolled stores (engine,
// nav, project, practice, score, arrangement): an immutable snapshot plus
// subscribe/getSnapshot for useSyncExternalStore. Each store keeps its own
// actions and engine wiring; this only owns the snapshot and its listeners.

export class SnapshotStore<S extends object> {
  private listeners = new Set<() => void>();

  constructor(protected snapshot: S) {}

  getSnapshot = (): S => this.snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Shallow-merge a change into the snapshot and notify. */
  protected set(patch: Partial<S>): void {
    this.publish({ ...this.snapshot, ...patch });
  }

  /** Swap in a new snapshot and notify. */
  protected publish(next: S): void {
    this.snapshot = next;
    for (const listener of [...this.listeners]) listener();
  }

  /** Drop every listener (store disposal). */
  protected clearListeners(): void {
    this.listeners.clear();
  }
}
