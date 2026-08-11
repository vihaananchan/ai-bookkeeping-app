const SUFFIXES = new Set(["ltd", "limited", "plc", "llp", "inc", "incorporated", "corp", "co", "company"]);

// A stable key for a vendor, so "Tesco Stores Ltd." and "TESCO STORES LIMITED" match.
// Lower case, no accents or punctuation, no company ending, no trailing store number.
export function normaliseVendor(name: string | null | undefined): string {
  if (!name) return "";

  const words = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);

  if (words[0] === "the" && words.length > 1) words.shift();
  while (words.length > 1 && (SUFFIXES.has(words[words.length - 1]) || /^\d{3,}$/.test(words[words.length - 1]))) {
    words.pop();
  }
  return words.join(" ");
}
