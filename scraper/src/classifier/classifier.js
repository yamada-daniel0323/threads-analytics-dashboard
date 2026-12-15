import { CATEGORIES, KEYWORDS, TAGS_BY_CATEGORY, TAG_KEYWORDS, normalize, extractHashtags } from './dictionary.js';

// ルールベース分類器（Gemini連携はオプショナル）
// 入力: { profile: { displayName, bio, externalLink }, posts: [{ content }], meta: { searchKeyword } }
// 出力: { primaryCategory: { id, name } | null, tags: [{ name, score }], confidence: number, rationale: string }

function scoreTextAgainstKeywords(text, keywords) {
  const t = normalize(text);
  let score = 0;
  for (const kw of keywords) {
    if (!kw) continue;
    const k = kw.toLowerCase();
    if (!k) continue;
    if (t.includes(k)) score += 1;
  }
  return score;
}

function pickTop(arr, limit) {
  return arr.sort((a, b) => b.score - a.score).slice(0, limit);
}

export async function classifyAccount({ profile = {}, posts = [], meta = {} }) {
  const bio = profile.bio || '';
  const displayName = profile.displayName || '';
  const combinedPostsText = posts.map((p) => p?.content || '').join('\n');
  const hashtags = posts.flatMap((p) => extractHashtags(p?.content || ''));

  // カテゴリスコアリング
  const categoryScores = CATEGORIES.map((cat) => {
    const dict = KEYWORDS[cat.id] || [];
    const scoreBio = scoreTextAgainstKeywords(bio, dict) * 2.0;
    const scoreName = scoreTextAgainstKeywords(displayName, dict) * 1.0;
    const scorePosts = scoreTextAgainstKeywords(combinedPostsText, dict) * 1.0;
    const scoreHashtags = hashtags.reduce((acc, h) => acc + (dict.includes(h) ? 1.5 : 0), 0);
    const total = scoreBio + scoreName + scorePosts + scoreHashtags;
    return { id: cat.id, name: cat.name, score: total };
  });

  const topCat = pickTop(categoryScores, 2);
  let primary = topCat[0] || null;

  // タグスコアリング（主カテゴリに限定）
  let tagCandidates = [];
  if (primary) {
    const tags = TAGS_BY_CATEGORY[primary.id] || [];
    for (const tag of tags) {
      const tdict = TAG_KEYWORDS[tag] || [];
      const s = scoreTextAgainstKeywords(bio + '\n' + combinedPostsText, tdict) + (hashtags.some((h) => tdict.includes(h)) ? 1.0 : 0);
      if (s > 0) tagCandidates.push({ name: tag, score: s });
    }
  }

  // スコアが低い場合は検索キーワードのヒントで補完
  const searchKeyword = meta.searchKeyword || '';
  if ((!primary || primary.score < 2) && searchKeyword) {
    const hint = normalize(searchKeyword);
    for (const cat of CATEGORIES) {
      const dict = KEYWORDS[cat.id] || [];
      if (dict.some((kw) => hint.includes(kw))) {
        primary = { id: cat.id, name: cat.name, score: 1.5 };
        break;
      }
    }
  }

  // 自信度と理由
  const normScore = Math.min(1, (primary?.score || 0) / 6);
  const confidence = Number((0.6 * normScore + 0.4 * Math.min(1, tagCandidates.length / 3)).toFixed(2));
  const tags = pickTop(tagCandidates, 3);
  const rationale = primary
    ? `bio/投稿のキーワード一致に基づき「${primary.name}」が最上位。代表タグはスコア上位から選択。`
    : '一致スコアが低く、検索キーワードを補助に暫定カテゴリを推定。';

  return {
    primaryCategory: primary ? { id: primary.id, name: primary.name } : null,
    tags,
    confidence,
    rationale,
  };
}

// Gemini連携（オプショナル）: APIキーが設定されており、ライブラリが存在する場合のみ使用
export async function classifyWithGemini(signals, ruleTopCandidates, apiKeyOverride) {
  try {
    const apiKey = apiKeyOverride || process.env.GEMINI_API_KEY;
    if (!apiKey) return null;
    // Nextのバンドラが存在しない依存を解決しようとするのを避けるための動的インポート
    const dynamicImport = new Function('m', 'return import(m)');
    const mod = await dynamicImport('@google/generative-ai');
    const { GoogleGenerativeAI } = mod;
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-pro' });

    const prompt = {
      constraints: {
        categories: CATEGORIES,
        tagsByCategory: TAGS_BY_CATEGORY,
      },
      signals,
      ruleTopCandidates,
    };

    const result = await model.generateContent({ contents: [{ role: 'user', parts: [{ text: JSON.stringify(prompt) }] }], generationConfig: { temperature: 0.1 } });
    const text = result?.response?.text?.() || '';
    const parsed = JSON.parse(text);
    return parsed;
  } catch (e) {
    // 失敗時はルールベースのみで続行
    return null;
  }
}