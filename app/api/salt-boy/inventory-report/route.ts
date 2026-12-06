import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { success: false, message: "SALT BOYの新規投稿受付は終了しました。" },
    { status: 410, headers: { "Cache-Control": "no-store" } },
  );
}
