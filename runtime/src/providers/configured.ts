import { ProviderRegistry } from './registry';
import { serpapiAmazonProvider } from './serpapi-amazon';
import { creatorsAmazonProvider } from './creators-amazon';
import { tidalFolioProvider } from './challenge/tidal-folio';
import { RuntimeFault } from '../core/model';

/** Backend registration point. New providers and their private configuration belong here. */
export function configuredProviders(configuration:{SERPAPI_API_KEY?:string;AMAZON_ASSOCIATES_TAG?:string;
 CATALOG_BACKEND?:string;CREATORS_CLIENT_ID?:string;CREATORS_CLIENT_SECRET?:string;TIDAL_FOLIO_KEY?:string}) {
 const backend=configuration.CATALOG_BACKEND??'serpapi';
 if(backend==='serpapi')return new ProviderRegistry([serpapiAmazonProvider(configuration.SERPAPI_API_KEY??'',configuration.AMAZON_ASSOCIATES_TAG)]);
 if(backend==='tidal-folio')return new ProviderRegistry([tidalFolioProvider(configuration.TIDAL_FOLIO_KEY??'')]);
 if(backend==='serpapi-tidal')return new ProviderRegistry([
  serpapiAmazonProvider(configuration.SERPAPI_API_KEY??'',configuration.AMAZON_ASSOCIATES_TAG),
  tidalFolioProvider(configuration.TIDAL_FOLIO_KEY??''),
 ]);
 if(backend==='creators')return new ProviderRegistry([creatorsAmazonProvider({clientId:configuration.CREATORS_CLIENT_ID??'',
  clientSecret:configuration.CREATORS_CLIENT_SECRET??'',partnerTag:configuration.AMAZON_ASSOCIATES_TAG})]);
 throw new RuntimeFault('INVALID_INPUT');
}
