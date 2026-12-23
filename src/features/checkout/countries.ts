import {cachedPublicData} from '@/platform/cache/public-cache';
import {queryOnServer} from '@/platform/vendure/api.server';
import {GetAvailableCountriesQuery} from './graphql';

/** The countries of every Market. */
export async function getAvailableCountriesCached(locale: string) {
    return cachedPublicData({
        key: `countries:${locale}`,
        tags: [`countries-${locale}`],
        ttlMs: 24 * 60 * 60 * 1000,
        load: async () => {
            const result = await queryOnServer(GetAvailableCountriesQuery, {}, {languageCode: locale});
            return result.data.availableCountries || [];
        },
    });
}

/** Keeps the countries that the Market sells to. A Market without countries sells to all of them. */
export function filterMarketCountries<T extends {code: string}>(
    countries: T[],
    market: {countries: Array<{code: string}>} | null,
): T[] {
    if (!market?.countries.length) return countries;
    const codes = new Set(market.countries.map(country => country.code));
    return countries.filter(country => codes.has(country.code));
}
