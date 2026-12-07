/** Format a USD price for market lists and landing cards. */
export const fmtPrice = (n: number | null) => {
  if (n == null) return "";
  if (n > 0 && n < 0.01) return `$${n.toLocaleString("en-US", { minimumSignificantDigits: 3, maximumSignificantDigits: 3, maximumFractionDigits: 10 })}`;
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: n < 10 ? 4 : 2 })}`;
};
