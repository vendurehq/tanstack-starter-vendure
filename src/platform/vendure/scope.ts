// The only module that looks up the Store, Market and SalesChannel of a request.
// Market selection belongs here.
import { cachedPublicData } from "../cache/public-cache.ts";
import { queryOnServer } from "./api.server.ts";
import { GetActiveScopeQuery } from "./scope-graphql.ts";

/**
 * The active scope, cached for one hour because it rarely changes.
 * It is language-independent, so no locale is required.
 */
export async function getActiveScope() {
	return cachedPublicData({
		key: "scope:active",
		tags: ["channel"],
		ttlMs: 60 * 60 * 1000,
		load: async () => {
			const result = await queryOnServer(GetActiveScopeQuery, {});
			return result.data.activeScope;
		},
	});
}

/**
 * The currency of the Market, for places without a price. The scope is cached, so
 * a price takes its `currencyCode` from the query that returns it.
 */
export async function getActiveCurrencyCode(): Promise<string> {
	return (await getActiveScope()).market.currencyCode;
}
