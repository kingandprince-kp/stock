import type { Metadata } from "next";
import { loadDirectory, loadInventory } from "./data";
import StockChecker from "./stock-checker";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import "./stock-checker.css";
import "./salt-boy-theme.css";

export const metadata: Metadata = {
  title: "SALT BOY 在庫チェッカー",
  description: "SALT BOYの実店舗・オンラインショップの在庫情報を確認できます。",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const ARCHIVE_PATH = "/stockchecker/saltboy";
const ARCHIVE_COOKIE = "__Secure-salt-boy-archive";

function archiveClient(token?: string) {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: token ? { Authorization: "Bearer " + token } : {},
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store", signal: AbortSignal.timeout(5000) }),
    },
  });
}

async function isArchiveAdmin(token?: string) {
  if (!token || token.length > 3500) return false;
  try {
    const { data, error } = await archiveClient(token).rpc("is_inventory_admin");
    return !error && data === true;
  } catch {
    return false;
  }
}

async function signInArchive(form: FormData) {
  "use server";
  const email = form.get("email");
  const password = form.get("password");
  let token: string | undefined;
  if (typeof email === "string" && email.length <= 254 && typeof password === "string" && password.length <= 512) {
    try {
      const { data } = await archiveClient().auth.signInWithPassword({ email, password });
      if (await isArchiveAdmin(data.session?.access_token)) token = data.session?.access_token;
    } catch {
      // Keep authentication and authorization failures generic.
    }
  }
  if (!token) redirect(ARCHIVE_PATH + "?login=failed");
  (await cookies()).set(ARCHIVE_COOKIE, token, { httpOnly: true, secure: true, sameSite: "strict", path: ARCHIVE_PATH, maxAge: 600 });
  redirect(ARCHIVE_PATH);
}

async function signOutArchive() {
  "use server";
  (await cookies()).set(ARCHIVE_COOKIE, "", { httpOnly: true, secure: true, sameSite: "strict", path: ARCHIVE_PATH, maxAge: 0 });
  redirect(ARCHIVE_PATH);
}

export default async function SaltBoyPage({ searchParams }: { searchParams: Promise<{ login?: string }> }) {
  const token = (await cookies()).get(ARCHIVE_COOKIE)?.value;
  if (!(await isArchiveAdmin(token))) {
    const failed = (await searchParams).login === "failed";
    return <main className="salt-boy"><div className="salt-wrap" style={{ maxWidth: 520, padding: 24 }}>
      <h1>SALT BOY 在庫チェッカー</h1>
      <p>公開と新規投稿の受付は終了しました。</p>
      <details open={failed || undefined}>
        <summary>管理者用アーカイブ</summary>
        <form action={signInArchive} style={{ display: "grid", gap: 12, marginTop: 12 }}>
          <label>メールアドレス <input type="email" name="email" autoComplete="username" required /></label>
          <label>パスワード <input type="password" name="password" autoComplete="current-password" required /></label>
          {failed && <p role="alert">管理者ログインを確認できませんでした。</p>}
          <button type="submit">ログイン</button>
        </form>
      </details>
    </div></main>;
  }
  const [directory, inventory] = await Promise.allSettled([loadDirectory(), loadInventory()]);
  return (
    <main className="salt-boy">
      <div className="salt-wrap">
        <p role="status">管理者用アーカイブ。新規投稿の受付は終了しました。</p>
        <form action={signOutArchive}><button type="submit">ログアウト</button></form>
        <header id="top" className="salt-design-hero salt-design-wave">
        <svg className="salt-design-waves" viewBox="0 0 1000 220" preserveAspectRatio="none" aria-hidden="true">
          <path fill="#d8eaf5" d="M0 65C158 36 234 165 431 169C648 175 776 25 1000 64V220H0Z" />
          <path fill="#cde4f2" d="M0 144C187 199 298 187 478 174C691 159 846 200 1000 124V220H0Z" />
        </svg>
        <div className="salt-design-art salt-design-art-left" aria-hidden="true">
          <img className="salt-art-hen" src="/salt-boy/hen.png" alt="" />
          <img className="salt-art-crab" src="/salt-boy/crab.png" alt="" />
        </div>
        <div className="salt-design-copy">
          <div className="salt-design-brand">KAITO STOCK CHECKER</div>
          <h1>SALT BOY<span>在庫チェッカー</span></h1>
        </div>
        <div className="salt-design-art salt-design-art-right" aria-hidden="true">
          <img className="salt-art-betta" src="/salt-boy/betta.png" alt="" />
        </div>
        <p className="salt-design-description">全国の実店舗・オンラインショップの<br />在庫情報を確認できます。</p>
      </header>
        {directory.status === "fulfilled" ? (
          <StockChecker
            physical={directory.value.stores}
            online={directory.value.online_stores}
            inventory={inventory.status === "fulfilled" ? inventory.value : null}
          />
        ) : (
          <p role="alert">CD取扱店舗ページの店舗データを取得できませんでした。再読み込みしてください。</p>
        )}
        <footer>
          <p>当サイトはファンによる非公式の在庫情報共有サイトです。<br />所属事務所・レコード会社・各販売店等とは無関係です。</p>
          <p>King &amp; Prince 在庫チェッカー</p>
          <p><a href="/privacy">プライバシーについて</a></p>
          <small>© 2026 KP Music Data</small>
        </footer>
      </div>
    </main>
  );
}
