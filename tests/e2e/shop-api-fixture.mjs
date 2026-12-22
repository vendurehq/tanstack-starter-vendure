import {createServer} from 'node:http';

const responses = {
    GetActiveScope: {activeScope: {
        store: {id: 'store-1', code: 'default', defaultLanguageCode: 'en'},
        market: {
            id: 'market-1', code: 'default', currencyCode: 'EUR',
            defaultLanguageCode: 'en', availableLanguageCodes: ['en', 'de'],
        },
        salesChannel: {id: 'sales-channel-1', code: 'default'},
    }},
    GetActiveCustomer: {activeCustomer: null},
    GetTopCollections: {collections: {items: []}},
    SearchProducts: {search: {
        totalItems: 1,
        items: [{
            productId: 'product-1', productName: 'Fixture Shoe', slug: 'fixture-shoe', productAsset: null,
            priceWithTax: {__typename: 'SinglePrice', value: 1234},
        }],
        facetValues: [],
    }},
    GetActiveOrder: {activeOrder: null},
    GetActiveOrderForCheckout: {activeOrder: null},
    GetProductDetail: ({variables}) => ({product: variables.slug === 'fixture-without-collection' ? {
        id: 'product-without-collection', name: 'Fixture Without Collection',
        description: '<p>A product that is not assigned to a collection.</p>',
        slug: 'fixture-without-collection', assets: [], collections: [], optionGroups: [],
        variants: [{
            id: 'variant-without-collection', name: 'Fixture Without Collection',
            sku: 'FIXTURE-NO-COLLECTION', priceWithTax: 1234, stockLevel: 'IN_STOCK', options: [],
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
        const data = typeof fixture === 'function'
            ? fixture({variables: payload.variables ?? {}})
            : fixture;
        response.setHeader('content-type', 'application/json');
        response.writeHead(data ? 200 : 400).end(JSON.stringify(data ? {data} : {errors: [{message: `Unknown fixture operation: ${operation}`}] }));
        return;
    }
    response.writeHead(404).end();
}).listen(3900, '127.0.0.1');
