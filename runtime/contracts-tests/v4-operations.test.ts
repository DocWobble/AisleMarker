import { describe, expect, it } from 'vitest';
import { contracts } from '../src/contracts/v4/operations.ts';

describe('provider-neutral v4 operations', () => {
  it('exports the five neutral operations', () => {
    expect(Object.keys(contracts).sort()).toEqual([
      'edit_list', 'get_list_state', 'open_workspace', 'publish_list', 'search_products',
    ]);
  });
});
