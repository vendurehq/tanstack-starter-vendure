import { Await } from "@tanstack/react-router";
import { Suspense, useDeferredValue } from "react";
import Image from "@/components/storefront-image";
import { Skeleton } from "@/components/ui/skeleton";
import type { MarketChoice } from "@/features/markets/market-choice";
import { MarketPicker } from "@/features/markets/market-picker";
import { CartIcon } from "@/site/navigation/navbar/cart-icon";
import { LanguagePicker } from "@/site/navigation/navbar/language-picker";
import { MobileNav } from "@/site/navigation/navbar/mobile-nav";
import { NavbarCollections } from "@/site/navigation/navbar/navbar-collections";
import { NavbarUser } from "@/site/navigation/navbar/navbar-user";
import { ThemeSwitcher } from "@/site/navigation/navbar/theme-switcher";
import { NavigationLink } from "@/site/navigation/navigation-link";
import { SearchInput } from "@/site/navigation/search-input";
import { NavbarUserSkeleton } from "@/site/navigation/skeletons/navbar-user-skeleton";
import { SearchInputSkeleton } from "@/site/navigation/skeletons/search-input-skeleton";
import type { getPersonalizedShellData } from "@/site/shell.functions";

interface NavbarProps {
	collections: Array<{ id: string; name: string; slug: string }>;
	personalized: Promise<Awaited<ReturnType<typeof getPersonalizedShellData>>>;
	/** Null if there is only one Market. */
	marketChoice: MarketChoice | null;
}

export function Navbar({
	collections,
	personalized: latestPersonalized,
	marketChoice,
}: NavbarProps) {
	// A cart or account change re-runs the root loader, which hands over a new pending promise.
	// Deferring it keeps the resolved cart badge and user menu on screen until the new data
	// arrives, instead of flashing their skeletons.
	const personalized = useDeferredValue(latestPersonalized);
	return (
		<header className="fixed top-0 left-0 right-0 z-50 border-b backdrop-blur-md bg-background/80">
			<div className="container mx-auto px-4">
				<div className="flex items-center justify-between gap-4 h-16">
					<div className="flex min-w-0 flex-1 items-center gap-3 md:gap-4 2xl:gap-8">
						<Suspense>
							<MobileNav
								collections={collections}
								personalized={personalized}
								marketChoice={marketChoice}
							/>
						</Suspense>
						<NavigationLink href="/" className="text-xl font-bold">
							<Image
								src="/vendure.svg"
								alt="Vendure"
								width={40}
								height={27}
								className="h-6 w-auto dark:invert"
							/>
						</NavigationLink>
						<nav className="hidden md:flex min-w-0 flex-1 items-center">
							<Suspense>
								<NavbarCollections collections={collections} />
							</Suspense>
						</nav>
					</div>
					<div className="flex shrink-0 items-center gap-2">
						<div className="hidden lg:flex">
							<Suspense fallback={<SearchInputSkeleton />}>
								<SearchInput />
							</Suspense>
						</div>
						{/* Below md these controls live in the mobile drawer — a 320px
							viewport cannot fit them next to the menu, logo and cart. */}
						<div className="hidden md:flex items-center gap-2">
							{marketChoice && <MarketPicker choice={marketChoice} />}
							<Suspense>
								<LanguagePicker />
							</Suspense>
							<Suspense>
								<ThemeSwitcher />
							</Suspense>
						</div>
						<Await
							promise={personalized}
							fallback={<Skeleton className="size-11 md:size-9 rounded-md" />}
						>
							{(data) => <CartIcon cartItemCount={data.cartItemCount} />}
						</Await>
						<div className="hidden md:flex">
							<Await promise={personalized} fallback={<NavbarUserSkeleton />}>
								{(data) => <NavbarUser firstName={data.customerFirstName} />}
							</Await>
						</div>
					</div>
				</div>
			</div>
		</header>
	);
}
