import { supabase } from "@/app/lib/supabase";

export function parseManualCoordinates(latitude: string | undefined, longitude: string | undefined) {
  const lat = latitude?.trim() ?? "";
  const lng = longitude?.trim() ?? "";
  if (!lat && !lng) return undefined;
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(lat) || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(lng) || Number(lat) < 20 || Number(lat) > 46 || Number(lng) < 122 || Number(lng) > 154) {
    throw new Error("Degree形式の緯度・経度を両方入力してください。例: 緯度34.5410071、経度135.5601934");
  }
  return { latitude: Number(lat), longitude: Number(lng) };
}

export async function updateStoreCoordinates(storeId: number, manual?: { latitude: number; longitude: number }) {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) throw new Error("再ログインしてから座標を取得してください。");
  const response = await fetch("/api/salt-boy/store-coordinates", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session.access_token}` },
    body: JSON.stringify({ storeId, ...manual }),
    signal: AbortSignal.timeout(45000),
  });
  const result = await response.json();
  if (!response.ok || result.success !== true) throw new Error(result.message || "座標を取得できませんでした。再取得してください。");
  return String(result.message);
}
