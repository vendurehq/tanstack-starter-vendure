import { invalidatePublicTag } from "@/platform/cache/public-cache";
import {
	fetchMarkets,
	getMarkets,
	type Market,
} from "@/platform/vendure/market.server";

/** The Markets as the server has them now. If they have changed, the next page does not read the old list either. */
export async function refreshMarkets(): Promise<Market[]> {
	const markets = await fetchMarkets();
	if (JSON.stringify(markets) !== JSON.stringify(await getMarkets()))
		invalidatePublicTag("markets");
	return markets;
}
