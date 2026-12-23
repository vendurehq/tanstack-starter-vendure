import { cachedPublicData } from "@/platform/cache/public-cache";
import { queryOnServer } from "@/platform/vendure/api.server";
import { GetTopCollectionsQuery } from "./graphql";

export async function getTopCollections(
	locale: string,
	marketCode: string | undefined,
) {
	return cachedPublicData({
		key: `collections:top:${locale}:${marketCode}`,
		tags: [`collections-${locale}`],
		ttlMs: 5 * 60 * 1000,
		load: async () =>
			(
				await queryOnServer(
					GetTopCollectionsQuery,
					{},
					{ languageCode: locale, marketCode },
				)
			).data.collections.items,
	});
}
