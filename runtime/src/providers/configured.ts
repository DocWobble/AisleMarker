import { ProviderRegistry } from './registry';
import { serpapiAmazonProvider } from './serpapi-amazon';

/** Backend registration point. New providers and their private configuration belong here. */
export function configuredProviders(configuration:{SERPAPI_API_KEY?:string;AMAZON_ASSOCIATES_TAG?:string}) {
 return new ProviderRegistry([serpapiAmazonProvider(configuration.SERPAPI_API_KEY??'',configuration.AMAZON_ASSOCIATES_TAG)]);
}
