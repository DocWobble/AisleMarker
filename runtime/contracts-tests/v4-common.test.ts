import { describe, expect, it } from 'vitest';
import { CONTRACT_VERSION } from '../src/contracts/v4/common.ts';

describe('provider-neutral v4 common contract', () => {
  it('uses its own version', () => {
    expect(CONTRACT_VERSION).toBe('4.0.0');
  });
});
