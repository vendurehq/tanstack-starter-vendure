import { useRouter as useTanStackRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useTranslations } from "@/platform/i18n/paraglide";
import { usePathname, useRouter } from "@/platform/tanstack/navigation";
import { getCartNoticeText } from "./cart-notice";
import type { MarketOption } from "./market-choice";
import { type SwitchMarketResult, switchMarket } from "./markets.functions";

/** Switches the Market and tells the customer what happens to the cart. Render `dialog` next to the control. */
export function useSwitchMarket() {
	const t = useTranslations("Markets");
	const router = useTanStackRouter();
	const { push } = useRouter();
	const pathname = usePathname();
	const requestSwitch = useServerFn(switchMarket);
	const [isPending, startTransition] = useTransition();
	const [market, setMarket] = useState<MarketOption>();
	const [unavailableItems, setUnavailableItems] = useState<string[]>([]);
	const [dialogNotice, setDialogNotice] = useState("");
	const [isDialogOpen, setIsDialogOpen] = useState(false);

	const switchTo = (target: MarketOption, removeUnavailable = false) =>
		startTransition(async () => {
			const result = await requestSwitch({
				data: { marketCode: target.code, removeUnavailable },
			}).catch(
				(): SwitchMarketResult => ({
					status: "refused",
					notices: [],
					marketChanged: false,
				}),
			);
			const { status, marketChanged, notices } = result;
			const noticeText = getCartNoticeText(notices, target.name);
			if (status === "unavailable") {
				setMarket(target);
				setUnavailableItems(result.unavailableItems ?? []);
				setDialogNotice(noticeText);
				setIsDialogOpen(true);
				return;
			}
			setIsDialogOpen(false);
			if (status === "refused") {
				toast.error(
					[result.message ?? t("failed"), noticeText].filter(Boolean).join(" "),
				);
			} else if (marketChanged || noticeText) {
				toast.success(
					[marketChanged && t("changed", { market: target.name }), noticeText]
						.filter(Boolean)
						.join(" "),
				);
			}
			const cartChanged = status === "moved" || notices.length > 0;
			if (!marketChanged && !cartChanged) {
				// The picker may show a Market which no longer exists
				if (status === "refused") await router.invalidate();
				return;
			}

			// Drop the pages the router keeps: it would show their old prices while it reloads them
			router.clearCache();
			// The steps of the checkout no longer match the cart
			if (
				(status === "moved" || notices.includes("addressRemoved")) &&
				pathname.startsWith("/checkout")
			)
				await push("/cart");
			await router.invalidate();
		});

	const dialog = (
		<AlertDialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>
						{t("unavailableTitle", { market: market?.name ?? "" })}
					</AlertDialogTitle>
					<AlertDialogDescription>
						{t("unavailableDescription")}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<ul className="list-disc pl-5 text-sm">
					{unavailableItems.map((item, index) => (
						<li key={index}>{item}</li>
					))}
				</ul>
				{dialogNotice && <p className="text-sm">{dialogNotice}</p>}
				<AlertDialogFooter>
					<AlertDialogCancel disabled={isPending}>
						{t("stay")}
					</AlertDialogCancel>
					<AlertDialogAction
						disabled={isPending}
						onClick={() => market && switchTo(market, true)}
					>
						{t("removeAndSwitch")}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);

	return { switchTo, isPending, dialog };
}
