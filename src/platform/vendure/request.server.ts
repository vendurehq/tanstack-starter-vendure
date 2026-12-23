import { type DocumentNode, print } from "graphql";
import { doNotCacheResult, invalidatePublicTag } from "../cache/public-cache.ts";
import { env } from "../env.server.ts";
import { logAndThrowPublicError } from "../errors.server.ts";
import { getAuthToken } from "./auth-token.server.ts";

const OPERATION_NAME_PATTERN =
	/\b(?:query|mutation)\s+([A-Za-z_][A-Za-z0-9_]*)/;

// Registered by src/config/shop-operations.ts at server startup. Requests are
// only forwarded to Vendure when their document text exactly matches a
// registered operation, so the public server function cannot be used as an
// open proxy with attacker-crafted selection sets.
const canonicalOperations = new Map<string, string>();

export function registerShopOperations(documents: ReadonlyArray<DocumentNode>) {
	for (const document of documents) {
		const printed = print(document);
		const operationName = printed.match(OPERATION_NAME_PATTERN)?.[1];
		if (!operationName)
			throw new Error(
				"Shop operation document must be a named query or mutation",
			);
		canonicalOperations.set(operationName, printed);
	}
}

const authenticatedOperations = new Set([
	"GetCustomerAddresses",
	"GetCustomerOrders",
	"GetOrderDetail",
	"GetOrderByCode",
	"CreateCustomerAddress",
	"DeleteCustomerAddress",
	"RequestUpdateCustomerEmailAddress",
	"UpdateCustomer",
	"UpdateCustomerAddress",
	"UpdateCustomerEmailAddress",
	"UpdateCustomerPassword",
]);

export interface VendureServerRequest {
	query: string;
	variables: Record<string, unknown>;
	options?: {
		token?: string;
		useAuthToken?: boolean;
		salesChannelToken?: string;
		/**
		 * The code of the Market whose prices, currency and countries apply.
		 * Without it, the default Market of the SalesChannel.
		 */
		marketCode?: string;
		languageCode?: string;
		tags?: string[];
	};
}

interface VendureResponse<T> {
	data?: T;
	errors?: Array<{ message: string; extensions?: { vendureCode?: string } }>;
}

const PUBLIC_REQUEST_ERROR = "Unable to complete the request";

/**
 * The Shop API refused a request. The message is safe for clients. `code` is the
 * stable code of the server, such as `core.market-code-not-found`.
 */
export class VendureError extends Error {
	readonly code?: string;

	constructor(code?: string) {
		super(PUBLIC_REQUEST_ERROR);
		this.name = "VendureError";
		this.code = code;
	}
}

/**
 * Sends a registered operation to the Shop API. Use `queryOnServer()` and
 * `mutateOnServer()` of `api.server.ts`, which know the Market of the customer.
 */

export async function executeVendureRequest<T>({
	query,
	variables,
	options,
}: VendureServerRequest): Promise<{ data: T; token?: string }> {
	const operationName = query.match(OPERATION_NAME_PATTERN)?.[1];
	const canonicalQuery = operationName
		? canonicalOperations.get(operationName)
		: undefined;
	if (!operationName || !canonicalQuery || canonicalQuery !== query) {
		throw new Error("Vendure operation is not allowed");
	}
	let apiUrl: string;
	try {
		apiUrl = env.VENDURE_SHOP_API_URL;
	} catch (error) {
		logAndThrowPublicError(error, PUBLIC_REQUEST_ERROR);
	}

	const authHeader = env.VENDURE_AUTH_TOKEN_HEADER;
	const salesChannelHeader = env.VENDURE_SALES_CHANNEL_TOKEN_HEADER;
	const salesChannelToken =
		options?.salesChannelToken || env.VENDURE_SALES_CHANNEL_TOKEN;
	const token =
		options?.token || (options?.useAuthToken ? getAuthToken() : undefined);
	if (authenticatedOperations.has(operationName) && !token) {
		throw new Error("Authentication required");
	}
	const headers: Record<string, string> = {
		"Content-Type": "application/json",
	};
	// A server with one SalesChannel needs no token, and an unknown token always fails.
	if (salesChannelToken) headers[salesChannelHeader] = salesChannelToken;
	if (options?.marketCode)
		headers[env.VENDURE_MARKET_HEADER] = options.marketCode;
	if (token) headers.Authorization = `Bearer ${token}`;

	const url = new URL(apiUrl);
	if (options?.languageCode)
		url.searchParams.set("languageCode", options.languageCode);

	const response = await fetch(url, {
		method: "POST",
		headers,
		body: JSON.stringify({ query, variables }),
	});
	if (!response.ok) {
		logAndThrowPublicError(
			`HTTP error! status: ${response.status}`,
			PUBLIC_REQUEST_ERROR,
		);
	}
	const result = (await response.json()) as VendureResponse<T>;
	if (result.errors) {
		const code = result.errors[0]?.extensions?.vendureCode;
		// The Market was removed since the storefront read the list of Markets. The
		// server looks it up before it runs the operation, so repeating a mutation is safe.
		if (options?.marketCode && code === "core.market-code-not-found") {
			// The Market may come back, and must not find the prices of the default one
			doNotCacheResult();
			// The list of Markets is old
			invalidatePublicTag("markets");
			return executeVendureRequest({
				query,
				variables,
				options: { ...options, marketCode: undefined },
			});
		}
		console.error(result.errors.map((error) => error.message).join(", "));
		throw new VendureError(code);
	}
	if (!result.data) {
		logAndThrowPublicError(
			"No data returned from Vendure API",
			PUBLIC_REQUEST_ERROR,
		);
	}
	const nextToken = response.headers.get(authHeader);
	return { data: result.data, ...(nextToken ? { token: nextToken } : {}) };
}
