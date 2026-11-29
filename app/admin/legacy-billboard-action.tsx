"use client";

import { useState, type FormEvent } from "react";
import { supabase } from "@/app/lib/supabase";

export default function LegacyBillboardAction({ sourceId, detail, evidence, expanded, onSaved }: {
  sourceId: number; detail: string; evidence: string | null; expanded?: boolean; onSaved: () => Promise<void>;
}) {
  const [status, setStatus] = useState("");
  const [body, setBody] = useState(detail.replace(/^\[SALT BOY[^\]]*\]\s*/, ""));
  const [source, setSource] = useState(evidence ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    try {
      const result = await supabase.rpc("salt_boy_apply_legacy_billboard_admin", { p_source_id: sourceId, p_proposed_status: status, p_detail: body.trim(), p_evidence: source.trim() });
      if (result.error) throw new Error(result.error.message);
      await onSaved();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Billboard情報を反映できませんでした。"); }
    finally { setBusy(false); }
  }
  return <details open={expanded || undefined} className="mt-3 rounded-xl border border-[#d8cad7] bg-[#fbf7fa] p-3">
    <summary className="cursor-pointer text-sm font-bold">Billboard対象状況を編集・反映</summary>
    <form onSubmit={(event) => void submit(event)} className="mt-3">
      <fieldset disabled={busy} className="space-y-3">
        <label className="block text-sm font-bold">Billboard集計の対象状況<select value={status} onChange={(event) => setStatus(event.target.value)} required className="mt-1 w-full rounded-lg border bg-white p-2"><option value="">選択してください</option><option value="target">Billboard対象</option><option value="not_target">Billboard対象外</option></select></label>
        <label className="block text-sm font-bold">提供内容<textarea value={body} onChange={(event) => setBody(event.target.value)} required maxLength={900} className="mt-1 w-full rounded-lg border bg-white p-2 font-normal" /></label>
        <label className="block text-sm font-bold">確認方法・ソース<textarea value={source} onChange={(event) => setSource(event.target.value)} required maxLength={1000} className="mt-1 w-full rounded-lg border bg-white p-2 font-normal" /></label>
        <button type="submit" className="rounded-lg bg-green-700 px-4 py-2 text-sm font-bold text-white">{busy ? "反映中…" : "承認してBillboard対象状況へ反映"}</button>
      </fieldset>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </form>
  </details>;
}
