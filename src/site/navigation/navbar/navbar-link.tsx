import {useSelectedLayoutSegment} from '@/platform/tanstack/navigation';
import type {ComponentProps} from 'react';
import { Link } from '@/platform/tanstack/navigation';
import {
    NavigationMenuLink,
    navigationMenuTriggerStyle,
} from '@/components/ui/navigation-menu';
import {cn} from '@/lib/utils';

export function NavbarLink({href, ...rest}: ComponentProps<typeof Link>) {
    const selectedLayoutSegment = useSelectedLayoutSegment();
    const pathname = selectedLayoutSegment ? `/${selectedLayoutSegment}` : '/';
    const isActive = pathname === href;

    return (
        <NavigationMenuLink render={<Link
                aria-current={isActive ? 'page' : undefined}
                className={cn(navigationMenuTriggerStyle(), 'bg-transparent px-2.5 2xl:px-4')}
                href={href}
                {...rest}
            />} active={isActive} />
    );
}