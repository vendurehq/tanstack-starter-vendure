import {spawn, type ChildProcess} from 'node:child_process';
import {createServer, type Server} from 'node:http';
import {expect, test} from '@playwright/test';

// A second storefront, from the build of the web server of this suite, with a Shop API which this test controls.
const storefrontUrl = 'http://127.0.0.1:3011';
const shopApiPort = 3901;

let storefront: ChildProcess;
let shopApi: Server | undefined;
let catalogIsReady = false;

/** Forwards to the fixture. The catalog is empty until `catalogIsReady`. */
async function startShopApi() {
    shopApi = createServer(async (request, response) => {
        let body = '';
        for await (const chunk of request) body += chunk;
        const query: string = JSON.parse(body).query;
        const catalog: Record<string, unknown> = {
            GetTopCollections: {collections: {items: catalogIsReady ? [{id: '1', name: 'Shoes', slug: 'shoes'}] : []}},
            GetCollectionProducts: {search: {totalItems: 1, items: [{
                productId: 'product-1', productName: 'Featured Shoe', slug: 'featured-shoe', productAsset: null,
                currencyCode: 'EUR', priceWithTax: {__typename: 'SinglePrice', value: 1234},
                purchasable: {__typename: 'PurchasableStatus', reason: null},
            }]}},
        };
        const data = catalog[query.match(/\bquery\s+(\w+)/)?.[1] ?? ''];
        response.setHeader('content-type', 'application/json');
        if (data) return response.end(JSON.stringify({data}));
        const upstream = await fetch('http://127.0.0.1:3900/shop-api', {method: 'POST', body});
        response.writeHead(upstream.status).end(await upstream.text());
    });
    await new Promise<void>(resolve => shopApi?.listen(shopApiPort, '127.0.0.1', resolve));
}

test.beforeAll(async () => {
    storefront = spawn(process.execPath, ['.output/server/index.mjs'], {
        env: {...process.env, PORT: '3011', HOST: '127.0.0.1', VENDURE_SHOP_API_URL: `http://127.0.0.1:${shopApiPort}/shop-api`},
        stdio: 'ignore',
    });
    await expect.poll(async () => fetch(`${storefrontUrl}/favicon.ico`).then(r => r.status, () => 0)).toBe(200);
});

test.afterAll(() => {
    storefront.kill();
    shopApi?.close();
});

test('shows an error page until the Shop API answers, and does not keep an empty catalog', async ({page}) => {
    const response = await page.goto(`${storefrontUrl}/en`);
    expect(response?.status()).toBe(500);
    expect(response?.headers()['content-type']).toContain('text/html');
    await expect(page.getByRole('heading', {name: 'Something went wrong'})).toBeVisible();

    await startShopApi();
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', {name: 'Try again'}).click();
    await expect(page.getByRole('link', {name: 'Shop All'}).first()).toBeVisible();
    await expect(page.getByText('Featured Shoe')).toHaveCount(0);

    catalogIsReady = true;
    await page.reload();
    await expect(page.getByText('Featured Shoe').first()).toBeVisible();
});
