import {
	getCurrentMarket,
	getMarkets,
	type Market,
} from "@/platform/vendure/market.server";
import { getMarketName } from "./market-name";

export interface MarketOption {
	code: string;
	name: string;
	currencyCode: string;
}

export interface MarketChoice {
	current: MarketOption;
	options: MarketOption[];
}

/** What the picker shows. Null if there is only one Market. */
export async function getMarketChoice(
	locale: string,
): Promise<MarketChoice | null> {
	const current = await getCurrentMarket();
	if (!current) return null;

	const toOption = (market: Market): MarketOption => ({
		code: market.code,
		name: getMarketName(market, locale),
		currencyCode: market.currencyCode,
	});
	return {
		current: toOption(current),
		options: (await getMarkets()).map(toOption),
	};
}
