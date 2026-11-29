export default function CoordinateInputs({ latitude, longitude, disabled, onChange }: {
  latitude: string;
  longitude: string;
  disabled?: boolean;
  onChange: (latitude: string, longitude: string) => void;
}) {
  return <fieldset disabled={disabled} className="col-span-full rounded-xl border border-[#d9c9d8] bg-[#fbf7fa] p-3">
    <legend className="px-1 font-bold">現在地検索の座標 (Degree形式・任意)</legend>
    <p className="mb-2 text-sm">空欄なら住所から自動取得します。自動取得できない場合や座標が分かる場合は、緯度・経度を両方入力してください。</p>
    <div className="grid gap-3 md:grid-cols-2">
      <label className="block text-sm font-bold">緯度 (Degree形式)
        <input value={latitude} onChange={(event) => onChange(event.target.value, longitude)} inputMode="decimal" placeholder="例: 34.5410071" className="mt-1 w-full rounded-xl border border-[#d9c9d8] bg-white p-3 font-normal" />
      </label>
      <label className="block text-sm font-bold">経度 (Degree形式)
        <input value={longitude} onChange={(event) => onChange(latitude, event.target.value)} inputMode="decimal" placeholder="例: 135.5601934" className="mt-1 w-full rounded-xl border border-[#d9c9d8] bg-white p-3 font-normal" />
      </label>
    </div>
  </fieldset>;
}
