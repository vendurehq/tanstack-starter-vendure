import { setCookie } from "@tanstack/react-start/server";
import { getLocale } from "@/paraglide/runtime";
import { env } from "@/platform/env.server";
import { getMarketForCart, getMarkets } from "@/platform/vendure/market.server";
import { CART_NOTICE_COOKIE } from "./cart-notice-cookie";
import { getMarketName } from "./market-name";
import { moveCart } from "./move-cart";

/**
 * Moves the cart of an earlier visit, which may be in another Market, to the Market
 * of the customer. The next page tells the customer what changed. If the cart cannot
 * move, the cart and the checkout say so.
 */
export async function moveCartAfterSignIn(token: string | undefined) {
	try {
		const market = await getMarketForCart();
		if (!market) return;

		const { notices } = await moveCart(market.code, { token });
		if (!notices.length) return;

		const notice = { market: getMarketName(market, await getMarkets(), getLocale()), notices };
		setCookie(CART_NOTICE_COOKIE, JSON.stringify(notice), {
			sameSite: "lax",
			secure: env.NODE_ENV === "production",
			path: "/",
			maxAge: 60,
		});
	} catch (error) {
		// The customer is signed in all the same
		console.error("Could not move the cart", error);
	}
}
