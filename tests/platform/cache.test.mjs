import assert from 'node:assert/strict';
import test from 'node:test';
import {cachedPublicData, clearPublicCache, invalidatePublicTag} from '../../src/platform/cache/public-cache.ts';

test('public cache isolates locale and Market keys and invalidates explicit tags', async () => {
    clearPublicCache();
    let loads = 0;
    const load = () => Promise.resolve(++loads);
    const enEu = await cachedPublicData({key: 'product:shoe:en:eu', tags: ['product-shoe-en'], ttlMs: 1000, load});
    const enEuAgain = await cachedPublicData({key: 'product:shoe:en:eu', tags: ['product-shoe-en'], ttlMs: 1000, load});
    const deUk = await cachedPublicData({key: 'product:shoe:de:uk', tags: ['product-shoe-de'], ttlMs: 1000, load});
    assert.equal(enEu, enEuAgain);
    assert.notEqual(enEu, deUk);
    assert.equal(invalidatePublicTag('product-shoe-en'), 1);
    assert.notEqual(await cachedPublicData({key: 'product:shoe:en:eu', tags: [], ttlMs: 1000, load}), enEu);
});
