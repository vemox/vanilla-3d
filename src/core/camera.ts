export interface CameraState {
  /** Degrees. */
  azimuth: number;
  elevation: number;
  distance: number;
}

const KEYS = ["azimuth", "elevation", "distance"] as const;
const LIMITS = { elevation: [-89, 89], distance: [1.5, 40] } as const;

/**
 * Orbit camera moved by critically damped springs. The closed-form step gives the
 * same path at any refresh rate, and a new target keeps the current velocity.
 */
export class OrbitCamera {
  readonly state: CameraState;
  readonly target: CameraState;
  private velocity: CameraState = { azimuth: 0, elevation: 0, distance: 0 };
  /** Spring frequency in radians per second. */
  private omega = 18;

  constructor(start: CameraState) {
    this.state = { ...start };
    this.target = { ...start };
  }

  set(next: Partial<CameraState>, immediate = false, ms?: number): void {
    for (const key of KEYS) {
      let value = next[key];
      if (value === undefined || !Number.isFinite(value)) continue;
      if (key !== "azimuth") value = Math.min(LIMITS[key][1], Math.max(LIMITS[key][0], value));
      this.target[key] = value;
      if (immediate) {
        this.state[key] = value;
        this.velocity[key] = 0;
      }
    }
    // A critically damped spring is within 1% of its target after about 6.6 / omega seconds.
    this.omega = ms ? 6600 / Math.max(1, ms) : 18;
  }

  get moving(): boolean {
    return KEYS.some((k) => this.state[k] !== this.target[k]);
  }

  /** Advance by `dt` seconds. Returns true while there is more to come. */
  step(dt: number): boolean {
    const w = this.omega;
    const decay = Math.exp(-w * dt);
    for (const key of KEYS) {
      const offset = this.state[key] - this.target[key];
      const c = this.velocity[key] + w * offset;
      const next = (offset + c * dt) * decay;
      this.velocity[key] = (this.velocity[key] - w * c * dt) * decay;
      if (Math.abs(next) < 1e-3 && Math.abs(this.velocity[key]) < 1e-2) {
        this.state[key] = this.target[key];
        this.velocity[key] = 0;
      } else this.state[key] = this.target[key] + next;
    }
    return this.moving;
  }
}
