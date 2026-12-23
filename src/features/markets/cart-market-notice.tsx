import { getRouteApi } from "@tanstack/react-router";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useTranslations } from "@/platform/i18n/paraglide";
import type { MarketOption } from "./market-choice";
import { useSwitchMarket } from "./use-switch-market";

const rootRoute = getRouteApi("__root__");

/**
 * Tells the customer that the cart is in another Market than the storefront, and
 * offers to move it. This happens with a cart of an earlier visit which has items
 * that this Market does not sell. The customer can still check out.
 */
export function CartMarketNotice({
	cartMarketCode,
}: {
	cartMarketCode: string | undefined;
}) {
	const { marketChoice } = rootRoute.useLoaderData();
	const market = marketChoice?.current;
	if (!market || !cartMarketCode || market.code === cartMarketCode) return null;

	return <MoveCartNotice market={market} />;
}

function MoveCartNotice({ market }: { market: MarketOption }) {
	const t = useTranslations("Markets");
	const { switchTo, isPending, dialog } = useSwitchMarket();

	return (
		<Alert className="mb-6">
			<AlertDescription className="flex flex-wrap items-center justify-between gap-3">
				<span>{t("cartInOtherMarket")}</span>
				<Button
					size="sm"
					variant="outline"
					disabled={isPending}
					onClick={() => switchTo(market)}
				>
					{t("moveCart", { market: `${market.name} (${market.currencyCode})` })}
				</Button>
			</AlertDescription>
			{dialog}
		</Alert>
	);
}
