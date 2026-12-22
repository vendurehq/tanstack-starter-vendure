import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { m } from "@/paraglide/messages.js";
import { invalidatePublicTag } from "@/platform/cache/public-cache";
import { noStoreMiddleware } from "@/platform/middleware";
import { fetchMarkets, setMarketCode } from "@/platform/vendure/market.server";
import { type MoveCartResult, moveCart } from "./move-cart";

/**
 * Changes the Market of the customer, and moves the cart to it. The Market stays
 * as it is if the cart cannot move.
 */
export const switchMarket = createServerFn({ method: "POST" })
	.middleware([noStoreMiddleware])
	.validator(
		z.object({
			marketCode: z.string().min(1),
			removeUnavailable: z.boolean().optional(),
		}),
	)
	.handler(async ({ data }): Promise<MoveCartResult> => {
		const { marketCode, removeUnavailable } = data;
		try {
			// The list of the page may be out of date
			const markets = await fetchMarkets();
			if (!markets.some((market) => market.code === marketCode)) {
				invalidatePublicTag("markets");
				return { status: "refused", message: m.Markets_notAvailable() };
			}

			const result = await moveCart(marketCode, { removeUnavailable });
			if (result.status === "moved") setMarketCode(marketCode);
			return result;
		} catch (error) {
			console.error("Could not change the Market", error);
			return { status: "refused", message: m.Markets_failed() };
		}
	});
