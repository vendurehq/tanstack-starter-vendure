import assert from 'node:assert/strict';
import {readdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import ts from 'typescript';

const sourceRoot = path.join(import.meta.dirname, '..', '..', 'src');
const transport = ['queryOnServer', 'mutateOnServer'];

/** These operations have the same result in every Market, or run before the customer has one. */
const marketIndependent = [
    'GetMarketsQuery',
    'GetAvailableCountriesQuery',
    'SitemapEntriesQuery',
    'RegisterCustomerAccountMutation',
    'RequestPasswordResetMutation',
    'ResetPasswordMutation',
    'VerifyCustomerAccountMutation',
    'UpdateCustomerEmailAddressMutation',
    'GetActiveCustomerQuery',
    'LogoutMutation',
];

const parse = (entry, content) => ts.createSourceFile(entry, content, ts.ScriptTarget.Latest, true);

async function readSources() {
    const sources = [];
    for (const entry of await readdir(sourceRoot, {recursive: true})) {
        if (!/\.tsx?$/.test(entry)) continue;
        sources.push(parse(entry, await readFile(path.join(sourceRoot, entry), 'utf8')));
    }
    return sources;
}

function findCalls(node, names) {
    const calls = [];
    const visit = child => {
        if (ts.isCallExpression(child) && names.includes(child.expression.getText())) calls.push(child);
        ts.forEachChild(child, visit);
    };
    visit(node);
    return calls;
}

const property = (object, name) => object.properties.find(candidate => candidate.name?.getText() === name);

function hasOption(call, ...names) {
    const options = call.arguments[2];
    return !!options && ts.isObjectLiteralExpression(options) && names.some(name => property(options, name));
}

/** The requests and cache keys which leave the Market out. */
function findViolations(sources) {
    const violations = [];
    for (const source of sources) {
        if (/platform[\\/]vendure[\\/](?:api|request)\.server\.ts$/.test(source.fileName)) continue;
        const report = (call, reason) => {
            const {line} = source.getLineAndCharacterOfPosition(call.getStart());
            violations.push(`${source.fileName}:${line + 1} ${call.expression.getText()}() ${reason}`);
        };
        // It does not know the Market of the customer, so only platform/vendure may use it
        if (!/platform[\\/]vendure[\\/]/.test(source.fileName)) {
            for (const call of findCalls(source, ['executeVendureRequest'])) report(call, 'must be queryOnServer() or mutateOnServer()');
        }
        const dependsOnMarket = call => !marketIndependent.includes(call.arguments[0]?.getText());
        for (const call of findCalls(source, transport).filter(dependsOnMarket)) {
            if (!hasOption(call, 'marketCode', 'useAuthToken')) report(call, 'must have the option marketCode or useAuthToken');
        }
        for (const cache of findCalls(source, ['cachedPublicData'])) {
            const requests = findCalls(property(cache.arguments[0], 'load'), transport).filter(dependsOnMarket);
            for (const call of requests) {
                if (!hasOption(call, 'marketCode')) report(call, 'in cached data must have the option marketCode');
            }
            const key = property(cache.arguments[0], 'key').getText();
            if (requests.length && !key.includes('${marketCode}')) report(cache, 'must have marketCode in its key');
        }
    }
    return violations;
}

test('the Market is part of every request and every cache key', async () => {
    const sources = await readSources();
    const count = names => sources.flatMap(source => findCalls(source, names)).length;
    assert.ok(count(['cachedPublicData']) >= 5, 'The test no longer finds the cached data.');
    assert.ok(count(transport) >= 10, 'The test no longer finds the requests.');
    assert.deepEqual(findViolations(sources), []);
});

test('the check finds each request without the Market', () => {
    const violationsOf = (key, load) => findViolations([
        parse('page.ts', `cachedPublicData({key: \`${key}\`, load: async () => { ${load} }})`),
    ]).length;
    const good = 'await queryOnServer(A, {}, {marketCode});';
    assert.equal(violationsOf('page:${marketCode}', good), 0);
    assert.equal(violationsOf('page', good), 1);
    // A second request without it, although the first one has it
    assert.equal(violationsOf('page:${marketCode}', `${good} await queryOnServer(B, {}, {languageCode});`), 2);
    assert.equal(violationsOf('page:${marketCode}', `${good} await mutateOnServer(B, {}, {useAuthToken: true});`), 1);
    assert.equal(violationsOf('page:${marketCode}', `${good} await executeVendureRequest<A>({query, variables});`), 1);
    assert.equal(violationsOf('page:${marketCode}', 'await queryOnServer(A, {marketCode}, {languageCode});'), 2);
});
