import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useTranslations } from "@/platform/i18n/paraglide";
import type { MarketChoice, MarketOption } from "./market-choice";
import { useSwitchMarket } from "./use-switch-market";

/** Lets the customer choose a Market. Render it only if there is a choice. */
export function MarketPicker({
	choice,
	className,
}: {
	choice: MarketChoice;
	className?: string;
}) {
	const t = useTranslations("Markets");
	const { switchTo, isPending, dialog } = useSwitchMarket();
	const label = (market: MarketOption) =>
		`${market.name} (${market.currencyCode})`;

	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger
					disabled={isPending}
					render={
						<Button
							variant="ghost"
							size="sm"
							className={cn("gap-1.5", className)}
						/>
					}
				>
					<MapPin className="size-4" />
					<span className="sr-only">{t("choose")}: </span>
					{/* The header has little room between md and xl */}
					<span className="max-w-48 truncate md:max-xl:sr-only">{label(choice.current)}</span>
					<span aria-hidden="true" className="hidden md:max-xl:inline">
						{choice.current.currencyCode}
					</span>
				</DropdownMenuTrigger>
				<DropdownMenuContent
					align="end"
					className="w-auto min-w-(--anchor-width)"
				>
					<DropdownMenuRadioGroup value={choice.current.code}>
						{choice.options.map((market) => (
							// Choosing the current Market again moves a cart which is still in another one
							<DropdownMenuRadioItem
								key={market.code}
								value={market.code}
								closeOnClick
								onClick={() => switchTo(market)}
							>
								{label(market)}
							</DropdownMenuRadioItem>
						))}
					</DropdownMenuRadioGroup>
				</DropdownMenuContent>
			</DropdownMenu>
			{dialog}
		</>
	);
}
