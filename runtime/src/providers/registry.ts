import { key, text } from '../contracts/v4/common.ts';
import { query as querySchema } from '../contracts/v4/operations.ts';
import { approvedUrl } from './urls.ts';
import type {
  CatalogQuery, CatalogSort, ConstraintOperator, ProviderDescriptor, ProviderRegistration, ProviderSelection,
} from './types.ts';
import type { UrlPolicy } from './urls.ts';

const constraintOperators = new Set<ConstraintOperator>(['eq', 'gte', 'gt', 'lte', 'lt', 'contains']);
const catalogSorts = new Set<CatalogSort>(['relevance', 'price_asc', 'price_desc', 'rating_desc', 'newest']);
const urlKey = /^[A-Za-z0-9_.:-]{1,80}$/u;
const version = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/u;

function invalidProvider(): never {
  throw new Error('INVALID_PROVIDER');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function hasOnlyKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Reflect.ownKeys(value).every(key => {
    if (typeof key !== 'string' || !allowed.includes(key)) return false;
    const property = Object.getOwnPropertyDescriptor(value, key);
    return property !== undefined && property.enumerable && Object.hasOwn(property, 'value');
  });
}

function plainArray(value: unknown): value is unknown[] {
  if (!Array.isArray(value)) return false;
  const keys = Reflect.ownKeys(value);
  return keys.length === value.length + 1 && keys.every(key => {
    if (key === 'length') return true;
    if (typeof key !== 'string' || !/^(?:0|[1-9][0-9]*)$/u.test(key) || Number(key) >= value.length) return false;
    const property = Object.getOwnPropertyDescriptor(value, key);
    return property !== undefined && property.enumerable && Object.hasOwn(property, 'value');
  });
}

function validKey(value: unknown): value is string {
  return typeof value === 'string' && key.safeParse(value).success;
}

function validText(value: unknown, max: number): value is string {
  return typeof value === 'string' && text(max).safeParse(value).success;
}

function validUrlPolicy(value: unknown, allowDenyAll: boolean): value is UrlPolicy {
  if (!isRecord(value) || !hasOnlyKeys(value, ['hosts', 'pathPrefixes', 'queryKeys', 'maxLength'])) return false;
  const { hosts, pathPrefixes, queryKeys, maxLength } = value;
  if (!plainArray(hosts) || hosts.length > 16 || !hosts.every(host => typeof host === 'string' && host.length <= 253) ||
    new Set(hosts).size !== hosts.length) return false;
  if (!plainArray(pathPrefixes) || pathPrefixes.length > 16 ||
    !pathPrefixes.every(prefix => typeof prefix === 'string' && prefix.length <= 500) ||
    new Set(pathPrefixes).size !== pathPrefixes.length) return false;
  if (!plainArray(queryKeys) || queryKeys.length > 64 ||
    !queryKeys.every(keyValue => typeof keyValue === 'string' && urlKey.test(keyValue)) ||
    new Set(queryKeys).size !== queryKeys.length) return false;
  if (maxLength !== undefined && (!Number.isInteger(maxLength) || (maxLength as number) < 1 || (maxLength as number) > 8192)) return false;

  const bothEmpty = hosts.length === 0 && pathPrefixes.length === 0;
  if (bothEmpty) return allowDenyAll && queryKeys.length === 0;
  if (hosts.length === 0 || pathPrefixes.length === 0) return false;
  return hosts.every(host => pathPrefixes.every(prefix => approvedUrl(`https://${host}${prefix}`, value as unknown as UrlPolicy) !== null));
}

function validMerchant(value: unknown): boolean {
  if (!isRecord(value) || !hasOnlyKeys(value, [
    'id', 'label', 'countries', 'currencies', 'destinationPolicy', 'imagePolicy', 'affiliateRequired',
  ])) return false;
  return validKey(value.id) && validText(value.label, 120) &&
    plainArray(value.countries) && value.countries.length >= 1 && value.countries.length <= 32 &&
    value.countries.every(country => typeof country === 'string' && /^[A-Z]{2}$/u.test(country)) &&
    new Set(value.countries).size === value.countries.length &&
    plainArray(value.currencies) && value.currencies.length >= 1 && value.currencies.length <= 32 &&
    value.currencies.every(currency => typeof currency === 'string' && /^[A-Z]{3}$/u.test(currency)) &&
    new Set(value.currencies).size === value.currencies.length &&
    validUrlPolicy(value.destinationPolicy, false) && validUrlPolicy(value.imagePolicy, true) &&
    typeof value.affiliateRequired === 'boolean';
}

function validDescriptor(value: unknown): value is ProviderDescriptor {
  if (!isRecord(value) || !hasOnlyKeys(value, [
    'id', 'version', 'merchants', 'apiPolicy', 'constraints', 'nativeSorts', 'maxPageSize', 'ttlMs',
  ])) return false;
  if (!validKey(value.id) || typeof value.version !== 'string' || !version.test(value.version) ||
    !plainArray(value.merchants) || value.merchants.length < 1 || value.merchants.length > 8 ||
    !value.merchants.every(validMerchant) || !uniqueBy(value.merchants, merchant => (merchant as { id: string }).id) ||
    !validUrlPolicy(value.apiPolicy, false) || !isRecord(value.constraints) || Reflect.ownKeys(value.constraints).length > 64 ||
    Reflect.ownKeys(value.constraints).some(constraintKey => {
      if (typeof constraintKey !== 'string') return true;
      const property = Object.getOwnPropertyDescriptor(value.constraints as object, constraintKey);
      return property === undefined || !property.enumerable || !Object.hasOwn(property, 'value');
    }) ||
    !plainArray(value.nativeSorts) || value.nativeSorts.length < 1 || value.nativeSorts.length > 5 ||
    !value.nativeSorts.every(sort => typeof sort === 'string' && catalogSorts.has(sort as CatalogSort)) ||
    !uniqueBy(value.nativeSorts, sort => sort) || !value.nativeSorts.includes('relevance') ||
    !Number.isInteger(value.maxPageSize) || (value.maxPageSize as number) < 1 || (value.maxPageSize as number) > 100 ||
    !Number.isInteger(value.ttlMs) || (value.ttlMs as number) < 1 || (value.ttlMs as number) > 86_400_000) return false;

  for (const constraintKey of Reflect.ownKeys(value.constraints)) {
    if (typeof constraintKey !== 'string') return false;
    const operators = value.constraints[constraintKey];
    if (!validKey(constraintKey) || !plainArray(operators) || operators.length < 1 || operators.length > 6 ||
      !operators.every(operator => typeof operator === 'string' && constraintOperators.has(operator as ConstraintOperator)) ||
      !uniqueBy(operators, operator => operator)) return false;
  }
  return true;
}

