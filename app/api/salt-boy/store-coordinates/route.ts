import { createClient } from "@supabase/supabase-js";
import { geocodeStoreAddress } from "@/app/lib/store-geocoding";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return reply({ success: false, message: "送信元を確認できません。" }, 403);
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return reply({ success: false, message: "ログインが必要です。" }, 401);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return reply({ success: false, message: "サーバー設定を確認してください。" }, 500);
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  try {
    const auth = await db.auth.getUser(token);
    if (auth.error || !auth.data.user) return reply({ success: false, message: "再ログインしてください。" }, 401);
    const admin = await db.rpc("is_inventory_admin");
    if (admin.error || admin.data !== true) return reply({ success: false, message: "管理者権限が必要です。" }, 403);
    const body = await request.json().catch(() => null);
    if (!Number.isSafeInteger(body?.storeId) || body.storeId < 1) return reply({ success: false, message: "店舗を選択してください。" }, 400);
    const storeResult = await db.from("stores").select("id,address,prefecture,city,store_type,latitude,longitude,coordinate_precision,coordinate_address,coordinate_manual").eq("id", body.storeId).maybeSingle();
    if (storeResult.error) throw new Error("店舗情報を取得できませんでした。");
    const store = storeResult.data;
    if (!store) return reply({ success: false, message: "店舗が見つかりません。" }, 404);
    if (store.store_type !== "physical") return reply({ success: false, message: "オンラインショップの座標取得は不要です。" }, 400);
    if (body.latitude != null || body.longitude != null) {
      if (typeof body.latitude !== "number" || typeof body.longitude !== "number" || !Number.isFinite(body.latitude) || !Number.isFinite(body.longitude) || body.latitude < 20 || body.latitude > 46 || body.longitude < 122 || body.longitude > 154) return reply({ success: false, message: "Degree形式の緯度・経度を確認してください。" }, 400);
      const saved = await db.rpc("save_manual_store_coordinates_admin", { p_store_id: store.id, p_address: store.address ?? "", p_latitude: body.latitude, p_longitude: body.longitude });
      if (saved.error) throw new Error(saved.error.message);
      return reply({ success: true, latitude: body.latitude, longitude: body.longitude, precision: 8, message: "手入力した座標を保存しました。" });
    }
    if (store.coordinate_manual && store.coordinate_address === store.address && store.latitude != null && store.longitude != null) {
      return reply({ success: true, latitude: store.latitude, longitude: store.longitude, precision: store.coordinate_precision, message: "管理者が設定した座標を使用しています。" });
    }
    let point: Awaited<ReturnType<typeof geocodeStoreAddress>> | null = null;
    let error: string | null = null;
    try {
      point = await geocodeStoreAddress(store.address ?? "", store.prefecture, store.city);
    } catch (cause) {
      error = (cause instanceof Error ? cause.message : "座標を取得できませんでした。再取得してください。").slice(0, 500);
    }
    const saved = await db.rpc("save_store_coordinates_admin", {
      p_store_id: store.id, p_address: store.address ?? "", p_latitude: point?.latitude ?? null,
      p_longitude: point?.longitude ?? null, p_precision: point?.precision ?? null, p_error: error,
    });
    if (saved.error) throw new Error(saved.error.message);
    if (!point) return reply({ success: false, message: error }, 422);
    return reply({ success: true, ...point, message: point.precision === 8 ? "座標を保存しました。" : "座標を保存しました(町域の概算位置)。" });
  } catch (cause) {
    return reply({ success: false, message: cause instanceof Error ? cause.message : "座標を保存できませんでした。" }, 500);
  }
}
