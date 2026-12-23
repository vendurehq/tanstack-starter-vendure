import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { m } from "@/paraglide/messages.js";
import { noStoreMiddleware } from "@/platform/middleware";
import {
	getChosenMarketCode,
	getMarketCode,
	setMarketCode,
} from "@/platform/vendure/market.server";
import { type MoveCartResult, moveCart } from "./move-cart";
import { refreshMarkets } from "./refresh-markets";

export interface SwitchMarketResult extends MoveCartResult {
	marketChanged: boolean;
}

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
	.handler(async ({ data }): Promise<SwitchMarketResult> => {
		const { marketCode, removeUnavailable } = data;
		try {
			const markets = await refreshMarkets();
			if (!markets.some((market) => market.code === marketCode)) {
				return {
					status: "refused",
					notices: [],
					message: m.Markets_notAvailable(),
					marketChanged: false,
				};
			}

			const result = await moveCart(marketCode, { removeUnavailable });
			const canChange =
				result.status === "moved" || result.status === "unchanged";
			// With one Market there is no choice to keep
			const canChoose = canChange && markets.length > 1;
			const marketChanged =
				canChoose && marketCode !== (await getMarketCode());
			// The default Market is a choice too: sign-in then does not take over the Market of the cart
			if (canChoose && marketCode !== getChosenMarketCode())
				setMarketCode(marketCode);
			return { ...result, marketChanged };
		} catch (error) {
			console.error("Could not change the Market", error);
			return { status: "refused", notices: [], marketChanged: false };
		}
	});
