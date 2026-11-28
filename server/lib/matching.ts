export type MatchDecision = 'matched' | 'needs_review' | 'rejected';

export interface MatchEvaluation {
  decision: MatchDecision;
  score: number;
  matchedTerms: string[];
  reason: string;
}

const STOP_WORDS = new Set([
  'the',
  'a',
  'an',
  'is',
  'it',
  'its',
  'my',
  'mine',
  'this',
  'that',
  'with',
  'and',
  'or',
  'for',
  'of',
  'in',
  'on',
  'at',
  'to',
  'from',
  'was',
  'i',
  'lost',
  'found',
  'has',
  'have',
  'had',
  'please',
  'help',
  'return',
  'inside',
  'there',
  'are',
  'some',
  'very',
  'really',
]);

const GENERIC_NOUNS = new Set([
  'wallet',
  'phone',
  'bag',
  'backpack',
  'bottle',
  'keys',
  'key',
  'card',
  'id',
  'laptop',
  'charger',
  'jacket',
  'umbrella',
  'glasses',
  'watch',
  'earbuds',
  'headphones',
  'notebook',
  'book',
  'item',
  'thing',
  'brown',
  'black',
  'blue',
  'red',
  'white',
  'green',
  'gray',
  'grey',
  'small',
  'big',
  'old',
  'new',
]);

const VAGUE_PHRASES = [
  "it's mine",
  'its mine',
  'that is mine',
  'belongs to me',
  'give it back',
  'i think it is mine',
  'looks like mine',
];

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

export function evaluateLostFoundClaim(params: {
  itemTitle: string;
  itemCategory: string;
  itemLocation: string;
  hiddenTraits: string;
  claimDescription: string;
}): MatchEvaluation {
  const rawClaim = params.claimDescription.trim();
  const lowerClaim = rawClaim.toLowerCase();

  if (rawClaim.length < 15) {
    return {
      decision: 'rejected',
      score: 0,
      matchedTerms: [],
      reason:
        'Claim description is too short. Provide specific identifying marks, contents, or serial details.',
    };
  }

  const claimTokens = tokenize(rawClaim);
  const specificClaimTokens = claimTokens.filter((t) => !GENERIC_NOUNS.has(t));
  const hasVaguePhrase = VAGUE_PHRASES.some((p) => lowerClaim.includes(p));

  // Reject vague generic claims like "brown wallet, it's mine"
  if (specificClaimTokens.length < 2 || (hasVaguePhrase && specificClaimTokens.length < 3)) {
    return {
      decision: 'rejected',
      score: 10,
      matchedTerms: [],
      reason:
        'Vague claim rejected. Please include specific identifying details (brand, stickers, contents, engravings, or exact room/time).',
    };
  }

  const hiddenTokens = new Set(tokenize(`${params.hiddenTraits} ${params.itemLocation}`));
  const titleTokens = new Set(tokenize(`${params.itemTitle} ${params.itemCategory}`));

  // Distinctive hidden trait matches carry high weight; generic item title overlap alone is not enough
  const matchedHidden: string[] = [];
  const matchedSpecificHidden: string[] = [];

  for (const token of new Set(claimTokens)) {
    if (hiddenTokens.has(token)) {
      matchedHidden.push(token);
      if (!GENERIC_NOUNS.has(token) && !titleTokens.has(token)) {
        matchedSpecificHidden.push(token);
      }
    }
  }

  const hiddenPoolSize = Math.max(
    1,
    [...hiddenTokens].filter((t) => !GENERIC_NOUNS.has(t)).length,
  );
  const specificRatio = matchedSpecificHidden.length / hiddenPoolSize;
  const totalOverlap = matchedHidden.length;

  let score = Math.min(
    100,
    Math.round(matchedSpecificHidden.length * 24 + specificRatio * 40 + totalOverlap * 5),
  );

  // Cap score if no hidden-trait-specific match was found
  if (matchedSpecificHidden.length === 0) {
    score = Math.min(score, 32);
    return {
      decision: 'rejected',
      score,
      matchedTerms: matchedHidden,
      reason:
        'Description did not match the private verification traits recorded for this item.',
    };
  }

  if (matchedSpecificHidden.length >= 2 && score >= 65) {
    return {
      decision: 'matched',
      score,
      matchedTerms: matchedSpecificHidden,
      reason: `Strong verification match across ${matchedSpecificHidden.length} distinctive item traits. Ready for staff handoff.`,
    };
  }

  return {
    decision: 'needs_review',
    score: Math.max(40, score),
    matchedTerms: matchedSpecificHidden,
    reason:
      'Partial trait match detected. Queued for manual staff verification before release.',
  };
}
