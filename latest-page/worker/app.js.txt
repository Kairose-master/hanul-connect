/* 한울 최신 릴리즈 페이지 — 공개 저장소 Kairose-master/hanul-connect 의 GitHub Releases만 읽습니다. */
(function () {
  "use strict";
  var REPO = "Kairose-master/hanul-connect";
  var API = "https://api.github.com/repos/" + REPO;
  var GH_LATEST = "https://github.com/" + REPO + "/releases/latest";
  var RELEASES = window.__HANUL_RELEASES__ || null; // 워커가 서버에서 미리 넣어 준 경우
  var PERMALINKS = window.__HANUL_PERMALINKS__ || null; // 워커의 영구 다운로드 주소
  var CACHE_KEY = "hanul-latest-releases-v1";
  var $ = function (id) { return document.getElementById(id); };

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function safeUrl(u) {
    try { var x = new URL(u, location.href); return /^https?:$/.test(x.protocol) ? x.href : "#"; } catch (e) { return "#"; }
  }
  function mb(bytes) {
    if (!bytes && bytes !== 0) return "";
    return (bytes / 1e6).toFixed(1) + " MB";
  }
  function kst(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d)) return "";
    var parts = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d);
    var p = {}; parts.forEach(function (x) { p[x.type] = x.value; });
    var h = p.hour === "24" ? "00" : p.hour;
    var day = /일$/.test(p.day) ? p.day : p.day + "일";
    var mon = /월$/.test(p.month) ? p.month : p.month + "월";
    return p.year + "년 " + mon + " " + day + (p.weekday ? " (" + p.weekday + ")" : "") + " " + h + ":" + p.minute + " KST";
  }
  function kstDate(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return "";
    return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(d).replace(/\.$/, "");
  }

  /* 아주 작은 Markdown 렌더러 (릴리즈 노트용, 모든 텍스트는 이스케이프) */
  function inline(s) {
    var codes = [];
    s = esc(s);
    s = s.replace(/\x60([^\x60]+)\x60/g, function (_, c) { codes.push(c); return "\u0000" + (codes.length - 1) + "\u0000"; });
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (_, t, u) {
      var href = safeUrl(u.replace(/&amp;/g, "&"));
      return '<a href="' + esc(href) + '" rel="noopener">' + t + "</a>";
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, "$1<em>$2</em>");
    s = s.replace(/\u0000(\d+)\u0000/g, function (_, i) { return "<code>" + codes[+i] + "</code>"; });
    return s;
  }
  function markdown(src) {
    var lines = String(src || "").replace(/\r\n?/g, "\n").split("\n");
    var out = [], i = 0;
    function flushPara(buf) { if (buf.length) out.push("<p>" + buf.map(inline).join("<br>") + "</p>"); buf.length = 0; }
    var para = [];
    while (i < lines.length) {
      var line = lines[i];
      var fence = line.match(/^\s*\x60{3,}/);
      if (fence) {
        flushPara(para);
        var code = []; i++;
        while (i < lines.length && !/^\s*\x60{3,}\s*$/.test(lines[i])) { code.push(lines[i]); i++; }
        i++;
        out.push("<pre><code>" + esc(code.join("\n")) + "</code></pre>");
        continue;
      }
      var h = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
      if (h) { flushPara(para); var lv = Math.min(h[1].length + 1, 6); out.push("<h" + lv + ">" + inline(h[2]) + "</h" + lv + ">"); i++; continue; }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { flushPara(para); out.push("<hr>"); i++; continue; }
      if (/^\s*>/.test(line)) {
        flushPara(para);
        var q = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) { q.push(lines[i].replace(/^\s*>\s?/, "")); i++; }
        out.push("<blockquote>" + markdown(q.join("\n")) + "</blockquote>");
        continue;
      }
      var li = line.match(/^\s*([-*+]|\d+[.)])\s+(.*)$/);
      if (li) {
        flushPara(para);
        var ordered = /\d/.test(li[1]);
        var items = [];
        while (i < lines.length) {
          var m = lines[i].match(/^\s*([-*+]|\d+[.)])\s+(.*)$/);
          if (m && /\d/.test(m[1]) === ordered) {
            var text = m[2].replace(/^\[( |x|X)\]\s+/, function (_, c) { return c === " " ? "☐ " : "☑ "; });
            items.push(text); i++;
          } else if (items.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) {
            items[items.length - 1] += " " + lines[i].trim(); i++;
          } else break;
        }
        var tag = ordered ? "ol" : "ul";
        out.push("<" + tag + ">" + items.map(function (t) { return "<li>" + inline(t) + "</li>"; }).join("") + "</" + tag + ">");
        continue;
      }
      if (/^\s*$/.test(line)) { flushPara(para); i++; continue; }
      para.push(line.trim()); i++;
    }
    flushPara(para);
    return out.join("\n");
  }

  function pick(assets, re) {
    for (var i = 0; i < assets.length; i++) if (re.test(assets[i].name)) return assets[i];
    return null;
  }
  function dmg(rel, arch) {
    var a = rel.assets || [];
    return pick(a, new RegExp("-" + arch + "\\.dmg$", "i")) || pick(a, new RegExp(arch + "\\.dmg$", "i"));
  }

  // $ 로 끝을 고정해 .exe.blockmap 은 고르지 않습니다.
  function exe(rel, kind) {
    return pick(rel.assets || [], kind === "win" ? /^Hanul-Setup-.+-x64\.exe$/i : /^Hanul-Portable-.+-x64\.exe$/i);
  }
  var LABELS = { arm64: "arm64", x64: "x64", win: "Windows 설치형", "win-portable": "Windows 포터블" };

  function parseSums(text) {
    var map = {};
    String(text || "").split("\n").forEach(function (l) {
      var m = l.trim().match(/^([0-9a-fA-F]{64})\s+\*?(.+)$/);
      if (m) map[m[2].trim()] = m[1].toLowerCase();
    });
    return map;
  }

  function fetchText(url) {
    return fetch(url, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); });
  }

  function loadReleases() {
    if (RELEASES && RELEASES.releases && RELEASES.releases.length) return Promise.resolve(RELEASES);
    try {
      var c = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null");
      if (c && Date.now() - c.t < 120000 && c.data && c.data.length) return Promise.resolve({ releases: c.data, cached: true });
    } catch (e) {}
    return fetch(API + "/releases?per_page=8", { headers: { Accept: "application/vnd.github+json" }, cache: "no-cache" }).then(function (r) {
      if (!r.ok) { var err = new Error("GitHub API HTTP " + r.status); err.status = r.status; throw err; }
      return r.json();
    }).then(function (list) {
      var slim = list.filter(function (r) { return !r.draft; }).map(function (r) {
        return { tag_name: r.tag_name, name: r.name, body: r.body, published_at: r.published_at, prerelease: r.prerelease, html_url: r.html_url,
          assets: (r.assets || []).map(function (a) { return { name: a.name, size: a.size, digest: a.digest, browser_download_url: a.browser_download_url }; }) };
      });
      try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), data: slim })); } catch (e) {}
      return { releases: slim };
    });
  }

  function setCard(arch, rel, asset) {
    var btn = $("dl-" + arch), file = $("file-" + arch), size = $("size-" + arch);
    if (asset) {
      btn.href = PERMALINKS && PERMALINKS[arch] ? PERMALINKS[arch] : asset.browser_download_url;
      btn.setAttribute("download", "");
      btn.removeAttribute("aria-disabled");
      file.textContent = asset.name;
      size.textContent = mb(asset.size);
      btn.dataset.direct = asset.browser_download_url;
    } else {
      btn.href = rel.html_url || GH_LATEST;
      file.textContent = "이 버전에는 " + LABELS[arch] + " 파일이 없습니다";
      size.textContent = "";
    }
  }

  function renderSums(rel, arm, x64, win, portable) {
    var box = $("sums");
    var sumsAsset = pick(rel.assets || [], /^SHA256SUMS(\.txt)?$/i);
    var rows = [];
    if (arm) rows.push({ label: "Apple Silicon · arm64", name: arm.name, digest: arm.digest });
    if (x64) rows.push({ label: "Intel · x64", name: x64.name, digest: x64.digest });
    if (win) rows.push({ label: "Windows 설치형 · x64", name: win.name, digest: win.digest });
    if (portable) rows.push({ label: "Windows 포터블 · x64", name: portable.name, digest: portable.digest });
    function draw(map) {
      var html = rows.map(function (r) {
        var hex = (r.digest && r.digest.replace(/^sha256:/, "")) || map[r.name] || "";
        if (!hex) return '<div class="sum"><div class="row"><span>' + esc(r.label) + '</span></div><code>확인값을 불러오지 못했습니다</code></div>';
        return '<div class="sum"><div class="row"><span>' + esc(r.label) + '</span><button type="button" class="copy" data-copy="' + esc(hex) + '">복사</button></div><code>' + esc(hex) + "</code></div>";
      }).join("");
      if (sumsAsset) html += '<p class="how"><a href="' + esc(sumsAsset.browser_download_url) + '">SHA256SUMS 파일</a> · Mac은 터미널에서 <code>shasum -a 256 파일.dmg</code>' + (win || portable ? ", Windows는 PowerShell에서 <code>Get-FileHash 파일.exe -Algorithm SHA256</code>" : "") + " 결과와 견주어 보세요.</p>";
      box.innerHTML = html || '<p class="how">이 버전에는 체크섬 정보가 없습니다.</p>';
    }
    var needFile = sumsAsset && rows.some(function (r) { return !r.digest; });
    if (needFile) {
      var cached = RELEASES && RELEASES.sums && RELEASES.sums[rel.tag_name];
      (cached ? Promise.resolve(cached) : fetchText(sumsAsset.browser_download_url)).then(function (t) { draw(parseSums(t)); }, function () { draw({}); });
    } else draw({});
  }

  function renderHistory(list, latest) {
    var ul = $("history");
    var prev = list.filter(function (r) { return r.tag_name !== latest.tag_name; }).slice(0, 6);
    if (!prev.length) { $("hist-wrap").hidden = true; return; }
    ul.innerHTML = prev.map(function (r) {
      var arm = dmg(r, "arm64"), x64 = dmg(r, "x64"), win = exe(r, "win"), portable = exe(r, "win-portable");
      var links = [];
      if (arm) links.push('<a href="' + esc(arm.browser_download_url) + '">arm64 dmg</a>');
      if (x64) links.push('<a href="' + esc(x64.browser_download_url) + '">x64 dmg</a>');
      if (win) links.push('<a href="' + esc(win.browser_download_url) + '">Windows 설치형 exe</a>');
      if (portable) links.push('<a href="' + esc(portable.browser_download_url) + '">Windows 포터블 exe</a>');
      links.push('<a href="' + esc(r.html_url) + '">릴리즈 노트</a>');
      return '<li><span class="v">' + esc(r.tag_name) + (r.prerelease ? '<span class="pre">사전 공개</span>' : "") + '</span><span class="d">' + esc(kstDate(r.published_at)) + " · " + esc(r.name || "") + '</span><span class="links">' + links.join("") + "</span></li>";
    }).join("");
  }

  function detectArch() {
    // macOS 브라우저는 Intel Mac에서도 "Intel"이라 적지만, Apple Silicon도 Rosetta 때문에 Intel로 보일 수 있어 참고용으로만 씁니다.
    var ua = navigator.userAgent || "";
    if (/Windows NT/.test(ua)) return "win";
    if (!/Macintosh|Mac OS X/.test(ua) || /iPhone|iPad/.test(ua)) return null;
    try {
      var c = document.createElement("canvas");
      var gl = c.getContext("webgl") || c.getContext("experimental-webgl");
      var dbg = gl && gl.getExtension("WEBGL_debug_renderer_info");
      var renderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : "";
      if (/Apple/.test(renderer)) return "arm64";
      if (/Intel|AMD|Radeon|NVIDIA/i.test(renderer)) return "x64";
    } catch (e) {}
    return null;
  }

  function markDevice() {
    var guess = detectArch();
    if (!guess) return;
    $("card-" + guess).classList.add("rec");
    $("tag-" + guess).hidden = false;
  }

  function render(data) {
    var list = data.releases || [];
    var latest = null;
    for (var i = 0; i < list.length; i++) if (!list[i].prerelease) { latest = list[i]; break; }
    if (!latest) latest = list[0];
    if (!latest) throw new Error("no releases");
    var arm = dmg(latest, "arm64"), x64 = dmg(latest, "x64"), win = exe(latest, "win"), portable = exe(latest, "win-portable");

    $("ver").textContent = latest.tag_name;
    $("ver").classList.remove("pending");
    $("date").textContent = kst(latest.published_at);
    document.title = "한울 " + latest.tag_name + " 데스크톱 다운로드 · Mac / Windows";
    var notarized = /공증|notar/i.test(latest.body || "");
    $("signed").hidden = false;
    if (!notarized) $("signed-text").textContent = "Mac 앱: 서명·공증 여부는 릴리즈 노트를 확인하세요";

    setCard("arm64", latest, arm);
    setCard("x64", latest, x64);
    setCard("win", latest, win);
    setCard("win-portable", latest, portable);

    markDevice();

    $("notes").innerHTML = latest.body ? markdown(latest.body) : "<p>이 버전에는 릴리즈 노트가 없습니다.</p>";
    $("notes-ver").textContent = latest.tag_name;
    $("gh-release").href = latest.html_url || GH_LATEST;
    renderSums(latest, arm, x64, win, portable);
    renderHistory(list, latest);
    $("status").textContent = "";
    document.documentElement.dataset.state = "ready";
    window.__HANUL_READY__ = { tag: latest.tag_name, arm64: arm && arm.browser_download_url, x64: x64 && x64.browser_download_url, win: win && win.browser_download_url, "win-portable": portable && portable.browser_download_url };
  }

  function fail(err) {
    document.documentElement.dataset.state = "fallback";
    $("ver").textContent = "최신 버전";
    $("status").innerHTML = "";
    var f = $("fallback");
    f.hidden = false;
    var why = err && err.status === 403 ? "GitHub 요청 한도에 잠시 걸렸습니다." : "릴리즈 정보를 불러오지 못했습니다.";
    f.querySelector("[data-why]").textContent = why;
    markDevice();
    ["arm64", "x64", "win", "win-portable"].forEach(function (arch) {
      var b = $("dl-" + arch);
      b.href = PERMALINKS && PERMALINKS[arch] ? PERMALINKS[arch] : GH_LATEST;
      b.removeAttribute("aria-disabled");
    });
    $("notes").innerHTML = '<p>릴리즈 노트는 <a href="' + GH_LATEST + '">GitHub 최신 릴리즈 페이지</a>에서 볼 수 있습니다.</p>';
    $("sums").innerHTML = '<p class="how">체크섬은 최신 릴리즈의 <code>SHA256SUMS</code> 파일에 있습니다.</p>';
    $("hist-wrap").hidden = true;
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-copy]");
    if (!b) return;
    var text = b.getAttribute("data-copy");
    var done = function () { var old = b.textContent; b.textContent = "복사됨"; setTimeout(function () { b.textContent = old; }, 1600); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    else { fallbackCopy(text); done(); }
  });
  function fallbackCopy(text) {
    var t = document.createElement("textarea"); t.value = text; t.setAttribute("readonly", ""); t.className = "offscreen";
    document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch (e) {} document.body.removeChild(t);
  }

  loadReleases().then(render, fail);
})();
