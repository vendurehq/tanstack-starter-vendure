import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { truncateDescription } from "@/config/metadata";
import { buildSearchInput } from "@/features/search/search-helpers";
import { getLocale } from "@/paraglide/runtime";
import { catalogSearchSchema } from "@/platform/tanstack/search";
import { queryOnServer } from "@/platform/vendure/api.server";
import { getActiveCurrencyCode } from "@/platform/vendure/scope";
import { GetCollectionPageQuery } from "./graphql";

const collectionPageSchema = catalogSearchSchema.extend({
	slug: z.string().min(1),
});

export const getCollectionPageData = createServerFn({ method: "GET" })
	.validator(collectionPageSchema)
	.handler(async ({ data }) => {
		const locale = getLocale();
		const currencyCode = await getActiveCurrencyCode();
		const productData = await queryOnServer(
			GetCollectionPageQuery,
			{
				slug: data.slug,
				input: buildSearchInput({
					searchParams: data,
					collectionSlug: data.slug,
				}),
			},
			{ languageCode: locale },
		);
		const collection = productData.data.collection;
		if (!collection) return null;

		return {
			metadata: {
				title: collection.name,
				description: truncateDescription(collection.description),
				path: `/collection/${collection.slug}`,
				image: collection.featuredAsset?.preview ?? null,
			},
			// Only expose the query data; the raw result may carry a session token
			productData: { data: productData.data, currencyCode },
		};
	});
