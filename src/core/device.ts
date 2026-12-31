/**
 * Backing store size in device pixels. The reported device box is exact, but some
 * environments (device emulation among them) report CSS pixels there, so a value
 * that cannot belong to this CSS size and ratio is ignored.
 */
export function deviceSize(css: number, device: number | undefined, dpr: number): number {
  const expected = css * dpr;
  return device !== undefined && Math.abs(device - expected) <= 2 ? device : Math.round(expected);
}
