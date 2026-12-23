---
type: minor
areas:
  - authentication
  - cart
  - checkout
  - collections
  - markets
  - products
  - search
  - platform.vendure
  - site
  - tooling
---

## Intent

Let customers choose between the Markets of a Vendure 4 server. Prices, currency, cart and checkout countries follow the choice. A storefront with one Market looks and behaves as before.

## Invariants

- The picker is shown only if the customer can choose between at least two Markets. With fewer, no Market header is sent, and the Market cookie is not read.
- The choice is kept in the `vendure-market` cookie. An unknown or removed Market falls back to the default Market.
- The code of the Market is part of the key of all data in the public cache, and the router drops its cached pages when the Market changes. So a price of one Market is never shown in another.
- A cart with items stays in its Market until `setOrderMarket` moves it. The storefront moves it when the customer chooses another Market, and says what changed.
- After every sign-in, the cart moves to the Market which the customer has chosen on this device. If the customer has not chosen one, the storefront takes over the Market of the cart, and the cart does not change.
- A password reset and the verification of an email address keep the cart of the guest, like sign-in.
- Nothing changes when the customer chooses the current Market, or when the cart is in that Market already.
- The Market does not change if the cart cannot move. If the new Market does not sell some items, the customer decides whether to remove them.
- A shipping address in a country outside the new Market is removed, and the customer is told.
- A cart that cannot move keeps its Market. The cart and the checkout say so and offer to move it. The customer can still check out.
- The checkout offers the countries of the Market of the cart. The server decides whether an address or a checkout is allowed.
- The SalesChannel token still comes from the environment.

## Integration guidance

- The storefront needs a server whose Shop API has `activeScope.availableMarkets` and `Order.market`.
- Add `src/features/markets` and `src/platform/vendure/market.server.ts`. The transport moved from `api.server.ts` to `request.server.ts`. Move your changes to it there.
- `scope.ts` and `scope-graphql.ts` are removed. Replace `getActiveCurrencyCode()` in your cache keys with `getMarketCode()`. A price has its currency in the query that returns it.
- Add the code of the Market to the key of each of your own `cachedPublicData()` calls, and pass it as the option `marketCode` of `queryOnServer()`. `npm test` finds calls without it.
- `queryOnServer()` and `mutateOnServer()` with `useAuthToken` use the chosen Market by themselves. Pass `marketCode` to other requests.
- `npm run dev` compiles the messages before Vite starts. Without that, the first start of a new checkout fails.
- Register the new operations in `src/config/shop-operations.ts`, and the messages of the feature in `project.inlang/settings.json`.
- After your own mutations which sign the customer in, call `completeSignIn(result.token)` instead of `setAuthToken()`. It also makes the Market and the cart match. Send these mutations with `useAuthToken`, or the cart of the guest is lost.
- Pass `market` of the order to `filterMarketCountries()` to get the countries of the checkout.
- The home page shows products of the first top-level collection, and no longer needs a collection `electronics`. Without products the section is left out.
- `setShippingAddress()` returns `{error?}` instead of `{success}`. Show the error.
- The root loader returns `marketChoice`, and `LocaleLayout` passes it to the navbar.
- Change `getMarketName()` to give your Markets other names.
- If the server uses another name for the Market header, set `VENDURE_MARKET_HEADER`.
- Send the cache tag `markets` to `/api/revalidate` when the Markets change. It replaces `channel`. The other tags cover all Markets, and no longer contain a currency: change your own `cachedPublicData()` tags from `product-<slug>-<locale>-<currency>` to `product-<slug>-<locale>`, for example.
- If a CDN caches pages or `GET` server functions, add the cookie `vendure-market` to its cache key.

## Verification

- With one Market: no picker is shown, and requests have no Market header.
- With several Markets: change the Market with the mouse and the keyboard, on a wide and a narrow screen. Check the prices of the home, collection, product and search pages, also after going back in the browser.
- Change the Market with items in the cart, with an item that the new Market does not sell, and with a shipping address that it does not ship to.
- Sign in, reset a password and verify an email address with a cart from another Market, with and without a chosen Market.
- Choose the current Market during checkout: nothing changes.
- Place an order in each Market.
