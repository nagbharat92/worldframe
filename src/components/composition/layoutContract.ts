export const layoutProtection = {
  brand: 'protected',
  headline: 'protected',
  'entity-name': 'protected',
  value: 'protected',
  time: 'protected',
  visualization: 'protected',
  attribution: 'protected',
  background: 'bleed',
  decoration: 'bleed',
  'full-bleed-artwork': 'bleed',
} as const;

export type LayoutRole = keyof typeof layoutProtection;

export function layoutRole(role: LayoutRole) {
  return { 'data-layout-role': role };
}
