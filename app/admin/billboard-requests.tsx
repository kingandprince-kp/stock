"use client";

import { useState } from "react";
import { supabase } from "@/app/lib/supabase";

type Report = {
  id: number; store_id: number; proposed_status: "target" | "not_target"; detail: string; evidence: string;
  source_store_info_id: number | null; status: "pending" | "approved" | "rejected"; requested_at: string; reviewed_at: string | null; reviewed_by: string | null;
};
export default function BillboardInfoRequestsTab({ requests, stores, processingId, onApprove, onReject, onDeleteProcessed, onUpdated, formatDate }: {
  requests: Report[]; stores: { id: number; name: string; chain_name: string | null }[]; processingId: number | null;
  onApprove: (report: Report) => void; onReject: (report: Report) => void; onDeleteProcessed: (ids: number[]) => void;
  onUpdated: () => Promise<void>; formatDate: (value: string) => string;
}) {
  const [editing, setEditing] = useState<number | null>(null);
  const [proposed, setProposed] = useState("target");
  const [detail, setDetail] = useState("");
  const [evidence, setEvidence] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const pending = requests.filter((row) => row.status === "pending");
  const processed = requests.filter((row) => row.status !== "pending");
  const ids = processed.map((row) => row.id);
  const selection = selected.filter((id) => ids.includes(id));
  const all = ids.length > 0 && ids.every((id) => selection.includes(id));
  function start(report: Report) { setEditing(report.id); setProposed(report.proposed_status); setDetail(report.detail); setEvidence(report.evidence); setError(""); }
  async function save(id: number) {
    if (saving) return;
    setSaving(true); setError("");
    try {
      const result = await supabase.rpc("salt_boy_update_billboard_request_admin", { p_request_id: id, p_proposed_status: proposed, p_detail: detail.trim(), p_evidence: evidence.trim() });
      if (result.error) throw new Error(result.error.message);
      await onUpdated(); setEditing(null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "編集内容を保存できませんでした。"); }
    finally { setSaving(false); }
  }
  const name = (id: number) => { const s = stores.find((store) => store.id === id); return s ? (s.chain_name && !s.name.includes(s.chain_name) ? s.chain_name + " " + s.name : s.name) : "店舗 #" + id; };
  function card(report: Report, selectable = false) {
    return <article key={report.id} className="rounded-xl border border-[#e5d7e6] bg-white p-3">
      <div className="flex items-center gap-2">{selectable && <input type="checkbox" checked={selection.includes(report.id)} onChange={() => setSelected((current) => current.includes(report.id) ? current.filter((id) => id !== report.id) : [...current, report.id])} aria-label={"履歴 #" + report.id + "を選択"} />}<strong>{name(report.store_id)}</strong></div>
      <p className="mt-1 text-xs text-gray-500">#{report.id} / {formatDate(report.requested_at)}{report.source_store_info_id ? " / 元の店舗情報提供 #" + report.source_store_info_id : ""}</p>
      <p className="mt-2 font-bold">{report.proposed_status === "target" ? "Billboard対象" : "Billboard対象外"}{report.status !== "pending" && (report.status === "approved" ? " / 承認・反映済み" : " / 却下済み")}</p>
      <p className="mt-2 whitespace-pre-wrap rounded-lg bg-gray-50 p-3 text-sm">{report.detail}</p>
      <p className="mt-2 whitespace-pre-wrap rounded-lg bg-[#f8f4f7] p-3 text-sm"><strong>確認方法・ソース: </strong>{report.evidence}</p>
      {editing === report.id && <div className="mt-3 space-y-2 rounded-xl border p-3">
        <label className="block text-sm font-bold">Billboard集計の対象状況<select value={proposed} onChange={(event) => setProposed(event.target.value)} disabled={saving} className="mt-1 w-full rounded-lg border bg-white p-2"><option value="target">Billboard対象</option><option value="not_target">Billboard対象外</option></select></label>
        <label className="block text-sm font-bold">提供内容<textarea value={detail} onChange={(event) => setDetail(event.target.value)} maxLength={900} disabled={saving} className="mt-1 w-full rounded-lg border bg-white p-2 font-normal" /></label>
        <label className="block text-sm font-bold">確認方法・ソース<textarea value={evidence} onChange={(event) => setEvidence(event.target.value)} maxLength={1000} disabled={saving} className="mt-1 w-full rounded-lg border bg-white p-2 font-normal" /></label>
        <button type="button" disabled={saving} onClick={() => void save(report.id)} className="rounded-lg bg-[#6d4966] px-4 py-2 text-sm font-bold text-white">{saving ? "保存中…" : report.status === "approved" ? "保存して店舗に反映" : "編集内容を保存"}</button>
        <button type="button" disabled={saving} onClick={() => setEditing(null)} className="ml-2 rounded-lg border bg-white px-4 py-2 text-sm">キャンセル</button>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </div>}
      {report.status === "pending" && <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={processingId !== null || saving} onClick={() => start(report)} className="rounded-lg border px-4 py-2 text-sm font-bold">編集</button>
        <button type="button" disabled={processingId !== null || saving || editing === report.id} onClick={() => onApprove(report)} className="rounded-lg bg-green-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">承認して店舗に反映</button>
        <button type="button" disabled={processingId !== null || saving} onClick={() => onReject(report)} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white">却下</button>
      </div>}
      {report.status === "approved" && editing !== report.id && <button type="button" disabled={saving} onClick={() => start(report)} className="mt-3 rounded-lg border bg-white px-4 py-2 text-sm font-bold">編集・反映</button>}
      {report.reviewed_at && <p className="mt-2 text-xs text-gray-500">処理: {formatDate(report.reviewed_at)}</p>}
    </article>;
  }
  return <div className="mt-3">
    <h2 className="text-2xl font-bold">Billboard情報提供</h2>
    <p className="mt-2 text-sm text-gray-600">SALT BOYのBillboard情報です。対象状況・提供内容・確認方法を編集でき、承認すると店舗の対象・対象外へ反映されます。</p>
    <div className="mt-3 space-y-2">{pending.length ? pending.map((row) => card(row)) : <p className="rounded-xl border border-green-200 bg-green-50 p-3 text-green-800">未処理のBillboard情報提供はありません。</p>}</div>
    <details className="mt-4 rounded-xl border bg-gray-50"><summary className="cursor-pointer p-3 font-bold">処理済みの履歴 ({processed.length}件)</summary><div className="space-y-2 border-t p-3">
      {ids.length > 0 && <div className="flex items-center gap-3"><label><input type="checkbox" checked={all} onChange={() => setSelected(all ? [] : ids)} /> 全選択</label><button type="button" disabled={!selection.length} onClick={() => onDeleteProcessed(selection)} className="rounded-lg bg-red-700 px-3 py-2 text-sm font-bold text-white disabled:opacity-40">選択した履歴を削除</button></div>}
      {processed.map((row) => card(row, true))}
    </div></details>
  </div>;
}
