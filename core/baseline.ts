export function median(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}
export function mad(values: number[]) {
  const center = median(values);
  return center === null
    ? null
    : 1.4826 * median(values.map((value) => Math.abs(value - center)))!;
}
export function limits(values: (number | null)[]) {
  const available = values.filter((value) => value !== null);
  const center = median(available);
  return {
    median: center,
    threshold:
      center === null
        ? null
        : Math.max(center + 3 * mad(available)!, 1.5 * center),
  };
}
