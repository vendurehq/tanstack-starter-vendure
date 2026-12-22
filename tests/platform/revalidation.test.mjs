import assert from 'node:assert/strict';
import test from 'node:test';
import {handleRevalidation} from '../../src/platform/revalidation/handler.ts';

function request(body, token = 'test-secret') {
    return new Request('http://localhost/api/revalidate', {
        method: 'POST',
        headers: {'content-type': 'application/json', authorization: `Bearer ${token}`},
        body: JSON.stringify(body),
    });
}

test('revalidation authenticates and expands locale-only tags', async () => {
    process.env.VENDURE_SHOP_API_URL ??= 'https://shop.example.test/shop-api';
    process.env.REVALIDATION_SECRET = 'test-secret';
    assert.equal((await handleRevalidation(request({tags: ['collections']}, 'wrong'))).status, 401);
    const response = await handleRevalidation(request({tags: ['collections']}));
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.deepEqual(payload.results.map(result => result.tag), ['collections-en', 'collections-de']);
    const marketsResponse = await handleRevalidation(request({tags: ['markets']}));
    const marketsPayload = await marketsResponse.json();
    assert.deepEqual(marketsPayload.results.map(result => result.tag), ['markets']);
});

test('revalidation reports invalid input and partial success', async () => {
    process.env.VENDURE_SHOP_API_URL ??= 'https://shop.example.test/shop-api';
    process.env.REVALIDATION_SECRET = 'test-secret';
    assert.equal((await handleRevalidation(request({tags: []}))).status, 400);
    assert.equal((await handleRevalidation(request({tags: Array(101).fill('collections')}))).status, 400);
    assert.equal((await handleRevalidation(request({tags: ['collections', 'unknown']}))).status, 207);
});

test('revalidation of a price covers every Market', async () => {
    process.env.VENDURE_SHOP_API_URL ??= 'https://shop.example.test/shop-api';
    process.env.REVALIDATION_SECRET = 'test-secret';
    const response = await handleRevalidation(request({tags: ['featured', 'product-shoe']}));
    const payload = await response.json();
    assert.deepEqual(
        payload.results.map(result => result.tag),
        ['featured-en', 'featured-de', 'product-shoe-en', 'product-shoe-de'],
    );
});
