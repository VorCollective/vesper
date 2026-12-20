/**
 * A deliberately small, explainable sentiment model — not a factual assessment
 * of an event and not a substitute for human review. Only English and a handful
 * of common emoji are covered. Missing words and non-English text stay neutral.
 */
export type SentimentLabel = 'negative' | 'neutral' | 'positive';

export interface EngagementWeights {
  reblogs: number;
  favourites: number;
  replies: number;
}

export interface SentimentResult {
  /** Bounded, density-normalised polarity: -1 (negative) to +1 (positive). */
  score: number;
  /** Raw AFINN polarity divided by the number of words; intentionally unbounded. */
  comparative: number;
  label: SentimentLabel;
  matches: { word: string; val: number }[];
}

// AFINN-inspired weights, not a claim of equivalence to the full AFINN corpus.
// Phrases receive one score rather than adding all their component words twice.
const LEXICON: Record<string, number> = {
  'abandon': -2, 'abandoned': -2, 'abuse': -3, 'abused': -3, 'accident': -2,
  'accidents': -2, 'accuse': -1, 'accused': -1, 'ache': -1, 'advanced': 2,
  'advantage': 2, 'afraid': -2, 'aggression': -2, 'alarm': -2, 'alert': -1,
  'alive': 1, 'allegation': -1, 'amazing': 4, 'anger': -3, 'angry': -3,
  'annoyed': -2, 'anxious': -2, 'apathy': -1, 'apologize': 1, 'approval': 2,
  'approved': 2, 'arrest': -2, 'arrested': -2, 'assault': -3, 'austerity': -2,
  'awful': -3, 'backlash': -2, 'bad': -3, 'bankruptcy': -3, 'banned': -2,
  'barrier': -1, 'beautiful': 3, 'benefit': 2, 'beneficial': 2, 'betrayal': -3,
  'betrayed': -3, 'bitter': -2, 'blackout': -2, 'blame': -2, 'blessing': 2,
  'blessed': 2, 'bold': 2, 'boring': -2, 'boycott': -2, 'brave': 3,
  'breakthrough': 3, 'brilliant': 4, 'broken': -2, 'brutal': -3, 'burden': -2,
  'calm': 2, 'cancel': -2, 'cancelled': -2, 'care': 2, 'caring': 2,
  'celebrate': 3, 'celebrated': 3, 'celebration': 3, 'censor': -2,
  'censure': -2, 'challenge': -1, 'chaos': -3, 'charity': 2, 'cheerful': 2,
  'cheat': -3, 'cheated': -3, 'clean': 2, 'collapse': -3, 'comfort': 2,
  'compassion': 2, 'concern': -1, 'confident': 2, 'conflict': -2,
  'confused': -2, 'congestion': -2, 'congratulations': 4, 'corrupt': -3,
  'corruption': -3, 'courage': 2, 'crisis': -3, 'cruel': -3, 'cruelty': -3,
  'cure': 2, 'cured': 2, 'damage': -2, 'damaged': -2, 'danger': -2,
  'dangerous': -2, 'dead': -3, 'death': -3, 'deaths': -3, 'debt': -2,
  'deceive': -3, 'decline': -2, 'declining': -2, 'defeat': -2, 'deficit': -2,
  'delay': -1, 'delight': 3, 'delighted': 3, 'democracy': 2, 'denied': -2,
  'deport': -2, 'deported': -2, 'depressed': -2, 'desperate': -2,
  'destruction': -3, 'detained': -2, 'deteriorating': -3, 'devastated': -3,
  'dignity': 2, 'disappointed': -2, 'disappointment': -2, 'disaster': -3,
  'discrimination': -3, 'displaced': -2, 'disruption': -2, 'dissent': -1,
  'distress': -2, 'disturbing': -2, 'diversity': 1, 'drought': -3,
  'durable': 2, 'duty': 1, 'earthquake': -3, 'easy': 1, 'effective': 2,
  'efficient': 2, 'elation': 3, 'embarrassed': -2, 'emergency': -3,
  'emissions': -2, 'empower': 2, 'empowered': 2, 'encourage': 2,
  'enemy': -2, 'enjoy': 2, 'enjoyed': 2, 'enthusiastic': 3, 'epidemic': -3,
  'equal': 1, 'equality': 2, 'eruption': -3, 'escape': -1, 'evacuate': -2,
  'evacuated': -2, 'evil': -3, 'excellent': 4, 'excited': 3, 'exploit': -3,
  'explosion': -3, 'fair': 2, 'fairness': 2, 'failure': -3, 'famine': -3,
  'fantastic': 4, 'fear': -2, 'fearful': -2, 'fine': 1, 'flood': -3,
  'flooding': -3, 'fraud': -3, 'free': 1, 'freedom': 3, 'friendly': 2,
  'frustrated': -2, 'fuel': 0, 'fun': 2, 'generous': 3, 'genocide': -4,
  'good': 3, 'great': 3, 'grief': -3, 'growth': 2, 'guilty': -2,
  'happy': 3, 'harm': -2, 'harmful': -2, 'hate': -3, 'hated': -3,
  'heal': 2, 'healed': 2, 'health': 1, 'healthy': 2, 'heartbreaking': -3,
  'help': 2, 'helped': 2, 'hero': 2, 'heroic': 3, 'honest': 2,
  'honor': 2, 'hope': 2, 'hopeful': 2, 'horrible': -3, 'hostile': -2,
  'hunger': -2, 'hurt': -2, 'illegal': -2, 'impaired': -2, 'inadequate': -2,
  'inflation': -2, 'injustice': -3, 'innovative': 3, 'inspiring': 3,
  'invasion': -3, 'insecure': -2, 'interest': 1, 'joy': 3, 'killed': -3,
  'kindness': 3, 'laugh': 2, 'liberate': 2, 'lie': -2, 'lies': -2,
  'lonely': -2, 'loss': -2, 'love': 3, 'lovely': 3, 'misery': -3,
  'miss': -1, 'missed': -1, 'murder': -4, 'murdered': -4, 'negative': -2,
  'negotiation': 1, 'nice': 2,
  'outbreak': -3, 'pain': -2, 'panic': -3, 'pandemic': -3, 'peace': 3,
  'peaceful': 2, 'persecution': -3, 'poverty': -3, 'positive': 2,
  'praise': 2, 'protect': 2, 'proud': 2, 'protest': -2, 'protesting': -2,
  'racism': -4, 'reject': -2, 'rejected': -2, 'recession': -3, 'refugee': -2,
  'relief': 3, 'relieved': 3, 'rescue': 3, 'rescued': 3, 'respect': 2,
  'riot': -3, 'risk': -2, 'robbery': -3, 'sad': -2, 'sadness': -2,
  'safe': 1, 'scam': -3, 'scared': -2, 'scarcity': -2, 'scandal': -3,
  'shame': -2, 'shock': -2, 'shortage': -2, 'sick': -2, 'slam': -2,
  'slander': -3, 'slaughter': -4, 'sorrow': -3, 'success': 3,
  'successful': 3, 'suffer': -2, 'suffering': -3, 'support': 2,
  'supportive': 2, 'suspicious': -1, 'sustainable': 2, 'terrible': -3,
  'thankful': 2, 'threat': -2, 'thrilled': 4, 'tragedy': -3, 'tragic': -3,
  'trust': 2, 'unemployment': -2, 'unfair': -3, 'unhappy': -2,
  'unrest': -3, 'unsafe': -2, 'victory': 3, 'violence': -3, 'violent': -3,
  'vulnerable': -2, 'war': -4, 'welcome': 2, 'welfare': 2, 'wildfire': -3,
  'wonderful': 4, 'worry': -2, 'worried': -2, 'worse': -3, 'worst': -4,
  'wrong': -2, 'worthy': 2, 'improve': 2, 'improved': 2, 'improving': 2,
  'recovery': 2, 'recovering': 2, 'rebuild': 2, 'rebuilt': 2,
  'prosperity': 3, 'benefits': 2, 'opportunity': 2, 'opportunities': 2,
  'agreement': 2, 'accord': 2, 'deal': 2, 'cooperation': 2, 'solidarity': 2,
  'justice': 3, 'inclusive': 2, 'inclusion': 2, 'innovation': 2,
  'breakthroughs': 3, 'cohesive': 1, 'resilience': 2, 'resilient': 2,
  'ceasefire': 3, 'truce': 3, 'resolved': 2, 'resolution': 2,
  'negotiations': 1, 'reform': 2, 'reforms': 2, 'renewal': 2,
  'attacked': -3, 'attacks': -3, 'attack': -3, 'killing': -3,
  'killings': -3, 'kidnapped': -3, 'kidnapping': -3, 'bombing': -3,
  'bombings': -3, 'airstrike': -3, 'airstrikes': -3, 'missile': -2,
  'massacre': -4, 'shooting': -3, 'shootings': -3, 'wounded': -2,
  'injured': -2, 'injuries': -2, 'fatalities': -3, 'casualties': -3,
  'hostage': -2, 'trafficking': -3, 'abduction': -3, 'assassination': -4,
  'torture': -4, 'detention': -2,
  'harassment': -3, 'bullying': -2, 'threats': -2, 'extortion': -3,
  'occupation': -2, 'blockade': -2, 'sanctions': -1, 'disinformation': -2,
  'misinformation': -2, 'propaganda': -2, 'hateful': -3, 'terrorism': -4,
  'militants': -2, 'extremism': -3, 'coup': -3, 'assassinated': -4,
  'displacement': -2, 'homeless': -2, 'starving': -3,
  'malnutrition': -3, 'epidemics': -3, 'contamination': -3,
  'deforestation': -3, 'droughts': -3, 'wildfires': -3, 'floods': -3,
  'earthquakes': -3, 'cyclone': -3, 'typhoon': -3, 'hurricane': -3,
  'storm': -1, 'storms': -2, 'landslide': -3, 'volcano': -2,
  'heatwave': -2, 'outages': -2, 'recessionary': -3, 'layoffs': -2,
  'layoff': -2, 'closures': -2, 'closure': -2, 'crash': -3,
  'plummet': -2, 'plummeted': -3, 'surge': 2, 'soared': 2, 'rally': 2,
  'affordable': 2, 'expensive': -2, 'costly': -2, 'scarcities': -2,
  'profitable': 2, 'profit': 2, 'earnings': 1, 'donation': 2,
  'donated': 2, 'donations': 2, 'volunteer': 2, 'volunteers': 2,
  'volunteering': 2, 'restored': 2, 'restoration': 2, 'vaccinated': 2,
  'vaccination': 2, 'protection': 2, 'protective': 2, 'thriving': 3,
  'prosperous': 3, 'liberation': 2, 'celebrations': 3,
  'grateful': 2, 'gratitude': 2, 'cooperative': 2,
  'peaceful protests': 1, 'free press': 2, 'human rights': 2,
  'climate action': 2, 'public health': 1, 'food security': 2,
  'affordable housing': 2, 'renewable energy': 2, 'green energy': 2,
  'economic growth': 2, 'cost of living': -2, 'food prices': -2,
  'fuel prices': -2, 'fuel price': -2, 'climate change': -2,
  'climate crisis': -3, 'climate emergency': -3, 'humanitarian crisis': -3,
  'armed conflict': -3, 'civil war': -4, 'mass evacuation': -3,
  'red alert': -3, 'state of emergency': -3, 'martial law': -3,
  'hate speech': -3, 'fake news': -2, 'domestic violence': -3,
  'humanitarian aid': 2, 'disaster relief': 3, 'public safety': 2,
  'social justice': 3, 'peace deal': 3, 'positive news': 2,
  'excessive force': -3, 'forced displacement': -3, 'deep concern': -2,
};

