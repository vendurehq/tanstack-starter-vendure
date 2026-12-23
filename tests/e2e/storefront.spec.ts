import {type BrowserContext, expect, test} from '@playwright/test';

test('navbar search input accepts keyboard input', async ({page}) => {
    await page.goto('/en/search?q=shoe');

    const searchInput = page.getByRole('searchbox', {name: 'Search products...'});
    await page.waitForFunction(() =>
        Object.keys(document.querySelector('input[type="search"]') ?? {}).some(key => key.startsWith('__react')),
    );
    await searchInput.click();
    await searchInput.press('ControlOrMeta+A');
    await searchInput.pressSequentially('boot', {delay: 150});
    await page.waitForTimeout(500);

    await expect(searchInput).toHaveValue('boot');
});

const browserErrors = new WeakMap<object, string[]>();

test.beforeEach(async ({page}) => {
    const errors: string[] = [];
    browserErrors.set(page, errors);
    page.on('console', message => {
        if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', error => errors.push(error.message));
});

test.afterEach(async ({page}) => {
    expect(browserErrors.get(page) ?? []).toEqual([]);
});

test('selects English at the root and renders both locales', async ({page}) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/en$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page).toHaveTitle(/Fixture Store/);

    await page.goto('/de');
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    await expect(page.getByRole('heading', {level: 1})).toBeVisible();
});

test('catalog search, empty cart, and missing products have stable behavior', async ({page}) => {
    await page.goto('/en/search?q=shoe');
    await expect(page).toHaveURL(/q=shoe/);
    await expect(page.locator('body')).toContainText(/shoe/i);

    await page.goto('/en');
    await page.getByRole('button', {name: /shopping cart/i}).click();
    await expect(page).toHaveURL(/\/en\/cart/);
    await expect(page.getByText(/Your cart is empty/i)).toBeVisible();

    const response = await page.goto('/en/product/not-in-fixture');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', {name: /Page Not Found/i})).toBeVisible();
    expect(browserErrors.get(page)).toContain('Failed to load resource: the server responded with a status of 404 ()');
    browserErrors.set(page, []);
});

test('product pages render when the product has no collection or numeric option search', async ({page}) => {
    const response = await page.goto('/en/product/fixture-without-collection?size=42');

    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', {level: 1, name: 'Fixture Without Collection'})).toBeVisible();
});

test('launch SEO endpoints and assets are available', async ({request}) => {
    const [robots, sitemap, favicon, ogImage] = await Promise.all([
        request.get('/robots.txt'),
        request.get('/sitemap.xml'),
        request.get('/favicon.ico'),
        request.get('/og-image.jpg'),
    ]);

    expect(robots.status()).toBe(200);
    expect(await robots.text()).toContain('Sitemap:');
    expect(sitemap.status()).toBe(200);
    expect(await sitemap.text()).toContain('<urlset');
    expect(favicon.status()).toBe(200);
    expect(ogImage.status()).toBe(200);
});

test('client navigation settles after loading route server functions', async ({page}) => {
    await page.goto('/en');

    const serverFunctionRequests: string[] = [];
    page.on('request', request => {
        if (new URL(request.url()).pathname.startsWith('/_serverFn/')) {
            serverFunctionRequests.push(request.url());
        }
    });

    await page.getByRole('link', {name: 'Shop All'}).click();
    await expect(page).toHaveURL(/\/en\/search/);
    await expect(page.getByRole('heading', {level: 1})).toBeVisible();

    await page.waitForTimeout(500);
    const settledRequestCount = serverFunctionRequests.length;
    await page.waitForTimeout(500);

    expect(serverFunctionRequests.length).toBe(settledRequestCount);
    expect(serverFunctionRequests.length).toBeLessThanOrEqual(2);
});

test('prices use the currency of the query that returns them', async ({page}) => {
    await page.goto('/en/search?q=shoe');
    await expect(page.getByRole('link', {name: /Fixture Shoe/})).toContainText('€12.34');
    await expect(page.getByRole('button', {name: 'Switch currency'})).toHaveCount(0);
});

test('a variant without a price is on request and cannot be added', async ({page}) => {
    await page.goto('/en/product/fixture-price-on-request');

    const button = page.getByRole('button', {name: 'Price on request'});
    await expect(button).toBeDisabled();
    await expect(page.getByRole('button', {name: 'Add to Cart'})).toHaveCount(0);
});

async function useCart(context: BrowserContext, token: string) {
    await context.addCookies([{name: 'vendure-auth-token', value: token, url: 'http://127.0.0.1:3000'}]);
}

test('a line that could not be bought is marked and checkout stays open', async ({page, context}) => {
    await useCart(context, 'blocked-cart');
    await page.goto('/en/cart');

    await expect(page.getByText('No longer available')).toBeVisible();
    await expect(page.getByRole('alert')).toContainText('not available when we last checked');
    await expect(page.getByRole('button', {name: 'Proceed to Checkout'})).toBeEnabled();

    // A failed coupon removal is reported and the coupon stays.
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', {name: 'Remove', exact: true}).click();
    await expect(page.getByText('Unable to update cart')).toBeVisible();
    await expect(page.getByText('FIXTURE10')).toBeVisible();
});

test('a checkout with lines that cannot be bought returns to the cart', async ({page, context}) => {
    await useCart(context, 'blocked-checkout');
    await page.goto('/en/checkout');
    await page.waitForLoadState('networkidle');

    await page.getByRole('button', {name: 'Continue to review'}).click();
    await page.getByRole('button', {name: 'Place Order', exact: true}).click();

    await expect(page).toHaveURL(/\/en\/cart/);
});

test('account navigation is guarded and the API route is never localized', async ({page, request}) => {
    await page.goto('/en/account/orders');
    await expect(page).toHaveURL(/\/en\/sign-in\?redirectTo=/);

    const response = await request.post('/api/revalidate', {data: {tags: ['collections']}});
    expect(response.status()).toBe(500);
    expect(response.url()).toContain('/api/revalidate');
    expect(response.url()).not.toContain('/en/api/');
});

test('checkout without a session shows the empty cart', async ({page}) => {
    await page.goto('/en/checkout');

    await expect(page).toHaveURL(/\/en\/cart/);
    await expect(page.getByText(/Your cart is empty/i)).toBeVisible();
});
