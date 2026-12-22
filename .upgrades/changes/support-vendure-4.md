---
type: major
areas:
  - account
  - cart
  - checkout
  - collections
  - products
  - search
  - platform.vendure
  - site
  - tooling
---

## Intent

Run the storefront against the Vendure 4 Shop API. This release does not work with a Vendure 3 server.

Vendure 4 replaces Channels with Stores, Markets and SalesChannels. The storefront supports one Store, one Market and one SalesChannel. A Market has exactly one currency, so the currency picker is removed.

## Invariants

- The SalesChannel header `vendure-sales-channel-token` is sent only when `VENDURE_SALES_CHANNEL_TOKEN` is set.
- The currency of a price comes from the query that returns the price. `activeScope.market.currencyCode` is used where there is no price. No `currencyCode` request parameter is sent.
- The Store, Market and SalesChannel are looked up only in `src/platform/vendure/scope.ts`.
- `ProductVariant.purchasable` decides whether a variant can be added to the cart.
- A cart line with a `notPurchasableReason` is marked, with a notice in the cart. The mark is from the server's last check, so checkout stays open. An `OrderLinesNotPurchasableError` sends the customer to the cart.
- Every GraphQL document is valid against `schemas/shop-api.graphql`.

## Integration guidance

Environment variables:

- Rename `VENDURE_CHANNEL_TOKEN` to `VENDURE_SALES_CHANNEL_TOKEN`, with the token of a SalesChannel. Remove it if the server has one SalesChannel. There is no `__default_channel__` default, and an unknown token fails.
- Rename `VENDURE_CHANNEL_TOKEN_HEADER` to `VENDURE_SALES_CHANNEL_TOKEN_HEADER`. The default is now `vendure-sales-channel-token`.

Removed source:

- `src/features/currency/` and the currency picker. This supersedes the currency parts of earlier upgrade notes. `storefrontContextMiddleware` moved to `src/platform/middleware/storefront-context.ts` and now provides only `locale`.
- `getActiveChannel()` and `src/platform/vendure/channel*.ts`. Use `getActiveScope()` or `getActiveCurrencyCode()`.
- `Navbar`, `MobileNav` and `MobilePreferences` no longer take `availableCurrencyCodes` or `activeCurrencyCode`.

`ProductCard`, `ProductCarousel`, `RelatedProducts`, `FeaturedProducts` and `ProductInfo` no longer take `currencyCode`. The page data and `SearchProductsData` no longer contain it. The `ProductCard` fragment and the variants of `GetProductDetail` select it.

In your own GraphQL documents and code:

- `activeChannel` is replaced by `activeScope`.
- `setOrderShippingMethod` takes `shippingMethods: [{ shippingMethodId }]`.
- `removeCouponCode` returns `Order | OrderModificationError`.
- `setCurrencyCodeForOrder` is removed.
- `ProductVariant.priceWithTax`, `SearchResult.priceWithTax` and `ShippingLine.shippingMethod` can be null.

The top-level collections query uses `topLevelOnly: true` in place of a fixed root Collection id.

The schema types are now generated from `schemas/shop-api.graphql`. Run `npm run generate:graphql` after you change it. To include custom fields or plugin types, set `schema` in `tsconfig.json` to your Shop API URL.

The revalidation tags do not change. The `channel` tag now clears the cached Store, Market and SalesChannel.

## Verification

- Run `npm test`, `npm run check-types`, `npm run build` and `npm run test:e2e`.
- Against a Vendure 4 server: add a product to the cart, apply and remove a coupon, and complete a guest checkout.
