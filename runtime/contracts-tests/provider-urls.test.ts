import { afterEach, describe, expect, it, vi } from 'vitest';
import { approvedUrl, type UrlPolicy } from '../src/providers/urls.ts';

const basePolicy: UrlPolicy = {
  hosts: ['shop.example.test'],
  pathPrefixes: ['/products/'],
  queryKeys: ['lang', 'variant'],
};

afterEach(() => vi.restoreAllMocks());

describe('provider URL policy helper', () => {
  it('accepts exact HTTPS host/path/query policy and returns parsed canonical href', () => {
    expect(approvedUrl('https://SHOP.Example.test/products/item?lang=en&variant=blue', basePolicy))
      .toBe('https://shop.example.test/products/item?lang=en&variant=blue');
  });

  it('allows a no-query URL when the query-key allowlist is empty, but rejects a query', () => {
    const policy = { ...basePolicy, queryKeys: [] };
    expect(approvedUrl('https://shop.example.test/products/item', policy))
      .toBe('https://shop.example.test/products/item');
    expect(approvedUrl('https://shop.example.test/products/item?x=1', policy)).toBeNull();
  });

  it.each([
    'https://other.example.test/products/item',
    'https://sub.shop.example.test/products/item',
    'https://shop.example.test.evil.test/products/item',
    'https://user@shop.example.test/products/item',
    'https://user%40name@shop.example.test/products/item',
    'https://shop.example.test:443/products/item',
    'https://shop.example.test/products/item#section',
    'http://shop.example.test/products/item',
    'HTTPS://shop.example.test/products/item',
    'https://shop.example.test/products/item with-space',
    'https://shop.example.test/products/item\\other',
    'https://shop.example.test/products/item\u0001',
    'https://shop%2eexample.test/products/item',
    'https://shop.exämple.test/products/item',
    'https://shop.example.test./products/item',
  ])('rejects disallowed URL syntax or authority: %s', value => {
    expect(approvedUrl(value, basePolicy)).toBeNull();
  });

  it.each([
    'https://localhost/products/item',
    'https://shop.localhost/products/item',
    'https://127.0.0.1/products/item',
    'https://2130706433/products/item',
    'https://0177.0.0.1/products/item',
    'https://0x7f000001/products/item',
    'https://[::1]/products/item',
  ])('rejects localhost and numeric IP host forms: %s', value => {
    expect(approvedUrl(value, basePolicy)).toBeNull();
  });

  it.each([
    { ...basePolicy, hosts: ['*.example.test'] },
    { ...basePolicy, hosts: ['example.test:443'] },
    { ...basePolicy, hosts: ['example..test'] },
    { ...basePolicy, hosts: ['-shop.example.test'] },
    { ...basePolicy, hosts: ['shop.example.test.'] },
    { ...basePolicy, hosts: ['127.0.0.1'] },
    { ...basePolicy, hosts: ['shop.localhost'] },
    { ...basePolicy, hosts: [] },
    { ...basePolicy, pathPrefixes: [] },
    { ...basePolicy, pathPrefixes: ['products/'] },
    { ...basePolicy, pathPrefixes: ['/products?x=1'] },
    { ...basePolicy, pathPrefixes: ['/products#item'] },
    { ...basePolicy, pathPrefixes: ['/products\\item'] },
    { ...basePolicy, pathPrefixes: ['/products\u0001'] },
    { ...basePolicy, queryKeys: 'lang' },
    { ...basePolicy, maxLength: 0 },
    { ...basePolicy, maxLength: 8193 },
    { ...basePolicy, maxLength: 10.5 },
  ])('rejects malformed URL policy %#', policy => {
    expect(approvedUrl('https://shop.example.test/products/item', policy as UrlPolicy)).toBeNull();
  });

  it('requires a literal allowed path prefix and checks the URL parser normalized path', () => {
    expect(approvedUrl('https://shop.example.test/products/item', basePolicy)).not.toBeNull();
    expect(approvedUrl('https://shop.example.test/product/item', basePolicy)).toBeNull();
    expect(approvedUrl('https://shop.example.test/products/../admin', basePolicy)).toBeNull();
    expect(approvedUrl('https://shop.example.test/products/%2e%2e/admin', basePolicy)).toBeNull();
    expect(approvedUrl('https://shop.example.test/admin', { ...basePolicy, pathPrefixes: ['/'] }))
      .toBe('https://shop.example.test/admin');
  });

  it.each([
    '/products/%2e%2e%2fadmin',
    '/products/..%2fadmin',
    '/products/%2F..%2Fadmin',
    '/products/%5c..%5cadmin',
    '/products/%252f..%252fadmin',
    '/products/%255c..%255cadmin',
    '/products/%25252f..%25252fadmin',
    '/products/%252e%252e%252fadmin',
    '/products/%2f..%5cadmin',
    '/products/%00admin',
  ])('rejects encoded path traversal or encoded separators: %s', pathname => {
    expect(approvedUrl(`https://shop.example.test${pathname}`, basePolicy)).toBeNull();
  });

  it('retains safe encoded path characters and encoded query values', () => {
    expect(approvedUrl('https://shop.example.test/products/soft%20pump%2Dkit?variant=blue%2Fred', basePolicy))
      .toBe('https://shop.example.test/products/soft%20pump%2Dkit?variant=blue%2Fred');
    expect(approvedUrl('https://shop.example.test/products/item?variant=%252F', basePolicy))
      .toBe('https://shop.example.test/products/item?variant=%252F');
  });

  it('rejects repeated or unknown query keys while allowing explicitly listed keys', () => {
    expect(approvedUrl('https://shop.example.test/products/item?lang=en', basePolicy)).not.toBeNull();
    expect(approvedUrl('https://shop.example.test/products/item?lang=en&lang=fr', basePolicy)).toBeNull();
    expect(approvedUrl('https://shop.example.test/products/item?other=1', basePolicy)).toBeNull();
  });

  it('enforces the default 2048 limit and permits the configured 8192 maximum', () => {
    const prefix = 'https://shop.example.test/';
    const atDefault = `${prefix}${'x'.repeat(2048 - prefix.length)}`;
    const overDefault = `${atDefault}x`;
    expect(approvedUrl(atDefault, { ...basePolicy, pathPrefixes: ['/'] })).toBe(atDefault);
    expect(approvedUrl(overDefault, { ...basePolicy, pathPrefixes: ['/'] })).toBeNull();

    const atMaximum = `${prefix}${'x'.repeat(8192 - prefix.length)}`;
    expect(approvedUrl(atMaximum, { ...basePolicy, pathPrefixes: ['/'], maxLength: 8192 })).toBe(atMaximum);
    expect(approvedUrl(`${atMaximum}x`, { ...basePolicy, pathPrefixes: ['/'], maxLength: 8192 })).toBeNull();
  });

  it('accepts an unrelated retailer solely through its new policy', () => {
    const retailerPolicy: UrlPolicy = {
      hosts: ['fresh-retailer.example'], pathPrefixes: ['/item/'], queryKeys: [],
    };
    expect(approvedUrl('https://fresh-retailer.example/item/123', retailerPolicy))
      .toBe('https://fresh-retailer.example/item/123');
  });

  it('does not call fetch', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network access forbidden'));
    expect(approvedUrl('https://shop.example.test/products/item', basePolicy))
      .toBe('https://shop.example.test/products/item');
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
