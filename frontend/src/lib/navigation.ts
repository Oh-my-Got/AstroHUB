export type NavigationLocale = 'en';
export type AccountState = { kind: 'unknown' } | { kind: 'guest' } | { kind: 'authenticated' };
export interface NavigationItem { label: string; href: string }
export const navigationItems = [
  { label: 'Explore', href: '/#explore' },
  { label: 'Observatories', href: '/#observatories' },
  { label: 'Favorites', href: '/account/?returnTo=%2Faccount%2F%23favorites#favorites' },
] satisfies NavigationItem[];
export const accountLabels: Record<AccountState['kind'], string> = {
  unknown: 'Account', guest: 'Log in', authenticated: 'Profile',
};
