import { graphql } from "./graphql.ts";

export const GetActiveScopeQuery = graphql(`
    query GetActiveScope {
        activeScope {
            store {
                id
                code
                defaultLanguageCode
            }
            market {
                id
                code
                currencyCode
                defaultLanguageCode
                availableLanguageCodes
            }
            salesChannel {
                id
                code
            }
        }
    }
`);
