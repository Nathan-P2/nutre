import type { SupermarketAisle } from '../types';

export const AISLE_META: Record<
  SupermarketAisle,
  { label: string; emoji: string; order: number }
> = {
  acougue_frios: { label: 'Açougue & Frios', emoji: '🥩', order: 1 },
  laticinios_ovos: { label: 'Laticínios & Ovos', emoji: '🥚', order: 2 },
  hortifruti: { label: 'Hortifrúti', emoji: '🍓', order: 3 },
  padaria_wraps: { label: 'Padaria & Wraps', emoji: '🌯', order: 4 },
  mercearia_graos: { label: 'Mercearia & Grãos', emoji: '🥫', order: 5 },
  suplementos: { label: 'Suplementos', emoji: '💪', order: 6 },
};

export const QUICK_MARKET_STAPLES: Array<{
  name: string;
  quantityText: string;
  aisle: SupermarketAisle;
}> = [
  { name: 'Ovos', quantityText: '12 un', aisle: 'laticinios_ovos' },
  { name: 'Rap10 (massa de wrap)', quantityText: '1 pacote', aisle: 'padaria_wraps' },
  { name: 'Peito de frango', quantityText: '1 kg', aisle: 'acougue_frios' },
  { name: 'Patinho moído', quantityText: '500 g', aisle: 'acougue_frios' },
  { name: 'Requeijão light', quantityText: '1 pote', aisle: 'laticinios_ovos' },
  { name: 'Queijo muçarela fatiado', quantityText: '250 g', aisle: 'laticinios_ovos' },
  { name: 'Iogurte natural', quantityText: '4 potes', aisle: 'laticinios_ovos' },
  { name: 'Banana prata', quantityText: '1 cacho', aisle: 'hortifruti' },
  { name: 'Leite semidesnatado', quantityText: '2 L', aisle: 'laticinios_ovos' },
  { name: 'Aveia em flocos', quantityText: '500 g', aisle: 'mercearia_graos' },
  { name: 'Atum em lata ao natural', quantityText: '3 latas', aisle: 'mercearia_graos' },
  { name: 'Pão de forma', quantityText: '1 pacote', aisle: 'padaria_wraps' },
  { name: 'Pasta de amendoim integral', quantityText: '1 pote', aisle: 'mercearia_graos' },
  { name: 'Café solúvel ou coado', quantityText: '1 pacote', aisle: 'mercearia_graos' },
  { name: 'Peito de peru fatiado', quantityText: '200 g', aisle: 'acougue_frios' },
  { name: 'Morango congelado', quantityText: '400 g', aisle: 'hortifruti' },
];
