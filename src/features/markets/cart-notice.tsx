import { useCallback, useEffect } from "react";
import { toast } from "sonner";
import { getTranslations } from "@/platform/i18n/paraglide";
import { usePathname } from "@/platform/tanstack/navigation";
import { CART_NOTICE_COOKIE } from "./cart-notice-cookie";

/** Each is a message which tells the customer what happened to the cart. */
const cartNotices = ["cartMoved", "addressRemoved", "reopened"] as const;
export type CartNotice = (typeof cartNotices)[number];

export function getCartNoticeText(notices: CartNotice[], market: string) {
	const t = getTranslations("Markets");
	return notices.map((notice) => t(notice, { market })).join(" ");
}

/** Shows what sign-in did to the cart. Sign-in redirects, so it leaves the notice in a cookie. */
export function showCartNotice() {
	const cookie = document.cookie
		.split("; ")
		.find((entry) => entry.startsWith(`${CART_NOTICE_COOKIE}=`));
	if (!cookie) return;
	// biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API is not in every browser
	document.cookie = `${CART_NOTICE_COOKIE}=; path=/; max-age=0`;
	try {
		const { market, notices } = JSON.parse(
			decodeURIComponent(cookie.slice(CART_NOTICE_COOKIE.length + 1)),
		);
		const text = getCartNoticeText(
			cartNotices.filter((notice) => notices.includes(notice)),
			String(market),
		);
		if (text) toast.success(text, { duration: 10_000 });
	} catch {
		// Not a cookie of this storefront
	}
}

/** Shows the notice after the redirect of a sign-in. */
export function CartNoticeToast() {
	const pathname = usePathname();
	const show = useCallback(() => {
		if (pathname) showCartNotice();
	}, [pathname]);
	useEffect(show, [show]);
	return null;
}
