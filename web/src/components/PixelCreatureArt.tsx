import React, { useMemo } from 'react';
import type { GodProfile, PokeballCode, RarityCode } from '../types';

/** Crisp 12x12 pixel-art Pokéball SVG (Master / Ultra / Great / Poké) */
export function PixelPokeballIcon({
  type = 'poke',
  size = 18,
  className = '',
}: {
  type?: PokeballCode | '';
  size?: number;
  className?: string;
}) {
  const ball: PokeballCode = (type && ['master', 'ultra', 'great', 'poke'].includes(type)
    ? type
    : 'poke') as PokeballCode;

  const topMain =
    ball === 'master' ? '#9333ea' : ball === 'ultra' ? '#1e293b' : ball === 'great' ? '#2563eb' : '#ef4444';
  const topHi =
    ball === 'master' ? '#c084fc' : ball === 'ultra' ? '#475569' : ball === 'great' ? '#60a5fa' : '#f87171';
  const accent =
    ball === 'master' ? '#f472b6' : ball === 'ultra' ? '#facc15' : ball === 'great' ? '#ef4444' : '#ffffff';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      shapeRendering="crispEdges"
      className={`inline-block shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect x="4" y="0" width="4" height="1" fill="#090d16" />
      <rect x="2" y="1" width="2" height="1" fill="#090d16" />
      <rect x="8" y="1" width="2" height="1" fill="#090d16" />
      <rect x="1" y="2" width="1" height="2" fill="#090d16" />
      <rect x="10" y="2" width="1" height="2" fill="#090d16" />
      <rect x="0" y="4" width="1" height="4" fill="#090d16" />
      <rect x="11" y="4" width="1" height="4" fill="#090d16" />
      <rect x="1" y="8" width="1" height="2" fill="#090d16" />
      <rect x="10" y="8" width="1" height="2" fill="#090d16" />
      <rect x="2" y="10" width="2" height="1" fill="#090d16" />
      <rect x="8" y="10" width="2" height="1" fill="#090d16" />
      <rect x="4" y="11" width="4" height="1" fill="#090d16" />

      <rect x="4" y="1" width="4" height="1" fill={topMain} />
      <rect x="2" y="2" width="8" height="2" fill={topMain} />
      <rect x="1" y="4" width="10" height="1" fill={topMain} />
      <rect x="3" y="2" width="2" height="1" fill={topHi} />
      <rect x="2" y="3" width="1" height="1" fill={topHi} />
      {ball === 'master' && (
        <>
          <rect x="2" y="2" width="2" height="2" fill={accent} />
          <rect x="8" y="2" width="2" height="2" fill={accent} />
          <rect x="5" y="2" width="2" height="1" fill="#ffffff" />
        </>
      )}
      {ball === 'ultra' && (
        <>
          <rect x="4" y="1" width="4" height="1" fill={accent} />
          <rect x="3" y="2" width="1" height="3" fill={accent} />
          <rect x="8" y="2" width="1" height="3" fill={accent} />
        </>
      )}
      {ball === 'great' && (
        <>
          <rect x="2" y="2" width="2" height="2" fill={accent} />
          <rect x="8" y="2" width="2" height="2" fill={accent} />
        </>
      )}

      <rect x="1" y="5" width="10" height="2" fill="#090d16" />
      <rect x="1" y="7" width="10" height="1" fill="#f8fafc" />
      <rect x="2" y="8" width="8" height="2" fill="#e2e8f0" />
      <rect x="4" y="10" width="4" height="1" fill="#cbd5e1" />

      <rect x="4" y="4" width="4" height="4" fill="#090d16" />
      <rect x="5" y="5" width="2" height="2" fill={ball === 'master' ? '#f5d0fe' : '#ffffff'} />
    </svg>
  );
}

/** Crisp 16x16 Pixel-Art Blue Pokédex Camera Lens */
export function PixelLensIcon({ scanning = false }: { scanning?: boolean }) {
  return (
    <div className={`pixel-lens-wrap ${scanning ? 'pixel-lens-scanning' : ''}`} aria-hidden="true">
      <svg width="52" height="52" viewBox="0 0 16 16" shapeRendering="crispEdges">
        <rect x="5" y="0" width="6" height="1" fill="#090d16" />
        <rect x="3" y="1" width="2" height="1" fill="#090d16" />
        <rect x="11" y="1" width="2" height="1" fill="#090d16" />
        <rect x="2" y="2" width="1" height="1" fill="#090d16" />
        <rect x="13" y="2" width="1" height="1" fill="#090d16" />
        <rect x="1" y="3" width="1" height="2" fill="#090d16" />
        <rect x="14" y="3" width="1" height="2" fill="#090d16" />
        <rect x="0" y="5" width="1" height="6" fill="#090d16" />
        <rect x="15" y="5" width="1" height="6" fill="#090d16" />
        <rect x="1" y="11" width="1" height="2" fill="#090d16" />
        <rect x="14" y="11" width="1" height="2" fill="#090d16" />
        <rect x="2" y="13" width="1" height="1" fill="#090d16" />
        <rect x="13" y="13" width="1" height="1" fill="#090d16" />
        <rect x="3" y="14" width="2" height="1" fill="#090d16" />
        <rect x="11" y="14" width="2" height="1" fill="#090d16" />
        <rect x="5" y="15" width="6" height="1" fill="#090d16" />

        <rect x="5" y="1" width="6" height="14" fill="#e2e8f0" />
        <rect x="3" y="2" width="10" height="12" fill="#e2e8f0" />
        <rect x="2" y="3" width="12" height="10" fill="#cbd5e1" />
        <rect x="1" y="5" width="14" height="6" fill="#cbd5e1" />
        <rect x="5" y="1" width="6" height="1" fill="#ffffff" />
        <rect x="3" y="2" width="2" height="1" fill="#ffffff" />
        <rect x="5" y="14" width="6" height="1" fill="#64748b" />

        <rect x="5" y="2" width="6" height="12" fill="#0c4a6e" />
        <rect x="3" y="4" width="10" height="8" fill="#0c4a6e" />
        <rect x="2" y="5" width="12" height="6" fill="#0c4a6e" />

        <rect x="5" y="3" width="6" height="10" fill="#0284c7" />
        <rect x="4" y="4" width="8" height="8" fill="#0284c7" />
        <rect x="3" y="5" width="10" height="6" fill="#0284c7" />
        <rect x="5" y="4" width="5" height="6" fill="#38bdf8" />
        <rect x="4" y="5" width="7" height="4" fill="#38bdf8" />
        <rect x="5" y="4" width="3" height="3" fill="#bae6fd" />
        <rect x="5" y="4" width="2" height="2" fill="#ffffff" />
        <rect x="7" y="6" width="1" height="1" fill="#e0f2fe" />
        <rect x="9" y="10" width="2" height="1" fill="#7dd3fc" />
      </svg>
    </div>
  );
}

/** Crisp 12x12 pixel-art Hulu Seed (葫芦籽) icon */
export function PixelSeedIcon({ size = 14, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      shapeRendering="crispEdges"
      className={`inline-block shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect x="5" y="1" width="2" height="1" fill="#090d16" />
      <rect x="3" y="2" width="2" height="1" fill="#090d16" />
      <rect x="7" y="2" width="2" height="1" fill="#090d16" />
      <rect x="2" y="3" width="1" height="4" fill="#090d16" />
      <rect x="9" y="3" width="1" height="4" fill="#090d16" />
      <rect x="3" y="7" width="1" height="2" fill="#090d16" />
      <rect x="8" y="7" width="1" height="2" fill="#090d16" />
      <rect x="4" y="9" width="4" height="1" fill="#090d16" />
      <rect x="6" y="0" width="3" height="2" fill="#22c55e" />
      <rect x="8" y="0" width="2" height="1" fill="#86efac" />
      <rect x="5" y="2" width="2" height="1" fill="#4ade80" />
      <rect x="3" y="3" width="6" height="4" fill="#22c55e" />
      <rect x="4" y="7" width="4" height="2" fill="#15803d" />
      <rect x="4" y="3" width="2" height="2" fill="#bbf7d0" />
    </svg>
  );
}

