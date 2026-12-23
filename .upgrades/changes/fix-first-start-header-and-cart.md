---
type: patch
areas:
  - markets
  - checkout
  - products
  - site
  - tooling
---

## Intent

Make the first start of a new checkout work, fit the header from 1024 px up, and remove details which are wrong for many shops.

## Invariants

- The dev server serves its first page on a checkout without `src/paraglide`, also when it is started with `vite dev`.
- From 1024 px up, all controls of the header are inside the window. A collection which has no room is in a "More" menu at the end of the list, never cut off.
- The cart in the header is empty after an order.
- The product page shows a price before a variant is chosen.
- No message states a shipping threshold or another amount of money.

## Integration guidance

- Keep the `compile()` call in `vite.config.ts`.
- If you changed the header, keep the left side shrinkable (`min-w-0 flex-1`) and the right side `shrink-0`. Below 1280 px, the language and the account show a short form.
- `placeOrder()` now returns the code of the order. `ReviewStep` navigates to the confirmation and then calls `router.invalidate()`.
- If your shop has free shipping from an amount, add your own sentence to the messages of the home and product features.

## Verification

- Delete `src/paraglide`, run `npx vite dev` and open a page.
- Look at the header at 1024 and 1280 px, signed in, with your longest region name.
- Place an order and check the cart in the header.
