import {describe,expect,it} from 'vitest';
import {configuredProviders} from '../src/providers/configured';
const credentials={SERPAPI_API_KEY:'TEST_SERPAPI_KEY',CREATORS_CLIENT_ID:'TEST_CREATORS_ID',CREATORS_CLIENT_SECRET:'TEST_CREATORS_SECRET',AMAZON_ASSOCIATES_TAG:'testfixture-20'};
const enabled=(config:Record<string,string>)=>configuredProviders(config).registrations.filter(value=>value.enabled).map(value=>value.adapter.descriptor.id);
describe('backend-only provider configuration',()=>{
 it('preserves SerpApi default and replaces it without a client flag',()=>{
  expect(enabled(credentials)).toEqual(['serpapi']);
  expect(enabled({...credentials,CATALOG_BACKEND:'creators'})).toEqual(['creators_amazon']);
 });
 it('requires complete source credentials and rejects unrecognized operator mode',()=>{
  expect(enabled({CATALOG_BACKEND:'creators'})).toEqual([]);
  expect(()=>enabled({...credentials,CATALOG_BACKEND:'unrecognized'})).toThrow();
 });
});
