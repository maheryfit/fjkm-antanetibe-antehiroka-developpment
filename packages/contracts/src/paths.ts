/**
 * Chemins de la landing, sans segment de langue (une seule liste pour l'API, le sitemap et les pages).
 * Module sans dépendance : le navigateur peut l'importer sans embarquer les schémas (et `zod`, qui sonde `eval`,
 * refusé par la Content-Security-Policy).
 */
export const PUBLIC_PATHS = {
  home: '/',
  timelines: { 'town-church': '/fiainana', building: '/fiangonana' },
  persons: '/olona',
  pastors: '/mpitandrina',
  departments: '/sampana',
  jubilees: '/jobily',
  place: '/toerana',
} as const;