function uniqueBy(values: readonly unknown[], keyOf: (value: unknown) => unknown): boolean {
  const keys = values.map(keyOf);
  return new Set(keys).size === keys.length;
}

function containsSecret(value: unknown, secrets: readonly string[], skipQueryKeyNames = false): boolean {
  if (typeof value === 'string') return !skipQueryKeyNames && secrets.some(secret => value.includes(secret));
  if (Array.isArray(value)) return value.some(item => containsSecret(item, secrets, skipQueryKeyNames));
  if (!isRecord(value)) return false;
  for (const [keyName, child] of Object.entries(value)) {
    if (secrets.some(secret => keyName.includes(secret))) return true;
    if (keyName === 'queryKeys' && Array.isArray(child)) continue;
    if (containsSecret(child, secrets)) return true;
  }
  return false;
}

function cloneAndFreeze<T>(value: T): T {
  if (Array.isArray(value)) return Object.freeze(value.map(item => cloneAndFreeze(item))) as T;
  if (isRecord(value)) {
    const copy: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const [keyName, child] of Object.entries(value)) copy[keyName] = cloneAndFreeze(child);
    return Object.freeze(copy) as T;
  }
  return value;
}

function snapshotRegistration(value: unknown): ProviderRegistration {
  if (!isRecord(value) || !hasOnlyKeys(value, ['adapter', 'enabled', 'secrets']) || typeof value.enabled !== 'boolean' ||
    !plainArray(value.secrets) || value.secrets.length > 32 ||
    !value.secrets.every(secret => typeof secret === 'string' && secret.length >= 1 && secret.length <= 8192) ||
    new Set(value.secrets).size !== value.secrets.length || !isRecord(value.adapter) ||
    !hasOnlyKeys(value.adapter, ['descriptor', 'searchPage', 'buildDestination']) || typeof value.adapter.searchPage !== 'function' ||
    (value.adapter.buildDestination !== undefined && typeof value.adapter.buildDestination !== 'function') ||
    !validDescriptor(value.adapter.descriptor)) return invalidProvider();

  const secrets = value.secrets as string[];
  if (containsSecret(value.adapter.descriptor, secrets)) return invalidProvider();
  const descriptor = cloneAndFreeze(value.adapter.descriptor);
  const adapter = Object.freeze({
    descriptor,
    searchPage: value.adapter.searchPage,
    ...(value.adapter.buildDestination === undefined ? {} : { buildDestination: value.adapter.buildDestination }),
  });
  return Object.freeze({ adapter, enabled: value.enabled, secrets: Object.freeze([...secrets]) }) as ProviderRegistration;
}

export class ProviderRegistry {
  readonly registrations!: readonly ProviderRegistration[];
  readonly #byId!: ReadonlyMap<string, ProviderRegistration>;

  constructor(registrations: readonly ProviderRegistration[]) {
    try {
      if (!Array.isArray(registrations) || registrations.length > 32) return invalidProvider();
      const snapshot = registrations.map(snapshotRegistration);
      const ids = snapshot.map(registration => registration.adapter.descriptor.id);
      if (new Set(ids).size !== ids.length || snapshot.filter(registration => registration.enabled).length > 8) invalidProvider();
      this.registrations = Object.freeze(snapshot);
      this.#byId = new Map(snapshot.map(registration => [registration.adapter.descriptor.id, registration]));
    } catch {
      return invalidProvider();
    }
  }

  get(id: string): ProviderRegistration | undefined {
    if (typeof id !== 'string') return undefined;
    return this.#byId.get(id);
  }

  select(query: CatalogQuery): ProviderSelection[] {
    let parsed: CatalogQuery;
    try {
      parsed = querySchema.parse(query);
    } catch {
      throw new Error('INVALID_INPUT');
    }
    const selections: ProviderSelection[] = [];
    for (const registration of this.registrations) {
      if (!registration.enabled) continue;
      const eligible = registration.adapter.descriptor.merchants.filter(merchant =>
        merchant.countries.includes(parsed.country) && merchant.currencies.includes(parsed.currency) &&
        (parsed.merchant_filter.length === 0 || parsed.merchant_filter.includes(merchant.id)));
      if (eligible.length === 0) continue;
      const descriptorConstraints = registration.adapter.descriptor.constraints;
      const unsupportedConstraints = [...new Set(parsed.constraints.filter(constraint => constraint.required &&
        (!Object.hasOwn(descriptorConstraints, constraint.key) ||
          !(descriptorConstraints[constraint.key] as readonly ConstraintOperator[]).includes(constraint.operator)))
        .map(constraint => constraint.key))];
      selections.push(Object.freeze({ registration, merchants: Object.freeze(eligible),
        unsupportedConstraints: Object.freeze(unsupportedConstraints) }));
    }
    return selections;
  }
}
