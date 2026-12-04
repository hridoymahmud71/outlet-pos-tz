import { hasAny } from './permissions';

/** The parts of a route this needs: where it is, and the permission and menu position it declares. */
interface RouteInfo {
  fullPath: string;
  options: { staticData?: { permission?: string | readonly string[]; nav?: { order?: number } } };
}

/**
 * The first page of a console that these permissions let someone open, in menu order. Used for where a person
 * lands after signing in and where "Open store" leads, so nobody is sent to a page their role cannot use
 * (a stock keeper has no till, an auditor has no dashboard). Undefined when no page of the console is open to them.
 */
export const firstOpenPath = (
  routes: readonly RouteInfo[],
  prefix: string,
  permissions: readonly string[]
): string | undefined =>
  routes
    .filter((route) => route.fullPath.startsWith(prefix) && route.options.staticData?.nav)
    .filter((route) => hasAny(permissions, route.options.staticData?.permission))
    .sort((a, b) => (a.options.staticData?.nav?.order ?? 99) - (b.options.staticData?.nav?.order ?? 99))[0]?.fullPath;
