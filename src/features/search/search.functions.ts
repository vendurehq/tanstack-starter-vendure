import { createServerFn } from "@tanstack/react-start";
import { getLocale } from "@/paraglide/runtime";
import { catalogSearchSchema } from "@/platform/tanstack/search";
import { queryOnServer } from "@/platform/vendure/api.server";
import { getMarketCode } from "@/platform/vendure/market.server";
import { SearchProductsQuery } from "./graphql";
import { buildSearchInput } from "./search-helpers";

export const getSearchPageData = createServerFn({ method: "GET" })
	.validator(catalogSearchSchema)
	.handler(async ({ data }) => {
		const locale = getLocale();

		const result = await queryOnServer(
			SearchProductsQuery,
			{ input: buildSearchInput({ searchParams: data }) },
			{ languageCode: locale, marketCode: await getMarketCode() },
		);
		// Only expose the query data; the raw result may carry a session token
		return { data: result.data };
	});
