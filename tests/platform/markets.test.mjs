import assert from 'node:assert/strict';
import {readdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import ts from 'typescript';

const sourceRoot = path.join(import.meta.dirname, '..', '..', 'src');

/** The calls of `name()` in the source, with their arguments. */
async function findCalls(name) {
    const calls = [];
    for (const entry of await readdir(sourceRoot, {recursive: true})) {
        if (!/\.tsx?$/.test(entry)) continue;
        const content = await readFile(path.join(sourceRoot, entry), 'utf8');
        const source = ts.createSourceFile(entry, content, ts.ScriptTarget.Latest, true);
        const visit = node => {
            if (ts.isCallExpression(node) && node.expression.getText() === name) calls.push({entry, args: node.arguments});
            ts.forEachChild(node, visit);
        };
        visit(source);
    }
    return calls;
}

function property(object, name) {
    return object.properties.find(candidate => candidate.name?.getText() === name)?.getText() ?? '';
}

test('the Market is part of the key of all cached data', async () => {
    const calls = (await findCalls('cachedPublicData')).filter(({args}) => property(args[0], 'key') !== 'key: "markets"');
    assert.ok(calls.length >= 5, 'The test no longer finds the cached data.');
    for (const {entry, args} of calls) {
        assert.match(property(args[0], 'key'), /\$\{marketCode\}/, `${entry} must have the code of the Market in its key.`);
        assert.match(property(args[0], 'load'), /\bmarketCode\b/, `${entry} must send its request in that Market.`);
    }
});

test('every request names the Market of the customer', async () => {
    const calls = await findCalls('queryOnServer');
    assert.ok(calls.length >= 10, 'The test no longer finds the requests.');
    for (const {entry, args} of calls) {
        // The sitemap has no prices, and the countries of an address book are those of every Market
        if (entry.endsWith('sitemap.server.ts') || args[0].getText() === 'GetAvailableCountriesQuery') continue;
        assert.match(
            args[2]?.getText() ?? '',
            /\b(?:useAuthToken|token|marketCode)\b/,
            `${entry}: ${args[0].getText()} must have the option marketCode or useAuthToken.`,
        );
    }
});
