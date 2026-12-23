import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {parse, print} from 'graphql';
import {cachedPublicData, clearPublicCache} from '../../src/platform/cache/public-cache.ts';
import {executeVendureRequest, registerShopOperations} from '../../src/platform/vendure/request.server.ts';

const scopeDocument = parse('query GetActiveScope { activeScope { market { currencyCode } } }');
registerShopOperations([scopeDocument]);
const scopeQuery = print(scopeDocument);

async function captureRequest(options) {
    const originalFetch = globalThis.fetch;
    let captured;
    globalThis.fetch = async (url, init) => {
        captured = {url: new URL(url), headers: init.headers};
        return Response.json({data: {activeScope: null}}, {headers: {'vendure-auth-token': 'next-token'}});
    };
    try {
        const result = await executeVendureRequest({query: scopeQuery, variables: {}, options});
        return {...captured, result};
    } finally {
        globalThis.fetch = originalFetch;
    }
}

test('Vendure transport reads request-time configuration and sends SalesChannel and language', async () => {
    process.env.VENDURE_SHOP_API_URL = 'https://shop.example.test/shop-api';
    process.env.VENDURE_SALES_CHANNEL_TOKEN = 'sales-channel-token';
    const {url, headers, result} = await captureRequest({languageCode: 'de'});
    assert.equal(result.token, 'next-token');
    assert.equal(headers['vendure-sales-channel-token'], 'sales-channel-token');
    assert.equal(url.searchParams.get('languageCode'), 'de');
    assert.equal(url.searchParams.has('currencyCode'), false);
});

test('Vendure transport sends no SalesChannel header without a configured token', async () => {
    process.env.VENDURE_SHOP_API_URL = 'https://shop.example.test/shop-api';
    for (const value of [undefined, '']) {
        if (value === undefined) delete process.env.VENDURE_SALES_CHANNEL_TOKEN;
        else process.env.VENDURE_SALES_CHANNEL_TOKEN = value;
        const {headers} = await captureRequest();
        assert.deepEqual(Object.keys(headers), ['Content-Type']);
    }
});

test('Vendure transport names the Market, and uses the default one if the server no longer has it', async () => {
    process.env.VENDURE_SHOP_API_URL = 'https://shop.example.test/shop-api';
    const originalFetch = globalThis.fetch;
    const originalConsoleError = console.error;
    const markets = [];
    let removed = false;
    globalThis.fetch = async (_url, init) => {
        const market = init.headers['vendure-market'];
        markets.push(market);
        return market && removed
            ? Response.json({errors: [{message: 'No Market', extensions: {vendureCode: 'core.market-code-not-found'}}]})
            : Response.json({data: {activeScope: market ?? 'default'}});
    };
    const load = () => executeVendureRequest({query: scopeQuery, variables: {}, options: {marketCode: 'uk'}})
        .then(result => result.data.activeScope);
    const cached = () => cachedPublicData({key: 'price:uk', tags: [], ttlMs: 60_000, load});
    try {
        clearPublicCache();
        let lists = 0;
        const list = () => cachedPublicData({key: 'markets', tags: ['markets'], ttlMs: 60_000, load: async () => ++lists});
        await list();
        removed = true;
        assert.equal(await cached(), 'default');
        assert.deepEqual(markets, ['uk', undefined]);
        // The list of Markets was old
        assert.equal(await list(), 2);
        // The result of the default Market is not cached under the code of the other one
        removed = false;
        assert.equal(await cached(), 'uk');
        assert.equal(await cached(), 'uk');
        assert.deepEqual(markets, ['uk', undefined, 'uk']);

        // Other errors are not repeated, and keep their code
        console.error = () => {};
        globalThis.fetch = async () => {
            markets.push('refused');
            return Response.json({errors: [{message: 'Internal', extensions: {vendureCode: 'core.other'}}]});
        };
        await assert.rejects(load, error => error.code === 'core.other' && !error.message.includes('Internal'));
        assert.equal(markets.filter(market => market === 'refused').length, 1);
    } finally {
        globalThis.fetch = originalFetch;
        console.error = originalConsoleError;
        clearPublicCache();
    }
});

test('Vendure transport rejects missing configuration, GraphQL errors, and unknown operations', async () => {
    const originalUrl = process.env.VENDURE_SHOP_API_URL;
    delete process.env.VENDURE_SHOP_API_URL;
    await assert.rejects(
        () => executeVendureRequest({query: scopeQuery, variables: {}}),
        /Unable to complete the request/,
    );
    process.env.VENDURE_SHOP_API_URL = 'https://shop.example.test/shop-api';
    await assert.rejects(
        () => executeVendureRequest({query: 'query ArbitraryOperation { activeScope { id } }', variables: {}}),
        /not allowed/,
    );
    await assert.rejects(
        () => executeVendureRequest({query: 'query GetActiveChannel { activeScope { id token } }', variables: {}}),
        /not allowed/,
    );
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => Response.json({errors: [{message: 'Shop API failure'}]});
    try {
        // GraphQL details stay server-side; clients only see a sanitized message.
        await assert.rejects(
            () => executeVendureRequest({query: scopeQuery, variables: {}}),
            (error) => {
                assert.match(error.message, /Unable to complete the request/);
                assert.doesNotMatch(error.message, /Shop API failure/);
                return true;
            },
        );
    } finally {
        globalThis.fetch = originalFetch;
        if (originalUrl === undefined) delete process.env.VENDURE_SHOP_API_URL;
        else process.env.VENDURE_SHOP_API_URL = originalUrl;
    }
});

test('the authentication cookie retains required security attributes', async () => {
    const authSource = await readFile(new URL('../../src/platform/vendure/auth-token.server.ts', import.meta.url), 'utf8');
    assert.match(authSource, /httpOnly:\s*true/);
    assert.match(authSource, /sameSite:\s*['"]lax['"]/);
    assert.match(authSource, /path:\s*['"]\/['"]/);
    assert.match(authSource, /secure:\s*env\.NODE_ENV === ['"]production['"]/);
    assert.match(authSource, /maxAge:\s*60 \* 60 \* 24 \* 365/);
});
