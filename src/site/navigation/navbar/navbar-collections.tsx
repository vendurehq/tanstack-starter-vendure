import {
    NavigationMenu,
    NavigationMenuList,
    NavigationMenuItem,
} from '@/components/ui/navigation-menu';
import {NavbarLink} from '@/site/navigation/navbar/navbar-link';
import {skipWrappedItems} from '@/site/navigation/navbar/skip-wrapped-items';

export function NavbarCollections({collections}: {collections: Array<{id: string; name: string; slug: string}>}) {
    return (
        <NavigationMenu className="min-w-0 max-w-full">
            {/* A collection which does not fit moves to a second, hidden row, so none is cut off. */}
            <NavigationMenuList className="h-11 flex-wrap content-start justify-start gap-y-4 overflow-clip p-1" ref={skipWrappedItems}>
                {collections.map((collection) => (
                    <NavigationMenuItem key={collection.slug}>
                        <NavbarLink href={`/collection/${collection.slug}`}>
                            {collection.name}
                        </NavbarLink>
                    </NavigationMenuItem>
                ))}
            </NavigationMenuList>
        </NavigationMenu>
    );
}
