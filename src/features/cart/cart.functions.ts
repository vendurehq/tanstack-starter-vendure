import {GetActiveOrderQuery} from '@/features/cart/graphql';
import {storefrontContextMiddleware} from '@/platform/middleware/storefront-context';
import {noStoreMiddleware} from '@/platform/middleware';
import {queryOnServer} from '@/platform/vendure/api.server';
import {createServerFn} from '@tanstack/react-start';

export const getCartRouteData = createServerFn({method: 'GET'})
    .middleware([noStoreMiddleware, storefrontContextMiddleware])
    .handler(async ({context}) => {
        const result = await queryOnServer(GetActiveOrderQuery, {}, {
            useAuthToken: true,
            languageCode: context.locale,
        });
        return result.data.activeOrder;
    });
