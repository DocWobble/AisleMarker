import type { z } from 'zod';
import type { coverage as v4Coverage } from '../contracts/v4/operations.ts';
import type { CatalogQuery } from '../providers/types.ts';
import type { NormalizedObservation } from '../providers/observation.ts';

type CoverageRow = z.infer<typeof v4Coverage>;
type Constraint = CatalogQuery['constraints'][number];
type ResultEvidence = { satisfied: boolean; unknown: boolean };
type Filtered = { item: NormalizedObservation; index: number; preferenceScore: number };

const MAX_INPUT = 800;
const MAX_WARNINGS = 30;

function finiteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function wholeTermPattern(term: string): RegExp {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<!\\w)${escaped}(?!\\w)`, 'i');
}

function hasWholeTerm(term: string, text: string): boolean {
  return wholeTermPattern(term).test(text);
}

function hasNegativeFeature(term: string, text: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const negativeBefore = new RegExp(`(?<!\\w)(?:no|not|without|unsupported)\\s+${escaped}(?!\\w)`, 'i');
  const negativeAfter = new RegExp(`(?<!\\w)${escaped}\\s*[:=-]?\\s*(?:no|not supported|unsupported|absent)\\b`, 'i');
  return negativeBefore.test(text) || negativeAfter.test(text);
}

function attributeEvidence(item: NormalizedObservation): string[] {
  return item.attributes.map(attribute => `${attribute.name}: ${attribute.value}`);
}

function containsExcludedTerm(item: NormalizedObservation, terms: readonly string[]): boolean {
  const fields = [item.title ?? '', item.description ?? '', ...attributeEvidence(item)];
  return terms.some(term => fields.some(field => hasWholeTerm(term, field)));
}

function positiveFeature(item: NormalizedObservation, term: string): boolean {
  const attributes = attributeEvidence(item);
  return attributes.some(value => hasWholeTerm(term, value)) &&
    !attributes.some(value => hasNegativeFeature(term, value));
}

function featureUnknown(item: NormalizedObservation, term: string): boolean {
  const attributes = attributeEvidence(item);
  const positive = attributes.some(value => hasWholeTerm(term, value));
  const negative = attributes.some(value => hasNegativeFeature(term, value));
  return !positive && !negative;
}

function signalValue(item: NormalizedObservation, key: string): { found: boolean; value: string | number | boolean | null } {
  const signal = item.signals.find(candidate => candidate.key === key);
  return signal === undefined ? { found: false, value: null } : { found: true, value: signal.value };
}

function evaluateConstraint(item: NormalizedObservation, constraint: Constraint): ResultEvidence {
  const signal = signalValue(item, constraint.key);
  const expected = constraint.value;
  const actual = signal.value;
  if (!signal.found || actual === null) return { satisfied: false, unknown: true };

  switch (constraint.operator) {
    case 'eq':
      if (typeof actual !== typeof expected) return { satisfied: false, unknown: true };
      return { satisfied: actual === expected, unknown: false };
    case 'gte':
    case 'gt':
    case 'lte':
    case 'lt':
      if (!finiteNumber(actual) || !finiteNumber(expected)) return { satisfied: false, unknown: true };
      if (constraint.operator === 'gte') return { satisfied: actual >= expected, unknown: false };
      if (constraint.operator === 'gt') return { satisfied: actual > expected, unknown: false };
      if (constraint.operator === 'lte') return { satisfied: actual <= expected, unknown: false };
      return { satisfied: actual < expected, unknown: false };
    case 'contains':
      if (typeof actual !== 'string' || typeof expected !== 'string') return { satisfied: false, unknown: true };
      return { satisfied: actual.toLowerCase().includes(expected.toLowerCase()), unknown: false };
  }
}

function warningList(existing: readonly string[], additions: readonly string[]): string[] {
  return [...new Set([...existing, ...additions])].slice(0, MAX_WARNINGS);
}

function pushCoverage(rows: CoverageRow[], criterion: string, note: string, input: readonly NormalizedObservation[],
  unknown: (item: NormalizedObservation) => boolean, excluded: (item: NormalizedObservation) => boolean): void {
  rows.push({
    criterion, enforcement: 'local', unknown_count: input.filter(unknown).length,
    excluded_count: input.filter(excluded).length, note,
  });
}

function compareNumeric(left: number | null, right: number | null, descending: boolean): number {
  const leftMissing = left === null || !finiteNumber(left);
  const rightMissing = right === null || !finiteNumber(right);
  if (leftMissing && rightMissing) return 0;
  if (leftMissing) return 1;
  if (rightMissing) return -1;
  return descending ? right! - left! : left! - right!;
}

/** Apply local evidence filters to already normalized observations. */
export function filterObservations(input: readonly NormalizedObservation[], query: CatalogQuery): {
  items: NormalizedObservation[];
  coverage: CoverageRow[];
} {
  if (!Array.isArray(input) || input.length > MAX_INPUT) throw new Error('CATALOG_FILTER_LIMIT');

  const currencyMismatch = (item: NormalizedObservation) => item.currency !== query.currency;
  const budgetRequested = query.budget_min !== undefined || query.budget_max !== undefined;
  const ratingRequested = query.min_rating !== undefined;
  const reviewCountRequested = query.min_review_count !== undefined;
  const requiredFeatures = query.required_features;
  const preferredFeatures = query.preferred_features;
  const featureRequested = requiredFeatures.length > 0 || preferredFeatures.length > 0;
  const excludedTerms = query.excluded_terms;
  const constraintsByKey = new Map<string, Constraint[]>();
  for (const constraint of query.constraints) {
    const group = constraintsByKey.get(constraint.key);
    if (group) group.push(constraint);
    else constraintsByKey.set(constraint.key, [constraint]);
  }

  const coverage: CoverageRow[] = [];
  if (budgetRequested) {
    pushCoverage(coverage, 'budget', `Numeric ${query.currency} bounds apply to the retrieved subset; missing or mismatched currency values are unknown and excluded.`,
      input,
      item => currencyMismatch(item) || !finiteNumber(item.price),
      item => currencyMismatch(item) || !finiteNumber(item.price) ||
        (query.budget_min !== undefined && item.price < query.budget_min) ||
        (query.budget_max !== undefined && item.price > query.budget_max));
  }
  if (ratingRequested) {
    pushCoverage(coverage, 'rating', 'Rating thresholds apply to the retrieved subset; missing values are unknown and excluded.', input,
      item => currencyMismatch(item) || !finiteNumber(item.rating),
      item => currencyMismatch(item) || !finiteNumber(item.rating) ||
        (query.rating_comparison === 'gt' ? item.rating <= query.min_rating! : item.rating < query.min_rating!));
  }
  if (reviewCountRequested) {
    pushCoverage(coverage, 'review_count', 'Review minimums apply to the retrieved subset; missing values are unknown and excluded.', input,
      item => currencyMismatch(item) || !finiteNumber(item.reviewCount),
      item => currencyMismatch(item) || !finiteNumber(item.reviewCount) || item.reviewCount < query.min_review_count!);
  }
  pushCoverage(coverage, 'sponsored', `Known sponsored rows follow the selected policy; unknown sponsorship follows the separate unknown policy. Rows in a currency other than ${query.currency} are excluded.`, input,
    item => item.sponsored === null,
    item => query.exclude_sponsored && item.sponsored === true || query.unknown_sponsorship === 'exclude' && item.sponsored === null);

  if (featureRequested) {
    pushCoverage(coverage, 'features', 'Feature checks use positive whole-term evidence in returned attributes only; missing required evidence is unknown and excluded, while explicit negatives fail required terms.', input,
      item => [...requiredFeatures, ...preferredFeatures].some(term => featureUnknown(item, term)),
      item => requiredFeatures.some(term => !positiveFeature(item, term)));
  }
  if (excludedTerms.length > 0) {
    pushCoverage(coverage, 'excluded_terms', 'Whole-term exclusions inspect returned title, description, and attributes in the retrieved subset.', input,
      () => false,
      item => containsExcludedTerm(item, excludedTerms));
  }

  for (const [key, group] of constraintsByKey) {
    pushCoverage(coverage, key, 'Constraint evidence is evaluated on the retrieved subset; required unknown or mismatched values are excluded, while optional failures remain unverified.', input,
      item => {
        const evaluations = group.map(constraint => evaluateConstraint(item, constraint));
        return group.some((constraint, index) => evaluations[index]!.unknown ||
          !constraint.required && !evaluations[index]!.satisfied);
      },
      item => group.some(constraint => constraint.required && !evaluateConstraint(item, constraint).satisfied));
  }

  const filtered: Filtered[] = [];
  input.forEach((item, index) => {
    const currencyIsMismatch = currencyMismatch(item);
    const additions: string[] = [];

    const pricePass = !budgetRequested || !currencyIsMismatch && finiteNumber(item.price) &&
      (query.budget_min === undefined || item.price >= query.budget_min) &&
      (query.budget_max === undefined || item.price <= query.budget_max);
    const ratingPass = !ratingRequested || !currencyIsMismatch && finiteNumber(item.rating) &&
      (query.rating_comparison === 'gt' ? item.rating > query.min_rating! : item.rating >= query.min_rating!);
    const reviewPass = !reviewCountRequested || !currencyIsMismatch && finiteNumber(item.reviewCount) &&
      item.reviewCount >= query.min_review_count!;
    const sponsorshipPass = !(query.exclude_sponsored && item.sponsored === true) &&
      !(query.unknown_sponsorship === 'exclude' && item.sponsored === null);

    let preferenceScore = 0;
    const requiredPass = requiredFeatures.every(term => positiveFeature(item, term));
    for (const term of preferredFeatures) {
      if (positiveFeature(item, term)) preferenceScore += 1;
      else additions.push(`Preferred feature ${term} is unverified in returned attributes.`);
    }
    const excludedTermPass = !containsExcludedTerm(item, excludedTerms);
    const constraintPass = [...constraintsByKey.values()].flat().every(constraint => {
      const evaluation = evaluateConstraint(item, constraint);
      if (!evaluation.satisfied && !constraint.required) additions.push(`Optional constraint ${constraint.key} is unverified in returned data.`);
      return !constraint.required || evaluation.satisfied;
    });

    if (!currencyIsMismatch && pricePass && ratingPass && reviewPass && sponsorshipPass && requiredPass && excludedTermPass && constraintPass) {
      filtered.push({ item: { ...item, warnings: warningList(item.warnings, additions) }, index, preferenceScore });
    }
  });

  filtered.sort((left, right) => {
    if (query.sort === 'price_asc') return compareNumeric(left.item.price, right.item.price, false) || left.index - right.index;
    if (query.sort === 'price_desc') return compareNumeric(left.item.price, right.item.price, true) || left.index - right.index;
    if (query.sort === 'rating_desc') return compareNumeric(left.item.rating, right.item.rating, true) || left.index - right.index;
    if (query.sort === 'relevance') return right.preferenceScore - left.preferenceScore || left.index - right.index;
    return left.index - right.index;
  });

  return { items: filtered.map(value => value.item), coverage };
}