/** Crisp 12x12 pixel-art Gold / Silver Hulu (金葫芦 / 银葫芦) icon */
export function PixelHuluIcon({
  kind = 'gold',
  size = 14,
  className = '',
}: {
  kind?: 'gold' | 'silver';
  size?: number;
  className?: string;
}) {
  const main = kind === 'gold' ? '#f59e0b' : '#cbd5e1';
  const hi = kind === 'gold' ? '#fef08a' : '#ffffff';
  const deep = kind === 'gold' ? '#b45309' : '#64748b';
  const ribbon = kind === 'gold' ? '#ef4444' : '#38bdf8';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      shapeRendering="crispEdges"
      className={`inline-block shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect x="5" y="0" width="2" height="1" fill="#090d16" />
      <rect x="6" y="0" width="2" height="1" fill={deep} />
      <rect x="4" y="1" width="4" height="1" fill="#090d16" />
      <rect x="3" y="2" width="1" height="2" fill="#090d16" />
      <rect x="8" y="2" width="1" height="2" fill="#090d16" />
      <rect x="4" y="2" width="4" height="2" fill={main} />
      <rect x="4" y="2" width="2" height="1" fill={hi} />
      <rect x="3" y="4" width="6" height="1" fill="#090d16" />
      <rect x="4" y="4" width="4" height="1" fill={ribbon} />
      <rect x="2" y="5" width="1" height="4" fill="#090d16" />
      <rect x="9" y="5" width="1" height="4" fill="#090d16" />
      <rect x="3" y="9" width="1" height="1" fill="#090d16" />
      <rect x="8" y="9" width="1" height="1" fill="#090d16" />
      <rect x="4" y="10" width="4" height="1" fill="#090d16" />
      <rect x="3" y="5" width="6" height="4" fill={main} />
      <rect x="4" y="9" width="4" height="1" fill={deep} />
      <rect x="4" y="6" width="2" height="2" fill={hi} />
      <rect x="7" y="7" width="2" height="2" fill={deep} />
    </svg>
  );
}

/** 16 hand-crafted 16x16 16-bit Quant-Pokémon Pixel Creatures! */
export interface PixelSpriteEntry {
  id: string;
  name: string;
  matrix: string[];
}

export const PIXEL_CREATURE_CATALOG: PixelSpriteEntry[] = [
  {
    id: 'mecha-dragon',
    name: '机甲龙',
    matrix: [
      '....kk....kk....',
      '...kcck..kcck...',
      '...kbbkkkkbbk...',
      '..kbbbbbbbbbbk..',
      '..kbbwwwwwwbbk..',
      '..kbwccccccwbk..',
      '.kkbccccccccbkk.',
      'kssbbbbbbbbbbssk',
      'ks.kbbgbbgbbk.sk',
      'kk.kbbbbbbbbk.kk',
      '...kbbwwwwbbk...',
      '..kbbbwccwbbbk..',
      '..kbbkbbbbkbbk..',
      '..kkk.kbbk.kkk..',
      '.....kbbbbk.....',
      '.....kk..kk.....',
    ],
  },
  {
    id: 'prism-fox',
    name: '星辰炼金狐',
    matrix: [
      '..kk........kk..',
      '.kppk......kppk.',
      '.kpwk..kk..kwpk.',
      '.kppkkkppkkkppk.',
      '..kppppppppppk..',
      '..kppwppppwppk..',
      '..kpcwppppwcpk..',
      '..kppppwwppppk..',
      '...kppgppgppk...',
      '..kppppppppppk..',
      '.kppkppwwppkppk.',
      'kppk.kppppk.kppk',
      'kpk..kppppk..kpk',
      '.kk..kpkpk...kk.',
      '.....kpkpk......',
      '.....kk.kk......',
    ],
  },
  {
    id: 'shadow-owl',
    name: '暗影夜枭',
    matrix: [
      '...kk......kk...',
      '..kddk....kddk..',
      '..kddkkkkkkddk..',
      '.kddddddddddddk.',
      '.kddkddddddkddk.',
      '.kdkggkddkggkdk.',
      '.kddkkdggdkkddk.',
      '..kddddggddddk..',
      '.kddkddddddkddk.',
      'kdddkdwwwwdkdddk',
      'kddkddwddwddkddk',
      'kdk.kddddddk.kdk',
      '.k..kddkkddk..k.',
      '....kdk..kdk....',
      '...kggk..kggk...',
      '...kkk....kkk...',
    ],
  },
  {
    id: 'chrono-phoenix',
    name: '时轮火凤',
    matrix: [
      '......kggk......',
      '....kkggggkk....',
      '...kggwwwwggk...',
      'kk..kggggggk..kk',
      'kgkkkgkggkgkkkgg',
      'kggkggggggggkggk',
      'kggkggwggwggkggk',
      '.kggkggccggkggk.',
      '..kggggggggggk..',
      '...kggwwwwggk...',
      '..kggkggggkggk..',
      '..kgg.kggk.ggk..',
      '.....kggggk.....',
      '....kggkkggk....',
      '...kggk..kggk...',
      '...kkk....kkk...',
    ],
  },
  {
    id: 'gale-lynx',
    name: '翠风旋涡豹',
    matrix: [
      '..kkk......kkk..',
      '.kggk......kggk.',
      '.kgwk..kk..kwgk.',
      '..kggkkggkkggk..',
      '..kggggccggggk..',
      '..kggwggggwggk..',
      '..kgkwggggwkgk..',
      '..kggggwwggggk..',
      '.kggkggggggkggk.',
      'kggk.kggggk.kggk',
      'kgk..kggggk..kgk',
      '.k...kggggk...k.',
      '....kggkkggk....',
      '....kgk..kgk....',
      '...kwwk..kwwk...',
      '...kkk....kkk...',
    ],
  },
  {
    id: 'magma-bull',
    name: '熔岩铁牛',
    matrix: [
      'kk............kk',
      'kggk........kggk',
      '.kggk.kkkk.kggk.',
      '..kggkrrrrkggk..',
      '..krrrrrrrrrrk..',
      '..krkwwrrwwkrk..',
      '..krkwgrrgwkrk..',
      '..krrrrrrrrrrk..',
      '.krrkrrggrrkrrk.',
      'krrrkrrrrrrkrrrk',
      'krrkrrgggggrrkrr',
      '.kk.krrrrrrk.kk.',
      '....krrkkrrk....',
      '...krrk..krrk...',
      '...kddk..kddk...',
      '...kkk....kkk...',
    ],
  },
  {
    id: 'scholar-owl',
    name: '圣光书灵',
    matrix: [
      '....kkkkkkkk....',
      '...kggggggggk...',
      '..kggwwwwwwggk..',
      '..kggyyyyyyggk..',
      '.kyykkwwwwkkyyk.',
      '.kykwwkwwkwwkyk.',
      '.kykcckggkcckyk.',
      '.kyykkggggkkyyk.',
      '..kyyyyyyyyyyk..',
      '.kyykywwwwykyyk.',
      'kyyk.kyyyyk.kyyk',
      'kyk..kyyyyk..kyk',
      '.k...kykkyk...k.',
      '....kyk..kyk....',
      '...kggk..kggk...',
      '...kkk....kkk...',
    ],
  },
  {
    id: 'cyber-spark',
    name: '霓虹电鼠',
    matrix: [
      '.kk..........kk.',
      'kcck........kcck',
      '.kcck......kcck.',
      '..kcckkkkkkcck..',
      '..kcccccccccck..',
      '..kccwccccwcck..',
      '..kckwccccwkck..',
      '..kccgwwwwgcck..',
      '..kcccccccccck..',
      '.kcckccggcckcck.',
      'kcck.kcccck.kggk',
      'kck..kcccck..kgk',
      '.k...kcccck..kk.',
      '....kcckkcck....',
      '...kcck..kcck...',
      '...kkk....kkk...',
    ],
  },
  {
    id: 'quant-whale',
    name: '深海巨鲸',
    matrix: [
      '......kk.kk.....',
      '.....kcckcck....',
      '.......kck......',
      '....kkkkkkkk....',
      '..kkbbbbbbbbkk..',
      '.kbbbbbbbbbbbbk.',
      '.kbbwbbbbbbbbbk.',
      'kbbkwbbbbbbbbkbb',
      'kbbbbbbbbbbkbbbk',
      'kbbwwwwwwwwkbbk.',
      '.kkwwwwwwwwkkk..',
      '...kwwwwwwk.....',
      '....kkwwkk......',
      '......kk........',
      '................',
      '................',
    ],
  },
  {
    id: 'samurai-cat',
    name: '武士招财猫',
    matrix: [
      '..kk........kk..',
      '.kwwk..kk..kwwk.',
      '.kwwkkkrrkkkwwk.',
      '..krrrrrrrrrrk..',
      '..kwwwwwwwwwwk..',
      '..kwwkwwwwkwwk..',
      '..kwkckwwkckwk..',
      '..kwwwwggwwwwk..',
      '...kwwrrrrwwk...',
      '..krrkwwwwkrrk..',
      '.krrkwwggwwkrrk.',
      'kssk.krrrrk.kssk',
      '.kk..krrrrk..kk.',
      '.....krrkrrk....',
      '....kwwk.kwwk...',
      '....kkk...kkk...',
    ],
  },
  {
    id: 'king-slime',
    name: '炼金史莱姆王',
    matrix: [
      '....k..kk..k....',
      '....kggkggkk....',
      '....kggggggk....',
      '....kgrggrgk....',
      '....kkkkkkkk....',
      '..kkbbbbbbbbkk..',
      '.kbbwwbbbbbbbbk.',
      '.kbbwbbbbbbbbbk.',
      'kbbbbkbbbbkbbbbk',
      'kbbbwkbbbbkwbbbk',
      'kbbbbbbbbbbbbbbk',
      'kbbbbkwwwwkbbbbk',
      'kbbbbbkwwkbbbbbk',
      '.kbbbbbbbbbbbbk.',
      '..kkkkkkkkkkkk..',
      '................',
    ],
  },
  {
    id: 'quantum-ghost',
    name: '量子晶石幽灵',
    matrix: [
      '.....kkkkkk.....',
      '...kkppppppkk...',
      '..kppppppppppk..',
      '.kppwwwwwwwwppk.',
      '.kpwccccccccwpk.',
      '.kpwcggccggcwpk.',
      '.kppwwwwwwwwppk.',
      '.kppppppppppppk.',
      '.kppkppppppkppk.',
      'kppk.kppppk.kppk',
      'kpk..kppppk..kpk',
      '.k...kpggpk...k.',
      '....kppkkppk....',
      '...kpk.kk.kpk...',
      '...kk......kk...',
      '................',
    ],
  },
  {
    id: 'thunder-kirin',
    name: '雷霆麒麟兽',
    matrix: [
      '.....kggk.......',
      '....kggk.kkk....',
      '...kggkkkgggk...',
      '..kggggggggggk..',
      '..kggwggggwggk..',
      '..kgkwggggwkgk..',
      '...kggccccggk...',
      '..kcckggggkcck..',
      '.kcckggwwggkcck.',
      '.kck.kggggk.kck.',
      '..k..kggggk..k..',
      '....kggkkggk....',
      '...kggk..kggk...',
      '...kcck..kcck...',
      '...kkk....kkk...',
      '................',
    ],
  },
  {
    id: 'cosmic-tortoise',
    name: '复利玄武龟',
    matrix: [
      '................',
      '....kkkkkkkk....',
      '..kkggkggkggkk..',
      '.kggkggccggkggk.',
      '.kgkggccccggkgk.',
      'kggkggggggggkggk',
      'kggggggggggggggk',
      'kbbkkkkkkkkkkbbk',
      'kbbwkbbbbbbkwbbk',
      'kbbbbbbbbbbbbbbk',
      '.kkkbbbbbbbbkkk.',
      '...kbbk..kbbk...',
      '...kbbk..kbbk...',
      '...kkk....kkk...',
      '................',
      '................',
    ],
  },
  {
    id: 'golden-scarab',
    name: '圣金甲虫',
    matrix: [
      '....kk....kk....',
      '...kggk..kggk...',
      '....kggggggk....',
      '..kkggccccggkk..',
      '.kggkggggggkggk.',
      'kggkggkggkggkggk',
      'kggkggkggkggkggk',
      'kggkggkggkggkggk',
      '.kggkggccggkggk.',
      '..kggkggggkggk..',
      '..kggkggggkggk..',
      '...kggkkkkggk...',
      '...kggk..kggk...',
      '....kk....kk....',
      '................',
      '................',
    ],
  },
  {
    id: 'astro-shiba',
    name: '登月宇航柴',
    matrix: [
      '....kkkkkkkk....',
      '..kkcccccccckk..',
      '.kccwwkkkkwwcck.',
      '.kcwkggkggkwcck.',
      '.kcwkggggggkcck.',
      '.kcwkgwggwgkcck.',
      '.kcwkggwwggkcck.',
      '..kkcccccccckk..',
      '..kwwwwwwwwwwk..',
      '.kwwkwwrrwwkwwk.',
      'kwwk.kwwwwk.kwwk',
      'kwk..kwccwk..kwk',
      '.k...kwwwwk...k.',
      '....kwwkkwwk....',
      '...ksskksskk....',
      '................',
    ],
  },
  {
    id: 'hulu-spirit',
    name: '金葫芦仙灵',
    matrix: [
      '......kkkk......',
      '.....kddddk.....',
      '....kkggggkk....',
      '...kggwwwwggk...',
      '...kggkggkggk...',
      '....kggggggk....',
      '...kkrrrrrrkk...',
      '..kggkrrrrkggk..',
      '.kgggwggggwgggk.',
      '.kggkwggggwkggk.',
      '.kgggggwwgggggk.',
      '.kggggggggggggk.',
      '..kggggggggggk..',
      '...kkggggggkk...',
      '.....kkkkkk.....',
      '................',
    ],
  },
  {
    id: 'rocket-monkey',
    name: '窜天猴',
    matrix: [
      '......krrk......',
      '.....krrrrk.....',
      '....krrwwrrk....',
      '..kk.kwwwwk.kk..',
      '.kggkkggggkkggk.',
      '.kgwkggggggkwgk.',
      '..kkggwggwggkk..',
      '...kggkggkggk...',
      '..krkggwwggkrk..',
      '.krrkggggggkrrk.',
      '.krk.krrrrk.krk.',
      '..k..krwwrk..k..',
      '....krrkkrrk....',
      '...kggk..kggk...',
      '..kggy....yggk..',
      '................',
    ],
  },
  {
    id: 'night-coffee-cat',
    name: '熬夜咖啡猫',
    matrix: [
      '..kk........kk..',
      '.kppk......kppk.',
      '.kpwk.kkkk.kwpk.',
      '.kppkkppppkkppk.',
      '..kppppppppppk..',
      '..kpwkkppkkwpk..',
      '..kpwckppkcwpk..',
      '..kppppwwppppk..',
      '..kpppkkkkpppk..',
      '.kppkwwwwwwkppk.',
      'kppk.kwccwk.kppk',
      'kpk..kwccwk..kpk',
      '.k...kwwwwk...k.',
      '....kppkkppk....',
      '...kppk..kppk...',
      '...kkk....kkk...',
    ],
  },
  {
    id: 'cyber-alpaca',
    name: '阿尔法羊驼',
    matrix: [
      '....kk....kk....',
      '...kwwk..kwwk...',
      '...kwwkkkkwwk...',
      '..kwwwwwwwwwwk..',
      '..kwkkkkkkkkwk..',
      '..kwkcccccckwk..',
      '..kwkkkkkkkkwk..',
      '...kwwwrrwwwk...',
      '....kwwwwwwk....',
      '...kwwcwwcwwk...',
      '..kwwwwwwwwwwk..',
      '..kwwkwwwwkwwk..',
      '..kwwkwwwwkwwk..',
      '...kk.kwwk.kk...',
      '.....kwkkwk.....',
      '.....kk..kk.....',
    ],
  },
  {
    id: 'orca-emperor',
    name: '杠杆虎鲸王',
    matrix: [
      '....kggkkggk....',
      '....kggggggk....',
      '....kkkkkkkk....',
      '..kkddddddddkk..',
      '.kddddddddddddk.',
      '.kddwwddddddddk.',
      'kddkwwdddddkdddk',
      'kddddddddddkddk.',
      'kddwwwwwwwwkdk..',
      '.kkwwwwwwwwkk...',
      '..kwwwwwwwwk....',
      '...kkwwwwkk.....',
      '.....kkkk.......',
      '................',
      '................',
      '................',
    ],
  },
  {
    id: 'quant-gundam',
    name: '量化高达',
    matrix: [
      '..kg........gk..',
      '...kggk..kggk...',
      '....kggkkggk....',
      '...kwwwwwwwwk...',
      '..kwwkcccckwwk..',
      '..kwwkwwwwkwwk..',
      '...kwwwrrwwwk...',
      '..kbbkwwwwkbbk..',
      '.kbbkbbggbbkbbk.',
      'kbbk.kbbbbk.kbbk',
      'ksk..kbrrbk..ksk',
      '.k...kwwwwk...k.',
      '....kwwkkwwk....',
      '...kbbk..kbbk...',
      '...krrk..krrk...',
      '...kkk....kkk...',
    ],
  },
  {
    id: 'fortune-frog',
    name: '暴富金蟾',
    matrix: [
      '................',
      '..kkkk....kkkk..',
      '.kggggk..kggggk.',
      '.kgwwgk..kgwwgk.',
      '.kgkwgkkkkwgkgk.',
      'kggggggggggggggk',
      'kggggkggggkggggk',
      'kgggkggyyggkgggk',
      'kgggkgyggygkgggk',
      'kggggkgyygkggggk',
      '.kggggkkkkggggk.',
      '.kggkggggggkggk.',
      'kggk.kggggk.kggk',
      'kggk..kkkk..kggk',
      '.kk..........kk.',
      '................',
    ],
  },
  {
    id: 'matrix-phantom',
    name: '算子方块幽灵',
    matrix: [
      '....kkkkkkkk....',
      '..kkddddddddkk..',
      '.kddggggggggddk.',
      '.kdggddddddggdk.',
      'kddgdggddggdgddk',
      'kddgdccddccdgddk',
      'kddgddddddddgddk',
      'kddggdggggdggddk',
      '.kddggggggggddk.',
      '.kddddddddddddk.',
      '..kddkddddkddk..',
      '..kdk.kddk.kdk..',
      '..kk..kggk..kk..',
      '.....kdkkdk.....',
      '....kk....kk....',
      '................',
    ],
  },
];

// Keep backwards-compatible map for SharePosterModal & element defaults
export const SPRITE_MATRICES: Record<string, string[]> = {
  工程系: PIXEL_CREATURE_CATALOG[0].matrix,
  多因子系: PIXEL_CREATURE_CATALOG[1].matrix,
  空头系: PIXEL_CREATURE_CATALOG[2].matrix,
  择时系: PIXEL_CREATURE_CATALOG[3].matrix,
  轮动系: PIXEL_CREATURE_CATALOG[4].matrix,
  实盘系: PIXEL_CREATURE_CATALOG[5].matrix,
  布道系: PIXEL_CREATURE_CATALOG[6].matrix,
  AI原生系: PIXEL_CREATURE_CATALOG[7].matrix,
};

export type BiomeCode =
  | 'cyber-city'
  | 'cosmic-nebula'
  | 'magma-forge'
  | 'sky-island'
  | 'oriental-peak'
  | 'aurora-glacier'
  | 'candle-dojo'
  | 'server-vault'
  | 'alchemy-lab'
  | 'moon-base';

export const BIOME_LABELS: Record<BiomeCode, string> = {
  'cyber-city': '赛博K线城',
  'cosmic-nebula': '星海星云',
  'magma-forge': '熔岩圣殿',
  'sky-island': '翡翠浮空岛',
  'oriental-peak': '红楼竹峰',
  'aurora-glacier': '极光冰原',
  'candle-dojo': '红绿K线道场',
  'server-vault': '实盘机房圣殿',
  'alchemy-lab': '因子炼丹炉',
  'moon-base': '月球发射基地',
};

const BIOME_LIST: BiomeCode[] = [
  'cyber-city',
  'cosmic-nebula',
  'magma-forge',
  'sky-island',
  'oriental-peak',
  'aurora-glacier',
  'candle-dojo',
  'server-vault',
  'alchemy-lab',
  'moon-base',
];

const SHINY_PALETTES: Record<string, string>[] = [
  // 0: Cyber Neon Cyan-Gold
  { k: '#090d16', w: '#f8fafc', b: '#38bdf8', c: '#7dd3fc', p: '#a855f7', d: '#312e81', g: '#fbbf24', r: '#f43f5e', y: '#eab308', s: '#cbd5e1' },
  // 1: Molten Imperial Gold (Shiny!)
  { k: '#090d16', w: '#fffbeb', b: '#f59e0b', c: '#fef08a', p: '#fbbf24', d: '#78350f', g: '#facc15', r: '#ef4444', y: '#fde047', s: '#fde68a' },
  // 2: Starlight Amethyst & Rose
  { k: '#090d16', w: '#fdf4ff', b: '#c084fc', c: '#f472b6', p: '#a855f7', d: '#4c1d95', g: '#fde047', r: '#ec4899', y: '#e879f9', s: '#e9d5ff' },
  // 3: Emerald Jade & Mint
  { k: '#090d16', w: '#ecfdf5', b: '#10b981', c: '#6ee7b7', p: '#34d399', d: '#065f46', g: '#facc15', r: '#14b8a6', y: '#a7f3d0', s: '#d1fae5' },
  // 4: Crimson Samurai & Flame
  { k: '#090d16', w: '#fff1f2', b: '#e11d48', c: '#fb7185', p: '#f43f5e', d: '#881337', g: '#fbbf24', r: '#dc2626', y: '#fb923c', s: '#fecdd3' },
  // 5: Frost Diamond Ice
  { k: '#090d16', w: '#ffffff', b: '#0ea5e9', c: '#bae6fd', p: '#7dd3fc', d: '#0c4a6e', g: '#e0f2fe', r: '#38bdf8', y: '#93c5fd', s: '#f1f5f9' },
  // 6: Sunset Coral & Amber
  { k: '#090d16', w: '#fff7ed', b: '#f97316', c: '#fdba74', p: '#fb923c', d: '#7c2d12', g: '#fef08a', r: '#ef4444', y: '#f59e0b', s: '#fed7aa' },
  // 7: Obsidian Matrix Lime
  { k: '#090d16', w: '#f7fee7', b: '#84cc16', c: '#bef264', p: '#22c55e', d: '#14532d', g: '#facc15', r: '#10b981', y: '#a3e635', s: '#d9f99d' },
  // 8: Synthwave Neon Vapor
  { k: '#090d16', w: '#ffffff', b: '#ec4899', c: '#22d3ee', p: '#f472b6', d: '#3b0764', g: '#fde047', r: '#f43f5e', y: '#38bdf8', s: '#e2e8f0' },
  // 9: Royal Jade & Gold
  { k: '#090d16', w: '#fefce8', b: '#059669', c: '#fde047', p: '#10b981', d: '#064e3b', g: '#f59e0b', r: '#dc2626', y: '#fef08a', s: '#d1fae5' },
  // 10: Blood Moon Crimson
  { k: '#090d16', w: '#f8fafc', b: '#991b1b', c: '#fca5a5', p: '#ef4444', d: '#1f2937', g: '#f59e0b', r: '#dc2626', y: '#fde047', s: '#94a3b8' },
  // 11: Sakura Dream Pastel
  { k: '#090d16', w: '#ffffff', b: '#f472b6', c: '#7dd3fc', p: '#fbcfe8', d: '#831843', g: '#fef08a', r: '#fb7185', y: '#fda4af', s: '#f1f5f9' },
];

export function getSpritePalette(elem: string, c1: string, c2: string): Record<string, string> {
  const base: Record<string, string> = {
    k: '#090d16',
    w: '#f8fafc',
    g: '#fbbf24',
    c: '#38bdf8',
    b: c1,
    p: c1,
    d: '#4338ca',
    r: '#f43f5e',
    y: '#eab308',
    s: '#94a3b8',
  };
  if (elem === '工程系') return { ...base, b: '#38bdf8', c: '#7dd3fc', s: '#cbd5e1', g: '#fbbf24' };
  if (elem === '多因子系') return { ...base, p: '#a855f7', c: '#f472b6', g: '#fde047' };
  if (elem === '空头系') return { ...base, d: '#4f46e5', g: '#f43f5e', w: '#c7d2fe' };
  if (elem === '择时系') return { ...base, g: '#f59e0b', c: '#ef4444', w: '#fef08a' };
  if (elem === '轮动系') return { ...base, g: '#10b981', c: '#fef08a', w: '#d1fae5' };
  if (elem === '实盘系') return { ...base, r: '#e11d48', g: '#fbbf24', d: '#334155' };
  if (elem === '布道系') return { ...base, y: '#eab308', g: '#fef08a', c: '#38bdf8' };
  return { ...base, c: c1 || '#06b6d4', g: '#facc15', b: c2 || '#38bdf8' };
}

export interface PixelArtSpec {
  seed: number;
  creature: PixelSpriteEntry;
  biome: BiomeCode;
  biomeLabel: string;
  palette: Record<string, string>;
  propKind: number;
  isShiny: boolean;
}

const ELEMENT_PREFERRED_SPRITES: Record<string, number[]> = {
  工程系: [0, 21, 13, 18, 15],
  多因子系: [1, 10, 19, 14, 16],
  空头系: [2, 17, 11, 9, 20],
  择时系: [3, 12, 14, 16, 15],
  轮动系: [4, 22, 13, 12, 1],
  实盘系: [5, 20, 18, 9, 22],
  布道系: [6, 16, 19, 10, 14],
  AI原生系: [7, 23, 21, 15, 18],
};

export interface FlavorStamp {
  icon: string;
  label: string;
  bg: string;
  border: string;
  color: string;
}

/** Derive 1-3 grounded, funny personality badges from factual stats, bio-clock & domain */
export function deriveFlavorStamps(card: GodProfile, isShiny = false): FlavorStamp[] {
  const out: FlavorStamp[] = [];
  const chrono = card.chrono_label || '';
  const stats = card.sample_stats || { total_votes: 0, essence_count: 0, sample_threads: 0 };
  const dom = card.market_domain || '';

  if (chrono.includes('深夜')) {
    out.push({ icon: '🌙', label: '深夜修仙党', bg: '#1e1b4b', border: '#818cf8', color: '#c7d2fe' });
  } else if (chrono.includes('早盘')) {
    out.push({ icon: '🌅', label: '早盘闹钟王', bg: '#451a03', border: '#fbbf24', color: '#fde68a' });
  }
  if ((stats.essence_count || 0) >= 5) {
    out.push({ icon: '💎', label: '精华收割机', bg: '#3b0764', border: '#e879f9', color: '#f5d0fe' });
  } else if ((stats.total_votes || 0) >= 1000) {
    out.push({ icon: '🔥', label: '千籽人气王', bg: '#4c0519', border: '#fb7185', color: '#fecdd3' });
  }
  if (dom.includes('三修') || dom.includes('双修')) {
    out.push({ icon: '⚔️', label: dom.includes('三修') ? '三栖六边形' : '跨界双修派', bg: '#172554', border: '#38bdf8', color: '#bae6fd' });
  }
  if (card.primary_type === 'AI原生系' || card.secondary_type === 'AI原生系') {
    out.push({ icon: '🤖', label: 'AI原生先驱', bg: '#083344', border: '#22d3ee', color: '#a5f3fc' });
  }
  if ((stats.sample_threads || 0) >= 15) {
    out.push({ icon: '🧪', label: '高产实验室', bg: '#052e16', border: '#4ade80', color: '#bbf7d0' });
  }
  if (isShiny) {
    out.push({ icon: '✦', label: '天生异色闪', bg: '#422006', border: '#facc15', color: '#fef08a' });
  }
  if (out.length === 0 && card.tier === 'N') {
    out.push({ icon: '🌱', label: '同路潜力股', bg: '#052e16', border: '#34d399', color: '#a7f3d0' });
  }
  return out.slice(0, 3);
}

/** Deterministic born-fixed 16-bit Quant-Pokémon Creature (24) + Biome (10) + Palette (12) resolver */
export function resolvePixelArtSpec(
  card: GodProfile,
  c1: string,
  c2: string,
  variantOffset = 0
): PixelArtSpec {
  let h = 17;
  const key = `${card.author_id || ''}:${card.username || ''}`;
  for (let i = 0; i < key.length; i++) {
    h = (h * 37 + key.charCodeAt(i) * (i + 3)) % 10007;
  }
  const seed = (h + variantOffset * 7919) % 10007;

  // When cycling variantOffset > 0, walk cleanly across all 24 creatures & 10 biomes so every click feels fresh!
  const prefPool = ELEMENT_PREFERRED_SPRITES[card.primary_type] || [0, 1, 2, 3, 16];
  const creature =
    variantOffset > 0
      ? PIXEL_CREATURE_CATALOG[(h + variantOffset * 5) % PIXEL_CREATURE_CATALOG.length]
      : seed % 5 < 3
        ? PIXEL_CREATURE_CATALOG[prefPool[seed % prefPool.length]]
        : PIXEL_CREATURE_CATALOG[(seed >> 1) % PIXEL_CREATURE_CATALOG.length];

  // Biome forged permanently from market_domain + author seed across all 10 biomes
  let biomeIdx = (seed >> 2) % BIOME_LIST.length;
  if (variantOffset === 0) {
    if (card.market_domain === 'A股') biomeIdx = [4, 6, 3, 8][seed % 4];
    else if (card.market_domain === '科学家') biomeIdx = [1, 7, 8, 5][seed % 4];
    else if (card.market_domain === 'B圈') biomeIdx = [0, 9, 2, 7][seed % 4];
  } else {
    biomeIdx = (h + variantOffset * 3) % BIOME_LIST.length;
  }
  const biome = BIOME_LIST[biomeIdx];

  // ~28% rare born-fixed ★异色 Shiny palette (and guaranteed shiny showcase on every 3rd variant click!)
  const isShiny = variantOffset > 0 ? variantOffset % 3 === 1 : seed % 7 < 2;
  const palette = isShiny
    ? SHINY_PALETTES[(seed + variantOffset * 3) % SHINY_PALETTES.length]
    : getSpritePalette(card.primary_type, c1, c2);

  return {
    seed,
    creature,
    biome,
    biomeLabel: BIOME_LABELS[biome],
    palette,
    propKind: (seed + variantOffset * 3) % 8,
    isShiny,
  };
}

/** 16-bit Rich Multi-Biome Quant-Pokémon Creature Artwork */
export default function PixelCreatureArt({
  card,
  c1,
  c2,
  compact = false,
  variantOffset = 0,
}: {
  card: GodProfile;
  c1: string;
  c2: string;
  compact?: boolean;
  variantOffset?: number;
}) {
  const tier = (card.tier || 'R') as RarityCode;
  const spec = useMemo(
    () => resolvePixelArtSpec(card, c1, c2, variantOffset),
    [card.author_id, card.username, card.primary_type, card.market_domain, c1, c2, variantOffset]
  );

  const stars = useMemo(
    () =>
      Array.from({ length: 14 }, (_, idx) => ({
        x: ((spec.seed * (idx + 3) * 17) % 144) + 8,
        y: ((spec.seed * (idx + 5) * 11) % 58) + 6,
        s: idx % 3 === 0 ? 3 : 2,
        c: idx % 4 === 0 ? '#fef08a' : idx % 3 === 0 ? '#bae6fd' : '#ffffff',
      })),
    [spec.seed]
  );

  const skyBg: Record<BiomeCode, string> = {
    'cyber-city': `linear-gradient(180deg, #060918 0%, #111c3a 52%, ${c1}38 85%, #070b14 100%)`,
    'cosmic-nebula': 'linear-gradient(180deg, #09061c 0%, #24114b 48%, #0e2954 84%, #060914 100%)',
    'magma-forge': 'linear-gradient(180deg, #1a070b 0%, #3d0f18 52%, #7c2d12 85%, #1c0905 100%)',
    'sky-island': 'linear-gradient(180deg, #0c2748 0%, #0e5a6d 50%, #14532d 86%, #071f14 100%)',
    'oriental-peak': 'linear-gradient(180deg, #1b0a1a 0%, #5c162e 48%, #9a3412 82%, #18080e 100%)',
    'aurora-glacier': 'linear-gradient(180deg, #051126 0%, #0a3346 48%, #164e63 82%, #071321 100%)',
    'candle-dojo': 'linear-gradient(180deg, #170815 0%, #3b0d24 46%, #143628 84%, #091310 100%)',
    'server-vault': 'linear-gradient(180deg, #040914 0%, #0b1b33 50%, #0f2942 84%, #040812 100%)',
    'alchemy-lab': 'linear-gradient(180deg, #120624 0%, #2e1065 50%, #064e3b 86%, #070d14 100%)',
    'moon-base': 'linear-gradient(180deg, #02040d 0%, #0a1026 52%, #1e293b 86%, #0f172a 100%)',
  };

  return (
    <div
      className="w-full h-full relative overflow-hidden select-none flex items-center justify-center"
      style={{ background: skyBg[spec.biome] }}
    >
      <svg
        viewBox="0 0 160 132"
        preserveAspectRatio="xMidYMid slice"
        shapeRendering="crispEdges"
        className="w-full h-full"
        aria-hidden="true"
      >
        {/* Starfield */}
        {stars.map((st, idx) => (
          <rect key={idx} x={st.x} y={st.y} width={st.s} height={st.s} fill={st.c} opacity={0.75} />
        ))}

        {/* ==================== BIOME 1: CYBER K-LINE CITY ==================== */}
        {spec.biome === 'cyber-city' && (
          <g>
            {/* Pixel Skyscrapers + Glowing Windows */}
            {[
              { x: 4, w: 18, h: 48 },
              { x: 24, w: 14, h: 62 },
              { x: 40, w: 16, h: 38 },
              { x: 108, w: 16, h: 44 },
              { x: 126, w: 14, h: 60 },
              { x: 142, w: 16, h: 42 },
            ].map((b, i) => (
              <g key={i}>
                <rect x={b.x} y={98 - b.h} width={b.w} height={b.h} fill="#0c152b" />
                <rect x={b.x} y={98 - b.h} width={b.w} height="2" fill={c1} opacity="0.55" />
                <rect x={b.x + 3} y={102 - b.h} width="3" height="3" fill="#fef08a" opacity="0.7" />
                <rect x={b.x + 9} y={110 - b.h} width="3" height="3" fill="#38bdf8" opacity="0.65" />
                <rect x={b.x + 4} y={118 - b.h} width="3" height="3" fill="#f472b6" opacity="0.6" />
              </g>
            ))}
            {/* Floating K-Line Hologram */}
            {[0, 1, 2, 3, 4, 5, 6].map((idx) => {
              const ch = 10 + ((spec.seed + idx * 13) % 20);
              const up = (spec.seed + idx) % 3 !== 0;
              return (
                <g key={idx} opacity="0.34">
                  <rect x={16 + idx * 20} y={88 - ch} width="2" height={ch + 6} fill={up ? '#4ade80' : '#f43f5e'} />
                  <rect x={13 + idx * 20} y={90 - ch} width="8" height={ch - 2} fill={up ? '#4ade80' : '#f43f5e'} />
                </g>
              );
            })}
            <rect x="0" y="98" width="160" height="34" fill="#070c18" opacity="0.9" />
            <rect x="0" y="98" width="160" height="2" fill="#38bdf8" opacity="0.75" />
            <rect x="0" y="108" width="160" height="1" fill="#38bdf8" opacity="0.28" />
          </g>
        )}

        {/* ==================== BIOME 2: COSMIC NEBULA ==================== */}
        {spec.biome === 'cosmic-nebula' && (
          <g>
            {/* Ringed Pixel Saturn Planet */}
            <rect x="16" y="20" width="18" height="18" fill="#c084fc" opacity="0.45" />
            <rect x="19" y="23" width="12" height="12" fill="#f472b6" opacity="0.55" />
            <rect x="8" y="28" width="34" height="3" fill="#fef08a" opacity="0.7" />
            {/* Nebula Bands */}
            <rect x="0" y="54" width="160" height="14" fill="#7c3aed" opacity="0.18" />
            <rect x="20" y="66" width="130" height="12" fill="#06b6d4" opacity="0.18" />
            {/* Shooting Pixel Comet */}
            <rect x="122" y="18" width="4" height="4" fill="#ffffff" />
            <rect x="126" y="15" width="4" height="3" fill="#bae6fd" opacity="0.7" />
            <rect x="130" y="12" width="4" height="2" fill="#38bdf8" opacity="0.45" />
            {/* Crystal Asteroid Platform */}
            <rect x="30" y="98" width="100" height="14" fill="#1e1b4b" />
            <rect x="36" y="96" width="88" height="4" fill="#a855f7" opacity="0.75" />
            <rect x="46" y="112" width="68" height="8" fill="#0f172a" />
          </g>
        )}

        {/* ==================== BIOME 3: MAGMA FORGE ==================== */}
        {spec.biome === 'magma-forge' && (
          <g>
            {/* Volcanic Crags */}
            <polygon points="0,98 26,44 54,98" fill="#2b0c12" />
            <polygon points="104,98 134,38 160,98" fill="#2b0c12" />
            {/* Glowing Lava River Floor */}
            <rect x="0" y="98" width="160" height="34" fill="#450a0a" />
            <rect x="0" y="98" width="160" height="4" fill="#f97316" />
            <rect x="16" y="106" width="34" height="4" fill="#facc15" opacity="0.85" />
            <rect x="96" y="110" width="44" height="4" fill="#fb923c" opacity="0.8" />
            {/* Rising Pixel Embers */}
            <rect x="22" y="52" width="3" height="3" fill="#fde047" />
            <rect x="132" y="46" width="3" height="3" fill="#fb923c" />
            <rect x="32" y="76" width="2" height="2" fill="#fef08a" />
            <rect x="124" y="74" width="2" height="2" fill="#facc15" />
          </g>
        )}

        {/* ==================== BIOME 4: EMERALD SKY ISLAND ==================== */}
        {spec.biome === 'sky-island' && (
          <g>
            {/* Fluffy Pixel Clouds */}
            <rect x="12" y="22" width="26" height="8" fill="#e0f2fe" opacity="0.45" />
            <rect x="18" y="18" width="14" height="4" fill="#ffffff" opacity="0.55" />
            <rect x="116" y="28" width="28" height="8" fill="#e0f2fe" opacity="0.4" />
            {/* Floating Grass Island Pedestal */}
            <rect x="24" y="96" width="112" height="8" fill="#22c55e" />
            <rect x="28" y="96" width="104" height="3" fill="#86efac" />
            <rect x="34" y="104" width="92" height="12" fill="#78350f" />
            <rect x="48" y="116" width="64" height="8" fill="#451a03" />
            {/* Mini Pixel Waterfall */}
            <rect x="112" y="100" width="8" height="32" fill="#38bdf8" opacity="0.7" />
            <rect x="114" y="102" width="3" height="28" fill="#bae6fd" opacity="0.85" />
          </g>
        )}

        {/* ==================== BIOME 5: ORIENTAL RED PEAK ==================== */}
        {spec.biome === 'oriental-peak' && (
          <g>
            {/* Giant Golden-Red Harvest Moon */}
            <rect x="18" y="16" width="26" height="26" fill="#fbbf24" opacity="0.42" />
            <rect x="22" y="20" width="18" height="18" fill="#fef08a" opacity="0.55" />
            {/* Pagoda Silhouette on Right */}
            <rect x="118" y="64" width="28" height="4" fill="#2a0a14" />
            <rect x="122" y="68" width="20" height="10" fill="#1e070e" />
            <rect x="114" y="78" width="36" height="4" fill="#2a0a14" />
            <rect x="120" y="82" width="24" height="16" fill="#1e070e" />
            <rect x="128" y="86" width="6" height="6" fill="#fbbf24" opacity="0.8" />
            {/* Mountain & Stone Terrace */}
            <rect x="0" y="98" width="160" height="34" fill="#1f0910" />
            <rect x="0" y="98" width="160" height="3" fill="#ef4444" opacity="0.8" />
            {/* Drifting Sakura / Maple Petals */}
            <rect x="36" y="48" width="4" height="3" fill="#fda4af" />
            <rect x="108" y="38" width="4" height="3" fill="#fecdd3" />
            <rect x="26" y="78" width="3" height="3" fill="#fb7185" />
          </g>
        )}

        {/* ==================== BIOME 6: AURORA GLACIER ==================== */}
        {spec.biome === 'aurora-glacier' && (
          <g>
            {/* Flowing Stepped Aurora Ribbons */}
            <rect x="0" y="18" width="76" height="6" fill="#4ade80" opacity="0.34" />
            <rect x="44" y="24" width="90" height="6" fill="#38bdf8" opacity="0.36" />
            <rect x="84" y="30" width="76" height="6" fill="#c084fc" opacity="0.32" />
            {/* Ice Crystal Peaks */}
            <polygon points="0,98 30,52 60,98" fill="#0c4a6e" opacity="0.7" />
            <polygon points="100,98 132,46 160,98" fill="#0c4a6e" opacity="0.7" />
            <polygon points="122,60 132,46 142,60" fill="#bae6fd" opacity="0.55" />
            {/* Frozen Glacier Floor */}
            <rect x="0" y="98" width="160" height="34" fill="#082f49" />
            <rect x="0" y="98" width="160" height="3" fill="#7dd3fc" />
            <rect x="24" y="108" width="40" height="3" fill="#bae6fd" opacity="0.45" />
          </g>
        )}

        {/* ==================== BIOME 7: RED-GREEN K-LINE DOJO ==================== */}
        {spec.biome === 'candle-dojo' && (
          <g>
            {/* Pixel Torii Gate Silhouette on Left */}
            <rect x="8" y="34" width="38" height="4" fill="#ef4444" />
            <rect x="12" y="42" width="30" height="3" fill="#dc2626" />
            <rect x="14" y="38" width="4" height="60" fill="#b91c1c" />
            <rect x="36" y="38" width="4" height="60" fill="#b91c1c" />
            {/* Giant Bullish/Bearish K-Line Pillars */}
            {[
              { x: 102, h: 24, up: true },
              { x: 114, h: 36, up: false },
              { x: 126, h: 48, up: true },
              { x: 138, h: 58, up: true },
            ].map((bar, i) => (
              <g key={i} opacity="0.78">
                <rect x={bar.x + 3} y={92 - bar.h} width="2" height={bar.h + 6} fill={bar.up ? '#4ade80' : '#f43f5e'} />
                <rect x={bar.x} y={96 - bar.h} width="8" height={bar.h - 4} fill={bar.up ? '#22c55e' : '#ef4444'} />
              </g>
            ))}
            {/* Dojo Tatami Floor + Petals */}
            <rect x="0" y="98" width="160" height="34" fill="#0d1a14" />
            <rect x="0" y="98" width="160" height="3" fill="#4ade80" opacity="0.8" />
            <rect x="24" y="24" width="4" height="3" fill="#fda4af" />
            <rect x="118" y="26" width="4" height="3" fill="#86efac" />
          </g>
        )}

        {/* ==================== BIOME 8: LIVE SERVER VAULT ==================== */}
        {spec.biome === 'server-vault' && (
          <g>
            {/* Left & Right Quant Trading Server Racks */}
            {[8, 28, 114, 134].map((rx, i) => (
              <g key={i}>
                <rect x={rx} y="24" width="16" height="74" fill="#0c192c" />
                <rect x={rx} y="24" width="16" height="2" fill="#38bdf8" opacity="0.65" />
                {[30, 40, 50, 60, 70, 80].map((ry, j) => (
                  <g key={j}>
                    <rect x={rx + 2} y={ry} width="12" height="5" fill="#060d19" />
                    <rect x={rx + 3} y={ry + 1} width="3" height="3" fill={(i + j) % 3 === 0 ? '#4ade80' : (i + j) % 3 === 1 ? '#38bdf8' : '#facc15'} />
                    <rect x={rx + 8} y={ry + 2} width="4" height="1" fill="#64748b" />
                  </g>
                ))}
              </g>
            ))}
            {/* Fiber-Optic Floor Grid */}
            <rect x="0" y="98" width="160" height="34" fill="#050b18" />
            <rect x="0" y="98" width="160" height="2" fill="#22d3ee" opacity="0.85" />
            <rect x="0" y="108" width="160" height="1" fill="#38bdf8" opacity="0.35" />
            <rect x="0" y="118" width="160" height="1" fill="#38bdf8" opacity="0.22" />
          </g>
        )}

        {/* ==================== BIOME 9: FACTOR ALCHEMY LAB ==================== */}
        {spec.biome === 'alchemy-lab' && (
          <g>
            {/* Glowing Alchemy Rune Circles */}
            <rect x="14" y="24" width="22" height="22" fill="none" stroke="#c084fc" strokeWidth="2" opacity="0.55" />
            <rect x="18" y="28" width="14" height="14" fill="#a855f7" opacity="0.28" />
            <rect x="124" y="22" width="20" height="20" fill="none" stroke="#34d399" strokeWidth="2" opacity="0.55" />
            {/* Bubbling Potion Vials */}
            <rect x="14" y="76" width="14" height="22" fill="#1e1b4b" />
            <rect x="16" y="84" width="10" height="12" fill="#4ade80" opacity="0.85" />
            <rect x="132" y="72" width="14" height="26" fill="#1e1b4b" />
            <rect x="134" y="80" width="10" height="16" fill="#e879f9" opacity="0.85" />
            {/* Rising Bubbles */}
            <rect x="19" y="64" width="4" height="4" fill="#86efac" opacity="0.8" />
            <rect x="138" y="58" width="4" height="4" fill="#f5d0fe" opacity="0.8" />
            {/* Stone Lab Table Floor */}
            <rect x="0" y="98" width="160" height="34" fill="#120b24" />
            <rect x="0" y="98" width="160" height="3" fill="#c084fc" opacity="0.8" />
          </g>
        )}

        {/* ==================== BIOME 10: TO-THE-MOON BASE ==================== */}
        {spec.biome === 'moon-base' && (
          <g>
            {/* Pixel Blue-Green Earth in Deep Space */}
            <rect x="16" y="14" width="22" height="22" fill="#0284c7" />
            <rect x="20" y="18" width="8" height="6" fill="#4ade80" />
            <rect x="26" y="24" width="8" height="8" fill="#22c55e" />
            <rect x="18" y="16" width="6" height="3" fill="#e0f2fe" opacity="0.8" />
            {/* Mini Pixel Rocket on Right Launchpad */}
            <rect x="132" y="56" width="6" height="4" fill="#ef4444" />
            <rect x="130" y="60" width="10" height="22" fill="#f8fafc" />
            <rect x="133" y="66" width="4" height="4" fill="#38bdf8" />
            <rect x="126" y="76" width="4" height="8" fill="#ef4444" />
            <rect x="140" y="76" width="4" height="8" fill="#ef4444" />
            <rect x="132" y="84" width="6" height="6" fill="#facc15" />
            {/* Lunar Crater Floor */}
            <rect x="0" y="96" width="160" height="36" fill="#334155" />
            <rect x="0" y="96" width="160" height="3" fill="#cbd5e1" />
            <rect x="18" y="106" width="22" height="6" fill="#1e293b" />
            <rect x="112" y="110" width="28" height="7" fill="#1e293b" />
          </g>
        )}

        {/* Pedestal Shadow under Creature */}
        <rect x="46" y="100" width="68" height="8" fill="#000000" opacity="0.55" />
        <rect x="52" y="102" width="56" height="4" fill={c1} opacity="0.35" />

        {/* Collectible Floating Environmental Props (5 random styles per card!) */}
        {spec.propKind === 0 && (
          /* Floating Twin Energy Orbs */
          <g opacity="0.92">
            <rect x="22" y="54" width="8" height="8" fill={c1} />
            <rect x="24" y="56" width="4" height="4" fill="#ffffff" />
            <rect x="130" y="50" width="8" height="8" fill={c2} />
            <rect x="132" y="52" width="4" height="4" fill="#fef08a" />
          </g>
        )}
        {spec.propKind === 1 && (
          /* Pixel Lightning Bolts */
          <g opacity="0.92">
            <rect x="24" y="44" width="6" height="4" fill="#fef08a" />
            <rect x="20" y="48" width="8" height="4" fill="#facc15" />
            <rect x="24" y="52" width="6" height="6" fill="#f59e0b" />
            <rect x="132" y="56" width="6" height="4" fill="#38bdf8" />
            <rect x="128" y="60" width="8" height="4" fill="#bae6fd" />
          </g>
        )}
        {spec.propKind === 2 && (
          /* Floating Golden Pixel Coins / Runes */
          <g opacity="0.92">
            <rect x="20" y="60" width="10" height="10" fill="#f59e0b" />
            <rect x="22" y="62" width="6" height="6" fill="#fef08a" />
            <rect x="128" y="44" width="10" height="10" fill="#f59e0b" />
            <rect x="130" y="46" width="6" height="6" fill="#fef08a" />
          </g>
        )}
        {spec.propKind === 3 && (
          /* Pixel Magic Sparkle Diamonds */
          <g opacity="0.95">
            <rect x="26" y="44" width="2" height="10" fill="#ffffff" />
            <rect x="22" y="48" width="10" height="2" fill="#ffffff" />
            <rect x="132" y="60" width="2" height="10" fill="#fef08a" />
            <rect x="128" y="64" width="10" height="2" fill="#fef08a" />
          </g>
        )}
        {spec.propKind === 4 && (
          /* Floating Pixel Terminal Code Brackets </> */
          <g opacity="0.88" fill="#7dd3fc">
            <rect x="18" y="56" width="3" height="3" />
            <rect x="15" y="59" width="3" height="3" />
            <rect x="18" y="62" width="3" height="3" />
            <rect x="138" y="56" width="3" height="3" />
            <rect x="141" y="59" width="3" height="3" />
            <rect x="138" y="62" width="3" height="3" />
          </g>
        )}
        {spec.propKind === 5 && (
          /* Floating QuantClass Hulu Seed & Mini Gold Hulu Charm */
          <g opacity="0.94">
            <rect x="18" y="54" width="8" height="10" fill="#22c55e" />
            <rect x="20" y="51" width="4" height="3" fill="#86efac" />
            <rect x="20" y="56" width="3" height="3" fill="#bbf7d0" />
            <rect x="130" y="48" width="8" height="6" fill="#f59e0b" />
            <rect x="128" y="54" width="12" height="2" fill="#ef4444" />
            <rect x="128" y="56" width="12" height="8" fill="#fbbf24" />
          </g>
        )}
        {spec.propKind === 6 && (
          /* Pixel Bullish Equity Curve Staircase */
          <g opacity="0.92">
            <rect x="14" y="68" width="4" height="4" fill="#4ade80" />
            <rect x="18" y="64" width="4" height="4" fill="#4ade80" />
            <rect x="22" y="66" width="4" height="4" fill="#22c55e" />
            <rect x="26" y="58" width="4" height="4" fill="#86efac" />
            <rect x="128" y="62" width="4" height="4" fill="#fbbf24" />
            <rect x="132" y="56" width="4" height="4" fill="#fef08a" />
            <rect x="136" y="50" width="6" height="4" fill="#facc15" />
          </g>
        )}
        {spec.propKind === 7 && (
          /* Holographic Quant Target Reticles */
          <g opacity="0.88">
            <rect x="16" y="48" width="12" height="2" fill="#22d3ee" />
            <rect x="16" y="58" width="12" height="2" fill="#22d3ee" />
            <rect x="16" y="50" width="2" height="8" fill="#22d3ee" />
            <rect x="26" y="50" width="2" height="8" fill="#22d3ee" />
            <rect x="21" y="53" width="2" height="2" fill="#fde047" />
            <rect x="130" y="56" width="12" height="2" fill="#e879f9" />
            <rect x="130" y="66" width="12" height="2" fill="#e879f9" />
            <rect x="130" y="58" width="2" height="8" fill="#e879f9" />
            <rect x="140" y="58" width="2" height="8" fill="#e879f9" />
            <rect x="135" y="61" width="2" height="2" fill="#ffffff" />
          </g>
        )}

        {/* Rarity Pixel Crown (UR) or Golden Halo (SSR) or Star Ring (SR) */}
        {tier === 'UR' && (
          <g transform="translate(64, 8)">
            <rect x="2" y="10" width="28" height="4" fill="#090d16" />
            <rect x="4" y="4" width="4" height="6" fill="#fbbf24" />
            <rect x="14" y="2" width="4" height="8" fill="#fef08a" />
            <rect x="24" y="4" width="4" height="6" fill="#fbbf24" />
            <rect x="4" y="8" width="24" height="4" fill="#f59e0b" />
            <rect x="6" y="9" width="3" height="2" fill="#38bdf8" />
            <rect x="15" y="9" width="3" height="2" fill="#f43f5e" />
            <rect x="23" y="9" width="3" height="2" fill="#4ade80" />
          </g>
        )}
        {tier === 'SSR' && (
          <g transform="translate(56, 12)">
            <rect x="6" y="2" width="36" height="3" fill="#fef08a" />
            <rect x="2" y="5" width="44" height="2" fill="#f59e0b" opacity="0.85" />
          </g>
        )}
        {tier === 'SR' && (
          <g opacity="0.9">
            <rect x="28" y="32" width="4" height="4" fill="#e879f9" />
            <rect x="128" y="38" width="4" height="4" fill="#38bdf8" />
          </g>
        )}

        {/* 16x16 Quant-Pokémon Pixel Sprite (scaled 4.5x = 72x72, razor-sharp crispEdges!) */}
        <g transform="translate(44, 26)" className="pixel-sprite-bob">
          {spec.creature.matrix.map((row, y) =>
            row.split('').map((ch, x) => {
              if (ch === '.') return null;
              const fill = spec.palette[ch] || c1;
              return <rect key={`${x}-${y}`} x={x * 4.5} y={y * 4.5} width="4.6" height="4.6" fill={fill} />;
            })
          )}
        </g>
      </svg>

      {/* Bottom-Left Retro Pixel Specimen & Biome Tag */}
      {!compact && (
        <div className="absolute bottom-1.5 left-2 z-10 px-2 py-0.5 bg-black/78 border border-white/25 text-[9.5px] font-mono tracking-wide text-slate-200 flex items-center gap-1">
          {spec.isShiny && <span className="text-amber-300 font-black">★异色</span>}
          <span>{spec.creature.name} · {spec.biomeLabel}</span>
        </div>
      )}
    </div>
  );
}
