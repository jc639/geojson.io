const COLORS: Record<string, string> = {
  park: '#16a34a',
  landmark: '#dc2626',
  neighbourhood: '#7c3aed',
  pub: '#d97706',
  building: '#2563eb',
  street: '#64748b',
  statue: '#db2777',
  museum: '#0d9488',
  nature: '#65a30d'
};

export function categoryColor(category: string): string {
  return COLORS[category] ?? '#6b7280';
}

export const CATEGORY_COLOR_EXPR = [
  'match',
  ['get', 'category'],
  ...Object.entries(COLORS).flat(),
  '#6b7280'
];
