import type { TadaDocumentNode } from "gql.tada";
import { TransitionOrderToStateMutation } from "@/features/checkout/graphql";
import { getLocale } from "@/paraglide/runtime";
import { queryOnServer } from "@/platform/vendure/api.server";
import {
	getAuthToken,
	setAuthToken,
} from "@/platform/vendure/auth-token.server";
import {
	GetCartToMoveQuery,
	SetOrderMarketMutation,
	UnsetOrderShippingAddressMutation,
} from "./graphql";

export type MoveCartResult =
	| { status: "moved"; hasItems: boolean; addressRemoved: boolean }
	/** Nothing changed. The Market does not sell these items of the cart. */
	| { status: "unavailable"; items: string[] }
	/** Nothing changed, for the reason in the message of the server. */
	| { status: "refused"; message: string };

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
	const noCart: MoveCartResult = {
		status: "moved",
		hasItems: false,
		addressRemoved: false,
	};
	if (!token) return noCart;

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
	if (!cart) return noCart;

	// The price of a cart is fixed while it waits for the payment
	if (cart.state === "ArrangingPayment") {
		await send(TransitionOrderToStateMutation, { state: "AddingItems" });
	}

	const move = async () => {
		const variables = { marketCode, removeUnpurchasable: removeUnavailable };
		return (await send(SetOrderMarketMutation, variables)).setOrderMarket;
	};
	let result = await move();
	let addressRemoved = false;
	if (result.__typename === "ShippingCountryNotInMarketError") {
		await send(UnsetOrderShippingAddressMutation, {});
		addressRemoved = true;
		result = await move();
	}

	if (result.__typename === "Order") {
		return {
			status: "moved",
			hasItems: result.totalQuantity > 0,
			addressRemoved,
		};
	}
	if (result.__typename === "OrderLinesNotPurchasableError") {
		const unavailableIds = new Set(
			result.lines.map((line) => line.orderLineId),
		);
		return {
			status: "unavailable",
			items: cart.lines
				.filter((line) => unavailableIds.has(line.id))
				.map((line) => line.productVariant.name),
		};
	}
	return { status: "refused", message: result.message };
}
