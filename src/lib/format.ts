export const formatCount = (value: number, compact = false) =>
  value
    .toLocaleString("en-US", {
      notation: compact ? "compact" : "standard",
      maximumFractionDigits: compact ? 1 : 0,
    })
    .replace("K", "k");
export const formatRate = (value: number | null) =>
  value === null ? "—" : (100 * value).toFixed(2) + "%";
export const formatRatio = (value: number | null) =>
  value === null ? "—" : value.toFixed(1) + "×";
export const formatDate = (value: string) =>
  new Date(value + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
export const formatMoney = (value: number | null) =>
  value === null
    ? "—"
    : value.toLocaleString("en-US", { style: "currency", currency: "USD" });
export const formatLatency = (value: number | null) =>
  value === null ? "—" : value + " ms";
