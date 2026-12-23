import {
	getCurrentMarket,
	getMarketForCart,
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

async function toOption(market: Market, locale: string): Promise<MarketOption> {
	return {
		code: market.code,
		name: getMarketName(market, await getMarkets(), locale),
		currencyCode: market.currencyCode,
	};
}

/** What the picker shows. Null if there is only one Market. */
export async function getMarketChoice(
	locale: string,
): Promise<MarketChoice | null> {
	const current = await getCurrentMarket();
	if (!current) return null;

	const markets = await getMarkets();
	return {
		current: await toOption(current, locale),
		options: await Promise.all(
			markets.map((market) => toOption(market, locale)),
		),
	};
}

/** The Market which the cart should be in, also if there is only one. */
export async function getCartMarketOption(
	locale: string,
): Promise<MarketOption | null> {
	const market = await getMarketForCart();
	return market ? toOption(market, locale) : null;
}