// Emoji are matched as independent sentiment tokens, not as a model of irony.
const EMOJI: Record<string, number> = {
  '😀': 3, '😃': 3, '😄': 3, '😁': 3, '😊': 3, '🙂': 2, '🤗': 2,
  '😂': 2, '🥳': 3, '😍': 3, '🥰': 3, '🤩': 3, '❤': 3, '💖': 3,
  '💚': 3, '🎉': 3, '👍': 2, '🙏': 1, '🔥': 1, '🌈': 2,
  '😢': -2, '😭': -3, '😞': -2, '😔': -2, '☹': -2, '😡': -3,
  '😠': -3, '🤬': -4, '👎': -2, '😱': -2, '😨': -2, '💔': -3,
  '😰': -2, '😩': -2, '😫': -2, '😥': -2, '🤢': -3, '💀': -3,
  '☠': -3, '⚠': -2, '🚨': -1, '🕊': 3, '✊': 1, '⚡': -1,
};

const NEGATORS = new Set([
  'not', 'no', 'never', 'nobody', 'nothing', 'neither', 'nor', 'without',
  'cannot', "can't", "won't", "wouldn't", "couldn't", "didn't", "doesn't",
  "isn't", "aren't", "wasn't", "weren't", "don't", "hardly", 'barely', 'scarcely',
]);
const BOOSTERS = new Set([
  'very', 'really', 'extremely', 'incredibly', 'so', 'super', 'highly', 'deeply',
]);
// Don't mistake the many news acronyms for emotional shouting.
const ACRONYMS = new Set([
  'AI', 'API', 'UN', 'EU', 'NATO', 'UK', 'USA', 'US', 'GDP', 'CEO', 'CTO',
  'COVID', 'NASA', 'FBI', 'CIA', 'BBC', 'CNN', 'OSINT', 'HTML', 'CSS', 'URL',
  'URLS', 'HTTP', 'HTTPS', 'USB', 'SQL', 'GPU', 'CPU', 'RAM', 'FAQ', 'ID',
]);
const TOKEN_PATTERN = /[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*|[.!?;]|[\p{Extended_Pictographic}]+/gu;

interface Token { value: string; word: boolean; original: string }

function tokenize(text: string): Token[] {
  // NFKC makes composed/decomposed Unicode agree. FE0F is presentational.
  const normal = text.normalize('NFKC').replace(/\uFE0F/g, '').replace(/[’‘]/g, "'");
  return Array.from(normal.matchAll(TOKEN_PATTERN), match => {
    const original = match[0];
    return { value: original.toLocaleLowerCase('en'), word: !/^[.!?;]$/.test(original), original };
  });
}

function canonicalText(text: string): string {
  return tokenize(text).filter(token => token.word).map(token => token.value).join(' ');
}

function buildEntries(): { display: string; words: string[]; val: number }[] {
  return Object.entries({ ...LEXICON, ...EMOJI }).map(([display, val]) => ({
    display, words: canonicalText(display).split(' '), val,
  })).filter(entry => entry.words.length > 0 && entry.words.length <= 3);
}
const ENTRIES = buildEntries();

function labelFor(score: number): SentimentLabel {
  return score <= -0.1 ? 'negative' : score >= 0.1 ? 'positive' : 'neutral';
}

function clampScore(value: number): number {
  return Math.max(-1, Math.min(1, Number.isFinite(value) ? value : 0));
}

/** Optional coefficients are reserved for callers attaching engagement metadata.
 * Text alone contains no counts, so the scorer intentionally never invents them.
 * Normalisation happens before this optional model configuration is applied.
 */
export function scoreSentiment(
  text: string,
  _opts?: { weights?: EngagementWeights },
): SentimentResult {
  const tokens = tokenize(text);
  const words = tokens.filter(token => token.word).length;
  const consumed = new Set<number>();
  const matches: { word: string; val: number }[] = [];
  let raw = 0;
  for (let start = 0; start < tokens.length;) {
    if (!tokens[start].word) { start++; continue; }
    if (consumed.has(start)) { start++; continue; }
    const inSentence = (i: number) => i >= 0 && i < tokens.length && tokens[i].word;
    const precedingWords: Token[] = [];
    for (let i = start - 1; i >= 0 && inSentence(i); i--) {
      if (tokens[i].word) precedingWords.push(tokens[i]);
      if (precedingWords.length === 3) break;
    }
    const negated = precedingWords.some(token => NEGATORS.has(token.value));
    const booster = BOOSTERS.has(precedingWords[0]?.value);
    let entry: (typeof ENTRIES)[number] | undefined;
    for (let length = 3; length >= 1; length--) {
      if (!tokens.slice(start, start + length).every(token => token.word)) continue;
      const key = tokens.slice(start, start + length).map(token => token.value).join(' ');
      const candidate = ENTRIES.find(item => item.words.join(' ') === key);
      if (candidate) { entry = candidate; break; }
    }
    if (!entry) { start++; continue; }
    let value = entry.val;
    if (booster) value *= 1.5;
    if (negated) value *= -1;
    const uppercase = tokens.slice(start, start + entry.words.length).some(token =>
      token.original.length >= 3 && token.original === token.original.toUpperCase()
      && token.original !== token.value && !ACRONYMS.has(token.original));
    if (uppercase) value += Math.sign(value) * 0.5;
    matches.push({ word: tokens.slice(start, start + entry.words.length).map(t => t.value).join(' '), val: value });
    raw += value;
    for (let i = start; i < start + entry.words.length; i++) consumed.add(i);
    start += entry.words.length;
  }
  return {
    score: clampScore(raw / Math.sqrt(words + 1)),
    comparative: raw / Math.max(1, words),
    label: labelFor(clampScore(raw / Math.sqrt(words + 1))),
    matches,
  };
}

/** HTML is untrusted upstream text: remove markup before any map/feed rendering. */
export function stripHtmlDecode(html: string): string {
  const named: Record<string, string> = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  };
  return html
    .replace(/<br\s*\/?>|<\/p\s*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (entity, code: string) => {
      if (code.startsWith('#x')) {
        const n = parseInt(code.slice(2), 16);
        return Number.isFinite(n) && n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
      }
      if (code.startsWith('#')) {
        const n = Number(code.slice(1));
        return Number.isFinite(n) && n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
      }
      return named[code.toLowerCase()] ?? entity;
    })
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

const TOPIC_WORDS: Record<string, string[]> = {
  war: ['war', 'attack', 'attacks', 'airstrike', 'bombing', 'invasion', 'military', 'missile', 'drone', 'ceasefire', 'conflict'],
  protest: ['protest', 'protesters', 'riot', 'strike', 'demonstration', 'unrest', 'revolt'],
  politics: ['election', 'vote', 'government', 'parliament', 'president', 'minister', 'senator', 'corruption', 'democracy'],
  economy: ['economy', 'inflation', 'recession', 'jobs', 'unemployment', 'growth', 'tariffs', 'debt', 'fuel', 'foodprices', 'oil', 'market', 'strike'],
  health: ['health', 'covid', 'pandemic', 'vaccine', 'disease', 'outbreak', 'measles', 'cholera', 'hospital'],
  disaster: ['flood', 'floods', 'wildfire', 'wildfires', 'earthquake', 'earthquakes', 'explosion', 'cyclone', 'drought', 'eruption'],
  crime: ['crime', 'murder', 'killed', 'police', 'shooting', 'robbery', 'assault', 'corruption'],
  immigration: ['immigration', 'refugee', 'refugees', 'migrant', 'migrants', 'asylum', 'border'],
  climate: ['climate', 'emissions', 'renewable', 'solar', 'wildfire', 'flood', 'drought'],
};

/** Used for topic buckets and user-facing word clouds, never for scoring. */
export function extractTopics(text: string): string[] {
  const words = new Set(tokenize(text).filter(token => token.word).map(token => token.value));
  const topics = new Set<string>();
  for (const [topic, candidates] of Object.entries(TOPIC_WORDS)) {
    if (candidates.some(word => words.has(word))) topics.add(topic);
  }
  for (const token of tokenize(text)) {
    if (!token.word) continue;
    const tag = token.value.replace(/[^\p{L}\p{N}_-]/gu, '');
    if (tag.length >= 2 && tag.length <= 40) {
      for (const candidate of ['protest', 'protests', 'election', 'elections', 'war', 'earthquake', 'wildfire', 'flood', 'corruption', 'economy', 'jobs', 'health', 'climate']) {
        if (tag.includes(candidate)) topics.add(candidate);
      }
    }
  }
  return [...topics].sort();
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'from', 'with', 'that', 'this', 'have', 'has', 'had', 'are',
  'was', 'were', 'will', 'would', 'could', 'should', 'you', 'your', 'our', 'their',
  'about', 'into', 'more', 'than', 'just', 'been', 'being', 'they', 'them', 'his',
  'her', 'its', 'who', 'what', 'when', 'where', 'why', 'how', 'all', 'any', 'can',
  'not', 'but', 'too', 'also', 'via', 'per', 'out', 'off', 'new', 'today', 'now',
  'there', 'here', 'only', 'some', 'like', 'very', 'will', 'still', 'over', 'after',
  'before', 'says', 'said', 'news', 'http', 'https', 'www', 'com', 'one', 'two',
]);

