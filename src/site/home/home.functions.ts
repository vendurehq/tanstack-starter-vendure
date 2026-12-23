import { createServerFn } from "@tanstack/react-start";
import { GetCollectionProductsQuery } from "@/features/collections/graphql";
import { getTopCollections } from "@/features/collections/top-collections";
import { getLocale } from "@/paraglide/runtime";
import { cachedPublicData, doNotCacheResult } from "@/platform/cache/public-cache";
import { queryOnServer } from "@/platform/vendure/api.server";
import { getMarketCode } from "@/platform/vendure/market.server";

export const getHomeData = createServerFn({ method: "GET" }).handler(
	async () => {
		const locale = getLocale();
		const marketCode = await getMarketCode();
		// The products of the first top-level collection. To feature another one, set its slug here.
		const [collection] = await getTopCollections(locale, marketCode);
		if (!collection) return { products: [] };

		const { slug } = collection;
		return cachedPublicData({
			key: `featured:${slug}:${locale}:${marketCode}`,
			tags: [`featured-${locale}`],
			ttlMs: 30_000,
			load: async () => {
				const result = await queryOnServer(
					GetCollectionProductsQuery,
					{
						slug,
						input: {
							collectionSlug: slug,
							take: 12,
							skip: 0,
							groupByProduct: true,
						},
					},
					{ languageCode: locale, marketCode },
				);
				// The search index of a new server may still be empty
				if (result.data.search.items.length === 0) doNotCacheResult();
				return { products: result.data.search.items };
			},
		});
	},
);
