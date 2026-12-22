import { createMiddleware } from "@tanstack/react-start";
import { getRouteLocale } from "../i18n/server";

/** Resolves the locale once and exposes it on handler context. */
export const storefrontContextMiddleware = createMiddleware({
	type: "function",
}).server(async ({ next }) => {
	const locale = await getRouteLocale();
	return next({ context: { locale } });
});
