import type { ArticleInfo, GeniosResultCandidate } from './types.js'

const GERMAN_STOPWORDS = new Set([
  'ab',
  'aber',
  'alle',
  'allem',
  'allen',
  'aller',
  'alles',
  'als',
  'also',
  'am',
  'an',
  'ander',
  'andere',
  'anderem',
  'anderen',
  'anderer',
  'anderes',
  'anderm',
  'andern',
  'anders',
  'auch',
  'auf',
  'aus',
  'bei',
  'beim',
  'bin',
  'bis',
  'bist',
  'da',
  'dabei',
  'dadurch',
  'dafür',
  'dagegen',
  'daher',
  'damit',
  'danach',
  'dann',
  'darauf',
  'daraus',
  'darf',
  'darin',
  'darum',
  'darunter',
  'das',
  'dass',
  'daß',
  'davon',
  'davor',
  'dazu',
  'dein',
  'deine',
  'deinem',
  'deinen',
  'deiner',
  'deines',
  'dem',
  'demselben',
  'den',
  'denen',
  'denn',
  'denselben',
  'der',
  'deren',
  'derer',
  'derselbe',
  'derselben',
  'des',
  'desselben',
  'dessen',
  'dich',
  'die',
  'dies',
  'diese',
  'dieselbe',
  'dieselben',
  'diesem',
  'diesen',
  'dieser',
  'dieses',
  'dir',
  'doch',
  'dort',
  'du',
  'durch',
  'ein',
  'eine',
  'einem',
  'einen',
  'einer',
  'eines',
  'einig',
  'einige',
  'einigem',
  'einigen',
  'einiger',
  'einiges',
  'einmal',
  'er',
  'es',
  'etwa',
  'etwas',
  'euch',
  'euer',
  'eure',
  'eurem',
  'euren',
  'eurer',
  'eures',
  'falls',
  'für',
  'fuer',
  'ganz',
  'gar',
  'gegen',
  'geht',
  'gibt',
  'habe',
  'haben',
  'hat',
  'hatte',
  'hatten',
  'hier',
  'hin',
  'hinter',
  'ich',
  'ihm',
  'ihn',
  'ihnen',
  'ihr',
  'ihre',
  'ihrem',
  'ihren',
  'ihrer',
  'ihres',
  'im',
  'in',
  'indem',
  'ins',
  'ist',
  'ja',
  'je',
  'jede',
  'jedem',
  'jeden',
  'jeder',
  'jedes',
  'jedoch',
  'jene',
  'jenem',
  'jenen',
  'jener',
  'jenes',
  'jetzt',
  'kann',
  'kannst',
  'kein',
  'keine',
  'keinem',
  'keinen',
  'keiner',
  'keines',
  'können',
  'könnte',
  'koennen',
  'koennte',
  'machen',
  'mal',
  'man',
  'manche',
  'manchem',
  'manchen',
  'mancher',
  'manches',
  'mehr',
  'mein',
  'meine',
  'meinem',
  'meinen',
  'meiner',
  'meines',
  'mich',
  'mir',
  'mit',
  'muss',
  'muß',
  'musste',
  'müssen',
  'nach',
  'nachdem',
  'nicht',
  'nichts',
  'noch',
  'nun',
  'nur',
  'ob',
  'oder',
  'ohne',
  'sehr',
  'sei',
  'sein',
  'seine',
  'seinem',
  'seinen',
  'seiner',
  'seines',
  'selbst',
  'sich',
  'sie',
  'sind',
  'so',
  'sogar',
  'solche',
  'solchem',
  'solchen',
  'solcher',
  'solches',
  'soll',
  'sollen',
  'sollte',
  'sollten',
  'sondern',
  'sonst',
  'sowie',
  'über',
  'ueber',
  'um',
  'und',
  'uns',
  'unser',
  'unsere',
  'unserem',
  'unseren',
  'unserer',
  'unseres',
  'unter',
  'viel',
  'viele',
  'vom',
  'von',
  'vor',
  'während',
  'waehrend',
  'wann',
  'war',
  'waren',
  'warst',
  'warum',
  'was',
  'weg',
  'wegen',
  'weil',
  'weiter',
  'welche',
  'welchem',
  'welchen',
  'welcher',
  'welches',
  'wem',
  'wen',
  'wenn',
  'wer',
  'werde',
  'werden',
  'werdet',
  'weshalb',
  'wie',
  'wieder',
  'wieso',
  'will',
  'wir',
  'wird',
  'wirst',
  'wo',
  'woher',
  'wohin',
  'wollen',
  'wollte',
  'würde',
  'würden',
  'wuerde',
  'wuerden',
  'zu',
  'zum',
  'zur',
  'zwar',
  'zwischen',
])

export function extractKeywords(text?: string | null): string[] {
  if (!text) {
    return []
  }
  const tokens = text
    .toLowerCase()
    .split(/[^a-z0-9äöüßéèêàáâîïôùûçñ]+/)
    .filter((token) => token.length >= 2 && !GERMAN_STOPWORDS.has(token))

  const seen = new Set<string>()
  const unique: string[] = []
  for (const token of tokens) {
    if (!seen.has(token)) {
      seen.add(token)
      unique.push(token)
    }
  }
  return unique
}

