/**
 * テスト: ThreadsプロフィールHTMLからdisplayNameとusernameを抽出する簡易スクリプト
 * 依存ライブラリなしで、代表的なDOM構造に対して正規表現ベースで抽出します。
 * 実運用では Playwright 上の querySelector ロジックが使われますが、
 * ここでは提供されたHTML断片の検証用です。
 */

const sampleHtml = `
<div class="xcrlgei">
  <h1 class="x1lliihq x1plvlek xryxfnj x1n2onr6 xyejjpt x15dsfln x193iq5w xeuugli x1fj9vlw x13faqbe x1vvkbs x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x1i0vuye x133cpev x1xlr1w8 xp07o12 x1yc453h" dir="auto" translate="no" style="--x---base-line-clamp-line-height: calc(1.25 * 1em); --x-lineHeight: calc(1.25 * 1em);">せせり</h1>
  <div class="xr9ek0c">
    <div class="x6s0dn4 x78zum5">
      <span class="x1lliihq x1plvlek xryxfnj x1n2onr6 xyejjpt x15dsfln x193iq5w xeuugli x1fj9vlw x13faqbe x1vvkbs x1s928wv xhkezso x1gmr53x x1cpjm7i x1fgarty x1943h6x x1i0vuye xjohtrz xo1l8bm xp07o12 x1yc453h" dir="auto" translate="no" style="--x---base-line-clamp-line-height: calc(1.4 * 1em); --x-lineHeight: calc(1.4 * 1em);">
        <span class="x1lliihq x193iq5w x6ikm8r x10wlt62 xlyipyv xuxw1ft">qininu_seseri</span>
      </span>
      <div class="x78zum5 xdwrcjd"></div>
    </div>
  </div>
</div>`;

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"');
}

function extractDisplayName(html: string): string | null {
  // 1) 直接 <h1> を抽出
  const h1Match = html.match(/<h1[^>]*>([^<]+)<\/h1>/i);
  if (h1Match && h1Match[1]) {
    return decodeEntities(h1Match[1].trim());
  }

  // 2) コンテナ内の h1 + span(ハンドル) のヒューリスティック
  const containerMatch = html.match(
    /<div[^>]*>[\s\S]*?<h1[^>]*>([^<]+)<\/h1>[\s\S]*?<span[^>]*>(?:<span[^>]*>)?([A-Za-z0-9._]{3,32})<\/span>[\s\S]*?<\/div>/i
  );
  if (containerMatch && containerMatch[1]) {
    return decodeEntities(containerMatch[1].trim());
  }

  return null;
}

function extractUsername(html: string): string | null {
  // @付き優先、その次に素のハンドル候補
  const atCandidate = html.match(/>@([A-Za-z0-9._]{3,32})</);
  if (atCandidate && atCandidate[1]) return atCandidate[1];

  const spanCandidate = html.match(/<span[^>]*>([A-Za-z0-9._]{3,32})<\/span>/i);
  if (spanCandidate && spanCandidate[1]) return spanCandidate[1];

  return null;
}

// 実行部
const html = sampleHtml; // 必要ならファイル読み込みや引数対応に拡張可
const displayName = extractDisplayName(html);
const username = extractUsername(html);

console.log(JSON.stringify({ displayName: displayName ?? 'N/A', username: username ?? 'N/A' }));