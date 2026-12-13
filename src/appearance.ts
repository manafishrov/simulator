// Print groups and finishes from the app's rovModel/constants.
export const partNames = {
  body: 'Body',
  accents: 'Accents',
  thrusterHolders: 'Thruster holders',
  propellers: 'Propellers',
}
export type Part = keyof typeof partNames
export const parts = Object.keys(partNames) as Part[]
export const finishes = ['pla', 'petg', 'abs', 'resin'] as const
export type Material = (typeof finishes)[number]
export type ModelPartAppearance = { color: string; material: Material }
export const isTranslucent = (color: string) => color === 'translucent'
export type ModelAppearance = { parts: Record<Part, ModelPartAppearance> }
export function defaultModel(): ModelAppearance {
  return {
    parts: {
      body: { color: '#FFFFFF', material: 'pla' },
      accents: { color: '#8E9089', material: 'pla' },
      thrusterHolders: { color: '#8E9089', material: 'pla' },
      propellers: { color: '#0056B8', material: 'resin' },
    },
  }
}

export const filaments = [
  { name: 'Jade White', value: '#FFFFFF' },
  { name: 'Beige', value: '#F7E6DE' },
  { name: 'Light Gray', value: '#D1D3D5' },
  { name: 'Silver', value: '#A6A9AA' },
  { name: 'Gray', value: '#8E9089' },
  { name: 'Dark Gray', value: '#545454' },
  { name: 'Black', value: '#000000' },
  { name: 'Yellow', value: '#F4EE2A' },
  { name: 'Sunflower Yellow', value: '#FEC600' },
  { name: 'Gold', value: '#E4BD68' },
  { name: 'Pumpkin Orange', value: '#FF8E16' },
  { name: 'Orange', value: '#FF6A13' },
  { name: 'Red', value: '#C12E1F' },
  { name: 'Maroon Red', value: '#9D2235' },
  { name: 'Pink', value: '#F55A74' },
  { name: 'Magenta', value: '#EC008C' },
  { name: 'Purple', value: '#5E43B7' },
  { name: 'Indigo Purple', value: '#482960' },
  { name: 'Blue', value: '#0A2989' },
  { name: 'Cobalt Blue', value: '#0056B8' },
  { name: 'Cyan', value: '#0086D6' },
  { name: 'Turquoise', value: '#00B1B7' },
  { name: 'Blue Gray', value: '#5B6579' },
  { name: 'Bright Green', value: '#BECF00' },
  { name: 'Bambu Green', value: '#00AE42' },
  { name: 'Mistletoe Green', value: '#3F8E43' },
  { name: 'Bronze', value: '#847D48' },
  { name: 'Brown', value: '#9D432C' },
  { name: 'Cocoa Brown', value: '#6F5034' },
  { name: 'Translucent', value: 'translucent' },
]
