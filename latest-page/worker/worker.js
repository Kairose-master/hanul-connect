// 한울 최신 릴리즈 페이지 + 영구 다운로드 리다이렉트 (Cloudflare Worker)
// 공개 저장소 Kairose-master/hanul-connect 의 GitHub Releases만 읽습니다.
import INDEX from "./index.html";
import APP from "./app.js.txt";
import CSS from "./style.css";
import EMBLEM from "./emblem.webp";
import FONT from "./haerye.woff";
import ICON from "./icon-180.png";

const REPO = "Kairose-master/hanul-connect";
const API = "https://api.github.com/repos/" + REPO;
const GH_LATEST = "https://github.com/" + REPO + "/releases/latest";
const FRESH_MS = 90 * 1000; // 서버 캐시 90초
const STALE_MS = 24 * 60 * 60 * 1000; // GitHub 장애·레이트 리밋 때 최대 24시간 이전 값 사용

const FILES = {
  "/app.js": [APP, "text/javascript; charset=utf-8"],
  "/style.css": [CSS, "text/css; charset=utf-8"],
  "/emblem.webp": [EMBLEM, "image/webp"],
  "/haerye.woff": [FONT, "font/woff"],
  "/icon-180.png": [ICON, "image/png"],
  "/favicon.ico": [ICON, "image/png"],
};

const SEC_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://api.github.com https://github.com https://release-assets.githubusercontent.com; base-uri 'none'; frame-ancestors 'none'",
};

let memo = null; // { t, data }

async function fetchReleases() {
  const r = await fetch(API + "/releases?per_page=8", {
    headers: { Accept: "application/vnd.github+json", "User-Agent": "hanul-latest-worker" },
  });
  if (!r.ok) { const e = new Error("GitHub API HTTP " + r.status); e.status = r.status; throw e; }
  const list = await r.json();
  return list.filter((x) => !x.draft).map((x) => ({
    tag_name: x.tag_name, name: x.name, body: x.body, published_at: x.published_at, prerelease: x.prerelease, html_url: x.html_url,
    assets: (x.assets || []).map((a) => ({ name: a.name, size: a.size, digest: a.digest, browser_download_url: a.browser_download_url })),
  }));
}

