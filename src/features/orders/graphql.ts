import { graphql } from "@/platform/vendure/graphql";

export const GetOrderByCodeQuery = graphql(`
    query GetOrderByCode($code: String!) {
        orderByCode(code: $code) {
            id
            code
            state
            totalWithTax
            currencyCode
            lines {
                id
                featuredAsset {
                    id
                    preview
                }
                productVariant {
                    id
                    name
                    product {
                        id
                        name
                        slug
                    }
                }
                quantity
                linePriceWithTax
            }
            shippingAddress {
                fullName
                streetLine1
                streetLine2
                city
                province
                postalCode
                country
            }
        }
    }
`);
