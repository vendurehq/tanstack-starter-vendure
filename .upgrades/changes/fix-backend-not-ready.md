---
type: patch
areas:
  - site
  - checkout
  - collections
  - products
  - tooling
---

## Intent

Show a page instead of an error message in JSON while the Shop API does not answer, and open `/checkout` without a cart.

## Invariants

- If the root loader fails, the server renders an HTML error page with status 500 and a button to try again.
- An empty list of collections or featured products is not cached.
- `/checkout` without a session redirects to the cart.
- The README start command loads `.env`.

## Integration guidance

- `LocaleLayout` renders only its children when the root loader has no data. Keep this if you changed the layout.
- The error page is `src/site/error-page.tsx`. It is also the `defaultErrorComponent` of the router.

## Verification

- Stop the Shop API, restart the storefront and open a page. Start the Shop API and press "Try again".
- Open `/checkout` in a private window.
