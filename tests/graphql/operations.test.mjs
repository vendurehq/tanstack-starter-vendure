/**
 * Every GraphQL document the storefront declares must be valid against the
 * checked-in Shop API schema (`schemas/shop-api.graphql`).
 */
import assert from 'node:assert/strict';
import {readdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import {buildSchema, Kind, parse, validate} from 'graphql';
import ts from 'typescript';

const root = path.join(import.meta.dirname, '..', '..');

async function findDocuments() {
    const documents = [];
    const entries = await readdir(path.join(root, 'src'), {recursive: true, withFileTypes: true});
    for (const entry of entries) {
        if (!entry.isFile() || !/\.tsx?$/.test(entry.name)) continue;
        const file = path.join(entry.parentPath, entry.name);
        const source = ts.createSourceFile(file, await readFile(file, 'utf8'), ts.ScriptTarget.Latest, true);
        const visit = (node) => {
            if (ts.isCallExpression(node) && node.expression.getText() === 'graphql') {
                const [document] = node.arguments;
                assert.ok(
                    document && ts.isNoSubstitutionTemplateLiteral(document),
                    `${path.relative(root, file)}: graphql() must take a template literal without substitutions.`,
                );
                documents.push({file: path.relative(root, file), definitions: parse(document.text).definitions});
            }
            ts.forEachChild(node, visit);
        };
        visit(source);
    }
    return documents;
}

function spreadNames(node, names = new Set()) {
    if (node.kind === Kind.FRAGMENT_SPREAD) names.add(node.name.value);
    for (const selection of node.selectionSet?.selections ?? []) spreadNames(selection, names);
    return names;
}

test('every GraphQL operation is valid against the Shop API schema', async () => {
    const schema = buildSchema(await readFile(path.join(root, 'schemas', 'shop-api.graphql'), 'utf8'));
    const documents = await findDocuments();
    const fragments = new Map(
        documents
            .flatMap(document => document.definitions)
            .filter(definition => definition.kind === Kind.FRAGMENT_DEFINITION)
            .map(fragment => [fragment.name.value, fragment]),
    );
    const operations = documents.flatMap(({file, definitions}) =>
        definitions
            .filter(definition => definition.kind === Kind.OPERATION_DEFINITION)
            .map(operation => ({file, operation})),
    );
    assert.ok(operations.length > 0, 'No GraphQL operations found.');

    const failures = operations.flatMap(({file, operation}) => {
        const used = spreadNames(operation);
        // A Set visits names added during iteration, which follows nested fragments.
        for (const name of used) {
            const fragment = fragments.get(name);
            if (fragment) spreadNames(fragment, used);
        }
        const definitions = [operation, ...[...used].flatMap(name => fragments.get(name) ?? [])];
        return validate(schema, {kind: Kind.DOCUMENT, definitions}).map(
            error => `${file} (${operation.name?.value}): ${error.message}`,
        );
    });
    assert.deepEqual(failures, []);
});
