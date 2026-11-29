import type { Store } from "./data";

const ALIASES: Record<number, string[]> = { 77: ["HMV池袋", "HMV池袋店"] };
const normalize = (value: string) => value.normalize("NFKC").toLowerCase().replace(/\s+/g, "");

export function matchesStoreQuery(store: Store, query: string) {
  const terms = query.normalize("NFKC").trim().split(/\s+/).filter(Boolean).map(normalize);
  const text = normalize([store.name, store.chain_name, store.prefecture, store.city, store.address, ...(ALIASES[store.id] ?? [])].filter(Boolean).join(" "));
  return terms.every((term) => text.includes(term));
}
