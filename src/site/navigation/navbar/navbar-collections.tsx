import {NavigationMenu} from '@/components/ui/navigation-menu';
import {CollectionList} from '@/site/navigation/navbar/collection-list';

export function NavbarCollections({collections}: {collections: Array<{id: string; name: string; slug: string}>}) {
    return (
        <NavigationMenu className="min-w-0 max-w-full justify-start">
            <CollectionList collections={collections} />
        </NavigationMenu>
    );
}
