// The only module that looks up the Markets of the SalesChannel and the choice of the customer.
import { getCookie, setCookie } from "@tanstack/react-start/server";
import { print } from "graphql";
import { cachedPublicData } from "../cache/public-cache.ts";
import { env } from "../env.server.ts";
import { graphql, type ResultOf } from "./graphql.ts";
import { executeVendureRequest } from "./request.server.ts";

const MARKET_COOKIE = "vendure-market";

export interface Market {
	code: string;
	currencyCode: string;
	isDefault: boolean;
	/** The countries the Market sells to. Empty means every country. */
	countryCodes: string[];
}

export const GetMarketsQuery = graphql(`
    query GetMarkets {
        activeScope {
            market {
                code
            }
            availableMarkets {
                code
                currencyCode
                countries {
                    code
                }
            }
        }
    }
`);

/** The Markets as the server has them now. Use `getMarkets()` to render a page. */
export async function fetchMarkets(): Promise<Market[]> {
	const { data } = await executeVendureRequest<
		ResultOf<typeof GetMarketsQuery>
	>({ query: print(GetMarketsQuery), variables: {} });
	// A request which names no Market is in the default one
	const { market: defaultMarket, availableMarkets } = data.activeScope;
	return availableMarkets.map(
		({ code, currencyCode, countries }) => ({
			code,
			currencyCode,
			isDefault: code === defaultMarket.code,
			countryCodes: countries.map((country) => country.code),
		}),
	);
}

/** The Markets the customer can choose from: the allowed Markets of the SalesChannel, or all if it has none. */
export async function getMarkets(): Promise<Market[]> {
	return cachedPublicData({
		key: "markets",
		tags: ["markets"],
		ttlMs: 5 * 60 * 1000,
		load: fetchMarkets,
	});
}

/** The Market the customer has chosen on this device. The server may no longer have it. */
export function getChosenMarketCode(): string | undefined {
	return getCookie(MARKET_COOKIE);
}

/**
 * The Market the customer has chosen, or the default one if there is no choice or
 * the server no longer has it. Undefined if there is no choice to make.
 */
export async function getCurrentMarket(): Promise<Market | undefined> {
	const markets = await getMarkets();
	if (markets.length < 2) return undefined;

	const chosenCode = getChosenMarketCode();
	return (
		markets.find((market) => market.code === chosenCode) ??
		markets.find((market) => market.isDefault)
	);
}

/** The Market which the cart should be in: the one of the customer, or the only one if there is no choice. */
export async function getMarketForCart(): Promise<Market | undefined> {
	return (await getCurrentMarket()) ?? (await getMarkets())[0];
}

export async function getMarketCode(): Promise<string | undefined> {
	return (await getCurrentMarket())?.code;
}

export function setMarketCode(code: string) {
	setCookie(MARKET_COOKIE, code, {
		httpOnly: true,
		sameSite: "lax",
		secure: env.NODE_ENV === "production",
		path: "/",
		maxAge: 60 * 60 * 24 * 365,
	});
}
