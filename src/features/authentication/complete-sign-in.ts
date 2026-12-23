import { moveCartAfterSignIn } from '@/features/markets/move-cart-after-sign-in'
import { setAuthToken } from '@/platform/vendure/auth-token.server'

/** Call this after every mutation which signs the customer in, with the token of its response. */
export async function completeSignIn(token: string | undefined) {
  if (token) setAuthToken(token)
  await moveCartAfterSignIn(token)
}
