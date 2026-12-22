import { LoginMutation } from '@/features/authentication/graphql'
import { loginInputSchema } from '@/features/authentication/schemas'
import { moveCart } from '@/features/markets/move-cart'
import { m } from '@/paraglide/messages.js'
import { authRateLimitMiddleware, noStoreMiddleware } from '@/platform/middleware'
import { setAuthToken } from '@/platform/vendure/auth-token.server'
import { mutateOnServer } from '@/platform/vendure/api.server'
import { getMarketCode } from '@/platform/vendure/market.server'
import { isRedirect, redirect } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { safeInternalRedirect } from '@/platform/tanstack/redirect'

export const loginAction = createServerFn({ method: 'POST' })
  .middleware([noStoreMiddleware, authRateLimitMiddleware])
  .validator(loginInputSchema)
  .handler(async ({ data }) => {
    try {
      const result = await mutateOnServer(LoginMutation, { username: data.username, password: data.password }, { useAuthToken: true })
      const login = result.data.login
      if (login.__typename !== 'CurrentUser') {
        return { error: login.__typename === 'NotVerifiedError' ? m.Errors_verifyEmailFirst() : m.Errors_invalidCredentials() }
      }
      if (result.token) setAuthToken(result.token)
      // The cart of an earlier visit may be in another Market. If it cannot move, the cart page says so.
      const marketCode = await getMarketCode()
      if (marketCode) {
        await moveCart(marketCode, { token: result.token })
          .catch(error => console.error('Could not move the cart', error))
      }
      throw redirect({ href: safeInternalRedirect(data.redirectTo) })
    } catch (error) {
      if (isRedirect(error)) throw error
      return { error: m.Errors_unexpectedError() }
    }
  })
