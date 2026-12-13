import type { Directory, Store } from "./data";

export type DirectoryRow = Store & { is_active: boolean; store_type: string | null; coordinate_address?: string | null };

export function mergeDirectory(directory: Directory, rows: DirectoryRow[]): Directory {
  const cached = new Map([...directory.stores, ...directory.online_stores].map((store) => [store.id, store]));
  const current = new Map(rows.map((store) => [store.id, store]));
  const ids = [...new Set([...cached.keys(), ...current.keys()])];
  const result: Directory = { stores: [], online_stores: [] };
  for (const id of ids) {
    const row = current.get(id);
    if (!row) continue;
    const { is_active, store_type, coordinate_address, ...store } = row;
    if (!is_active) continue;
    const old = cached.get(id);
    const sameAddress = !!store.address && store.address.normalize("NFKC").replace(/\s+/g, "") === old?.address?.normalize("NFKC").replace(/\s+/g, "");
    const currentPoint = !!store.address && store.address.normalize("NFKC").replace(/\s+/g, "") === coordinate_address?.normalize("NFKC").replace(/\s+/g, "")
      && Number.isFinite(store.latitude) && Number.isFinite(store.longitude);
    const publicStore: Store = {
      ...store,
      cd_public_label: old?.cd_public_label,
      cd_handling_status: old?.cd_handling_status,
      cd_handling_note: old?.cd_handling_note,
      cd_handling_verified_at: old?.cd_handling_verified_at,
      cd_handling_needs_confirmation: old?.cd_handling_needs_confirmation,
      directory_public_note: old?.directory_public_note,
      directory_note_date: old?.directory_note_date,
      salt_boy_release_note: old?.salt_boy_release_note,
      latitude: currentPoint ? store.latitude : sameAddress ? old?.latitude ?? null : null,
      longitude: currentPoint ? store.longitude : sameAddress ? old?.longitude ?? null : null,
      coordinate_precision: currentPoint ? store.coordinate_precision : sameAddress ? old?.coordinate_precision : null,
    };
    (store_type === "online" ? result.online_stores : result.stores).push(publicStore);
  }
  return result;
}

