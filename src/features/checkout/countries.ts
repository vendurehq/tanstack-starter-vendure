import {cachedPublicData} from '@/platform/cache/public-cache';
import {queryOnServer} from '@/platform/vendure/api.server';
import {GetMarketCountriesQuery} from './graphql';

/** The countries the Market sells to. */
export async function getMarketCountriesCached(locale: string, marketCode: string | undefined) {
    return cachedPublicData({
        key: `countries:${locale}:${marketCode}`,
        tags: [`countries-${locale}`],
        ttlMs: 24 * 60 * 60 * 1000,
        load: async () => {
            const result = await queryOnServer(GetMarketCountriesQuery, {}, {languageCode: locale, marketCode});
            const {availableCountries, activeScope} = result.data;

            // `availableCountries` has those of every Market. A Market without countries sells to all of them.
            const marketCountries = new Set(activeScope.market.countries.map(country => country.code));
            return marketCountries.size
                ? availableCountries.filter(country => marketCountries.has(country.code))
                : availableCountries;
        },
    });
}
