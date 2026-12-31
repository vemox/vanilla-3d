export class Emitter<E> {
  private map = new Map<keyof E, Set<(payload: never) => void>>();

  on<K extends keyof E>(event: K, fn: (payload: E[K]) => void): () => void {
    let set = this.map.get(event);
    if (!set) this.map.set(event, (set = new Set()));
    set.add(fn as (payload: never) => void);
    return () => {
      set.delete(fn as (payload: never) => void);
    };
  }

  /** A listener that throws does not stop the others or the frame. */
  emit<K extends keyof E>(event: K, payload: E[K]): void {
    for (const fn of this.map.get(event) ?? []) {
      try {
        (fn as (p: E[K]) => void)(payload);
      } catch (error) {
        console.error("[vanilla-3d] listener", error);
      }
    }
  }

  clear(): void {
    this.map.clear();
  }
}
