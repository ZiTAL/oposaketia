export const locales = ['eu', 'es', 'fr'] as const;
export type Locale = typeof locales[number];
export const defaultLocale: Locale = 'eu';
export const localeStorageKey = 'oposaketia:locale:v1';
export function isLocale(value: unknown): value is Locale { return typeof value === 'string' && locales.some(locale => locale === value); }
export function pathLocale(path: string): Locale | null {
  const first = path.split('/')[1]; return isLocale(first) ? first : null;
}
const pageSegments = {
  calls: {eu:'oposaketak',es:'oposiciones',fr:'concours'},
  sources: {eu:'iturriak',es:'fuentes',fr:'sources'},
} as const;
const routeKind = (segment:string) => (Object.keys(pageSegments) as Array<keyof typeof pageSegments>)
  .find(kind => Object.values(pageSegments[kind]).some(value => value === segment));
function replacePageSegment(pathname:string, segmentFor:(kind:keyof typeof pageSegments)=>string) {
  const [,first,...rest]=pathname.split('/');
  const kind=routeKind(first);
  return kind ? `/${segmentFor(kind)}${rest.length ? `/${rest.join('/')}` : ''}` : pathname;
}
export function isPagePath(pathname:string) {
  return Boolean(routeKind(pathname.split('/')[1]));
}
export function internalPagePath(pathname:string) {
  return replacePageSegment(pathname,kind=>pageSegments[kind].es);
}
export function localizedPath(path: string, locale: Locale) {
  if (!path.startsWith('/') || path.startsWith('//')) throw new Error('Expected a local path');
  const boundary=path.search(/[?#]/);
  const pathname=boundary<0?path:path.slice(0,boundary);
  const suffix=boundary<0?'':path.slice(boundary);
  const prefix=pathLocale(pathname);
  const rest=prefix?pathname.slice(prefix.length+1)||'/':pathname;
  const translated=replacePageSegment(rest,kind=>pageSegments[kind][locale]);
  return `/${locale}${translated==='/'?'':translated}${suffix}`;
}
