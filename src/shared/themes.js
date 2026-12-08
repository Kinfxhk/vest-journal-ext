// Curated 8-theme registry for Vest Journal Pro.
// Zero emojis; bilingual zh-HK / en labels + swatch metadata.

import { DEFAULT_THEME } from './constants.js';

export const THEMES = Object.freeze([
  {
    id: 'terminal-slate',
    scheme: 'dark',
    glass: false,
    name_zh: '終端暗灰 (預設)',
    name_en: 'Terminal Slate',
    swatchBg: '#0b0e14',
    swatchAccent: '#3b82f6',
    swatchBorder: '#2a3346',
  },
  {
    id: 'liquid-glass',
    scheme: 'dark',
    glass: true,
    name_zh: '液態玻璃 (深色)',
    name_en: 'Liquid Glass (Dark)',
    swatchBg: 'linear-gradient(135deg, rgba(30,41,59,0.85), rgba(15,23,42,0.55))',
    swatchAccent: '#60a5fa',
    swatchBorder: 'rgba(255,255,255,0.45)',
  },
  {
    id: 'liquid-glass-light',
    scheme: 'light',
    glass: true,
    name_zh: '液態玻璃 (淺色)',
    name_en: 'Liquid Glass (Light)',
    swatchBg: 'linear-gradient(135deg, rgba(255,255,255,0.92), rgba(226,232,240,0.68))',
    swatchAccent: '#2563eb',
    swatchBorder: 'rgba(15,23,42,0.28)',
  },
  {
    id: 'obsidian-oled',
    scheme: 'dark',
    glass: false,
    name_zh: '極黑 OLED',
    name_en: 'Obsidian OLED',
    swatchBg: '#000000',
    swatchAccent: '#3b82f6',
    swatchBorder: '#262b36',
  },
  {
    id: 'bloomberg-amber',
    scheme: 'dark',
    glass: false,
    name_zh: '經典琥珀終端',
    name_en: 'Bloomberg Amber',
    swatchBg: '#0a0a0c',
    swatchAccent: '#f59e0b',
    swatchBorder: '#3a2e18',
  },
  {
    id: 'nordic-frost',
    scheme: 'dark',
    glass: false,
    name_zh: '北歐冷霜',
    name_en: 'Nordic Frost',
    swatchBg: '#1b202a',
    swatchAccent: '#88c0d0',
    swatchBorder: '#3b4252',
  },
  {
    id: 'paper-light',
    scheme: 'light',
    glass: false,
    name_zh: '紙質淺色',
    name_en: 'Paper Light',
    swatchBg: '#f7f6f2',
    swatchAccent: '#2563eb',
    swatchBorder: '#d1d5db',
  },
  {
    id: 'emerald-quant',
    scheme: 'dark',
    glass: false,
    name_zh: '量化翠綠',
    name_en: 'Emerald Quant',
    swatchBg: '#07110d',
    swatchAccent: '#10b981',
    swatchBorder: '#163529',
  },
]);

export const THEME_IDS = Object.freeze(THEMES.map((th) => th.id));

export function normalizeThemeId(themeId) {
  return THEME_IDS.includes(themeId) ? themeId : DEFAULT_THEME;
}

export function getThemeMeta(themeId) {
  const id = normalizeThemeId(themeId);
  return THEMES.find((th) => th.id === id) || THEMES[0];
}

export function getThemeLabel(themeId, locale = 'zh-HK') {
  const meta = getThemeMeta(themeId);
  return locale === 'en' ? meta.name_en : meta.name_zh;
}
