import { useEffect } from 'react';

export const APP_NAME = 'OutletPOS';

/** The text for the browser tab: "Products · OutletPOS", or just the app name when there is no page title. */
export const formatPageTitle = (title?: string) => (title ? `${title} · ${APP_NAME}` : APP_NAME);

/** Sets the browser tab title while the calling page is on screen. Call it once per page. */
export function usePageTitle(title?: string) {
  useEffect(() => {
    document.title = formatPageTitle(title);
  }, [title]);
}
