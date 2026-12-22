import { createServerFn } from "@tanstack/react-start";
import { GetCollectionProductsQuery } from "@/features/collections/graphql";
import { getLocale } from "@/paraglide/runtime";
import { cachedPublicData } from "@/platform/cache/public-cache";
import { queryOnServer } from "@/platform/vendure/api.server";
import { getMarketCode } from "@/platform/vendure/market.server";

export const getHomeData = createServerFn({ method: "GET" }).handler(
	async () => {
		const locale = getLocale();
		const marketCode = await getMarketCode();
		const data = await cachedPublicData({
			key: `featured:electronics:${locale}:${marketCode}`,
			tags: [`featured-${locale}`],
			ttlMs: 30_000,
			load: async () => {
				const result = await queryOnServer(
					GetCollectionProductsQuery,
					{
						slug: "electronics",
						input: {
							collectionSlug: "electronics",
							take: 12,
							skip: 0,
							groupByProduct: true,
						},
					},
					{ languageCode: locale, marketCode },
				);
				return { products: result.data.search.items };
			},
		});
		return data;
	},
);
