export type PaletteName = 'terracota' | 'navy' | 'ciruela' | 'esmeralda'

export type Palette = {
  id: PaletteName
  label: string
  idea: string
  paper: string
  ink: string
  accent: string
}

/** Mismas recetas que SIH-IA/FrontendReact/src/utils/paletas.ts. */
export const PALETTES: Palette[] = [
  { id: 'terracota', label: 'Terracotta + Mustard', idea: 'Cálido y artesanal', paper: '#FBF6EA', ink: '#2B241C', accent: '#C2410C' },
  { id: 'navy', label: 'Navy + Electric Blue', idea: 'Confianza, azul eléctrico', paper: '#FFFFFF', ink: '#0F172A', accent: '#3B82F6' },
  { id: 'ciruela', label: 'Plum + Lavender', idea: 'Suave y moderno', paper: '#FAF7FF', ink: '#241C33', accent: '#6D28D9' },
  { id: 'esmeralda', label: 'Emerald + Mint', idea: 'Fresco y calmado', paper: '#FFF8E7', ink: '#1F2B22', accent: '#065F46' },
]

export const DEFAULT_PALETTE: PaletteName = 'terracota'

const ALIASES: Record<string, PaletteName> = {
  clay: 'terracota',
  forest: 'esmeralda',
  indigo: 'navy',
  ochre: 'terracota',
}

export function normalizePalette(value: string | null | undefined): PaletteName {
  if (value && PALETTES.some((palette) => palette.id === value)) return value as PaletteName
  return value && ALIASES[value] ? ALIASES[value] : DEFAULT_PALETTE
}

export function paletteById(value: string): Palette {
  return PALETTES.find((palette) => palette.id === normalizePalette(value)) ?? PALETTES[0]
}
