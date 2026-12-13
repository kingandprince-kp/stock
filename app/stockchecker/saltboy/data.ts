import { createClient } from "@supabase/supabase-js";
import { mergeDirectory, type DirectoryRow } from "./directory-model";
import { parseShippingEstimate, type ShippingEstimate } from "./shipping-estimate";
import { stockKey, type PurchaseVariant } from "./purchase-variants";
import type { FirstWeekSettings, RetailerRule } from "./first-week-model";

export type Store = {
  id: number;
  name: string;
  chain_name: string | null;
  prefecture: string;
  city: string | null;
  address: string | null;
  phone: string | null;
  business_hours: string | null;
  official_url: string | null;
  online_url: string | null;
  oricon_target: boolean | null;
  billboard_status: string | null;
  latitude?: number | null;
  longitude?: number | null;
  coordinate_precision?: number | null;
  cd_public_label?: string | null;
  cd_handling_status?: string | null;
  cd_handling_note?: string | null;
  cd_handling_verified_at?: string | null;
  cd_handling_needs_confirmation?: boolean;
  directory_public_note?: string | null;
  directory_note_date?: string | null;
  salt_boy_release_note?: string | null;
};

export type Product = { id: number; name: string; catalog_number: string };
export type Inventory = {
  purchase_variant: PurchaseVariant | null;
  store_id: number;
  product_id: number;
  quantity: number | null;
  stock_status: string | null;
  created_at: string;
  shipping_estimate?: ShippingEstimate | null;
};
export type RecentReport = Inventory & { id: number; comment: string | null };
export type FirstWeek = {
  store_id: number;
  product_id: number | null;
  purchase_variant: PurchaseVariant | null;
  evidence: string | null;
  verified_at: string;
  note: string | null;
  cutoff_date: string | null;
  cutoff_time: string | null;
  cutoff_kind: string | null;
  estimate_basis: string | null;
  earliest_date: string | null;
  latest_date: string | null;
  closing_time: string | null;
  closing_verified_date: string | null;
};
export type SaltInventory = { products: Product[]; reports: Inventory[]; recentReports: RecentReport[]; firstWeek: FirstWeek[]; rules: RetailerRule[]; settings: FirstWeekSettings | null };
export type Directory = {
  stores: Store[];
  online_stores: Store[];
};

export const directoryUrl = "https://studio.kp-music-data.workers.dev/stores/data.json";

export async function loadDirectory(): Promise<Directory> {
  const [directory, rows] = await Promise.all([
    (async (): Promise<Directory> => {
      try {
        const response = await fetch(directoryUrl, { cache: "no-store", signal: AbortSignal.timeout(10000) });
        if (response.ok) {
          const value = await response.json() as Directory;
          if (Array.isArray(value.stores) && Array.isArray(value.online_stores)) return value;
        }
      } catch {
        // Coordinates are optional; current store records always come from the DB.
      }
      return { stores: [], online_stores: [] };
    })(),
    (async () => {
      const db = inventoryDb();
      const stores: DirectoryRow[] = [];
      for (let offset = 0; ; offset += 1000) {
        const result = await db.from("stores")
          .select("id,name,chain_name,prefecture,city,address,phone,business_hours,official_url,online_url,oricon_target,billboard_status,is_active,store_type,latitude,longitude,coordinate_precision,coordinate_address")
          .order("id").range(offset, offset + 999);
        if (result.error) throw new Error("店舗情報を取得できませんでした。");
        stores.push(...result.data as DirectoryRow[]);
        if (result.data.length < 1000) return stores;
      }
    })(),
  ]);
  return mergeDirectory(directory, rows);
}

export function inventoryDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SALT BOYの在庫接続設定がありません。");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        for (let attempt = 0; attempt < 3; attempt += 1) {
          const response = await fetch(input, { ...init, signal: AbortSignal.timeout(9000), cache: "no-store" });
          if (response.status !== 401) return response;
          const body = await response.clone().json().catch(() => null) as { code?: string } | null;
          if (body?.code !== "PGRST303" || attempt === 2) return response;
          await new Promise((resolve) => setTimeout(resolve, 200 * (attempt + 1)));
        }
        throw new Error("SALT BOY Supabase request retry limit reached.");
      },
    },
  });
}

export async function loadInventory(): Promise<SaltInventory> {
  const db = inventoryDb();
  const [products, firstWeek, rules, settings] = await Promise.all([
    db.from("salt_boy_products").select("id,name,catalog_number").eq("is_active", true).order("sort_order"),
    db.from("salt_boy_first_week_info").select("store_id,product_id,purchase_variant,note,cutoff_date,cutoff_time,cutoff_kind,estimate_basis,earliest_date,latest_date,evidence,verified_at,closing_time,closing_verified_date"),
    db.from("salt_boy_retailer_rules").select("*"),
    db.from("salt_boy_first_week_settings").select("release_date,cutoff_date,delivery_cutoff_date").eq("id", true).maybeSingle(),
  ]);
  if (products.error || firstWeek.error || rules.error || settings.error) throw new Error("SALT BOYの商品・初週情報を取得できませんでした。");

  const latest = new Map<string, Inventory>();
  const recentReports: RecentReport[] = [];
  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    const result = await db.from("salt_boy_inventory_reports")
      .select("id,store_id,product_id,quantity,stock_status,created_at,comment,shipping_estimate,purchase_variant")
      .eq("review_status", "approved").is("deleted_at", null)
      .order("created_at", { ascending: false }).order("id", { ascending: false })
      .range(offset, offset + pageSize - 1);
    if (result.error) throw new Error("SALT BOYの在庫情報を取得できませんでした。");
    for (const row of result.data) {
      // Preserve previously accepted shipping ranges when reading existing reports.
      const report = { ...row, purchase_variant: row.purchase_variant as PurchaseVariant | null, shipping_estimate: parseShippingEstimate(row.shipping_estimate, 30) };
      if (recentReports.length < 5) recentReports.push(report);
      const key = stockKey(report.store_id, report.product_id, report.purchase_variant);
      if (!latest.has(key)) {
        const { id: _id, comment: _comment, ...stock } = report;
        latest.set(key, stock);
      }
    }
    if (result.data.length < pageSize) break;
  }
  return { products: products.data as Product[], reports: [...latest.values()], recentReports, firstWeek: firstWeek.data as FirstWeek[], rules: rules.data as RetailerRule[], settings: settings.data as FirstWeekSettings | null };
}