async function getReleases(ctx) {
  const now = Date.now();
  if (memo && now - memo.t < FRESH_MS) return { releases: memo.data, source: "memory" };
  const cache = caches.default;
  const key = new Request("https://hanul-latest-cache.internal/releases-v1");
  let cached = null;
  try {
    const hit = await cache.match(key);
    if (hit) cached = await hit.json();
  } catch (e) {}
  if (cached && now - cached.t < FRESH_MS) { memo = cached; return { releases: cached.data, source: "cache" }; }
  try {
    const data = await fetchReleases();
    const entry = { t: now, data };
    memo = entry;
    ctx.waitUntil(cache.put(key, new Response(JSON.stringify(entry), { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=" + Math.floor(STALE_MS / 1000) } })).catch(() => {}));
    return { releases: data, source: "github" };
  } catch (e) {
    const stale = cached || memo;
    if (stale && now - stale.t < STALE_MS) { memo = stale; return { releases: stale.data, source: "stale", error: String(e.message || e) }; }
    return { releases: null, source: "error", error: String(e.message || e) };
  }
}

function latestOf(releases) {
  if (!releases || !releases.length) return null;
  return releases.find((r) => !r.prerelease) || releases[0];
}
function dmg(rel, arch) {
  const a = (rel && rel.assets) || [];
  return a.find((x) => new RegExp("-" + arch + "\\.dmg$", "i").test(x.name)) || a.find((x) => new RegExp(arch + "\\.dmg$", "i").test(x.name)) || null;
}
// kind: "win"(설치형) 또는 "win-portable". $ 로 끝을 고정해 .exe.blockmap 은 고르지 않습니다.
function exe(rel, kind) {
  const re = kind === "win" ? /^Hanul-Setup-.+-x64\.exe$/i : /^Hanul-Portable-.+-x64\.exe$/i;
  return ((rel && rel.assets) || []).find((x) => re.test(x.name)) || null;
}

function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function mb(n) { return (n / 1e6).toFixed(1) + " MB"; }
function kst(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return "";
  const parts = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d);
  const p = {}; parts.forEach((x) => { p[x.type] = x.value; });
  const h = p.hour === "24" ? "00" : p.hour;
  const day = /일$/.test(p.day) ? p.day : p.day + "일";
  const mon = /월$/.test(p.month) ? p.month : p.month + "월";
  return p.year + "년 " + mon + " " + day + (p.weekday ? " (" + p.weekday + ")" : "") + " " + h + ":" + p.minute + " KST";
}

function renderPage(origin, releases) {
  let html = INDEX;
  const latest = latestOf(releases);
  const payload = releases ? { releases, fetchedAt: new Date().toISOString() } : null;
  const inject = "<script>window.__HANUL_PERMALINKS__=" + JSON.stringify({ arm64: origin + "/download/arm64", x64: origin + "/download/x64", win: origin + "/download/win", "win-portable": origin + "/download/win-portable" }) + ";" +
    (payload ? "window.__HANUL_RELEASES__=" + JSON.stringify(payload).replace(/</g, "\\u003c") + ";" : "") + "<\/script>";
  html = html.replace("<!--RELEASE_DATA-->", inject);
  html = html.replace("<!--PERMALINKS-->", '<p class="perm"><span>항상 최신 파일로 이어지는 주소</span><span>Apple Silicon <a href="/download/arm64"><code>' + esc(origin + "/download/arm64") + '</code></a></span><span>Intel <a href="/download/x64"><code>' + esc(origin + "/download/x64") + '</code></a></span><span>Windows 설치형 <a href="/download/win"><code>' + esc(origin + "/download/win") + '</code></a></span><span>Windows 포터블 <a href="/download/win-portable"><code>' + esc(origin + "/download/win-portable") + "</code></a></span></p>");
  // 서버에서 미리 채워 두면 JavaScript 없이도, 그리고 curl 같은 도구에서도 최신 버전과 링크가 보입니다.
  if (latest) {
    const arm = dmg(latest, "arm64"), x64 = dmg(latest, "x64"), win = exe(latest, "win"), portable = exe(latest, "win-portable");
    html = html.replace('<span class="ver pending" id="ver">확인 중</span>', '<span class="ver" id="ver">' + esc(latest.tag_name) + "</span>");
    html = html.replace('<b id="date">—</b>', "<b id=\"date\">" + esc(kst(latest.published_at)) + "</b>");
    html = html.replace("<title>한울 데스크톱 다운로드 · Mac / Windows</title>", "<title>한울 " + esc(latest.tag_name) + " 데스크톱 다운로드 · Mac / Windows</title>");
    if (arm) {
      html = html.replace('<code id="file-arm64">arm64.dmg</code><span class="size" id="size-arm64"></span>', '<code id="file-arm64">' + esc(arm.name) + '</code><span class="size" id="size-arm64">' + mb(arm.size) + "</span>");
      html = html.replace('<a class="btn" id="dl-arm64" href="' + GH_LATEST + '"', '<a class="btn" id="dl-arm64" href="' + esc(arm.browser_download_url) + '"');
    }
    if (x64) {
      html = html.replace('<code id="file-x64">x64.dmg</code><span class="size" id="size-x64"></span>', '<code id="file-x64">' + esc(x64.name) + '</code><span class="size" id="size-x64">' + mb(x64.size) + "</span>");
      html = html.replace('<a class="btn line" id="dl-x64" href="' + GH_LATEST + '"', '<a class="btn line" id="dl-x64" href="' + esc(x64.browser_download_url) + '"');
    }
    if (win) {
      html = html.replace('<code id="file-win">Setup-x64.exe</code><span class="size" id="size-win"></span>', '<code id="file-win">' + esc(win.name) + '</code><span class="size" id="size-win">' + mb(win.size) + "</span>");
      html = html.replace('<a class="btn" id="dl-win" href="' + GH_LATEST + '"', '<a class="btn" id="dl-win" href="' + esc(win.browser_download_url) + '"');
    }
    if (portable) {
      html = html.replace('<code id="file-win-portable">Portable-x64.exe</code><span class="size" id="size-win-portable"></span>', '<code id="file-win-portable">' + esc(portable.name) + '</code><span class="size" id="size-win-portable">' + mb(portable.size) + "</span>");
      html = html.replace('<a class="btn line" id="dl-win-portable" href="' + GH_LATEST + '"', '<a class="btn line" id="dl-win-portable" href="' + esc(portable.browser_download_url) + '"');
    }
  }
  return html;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method Not Allowed", { status: 405 });

    if (FILES[path]) {
      const [body, type] = FILES[path];
      const long = /\.(webp|woff|png)$/.test(path);
      return new Response(request.method === "HEAD" ? null : body, { headers: { "Content-Type": type, "Cache-Control": long ? "public, max-age=86400" : "public, max-age=300", ...SEC_HEADERS } });
    }

    if (path === "/" || path === "/latest" || path === "/index.html") {
      const { releases, source } = await getReleases(ctx);
      const html = renderPage(url.origin, releases);
      return new Response(request.method === "HEAD" ? null : html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=60", "X-Hanul-Release-Source": source, ...SEC_HEADERS } });
    }

    const dl = path.match(/^\/download\/(?:mac\/)?(arm64|aarch64|apple-silicon|x64|intel|x86_64)$/i);
    if (dl || path === "/download" || path === "/download/latest") {
      const { releases } = await getReleases(ctx);
      const latest = latestOf(releases);
      let arch = dl ? dl[1].toLowerCase() : null;
      if (arch) arch = /^(arm64|aarch64|apple-silicon)$/.test(arch) ? "arm64" : "x64";
      if (!arch) {
        // 칩을 지정하지 않으면 최신 릴리즈 페이지로 보냅니다.
        return Response.redirect(latest ? latest.html_url : GH_LATEST, 302);
      }
      const asset = latest && dmg(latest, arch);
      const target = asset ? asset.browser_download_url : (latest ? latest.html_url : GH_LATEST);
      return new Response(null, { status: 302, headers: { Location: target, "Cache-Control": "no-cache, max-age=0", "X-Hanul-Latest": latest ? latest.tag_name : "unknown" } });
    }

    const winDl = path.match(/^\/download\/(win|win-portable)$/i);
    if (winDl) {
      const { releases } = await getReleases(ctx);
      const latest = latestOf(releases);
      const asset = exe(latest, winDl[1].toLowerCase());
      const target = asset ? asset.browser_download_url : (latest ? latest.html_url : GH_LATEST);
      return new Response(null, { status: 302, headers: { Location: target, "Cache-Control": "no-cache, max-age=0", "X-Hanul-Latest": latest ? latest.tag_name : "unknown" } });
    }

    if (path === "/api/latest" || path === "/latest.json") {
      const { releases, source, error } = await getReleases(ctx);
      const latest = latestOf(releases);
      const arm = dmg(latest, "arm64"), x64 = dmg(latest, "x64"), win = exe(latest, "win"), portable = exe(latest, "win-portable");
      const body = latest ? {
        tag: latest.tag_name, name: latest.name, published_at: latest.published_at, release_url: latest.html_url,
        arm64: arm && { name: arm.name, size: arm.size, url: arm.browser_download_url, sha256: arm.digest || null, permanent_url: url.origin + "/download/arm64" },
        x64: x64 && { name: x64.name, size: x64.size, url: x64.browser_download_url, sha256: x64.digest || null, permanent_url: url.origin + "/download/x64" },
        win: win && { name: win.name, size: win.size, url: win.browser_download_url, sha256: win.digest || null, permanent_url: url.origin + "/download/win" },
        win_portable: portable && { name: portable.name, size: portable.size, url: portable.browser_download_url, sha256: portable.digest || null, permanent_url: url.origin + "/download/win-portable" },
        source,
      } : { error: error || "no releases", fallback: GH_LATEST };
      return new Response(JSON.stringify(body, null, 2), { status: latest ? 200 : 502, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=60", "Access-Control-Allow-Origin": "*" } });
    }

    if (path === "/github" || path === "/releases/latest") return Response.redirect(GH_LATEST, 302);

    return new Response("Not Found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  },
};
