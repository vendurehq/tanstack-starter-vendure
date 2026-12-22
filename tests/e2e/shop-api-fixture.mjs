import {createServer} from 'node:http';

const shippingMethod = {
    id: 'shipping-1', name: 'Fixture Shipping', code: 'fixture-shipping', description: '', priceWithTax: 500,
};

const orderLine = {
    id: 'line-1', quantity: 1, unitPriceWithTax: 1234, linePriceWithTax: 1234, notPurchasableReason: null,
    productVariant: {
        id: 'variant-1', name: 'Fixture Shoe', sku: 'FIXTURE-SHOE',
        product: {id: 'product-1', name: 'Fixture Shoe', slug: 'fixture-shoe', featuredAsset: null},
    },
};

const order = {
    id: 'order-1', code: 'FIXTURE', state: 'AddingItems', totalQuantity: 1, currencyCode: 'EUR',
    subTotal: 1234, subTotalWithTax: 1234, shipping: 0, shippingWithTax: 0,
    total: 1234, totalWithTax: 1234, couponCodes: ['FIXTURE10'], discounts: [],
};

const blockedOrder = {...order, lines: [{...orderLine, notPurchasableReason: 'UNAVAILABLE'}]};

const checkoutOrder = {
    ...order,
    customer: {id: 'customer-1', firstName: 'Ada', lastName: 'Fixture', emailAddress: 'ada@example.test', phoneNumber: ''},
    shippingAddress: {
        fullName: 'Ada Fixture', company: '', streetLine1: '1 Fixture Street', streetLine2: '',
        city: 'Vienna', province: '', postalCode: '1010', country: 'Austria', phoneNumber: '123',
    },
    billingAddress: null,
    shippingLines: [{shippingMethod, priceWithTax: 500}],
    lines: [orderLine],
};

const responses = {
    GetActiveScope: {activeScope: {
        store: {id: 'store-1', code: 'default', defaultLanguageCode: 'en'},
        market: {
            // Differs from the currency of the prices, like a scope that is still cached
            // after the Market changed.
            id: 'market-1', code: 'default', currencyCode: 'GBP',
            defaultLanguageCode: 'en', availableLanguageCodes: ['en', 'de'],
        },
        salesChannel: {id: 'sales-channel-1', code: 'default'},
    }},
    GetActiveCustomer: {activeCustomer: null},
    GetTopCollections: {collections: {items: []}},
    SearchProducts: {search: {
        totalItems: 1,
        items: [{
            productId: 'product-1', productName: 'Fixture Shoe', slug: 'fixture-shoe', productAsset: null, currencyCode: 'EUR',
            priceWithTax: {__typename: 'SinglePrice', value: 1234},
            purchasable: {__typename: 'PurchasableStatus', reason: null},
        }],
        facetValues: [],
    }},
    // A test selects the cart with its auth token cookie.
    GetActiveOrder: ({token}) => ({activeOrder: token === 'blocked-cart' ? blockedOrder : null}),
    GetActiveOrderForCheckout: ({token}) => ({activeOrder: token === 'blocked-checkout' ? checkoutOrder : null}),
    RemovePromotionCode: {removeCouponCode: {
        __typename: 'OrderModificationError',
        errorCode: 'ORDER_MODIFICATION_ERROR', message: 'Order cannot be modified',
    }},
    GetCustomerAddresses: {activeCustomer: null},
    GetAvailableCountries: {availableCountries: [{id: 'country-1', code: 'AT', name: 'Austria'}]},
    GetEligibleShippingMethods: {eligibleShippingMethods: [shippingMethod]},
    GetEligiblePaymentMethods: {eligiblePaymentMethods: [{
        id: 'payment-1', name: 'Fixture Payment', code: 'fixture-payment', description: '',
        isEligible: true, eligibilityMessage: null,
    }]},
    TransitionOrderToState: {transitionOrderToState: {
        __typename: 'OrderLinesNotPurchasableError',
        errorCode: 'ORDER_LINES_NOT_PURCHASABLE_ERROR', message: 'Some lines cannot be bought',
    }},
    GetProductDetail: ({variables}) => ({product: variables.slug === 'fixture-without-collection' ? {
        id: 'product-without-collection', name: 'Fixture Without Collection',
        description: '<p>A product that is not assigned to a collection.</p>',
        slug: 'fixture-without-collection', assets: [], collections: [], optionGroups: [],
        variants: [{
            id: 'variant-without-collection', name: 'Fixture Without Collection',
            sku: 'FIXTURE-NO-COLLECTION', priceWithTax: 1234, currencyCode: 'EUR',
            purchasable: {isPurchasable: true, reason: null}, options: [],
        }],
    } : variables.slug === 'fixture-price-on-request' ? {
        id: 'product-price-on-request', name: 'Fixture Price On Request',
        description: '<p>A product without a price.</p>',
        slug: 'fixture-price-on-request', assets: [], collections: [], optionGroups: [],
        variants: [{
            id: 'variant-price-on-request', name: 'Fixture Price On Request',
            sku: 'FIXTURE-NO-PRICE', priceWithTax: null, currencyCode: 'EUR',
            purchasable: {isPurchasable: false, reason: 'PRICE_ON_REQUEST'}, options: [],
        }],
    } : null}),
    GetCollectionProducts: {collection: null, search: {totalItems: 0, items: []}},
    SitemapEntries: {
        collections: {totalItems: 0, items: []},
        search: {totalItems: 0, items: []},
    },
};

createServer(async (request, response) => {
    if (request.url === '/health') {
        response.writeHead(200).end('ok');
        return;
    }
    if (request.url?.startsWith('/shop-api') && request.method === 'POST') {
        let body = '';
        for await (const chunk of request) body += chunk;
        const payload = JSON.parse(body);
        const query = payload.query ?? '';
        const operation = query.match(/\b(?:query|mutation)\s+([A-Za-z_][A-Za-z0-9_]*)/)?.[1];
        const fixture = responses[operation];
        const token = request.headers.authorization?.replace('Bearer ', '');
        const data = typeof fixture === 'function'
            ? fixture({variables: payload.variables ?? {}, token})
            : fixture;
        response.setHeader('content-type', 'application/json');
        response.writeHead(data ? 200 : 400).end(JSON.stringify(data ? {data} : {errors: [{message: `Unknown fixture operation: ${operation}`}] }));
        return;
    }
    response.writeHead(404).end();
}).listen(3900, '127.0.0.1');
