import { redirect } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import {
	GetActiveCustomerQuery,
	GetCustomerAddressesQuery,
} from "@/features/account/graphql";
import {
	filterMarketCountries,
	getAvailableCountriesCached,
} from "@/features/checkout/countries";
import {
	GetActiveOrderForCheckoutQuery,
	GetEligiblePaymentMethodsQuery,
	GetEligibleShippingMethodsQuery,
} from "@/features/checkout/graphql";
import { getAuthToken } from "@/platform/vendure/auth-token.server";
import { noStoreMiddleware } from "@/platform/middleware";
import { storefrontContextMiddleware } from "@/platform/middleware/storefront-context";
import { queryOnServer } from "@/platform/vendure/api.server";

/**
 * Loads the personalized checkout snapshot in one server-function request.
 * Keeping this orchestration server-side avoids a client-side request waterfall
 * when the route loader runs during navigation.
 */
export const getCheckoutRouteData = createServerFn({ method: "GET" })
	.middleware([noStoreMiddleware, storefrontContextMiddleware])
	.handler(async ({ context }) => {
		const { locale } = context;
		// Without a session there is no cart, and the customer queries would fail
		if (!getAuthToken()) throw redirect({ to: "/cart" });
		const [
			customerResult,
			orderResult,
			addressesResult,
			countries,
			shippingMethodsResult,
			paymentMethodsResult,
		] = await Promise.all([
			queryOnServer(GetActiveCustomerQuery, {}, { useAuthToken: true }),
			queryOnServer(GetActiveOrderForCheckoutQuery, {}, { useAuthToken: true }),
			queryOnServer(GetCustomerAddressesQuery, {}, { useAuthToken: true }),
			getAvailableCountriesCached(locale),
			queryOnServer(
				GetEligibleShippingMethodsQuery,
				{},
				{ useAuthToken: true },
			),
			queryOnServer(GetEligiblePaymentMethodsQuery, {}, { useAuthToken: true }),
		]);
		const isGuest = !customerResult.data.activeCustomer;

		const activeOrder = orderResult.data.activeOrder;
		if (!activeOrder || activeOrder.lines.length === 0) {
			throw redirect({ to: "/cart" });
		}
		if (
			activeOrder.state !== "AddingItems" &&
			activeOrder.state !== "ArrangingPayment"
		) {
			throw redirect({
				to: "/order-confirmation/$code",
				params: { code: activeOrder.code },
			});
		}

		return {
			activeOrder,
			addresses: addressesResult.data.activeCustomer?.addresses ?? [],
			countries: filterMarketCountries(countries, activeOrder.market),
			shippingMethods: shippingMethodsResult.data.eligibleShippingMethods ?? [],
			paymentMethods:
				paymentMethodsResult.data.eligiblePaymentMethods?.filter(
					(method) => method.isEligible,
				) ?? [],
			isGuest,
		};
	});
