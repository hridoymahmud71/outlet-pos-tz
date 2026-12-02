import { useAppSelector } from '@/store/hooks';

/** "new-market" as "New Market": a readable name from an outlet's address name. */
export const titleizeSlug = (slug: string) =>
  slug
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

/**
 * The outlet name for a receipt header: the signed-in outlet user's own outlet. An HQ user has no
 * outlet of their own (and may not be allowed to read outlet records), so they get the address name
 * made readable.
 */
export const useOutletName = (outletSlug: string) => {
  const outlet = useAppSelector((state) => state.auth.user?.outlet);
  return outlet && outlet.slug === outletSlug ? outlet.name : titleizeSlug(outletSlug);
};