export function isValidSearchQuery(
  query?: string | null,
  minKeywords = 2,
): boolean {
  return extractKeywords(query).length >= minKeywords
}

type OverlapResult = {
  matched: number
  total: number
  ratio: number
}

function computeOverlap(
  targetKeywords: string[],
  candidateSet: Set<string>,
): OverlapResult {
  const total = targetKeywords.length
  if (total === 0) {
    return { matched: 0, total: 0, ratio: 0 }
  }
  let matched = 0
  for (const kw of targetKeywords) {
    if (candidateSet.has(kw)) {
      matched += 1
    }
  }
  return { matched, total, ratio: matched / total }
}

function meetsPrimaryThreshold(overlap: OverlapResult): boolean {
  if (overlap.total < 2) {
    return false
  }
  if (overlap.total === 2) {
    return overlap.matched === 2
  }
  if (overlap.total === 3) {
    return overlap.matched >= 2
  }
  return overlap.matched >= 3 && overlap.ratio >= 0.42
}

export type ScoredGeniosMatch = {
  candidate: GeniosResultCandidate
  passed: boolean
  score: number
  primaryRatio: number
  titleRatio: number
  teaserRatio: number
  matchedCount: number
  totalKeywords: number
}

export function scoreGeniosCandidate(
  candidate: GeniosResultCandidate,
  articleInfo?: ArticleInfo,
): ScoredGeniosMatch {
  const titleText = [candidate.supertitle, candidate.title]
    .filter(Boolean)
    .join(' ')
  const combinedText = [
    candidate.supertitle,
    candidate.title,
    candidate.preview,
  ]
    .filter(Boolean)
    .join(' ')

  const titleSet = new Set(extractKeywords(titleText))
  const combinedSet = new Set(extractKeywords(combinedText))

  const queryKeywords = extractKeywords(articleInfo?.query)
  const headlineKeywords = extractKeywords(articleInfo?.headline)
  const teaserKeywords = extractKeywords(articleInfo?.teaser)

  const targets: string[][] = []
  if (headlineKeywords.length >= 2) {
    targets.push(headlineKeywords)
  }
  if (queryKeywords.length >= 2) {
    targets.push(queryKeywords)
  }

  let bestCombined: OverlapResult = { matched: 0, total: 0, ratio: 0 }
  let bestTitle: OverlapResult = { matched: 0, total: 0, ratio: 0 }
  let primaryPassed = false

  for (const target of targets) {
    const combinedOverlap = computeOverlap(target, combinedSet)
    const titleOverlap = computeOverlap(target, titleSet)
    const passes = meetsPrimaryThreshold(combinedOverlap)
    const isBetter =
      (passes && !primaryPassed) ||
      (passes === primaryPassed &&
        (combinedOverlap.ratio > bestCombined.ratio ||
          (combinedOverlap.ratio === bestCombined.ratio &&
            titleOverlap.ratio > bestTitle.ratio)))
    if (isBetter) {
      bestCombined = combinedOverlap
      bestTitle = titleOverlap
      primaryPassed = passes
    }
  }

  const teaserOverlap =
    teaserKeywords.length >= 3
      ? computeOverlap(teaserKeywords, combinedSet)
      : { matched: 0, total: 0, ratio: 0 }

  // Allow strong teaser/preview match to rescue heavily rewritten headlines if at least 1 primary keyword also matches
  const teaserRescued =
    teaserOverlap.total >= 4 &&
    teaserOverlap.matched >= 4 &&
    teaserOverlap.ratio >= 0.5 &&
    bestCombined.matched >= 1

  const passed = primaryPassed || teaserRescued

  const score =
    teaserOverlap.total >= 3
      ? bestCombined.ratio * 0.65 +
        bestTitle.ratio * 0.25 +
        teaserOverlap.ratio * 0.1
      : bestCombined.ratio * 0.7 + bestTitle.ratio * 0.3

  return {
    candidate,
    passed,
    score,
    primaryRatio: bestCombined.ratio,
    titleRatio: bestTitle.ratio,
    teaserRatio: teaserOverlap.ratio,
    matchedCount: bestCombined.matched,
    totalKeywords: bestCombined.total,
  }
}

export function selectBestGeniosMatch(
  candidates: GeniosResultCandidate[],
  articleInfo?: ArticleInfo,
): { best: ScoredGeniosMatch | null; scored: ScoredGeniosMatch[] } {
  const validCandidates = candidates.filter(
    (c) => typeof c.href === 'string' && c.href.trim().length > 0,
  )
  const scored = validCandidates.map((c) =>
    scoreGeniosCandidate(c, articleInfo),
  )

  const passing = scored
    .filter((entry) => entry.passed)
    .sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score
      }
      if (b.titleRatio !== a.titleRatio) {
        return b.titleRatio - a.titleRatio
      }
      return b.matchedCount - a.matchedCount
    })

  return {
    best: passing.length > 0 ? passing[0] : null,
    scored,
  }
}
