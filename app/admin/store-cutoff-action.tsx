"use client";

import { useRef, useState, type FormEvent } from "react";
import { supabase } from "@/app/lib/supabase";

type Source = {
  cutoff_date: string | null; detail: string; evidence: string | null;
  record: { cutoff_date: string | null; cutoff_kind: string | null; cutoff_time: string | null; closing_time: string | null; evidence: string; note: string | null } | null;
};

export default function StoreCutoffAction({ sourceType, sourceId, expanded, onSaved, onCancel }: {
  sourceType: "store_info" | "store_comment"; sourceId: number; expanded?: boolean;
  onSaved: () => Promise<void>; onCancel?: () => void;
}) {
  const [source, setSource] = useState<Source | null>(null);
  const [date, setDate] = useState("");
  const [kind, setKind] = useState("closing");
  const [time, setTime] = useState("");
  const [closing, setClosing] = useState("");
  const [evidence, setEvidence] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const loading = useRef(false);
  const saving = useRef(false);

  async function load() {
    if (source || loading.current) return;
    loading.current = true;
    setBusy(true); setError("");
    try {
      const result = await supabase.rpc("salt_boy_get_cutoff_source_admin", { p_source_type: sourceType, p_source_id: sourceId });
      if (result.error) throw new Error(result.error.message);
      const value = result.data as Source;
      const record = value.record;
      setDate(record?.cutoff_date ?? value.cutoff_date ?? "");
      setKind(record?.cutoff_kind ?? "closing");
      setTime(record?.cutoff_time?.slice(0, 5) ?? "");
      setClosing(record?.closing_time?.slice(0, 5) ?? "");
      const strip = (value: string) => value.replace(/^\[SALT BOY[^\]]*\]\s*/, "");
      setEvidence(strip(record?.evidence || value.evidence || value.detail));
      setNote(strip(record?.note ?? ""));
      setSource(value);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "初週締め情報を取得できませんでした。");
    } finally { loading.current = false; setBusy(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current || !source) return;
    saving.current = true; setBusy(true); setError(""); setMessage("");
    try {
      const result = await supabase.rpc("salt_boy_apply_store_cutoff_admin", {
        p_source_type: sourceType, p_source_id: sourceId,
        p_value: { cutoff_date: date, cutoff_kind: kind, cutoff_time: kind === "time" ? time : null, closing_time: kind === "closing" ? closing : null, evidence: evidence.trim(), note: note.trim() },
      });
      if (result.error) throw new Error(result.error.message);
      setMessage("初週締め情報を保存し、店舗表示・初週判定へ反映しました。");
      await onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "初週締め情報を反映できませんでした。");
    } finally { saving.current = false; setBusy(false); }
  }

  return <details open={expanded || undefined} onToggle={(event) => { if (event.currentTarget.open) void load(); }} className="mt-3 rounded-xl border border-[#d8cad7] bg-[#fbf7fa] p-3">
    <summary className="cursor-pointer text-sm font-bold">初週締め情報を編集・反映</summary>
    {busy && !source && <p role="status" className="mt-2 text-sm">読み込み中…</p>}
    {source && <form onSubmit={(event) => void submit(event)} className="mt-3">
      <fieldset disabled={busy} className="grid gap-3 md:grid-cols-2">
        <label className="text-sm font-bold">初週締切日<input type="date" value={date} onChange={(event) => setDate(event.target.value)} required className="mt-1 w-full rounded-lg border bg-white p-2" /></label>
        <label className="text-sm font-bold">締め時間<select value={kind} onChange={(event) => setKind(event.target.value)} className="mt-1 w-full rounded-lg border bg-white p-2"><option value="closing">閉店まで</option><option value="time">指定時刻まで</option></select></label>
        {kind === "time" ? <label className="text-sm font-bold">指定時刻<input type="time" value={time} onChange={(event) => setTime(event.target.value)} required className="mt-1 w-full rounded-lg border bg-white p-2" /></label>
          : <label className="text-sm font-bold">締切当日の確認済み閉店時刻 (任意)<input type="time" value={closing} onChange={(event) => setClosing(event.target.value)} className="mt-1 w-full rounded-lg border bg-white p-2" /></label>}
        <label className="col-span-full text-sm font-bold">確認方法・ソース<textarea value={evidence} onChange={(event) => setEvidence(event.target.value)} maxLength={850} required rows={2} className="mt-1 w-full rounded-lg border bg-white p-2 font-normal" /></label>
        <label className="col-span-full text-sm font-bold">補足 (任意)<textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={400} rows={2} className="mt-1 w-full rounded-lg border bg-white p-2 font-normal" /></label>
        <div className="col-span-full flex gap-2"><button type="submit" className="rounded-lg bg-[#6d4966] px-4 py-2 text-sm font-bold text-white">{busy ? "反映中…" : "保存して店舗表示・初週判定へ反映"}</button>{onCancel && <button type="button" onClick={onCancel} className="rounded-lg border bg-white px-4 py-2 text-sm">キャンセル</button>}</div>
      </fieldset>
    </form>}
    {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    {!source && !busy && error && <button type="button" onClick={() => void load()} className="mt-2 rounded-lg border bg-white px-3 py-2 text-sm">再取得</button>}
    {message && <p role="status" className="mt-2 text-sm text-green-800">{message}</p>}
  </details>;
}