function keywordsFor(posts: readonly SentimentPostInput[], limit = 5): string[] {
  const counts = new Map<string, number>();
  for (const post of posts) {
    const unique = new Set<string>();
    for (const token of tokenize(post.text)) {
      const word = token.value;
      if (token.word && word.length >= 3 && !STOPWORDS.has(word) && !/^\d+$/.test(word)) unique.add(word);
    }
    // Hashtags are already topic labels, but are also useful event descriptors.
    for (const token of post.text.matchAll(/#([\p{L}\p{N}_-]{2,40})/gu)) unique.add(token[1].toLocaleLowerCase('en'));
    for (const word of unique) counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit).map(([word]) => word);
}

export interface SentimentPostInput {
  text: string;
  created_at: string | Date;
  score?: number;
  weight?: number;
  reblogs_count?: number;
  favourites_count?: number;
  region?: string | null;
  lat?: number | null;
  lng?: number | null;
  tags?: readonly string[];
  topics?: readonly string[];
}

export interface AggregatedSentiment {
  region: string;
  lat: number;
  lng: number;
  posts: number;
  avg: number;
  label: SentimentLabel;
  /** Weighted 12-hour difference, using the newest post as the window anchor. */
  momentum: number;
  topKeywords: string[];
}

export interface AggregatedTopic {
  topic: string;
  posts: number;
  avg: number;
  label: SentimentLabel;
  topKeywords: string[];
}

export interface SentimentAggregation {
  regions: AggregatedSentiment[];
  topics: AggregatedTopic[];
}

/** Log compresses one viral post's influence without starving quiet communities.
 * Explicit weights are honoured; otherwise an absent count defaults to one.
 */
export function engagementWeight(post: Pick<SentimentPostInput, 'weight' | 'reblogs_count' | 'favourites_count'>): number {
  if (post.weight !== undefined) return Number.isFinite(post.weight) ? Math.max(0, post.weight) : 1;
  const safe = (n: number | undefined) => Number.isFinite(n) ? Math.max(0, n ?? 0) : 0;
  if (post.reblogs_count === undefined && post.favourites_count === undefined) return 1;
  return Math.max(1, Math.log1p(safe(post.reblogs_count) + safe(post.favourites_count)));
}

/** Latest-post anchoring makes aggregation reproducible and easy to unit test.
 * A missing bucket contributes zero; this is a sentiment change, not causality.
 */
export function aggregateSentiment(posts: readonly SentimentPostInput[]): SentimentAggregation {
  const valid = posts.flatMap(post => {
    const time = new Date(post.created_at).getTime();
    if (!Number.isFinite(time)) return [];
    const score = clampScore(post.score ?? scoreSentiment(post.text).score);
    return [{ ...post, time, score, weight: engagementWeight(post) }];
  }).sort((a, b) => b.time - a.time);
  const anchor = valid[0]?.time;
  const regionMap = new Map<string, typeof valid>();
  const topicMap = new Map<string, typeof valid>();
  for (const post of valid) {
    if (post.region && typeof post.lat === 'number' && typeof post.lng === 'number'
      && Number.isFinite(post.lat) && Number.isFinite(post.lng)
      && Math.abs(post.lat) <= 90 && Math.abs(post.lng) <= 180) {
      const rows = regionMap.get(post.region) ?? [];
      rows.push(post);
      regionMap.set(post.region, rows);
    }
    const topics = new Set([...(post.topics ?? []), ...(post.tags ?? []), ...extractTopics(post.text)]);
    for (const topic of topics) {
      if (!topic || topic.length > 60) continue;
      const rows = topicMap.get(topic) ?? [];
      rows.push(post);
      topicMap.set(topic, rows);
    }
  }
  const average = (rows: typeof valid, recent: boolean) => {
    let sum = 0;
    let weight = 0;
    for (const post of rows) {
      if (anchor === undefined) continue;
      const age = anchor - post.time;
      const outsideCurrent = age < 0 || age >= 12 * 3_600_000;
      if (recent ? outsideCurrent || age >= 24 * 3_600_000 : age >= 24 * 3_600_000) continue;
      sum += post.score * post.weight;
      weight += post.weight;
    }
    return weight > 0 ? sum / weight : 0;
  };
  const regions = [...regionMap].map(([region, rows]): AggregatedSentiment => {
    const avg = average(rows, false);
    return {
      region, lat: rows[0].lat as number, lng: rows[0].lng as number,
      posts: rows.length, avg, label: labelFor(avg),
      momentum: average(rows, true) - avg, topKeywords: keywordsFor(rows),
    };
  }).sort((a, b) => b.posts - a.posts || a.region.localeCompare(b.region));
  const topics = [...topicMap].map(([topic, rows]): AggregatedTopic => {
    const avg = average(rows, false);
    return { topic, posts: rows.length, avg, label: labelFor(avg), topKeywords: keywordsFor(rows) };
  }).sort((a, b) => b.posts - a.posts || a.topic.localeCompare(b.topic));
  return { regions, topics };
}
