import { normalize } from "@geolonia/normalize-japanese-addresses";

export async function geocodeStoreAddress(address: string, prefecture: string, city: string | null) {
  if (!address.trim()) throw new Error("住所が未登録です。住所を登録してから座標を再取得してください。");
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      normalize(address),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("座標取得がタイムアウトしました。再取得してください。")), 20000); }),
    ]);
    const compact = (value: string) => value.normalize("NFKC").replace(/\s+/g, "");
    if (result.pref !== prefecture || (city && !compact(result.city ?? "").startsWith(compact(city)))) {
      throw new Error("登録住所と取得した都道府県・市区町村が一致しません。住所を確認してください。");
    }
    const point = result.point;
    if (!point || ![3, 8].includes(point.level) || !Number.isFinite(point.lat) || !Number.isFinite(point.lng)
      || point.lat < 20 || point.lat > 46 || point.lng < 122 || point.lng > 154) {
      throw new Error("町域・番地を特定できませんでした。住所を確認して再取得してください。");
    }
    return { latitude: point.lat, longitude: point.lng, precision: point.level };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
