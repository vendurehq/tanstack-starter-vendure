import { createServerFn } from "@tanstack/react-start";
import {
	ActiveCustomerFragment,
	GetActiveCustomerQuery,
} from "@/features/account/graphql";
import { GetActiveOrderQuery } from "@/features/cart/graphql";
import { getTopCollections } from "@/features/collections/top-collections";
import { getCartMarketOption, getMarketChoice } from "@/features/markets/market-choice";
import { getLocale } from "@/paraglide/runtime";
import { noStoreMiddleware } from "@/platform/middleware";
import { queryOnServer } from "@/platform/vendure/api.server";
import { readFragment } from "@/platform/vendure/graphql";
import { getMarketCode } from "@/platform/vendure/market.server";

/** Shell with internally cached catalog data. It depends on the Market of the customer. */
export const getPublicShellData = createServerFn({ method: "GET" }).handler(
	async () => {
		const locale = getLocale();
		const marketCode = await getMarketCode();
		const collections = await getTopCollections(locale, marketCode);
		return {
			collections,
			marketChoice: await getMarketChoice(locale),
			cartMarket: await getCartMarketOption(locale),
		};
	},
);

/** Personalized shell — cart count + customer name; must not be cached. */
export const getPersonalizedShellData = createServerFn({ method: "GET" })
	.middleware([noStoreMiddleware])
	.handler(async () => {
		const [customerResult, orderResult] = await Promise.all([
			queryOnServer(GetActiveCustomerQuery, {}, { useAuthToken: true }),
			queryOnServer(GetActiveOrderQuery, {}, { useAuthToken: true }),
		]);
		const customer = readFragment(
			ActiveCustomerFragment,
			customerResult.data.activeCustomer,
		);
		return {
			cartItemCount: orderResult.data.activeOrder?.totalQuantity ?? 0,
			customerFirstName: customer?.firstName ?? null,
		};
	});
