import { getRouteApi } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { CartNoticeToast } from "@/features/markets/cart-notice";
import { Footer } from "@/site/footer";
import { Navbar } from "@/site/navigation/navbar";
import { ThemeProvider } from "@/site/providers/theme-provider";

const rootRoute = getRouteApi("__root__");

export function LocaleLayout({ children }: { children: ReactNode }) {
	const shell = rootRoute.useLoaderData();
	// Without the shell data, the error page renders alone
	if (!shell) return <ThemeProvider>{children}</ThemeProvider>;
	return (
		<ThemeProvider>
			<Navbar
				collections={shell.collections}
				personalized={shell.personalized}
				marketChoice={shell.marketChoice}
			/>
			{children}
			<Footer collections={shell.collections} />
			<Toaster />
			<CartNoticeToast />
		</ThemeProvider>
	);
}
