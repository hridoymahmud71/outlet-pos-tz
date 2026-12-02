import { useRouter } from '@tanstack/react-router';
import { useCan } from '@/store/hooks';

/** Sidebar entries come from the routes: every route under the prefix that declares staticData.nav and that the user may open. */
export function useNavItems(prefix: string) {
  const router = useRouter();
  const can = useCan();
  return Object.values(router.routesByPath)
    .filter((route) => route.fullPath.startsWith(prefix) && route.options.staticData?.nav)
    .filter((route) => can(route.options.staticData?.permission))
    .sort((a, b) => (a.options.staticData!.nav!.order ?? 99) - (b.options.staticData!.nav!.order ?? 99))
    .map((route) => ({
      to: route.fullPath,
      label: route.options.staticData!.nav!.label,
      icon: route.options.staticData!.nav!.icon,
    }));
}
