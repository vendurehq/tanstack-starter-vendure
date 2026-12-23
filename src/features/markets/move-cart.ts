import type { TadaDocumentNode } from "gql.tada";
import { TransitionOrderToStateMutation } from "@/features/checkout/graphql";
import { getLocale } from "@/paraglide/runtime";
import { queryOnServer } from "@/platform/vendure/api.server";
import { getAuthToken, setAuthToken } from "@/platform/vendure/auth-token.server";
import type { CartNotice } from "./cart-notice";
import {
	GetCartToMoveQuery,
	SetOrderMarketMutation,
	UnsetOrderShippingAddressMutation,
} from "./graphql";

export interface MoveCartResult {
	/**
	 * - `unchanged`: there is no cart, or it is in that Market already.
	 * - `moved`: the cart has the prices of that Market.
	 * - `unavailable`: the cart stays in its Market, because the new one does not
	 *   sell the `unavailableItems`.
	 * - `refused`: the cart stays in its Market, for the reason in `message` if the
	 *   server gave one.
	 */
	status: "unchanged" | "moved" | "unavailable" | "refused";
	/** What happened to the cart. It can also have changed if it stays in its Market. */
	notices: CartNotice[];
	unavailableItems?: string[];
	message?: string;
}

/** The Market of the cart. Undefined if there is no cart, or it is empty: that one has no prices to keep. */
export async function getCartMarketCode(
	token = getAuthToken(),
): Promise<string | undefined> {
	if (!token) return undefined;
	const { data } = await queryOnServer(
		GetCartToMoveQuery,
		{},
		{ token, useAuthToken: true },
	);
	const cart = data.activeOrder;
	return cart?.lines.length ? cart.market?.code : undefined;
}

/**
 * Moves the cart to a Market, with the prices of that Market.
 *
 * A cart with items keeps its Market, prices and currency, whichever Market later
 * requests name. So the storefront has to move it when the customer chooses
 * another Market.
 *
 * Pass `token` if this request has changed the session: `setAuthToken()` only
 * writes the cookie of the response.
 */
export async function moveCart(
	marketCode: string,
	{
		removeUnavailable = false,
		token = getAuthToken(),
	}: { removeUnavailable?: boolean; token?: string } = {},
): Promise<MoveCartResult> {
	if (!token) return { status: "unchanged", notices: [] };

	let currentToken = token;
	const send = async <TResult, TVariables>(
		document: TadaDocumentNode<TResult, TVariables>,
		variables: TVariables,
	) => {
		const result = await queryOnServer(document, variables, {
			token: currentToken,
			useAuthToken: true,
			languageCode: getLocale(),
		});
		if (result.token) {
			currentToken = result.token;
			setAuthToken(currentToken);
		}
		return result.data;
	};

	const cart = (await send(GetCartToMoveQuery, {})).activeOrder;
	if (!cart || cart.market?.code === marketCode)
		return { status: "unchanged", notices: [] };

	const changes: CartNotice[] = [];
	const move = async () => {
		const variables = { marketCode, removeUnpurchasable: removeUnavailable };
		return (await send(SetOrderMarketMutation, variables)).setOrderMarket;
	};
	try {
		// The price of a cart is fixed while it waits for the payment
		if (cart.state === "ArrangingPayment") {
			const { transitionOrderToState: transition } = await send(
				TransitionOrderToStateMutation,
				{ state: "AddingItems" },
			);
			if (transition && transition.__typename !== "Order") {
				return {
					status: "refused",
					notices: changes,
					message: transition.message,
				};
			}
			changes.push("reopened");
		}

		let result = await move();
		if (result.__typename === "ShippingCountryNotInMarketError") {
			const { unsetOrderShippingAddress } = await send(
				UnsetOrderShippingAddressMutation,
				{},
			);
			if (unsetOrderShippingAddress.__typename === "Order")
				changes.push("addressRemoved");
			result = await move();
		}

		if (result.__typename === "Order") {
			const notices = changes.filter((change) => change !== "reopened");
			return {
				status: "moved",
				notices:
					result.totalQuantity > 0 ? ["cartMoved", ...notices] : notices,
			};
		}
		if (result.__typename === "OrderLinesNotPurchasableError") {
			const unavailableIds = new Set(
				result.lines.map((line) => line.orderLineId),
			);
			return {
				status: "unavailable",
				notices: changes,
				unavailableItems: cart.lines
					.filter((line) => unavailableIds.has(line.id))
					.map((line) => line.productVariant.name),
			};
		}
		return {
			status: "refused",
			notices: changes,
			message:
				result.__typename === "OrderInterceptorError"
					? result.interceptorError
					: result.message,
		};
	} catch (error) {
		// The caller must know what has changed until then
		console.error("Could not move the cart", error);
		return { status: "refused", notices: changes };
	}
}
