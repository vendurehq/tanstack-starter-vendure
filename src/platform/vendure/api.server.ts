import type { TadaDocumentNode } from "gql.tada";
import { print } from "graphql";
import { getMarketCode } from "./market.server.ts";
import {
	executeVendureRequest,
	type VendureServerRequest,
} from "./request.server.ts";

/**
 * Sends an operation to the Shop API. With `useAuthToken` it has the session and
 * the Market of the customer. Other requests are in the default Market, unless
 * `marketCode` names one: they may be cached, and the cache key needs the code too.
 */
export async function queryOnServer<TResult, TVariables>(
	document: TadaDocumentNode<TResult, TVariables>,
	variables: TVariables,
	options?: VendureServerRequest["options"],
) {
	const marketCode =
		options?.marketCode ??
		(options?.useAuthToken ? await getMarketCode() : undefined);
	return executeVendureRequest<TResult>({
		query: print(document),
		variables: (variables || {}) as Record<string, unknown>,
		options: { ...options, marketCode },
	});
}

export const mutateOnServer = queryOnServer;
