import { setCookie } from "@tanstack/react-start/server";
import { getLocale } from "@/paraglide/runtime";
import { env } from "@/platform/env.server";
import {
	getChosenMarketCode,
	getMarketCode,
	getMarketForCart,
	getMarkets,
	type Market,
	setMarketCode,
} from "@/platform/vendure/market.server";
import { CART_NOTICE_COOKIE } from "./cart-notice-cookie";
import { getMarketName } from "./market-name";
import { getCartMarketCode, moveCart } from "./move-cart";
import { refreshMarkets } from "./refresh-markets";

/**
 * The cart of an earlier visit may be in another Market than the storefront. If the
 * customer has chosen a Market on this device, the cart moves there, and the next
 * page says what changed. Otherwise the storefront takes over the Market of the
 * cart. If the cart cannot move, the cart and the checkout say so.
 */
export async function matchMarketAfterSignIn(token: string | undefined) {
	try {
		const markets = await refreshMarkets();
		if (await takeOverMarketOfCart(markets, token)) return;

		const market = await getMarketForCart();
		if (!market) return;

		const { notices } = await moveCart(market.code, { token });
		if (!notices.length) return;

		const name = getMarketName(market, await getMarkets(), getLocale());
		setCookie(CART_NOTICE_COOKIE, JSON.stringify({ market: name, notices }), {
			sameSite: "lax",
			secure: env.NODE_ENV === "production",
			path: "/",
			maxAge: 60,
		});
	} catch (error) {
		// The customer is signed in all the same
		console.error("Could not match the Market and the cart", error);
	}
}

/** False if the customer has chosen a Market, or the cart is in none that the customer can choose. */
async function takeOverMarketOfCart(
	markets: Market[],
	token: string | undefined,
): Promise<boolean> {
	if (markets.length < 2) return false;

	const chosenCode = getChosenMarketCode();
	if (markets.some(({ code }) => code === chosenCode)) return false;

	const cartMarketCode = await getCartMarketCode(token);
	if (!cartMarketCode || !markets.some(({ code }) => code === cartMarketCode))
		return false;

	if (cartMarketCode !== (await getMarketCode())) setMarketCode(cartMarketCode);
	return true;
}
