import type { Directory, Store } from "./data";

export type DirectoryRow = Store & { is_active: boolean; store_type: string | null };

export function mergeDirectory(directory: Directory, rows: DirectoryRow[]): Directory {
  const cached = new Map([...directory.stores, ...directory.online_stores].map((store) => [store.id, store]));
  const current = new Map(rows.map((store) => [store.id, store]));
  const ids = [...new Set([...cached.keys(), ...current.keys()])];
  const result: Directory = { stores: [], online_stores: [] };
  for (const id of ids) {
    const row = current.get(id);
    if (!row) continue;
    const { is_active, store_type, ...store } = row;
    if (!is_active) continue;
    const old = cached.get(id);
    const sameAddress = !!store.address && store.address.normalize("NFKC").replace(/\s+/g, "") === old?.address?.normalize("NFKC").replace(/\s+/g, "");
    const publicStore: Store = {
      ...store,
      latitude: sameAddress ? old?.latitude ?? null : null,
      longitude: sameAddress ? old?.longitude ?? null : null,
    };
    (store_type === "online" ? result.online_stores : result.stores).push(publicStore);
  }
  return result;
}
