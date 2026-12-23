import { timingSafeEqual } from "node:crypto";
import { invalidatePublicTag } from "../cache/public-cache.ts";
import { env } from "../env.server.ts";
import { routing } from "../i18n/routing.ts";

type TagKind = "global" | "locale";
const TAG_RULES: ReadonlyArray<{ match: string | RegExp; kind: TagKind }> = [
	{ match: "markets", kind: "global" },
	{ match: "collections", kind: "locale" },
	{ match: "countries", kind: "locale" },
	{ match: "featured", kind: "locale" },
	{ match: /^product-.+$/, kind: "locale" },
	{ match: /^related-products-.+$/, kind: "locale" },
];
const MAX_TAGS_PER_REQUEST = 100;

function classifyTag(tag: string): TagKind | null {
	return (
		TAG_RULES.find((rule) =>
			typeof rule.match === "string"
				? rule.match === tag
				: rule.match.test(tag),
		)?.kind ?? null
	);
}

function isAuthorized(request: Request, expectedToken: string) {
	const authorization = request.headers.get("authorization") ?? "";
	const expected = Buffer.from(`Bearer ${expectedToken}`);
	const actual = Buffer.from(authorization);
	if (expected.length !== actual.length) return false;
	return timingSafeEqual(expected, actual);
}

export async function handleRevalidation(request: Request) {
	const expectedToken = env.REVALIDATION_SECRET;
	if (!expectedToken)
		return Response.json(
			{ error: "Server configuration error" },
			{ status: 500 },
		);
	if (!isAuthorized(request, expectedToken)) {
		return Response.json({ error: "Unauthorized" }, { status: 401 });
	}

	try {
		const body = (await request.json()) as { tags?: unknown };
		if (!Array.isArray(body.tags) || body.tags.length === 0) {
			return Response.json(
				{ error: 'Missing or invalid "tags" array in request body' },
				{ status: 400 },
			);
		}
		if (body.tags.length > MAX_TAGS_PER_REQUEST) {
			return Response.json(
				{ error: `Too many tags (max ${MAX_TAGS_PER_REQUEST})` },
				{ status: 400 },
			);
		}

		const results: Array<{ tag: string; success: boolean; error?: string }> =
			[];
		for (const rawTag of body.tags) {
			if (typeof rawTag !== "string") {
				results.push({
					tag: String(rawTag),
					success: false,
					error: "Invalid tag type",
				});
				continue;
			}
			const kind = classifyTag(rawTag);
			if (!kind) {
				results.push({ tag: rawTag, success: false, error: "Unknown tag" });
				continue;
			}
			// Tags with a locale cover every Market
			const expanded =
				kind === "global"
					? [rawTag]
					: routing.locales.map((locale) => `${rawTag}-${locale}`);
			for (const tag of expanded) {
				invalidatePublicTag(tag);
				results.push({ tag, success: true });
			}
		}
		const allSuccessful = results.every((result) => result.success);
		return Response.json(
			{ revalidated: allSuccessful, results, timestamp: Date.now() },
			{ status: allSuccessful ? 200 : 207 },
		);
	} catch {
		return Response.json({ error: "Invalid JSON body" }, { status: 400 });
	}
}
