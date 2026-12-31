/** Step of 1, 2, 2.5 or 5 times a power of ten that gives about `count` intervals. */
export function niceStep(span: number, count: number): number {
  const raw = span / Math.max(1, count);
  const power = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / power;
  return (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10) * power;
}

export function niceDomain(min: number, max: number, count = 5): [number, number] {
  if (!(max > min)) {
    const pad = Math.abs(min) * 0.5 || 1;
    min -= pad;
    max += pad;
  }
  const step = niceStep(max - min, count);
  return [Math.floor(min / step) * step, Math.ceil(max / step) * step];
}

export function ticks(min: number, max: number, count = 5): number[] {
  const step = niceStep(max - min, count);
  const out: number[] = [];
  const end = max / step + 1e-9;
  for (let i = Math.ceil(min / step - 1e-9); i <= end; i++) out.push(Number((i * step).toPrecision(12)));
  return out;
}

/**
 * Axis domain that grows at once and shrinks with hysteresis, so axes do not jitter:
 * it is only recomputed smaller when the data fills less than 60% of it.
 */
export function updateDomain(current: [number, number] | null, min: number, max: number): [number, number] {
  if (current && min >= current[0] && max <= current[1] && max - min >= (current[1] - current[0]) * 0.6) return current;
  return niceDomain(min, max);
}

export function tickFormatter(step: number, locale?: string): (value: number) => string {
  const digits = Math.min(12, Math.max(0, -Math.floor(Math.log10(step) + 1e-9) + (/^2\.5/.test(String(step / 10 ** Math.floor(Math.log10(step)))) ? 1 : 0)));
  const format = new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return (value) => format.format(value);
}
