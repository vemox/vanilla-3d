export type V3DErrorCode = "invalid-input" | "length-mismatch" | "queue-overflow" | "no-renderer" | "destroyed";

export class V3DError extends Error {
  readonly code: V3DErrorCode;
  constructor(code: V3DErrorCode, message: string) {
    super(message);
    this.name = "V3DError";
    this.code = code;
  }
}
