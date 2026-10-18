import { z } from 'zod';

// Semantic shopper controls. These are never copied verbatim into provider requests.
export const flagFilters = {
 snap_ebt_only:'snap_ebt_eligible', amazon_brand_only:'amazon_brand', top_rated_only:'top_rated',
 featured_offer_only:'no_featured_offers_available', climate_pledge_friendly_only:'climate_pledge_friendly',
 small_business_only:'small_business', works_with_alexa_only:'works_with_alexa',
} as const;
export const shopperOptions = {
 store:z.enum(['any','fresh','whole_foods']).default('any').describe('Strict returned store-signal filter within the retrieved subset; independent of Prime. Unknown store evidence is excluded.'),
 department_id:z.string().regex(/^[0-9]{1,20}$/).optional().describe('Verified US department ID from provider/documented category evidence. Applied as a department refinement with keywords. Never invent an ID.'),
 snap_ebt_only:z.boolean().default(false), amazon_brand_only:z.boolean().default(false),
 top_rated_only:z.boolean().default(false), featured_offer_only:z.boolean().default(false),
 climate_pledge_friendly_only:z.boolean().default(false), small_business_only:z.boolean().default(false),
 works_with_alexa_only:z.boolean().default(false),
};
export const signalNames = ['amazon_fresh','whole_foods_market','snap_ebt_eligible','amazon_brand','top_rated',
 'no_featured_offers_available','climate_pledge_friendly','small_business','works_with_alexa'] as const;
export function signals(source:Record<string,unknown>) {
 return Object.fromEntries(signalNames.map(name=>[name,typeof source[name]==='boolean'?source[name]:null]));
}
