import React, { useEffect, useRef, useState } from 'react';
import { Camera, RotateCw } from 'lucide-react';
import PixelCreatureArt, {
  PixelHuluIcon,
  PixelPokeballIcon,
  PixelSeedIcon,
} from './PixelCreatureArt';
import type { GodProfile, MarketDomainCode, RadarStats, RarityCode, SpecialRoleCode } from '../types';

export const MARKET_DOMAIN_COLORS: Record<MarketDomainCode, { color: string; bg: string; en: string }> = {
  A股: { color: '#ef4444', bg: '#7f1d1d', en: 'A-SHARE' },
  B圈: { color: '#f59e0b', bg: '#78350f', en: 'CRYPTO' },
  科学家: { color: '#06b6d4', bg: '#164e63', en: 'SCIENTIST' },
  AB双修: { color: '#f97316', bg: '#7c2d12', en: 'A+B' },
  B科双修: { color: '#38bdf8', bg: '#1e3a8a', en: 'B+SCI' },
  A科双修: { color: '#ec4899', bg: '#831843', en: 'A+SCI' },
  AB科三修: { color: '#c084fc', bg: '#581c87', en: 'TRI-PATH' },
};

export const ELEMENT_COLORS: Record<string, { main: string; deep: string }> = {
  工程系: { main: '#38bdf8', deep: '#1d4ed8' },
  多因子系: { main: '#a855f7', deep: '#6d28d9' },
  空头系: { main: '#818cf8', deep: '#3730a3' },
  择时系: { main: '#f59e0b', deep: '#b45309' },
  轮动系: { main: '#10b981', deep: '#047857' },
  实盘系: { main: '#f43f5e', deep: '#be123c' },
  布道系: { main: '#eab308', deep: '#a16207' },
  AI原生系: { main: '#06b6d4', deep: '#0e7490' },
};

export const RARITY_COLORS: Record<RarityCode, { badgeBg: string; text: string; glow: string; label: string; solid: string }> = {
  UR: {
    badgeBg: 'linear-gradient(135deg,#ff5f6d,#ffc371,#47e495,#38bdf8,#c084fc)',
    text: '#090d16',
    glow: 'rgba(251,191,36,0.65)',
    label: '虹彩神卡',
    solid: '#f59e0b',
  },
  SSR: {
    badgeBg: 'linear-gradient(135deg,#fef08a,#f59e0b,#d97706)',
    text: '#1c1003',
    glow: 'rgba(245,158,11,0.58)',
    label: '灿金传说',
    solid: '#fbbf24',
  },
  SR: {
    badgeBg: 'linear-gradient(135deg,#e879f9,#818cf8,#38bdf8)',
    text: '#090d16',
    glow: 'rgba(168,85,247,0.52)',
    label: '星辉典藏',
    solid: '#c084fc',
  },
  R: {
    badgeBg: 'linear-gradient(135deg,#e2e8f0,#38bdf8)',
    text: '#082f49',
    glow: 'rgba(56,189,248,0.45)',
    label: '银闪精锐',
    solid: '#38bdf8',
  },
  N: {
    badgeBg: 'linear-gradient(135deg,#cbd5e1,#94a3b8)',
    text: '#0f172a',
    glow: 'rgba(148,163,184,0.32)',
    label: '初心闪卡',
    solid: '#94a3b8',
  },
};

const RADAR_AXES: { key: keyof RadarStats; label: string }[] = [
  { key: 'strategy', label: '策略' },
  { key: 'engineering', label: '工程' },
  { key: 'influence', label: '人气' },
  { key: 'stamina', label: '肝度' },
  { key: 'rigor', label: '严谨' },
  { key: 'charm', label: '口碑' },
];

/** Resize any uploaded or pasted image into a crisp 320×320 JPEG data URL (< 35 KB) */
export function resizeImageFileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('图片格式不支持'));
      img.onload = () => {
        const size = 320;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas 不可用'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function RadarHexagon({
  radar,
  color,
  size = 186,
}: {
  radar: RadarStats;
  color: string;
  size?: number;
}) {
  const cx = 110;
  const cy = 104;
  const radius = 64;

  const pts = RADAR_AXES.map((ax, i) => {
    const ang = -Math.PI / 2 + i * (Math.PI / 3);
    const v = Math.max(20, Math.min(100, Number(radar?.[ax.key] ?? 65))) / 100;
    return {
      x: cx + radius * v * Math.cos(ang),
      y: cy + radius * v * Math.sin(ang),
      val: Math.round(v * 100),
      label: ax.label,
      lx: cx + (radius + 24) * Math.cos(ang),
      ly: cy + (radius + 19) * Math.sin(ang),
      x2: cx + radius * Math.cos(ang),
      y2: cy + radius * Math.sin(ang),
    };
  });

  return (
    <svg viewBox="0 0 220 208" width={size} height={Math.round(size * 0.94)} className="select-none mx-auto">
      {[0.34, 0.67, 1].map((scale) => {
        const ring = RADAR_AXES.map((_, i) => {
          const ang = -Math.PI / 2 + i * (Math.PI / 3);
          return `${(cx + radius * scale * Math.cos(ang)).toFixed(1)},${(cy + radius * scale * Math.sin(ang)).toFixed(1)}`;
        }).join(' ');
        return (
          <polygon
            key={scale}
            points={ring}
            fill="none"
            stroke="rgba(148,163,184,0.22)"
            strokeWidth="1"
          />
        );
      })}
      {pts.map((p, i) => (
        <g key={i}>
          <line x1={cx} y1={cy} x2={p.x2} y2={p.y2} stroke="rgba(148,163,184,0.16)" strokeWidth="1" />
          <text
            x={p.lx}
            y={p.ly - 5}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="#cbd5e1"
            fontSize="10"
            fontWeight="700"
          >
            {p.label}
          </text>
          <text
            x={p.lx}
            y={p.ly + 7}
            textAnchor="middle"
            dominantBaseline="middle"
            fill={color}
            fontSize="10.5"
            fontWeight="800"
          >
            {p.val}
          </text>
        </g>
      ))}
      <polygon
        points={pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
        fill={color}
        fillOpacity="0.28"
        stroke={color}
        strokeWidth="2.2"
      />
      {pts.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="3" fill={color} />
      ))}
    </svg>
  );
}

/** Dual-hero overlapping 6D radar chart for the Friendship / Synergy tab */
export function DualRadarHexagon({
  radarA,
  radarB,
  colorA,
  colorB,
  size = 188,
}: {
  radarA: RadarStats;
  radarB: RadarStats;
  colorA: string;
  colorB: string;
  size?: number;
}) {
  const cx = 110;
  const cy = 104;
  const radius = 64;

  const makePts = (rad: RadarStats) =>
    RADAR_AXES.map((ax, i) => {
      const ang = -Math.PI / 2 + i * (Math.PI / 3);
      const v = Math.max(20, Math.min(100, Number(rad?.[ax.key] ?? 65))) / 100;
      return {
        x: cx + radius * v * Math.cos(ang),
        y: cy + radius * v * Math.sin(ang),
        val: Math.round(v * 100),
        label: ax.label,
        lx: cx + (radius + 24) * Math.cos(ang),
        ly: cy + (radius + 18) * Math.sin(ang),
        x2: cx + radius * Math.cos(ang),
        y2: cy + radius * Math.sin(ang),
      };
    });

  const ptsA = makePts(radarA);
  const ptsB = makePts(radarB);

  return (
    <svg viewBox="0 0 220 208" width={size} height={Math.round(size * 0.94)} className="select-none mx-auto">
      {[0.34, 0.67, 1].map((scale) => {
        const ring = RADAR_AXES.map((_, i) => {
          const ang = -Math.PI / 2 + i * (Math.PI / 3);
          return `${(cx + radius * scale * Math.cos(ang)).toFixed(1)},${(cy + radius * scale * Math.sin(ang)).toFixed(1)}`;
        }).join(' ');
        return (
          <polygon key={scale} points={ring} fill="none" stroke="rgba(148,163,184,0.22)" strokeWidth="1" />
        );
      })}
      {ptsA.map((p, i) => (
        <g key={i}>
          <line x1={cx} y1={cy} x2={p.x2} y2={p.y2} stroke="rgba(148,163,184,0.16)" strokeWidth="1" />
          <text
            x={p.lx}
            y={p.ly}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="#cbd5e1"
            fontSize="10"
            fontWeight="700"
          >
            {p.label}
          </text>
        </g>
      ))}
      <polygon
        points={ptsB.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
        fill={colorB}
        fillOpacity="0.22"
        stroke={colorB}
        strokeWidth="2"
        strokeDasharray="4 2"
      />
      <polygon
        points={ptsA.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
        fill={colorA}
        fillOpacity="0.28"
        stroke={colorA}
        strokeWidth="2.2"
      />
    </svg>
  );
}

export function BioClockBars({ hist, accent }: { hist: number[]; accent: string }) {
  const safe = Array.isArray(hist) && hist.length === 24 ? hist : new Array(24).fill(0);
  const maxVal = Math.max(1, ...safe);
  return (
    <div className="w-full">
      <div className="flex items-end gap-[2.5px] h-12 pt-1">
        {safe.map((cnt, hr) => {
          const pct = cnt === 0 ? 10 : Math.max(20, Math.round((cnt / maxVal) * 100));
          const isNight = hr <= 4 || hr === 23;
          return (
            <div
              key={hr}
              className="flex-1 h-full flex items-end"
              title={`${String(hr).padStart(2, '0')}:00 时段发帖 ${cnt} 篇`}
            >
              <div
                className="w-full"
                style={{
                  height: `${pct}%`,
                  background: cnt === 0 ? 'rgba(148,163,184,0.18)' : isNight ? '#818cf8' : accent,
                }}
              />
            </div>
          );
        })}
      </div>
      <div className="flex justify-between text-[9.5px] font-mono text-slate-400 mt-1">
        <span>00h</span>
        <span>06h</span>
        <span>12h</span>
        <span>18h</span>
        <span>23h</span>
      </div>
    </div>
  );
}

export type FoilCraftCode =
  | 'cracked-ice'
  | 'diamond-grid'
  | 'cosmos'
  | 'laser-slash'
  | 'masterball-etch'
  | 'gold-etch'
  | 'aurora-wave'
  | 'genesis-crown'
  | 'bigbro-sovereign'
  | 'rainbow-prism'
  | 'guardian-aegis';

export const FOIL_CRAFTS: { code: FoilCraftCode; label: string; en: string }[] = [
  { code: 'cracked-ice', label: '斜碎冰闪', en: 'CRACKED ICE' },
  { code: 'diamond-grid', label: '菱格碎钻', en: 'PRIZM DIAMOND' },
  { code: 'cosmos', label: '星云漩涡', en: 'COSMOS HOLO' },
  { code: 'laser-slash', label: '激光斜纹', en: 'LASER ETCH' },
  { code: 'masterball-etch', label: '大师球暗纹', en: 'MASTER BALL' },
  { code: 'gold-etch', label: '浮雕金纹', en: 'RELIEF ETCH' },
  { code: 'aurora-wave', label: '极光波纹', en: 'AURORA WAVE' },
];

export const SOVEREIGN_FOIL_CRAFTS: Record<SpecialRoleCode, { code: FoilCraftCode; label: string; en: string; orbitIcon: string; ribbonBg: string; ribbonText: string }> = {
  founder: {
    code: 'genesis-crown',
    label: '👑 创世黑金圣光',
    en: 'GENESIS CROWN',
    orbitIcon: '👑',
    ribbonBg: 'linear-gradient(90deg, #451a03 0%, #f59e0b 35%, #fef08a 50%, #dc2626 70%, #451a03 100%)',
    ribbonText: '#090d16',
  },
  bigbro: {
    code: 'bigbro-sovereign',
    label: '🔱 紫金星穹神冕',
    en: 'BIGBRO SOVEREIGN',
    orbitIcon: '🔱',
    ribbonBg: 'linear-gradient(90deg, #3b0764 0%, #c026d3 30%, #fef08a 52%, #f59e0b 75%, #3b0764 100%)',
    ribbonText: '#090d16',
  },
  official: {
    code: 'rainbow-prism',
    label: '🌈 彩虹极光棱镜',
    en: 'RAINBOW PRISM',
    orbitIcon: '🌈',
    ribbonBg: 'linear-gradient(90deg, #ff5f6d 0%, #ffc371 22%, #4ade80 48%, #38bdf8 74%, #c084fc 100%)',
    ribbonText: '#090d16',
  },
  moderator: {
    code: 'guardian-aegis',
    label: '🛡️ 紫晶圣盾雷闪',
    en: 'GUARDIAN AEGIS',
    orbitIcon: '🛡️',
    ribbonBg: 'linear-gradient(90deg, #2e1065 0%, #9333ea 35%, #fde047 55%, #7c3aed 80%, #2e1065 100%)',
    ribbonText: '#ffffff',
  },
};

export function getDefaultFoilCraft(card: GodProfile): FoilCraftCode {
  const role = card.special_role as SpecialRoleCode | undefined;
  if (role && SOVEREIGN_FOIL_CRAFTS[role]) {
    return SOVEREIGN_FOIL_CRAFTS[role].code;
  }
  let h = 0;
  const s = `${card.author_id || ''}:${card.username || ''}`;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997;
  return FOIL_CRAFTS[h % FOIL_CRAFTS.length].code;
}

export function getFoilCraftLabel(code: FoilCraftCode): string {
  const vip = Object.values(SOVEREIGN_FOIL_CRAFTS).find((v) => v.code === code);
  if (vip) return vip.label;
  return FOIL_CRAFTS.find((f) => f.code === code)?.label || '斜碎冰闪';
}

export interface TcgCard3DProps {
  card: GodProfile;
  flipped?: boolean;
  onFlip?: () => void;
  onUploadAvatar?: (dataUrl: string) => void;
  onUploadAvatarUrl?: (url: string) => void;
  onOpenAvatarHelper?: () => void;
  onClickCard?: () => void;
  compact?: boolean;
  isRevealing?: boolean;
  isMaintaining?: boolean;
  autoOrbit?: boolean;
  foilCraft?: FoilCraftCode;
  artVariant?: number;
  preferPixelArt?: boolean;
}

export default function TcgCard3D({
  card,
  flipped = false,
  onFlip,
  onUploadAvatar,
  onUploadAvatarUrl,
  onOpenAvatarHelper,
  onClickCard,
  compact = false,
  isRevealing = false,
  isMaintaining = false,
  autoOrbit = false,
  foilCraft,
  artVariant = 0,
  preferPixelArt = false,
}: TcgCard3DProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [hovering, setHovering] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [dragOver, setDragOver] = useState(false);

  const tier: RarityCode = (['UR', 'SSR', 'SR', 'R', 'N'].includes(card.tier) ? card.tier : 'R') as RarityCode;
  const rStyle = RARITY_COLORS[tier];
  const elem1 = ELEMENT_COLORS[card.primary_type] || ELEMENT_COLORS['工程系'];
  const elem2 = (card.secondary_type && ELEMENT_COLORS[card.secondary_type]) || elem1;
  const domCode: MarketDomainCode = (
    card.market_domain && Object.prototype.hasOwnProperty.call(MARKET_DOMAIN_COLORS, card.market_domain)
      ? card.market_domain
      : 'B圈'
  ) as MarketDomainCode;
  const domStyle = MARKET_DOMAIN_COLORS[domCode];
  const stars = '★'.repeat(
    card.tier_meta?.stars || (tier === 'UR' ? 5 : tier === 'SSR' ? 4 : tier === 'SR' ? 3 : tier === 'R' ? 2 : 1)
  );
  const hp = card.rarity_detail?.hp || 180;
  const stats = card.sample_stats || { total_votes: 0, total_hulus: 0, essence_count: 0 };
  const totalSilver = card.rarity_detail?.hulus ?? (stats.total_hulus || 0);
  const goldCnt = card.rarity_detail?.gold_hulus ?? Math.floor(totalSilver / 100);
  const silverRem = card.rarity_detail?.silver_hulus ?? (totalSilver % 100);
  const isCalibrated = Boolean(card.rarity_detail?.is_calibrated);
  const huluSourceLabel = isCalibrated ? '主页核验' : '可见帖统计';
  const specialRole = (card.special_role && SOVEREIGN_FOIL_CRAFTS[card.special_role as SpecialRoleCode]
    ? (card.special_role as SpecialRoleCode)
    : null);
  const sovereignMeta = specialRole ? SOVEREIGN_FOIL_CRAFTS[specialRole] : null;
  const roleInfo = card.special_role_meta || null;
  const displayStars = specialRole ? '★★★★★' : stars;
  const topLeftBadge =
    specialRole === 'founder'
      ? `👑 ${tier}`
      : specialRole === 'bigbro'
        ? `🔱 ${tier}`
        : specialRole === 'official'
          ? `🌈 ${tier}`
          : specialRole === 'moderator'
            ? `🛡️ ${tier}`
            : tier;
  const activeCraft: FoilCraftCode = foilCraft || getDefaultFoilCraft(card);
  const craftLabel = getFoilCraftLabel(activeCraft);

  const applyOpticalVars = (x: number, y: number, rx: number, ry: number, active: boolean) => {
    const el = wrapRef.current;
    if (!el) return;
    el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    el.style.setProperty('--bg-x', `${(100 - x * 100).toFixed(1)}%`);
    el.style.setProperty('--bg-y', `${(100 - y * 100).toFixed(1)}%`);
    el.style.setProperty('--sp-x', `${(x * 46).toFixed(1)}%`);
    el.style.setProperty('--sp-y', `${(y * 46).toFixed(1)}%`);
    el.style.setProperty('--sp2-x', `${(100 - x * 52).toFixed(1)}%`);
    el.style.setProperty('--sp2-y', `${(100 - y * 52).toFixed(1)}%`);
    el.style.setProperty('--holo-angle', `${Math.round((x - 0.5) * 260 + (y - 0.5) * 140)}deg`);
    el.style.setProperty('--shadow-x', `${(-ry * 1.05).toFixed(1)}px`);
    el.style.setProperty('--shadow-y', `${(20 + rx * 0.85).toFixed(1)}px`);
    el.style.setProperty(
      '--foil-opacity',
      active
        ? tier === 'UR'
          ? '0.86'
          : tier === 'SSR'
            ? '0.76'
            : tier === 'SR'
              ? '0.68'
              : '0.52'
        : tier === 'UR'
          ? '0.58'
          : '0.46'
    );
    el.style.setProperty('--glare-opacity', active ? '0.84' : '0.48');
    el.style.setProperty(
      '--craft-opacity',
      active
        ? tier === 'UR'
          ? '0.88'
          : tier === 'SSR'
            ? '0.82'
            : tier === 'SR'
              ? '0.76'
              : '0.64'
        : tier === 'UR' || tier === 'SSR'
          ? '0.58'
          : '0.45'
    );
  };

  // Optional 3D Figure-8 Auto-Orbit Showcase mode
  useEffect(() => {
    if (!autoOrbit || hovering || compact) return;
    let rafId = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const elapsed = (now - t0) / 1000;
      const nx = 0.5 + 0.36 * Math.sin(elapsed * 1.15);
      const ny = 0.5 + 0.28 * Math.sin(elapsed * 2.3);
      const rx = (0.5 - ny) * 20;
      const ry = (nx - 0.5) * 26;
      setTilt({ rx, ry });
      applyOpticalVars(nx, ny, rx, ry, true);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      setTilt({ rx: 0, ry: 0 });
    };
  }, [autoOrbit, hovering, compact, tier]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = wrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
    const maxTilt = compact ? 14 : 20;
    const rx = (0.5 - y) * maxTilt * 1.45;
    const ry = (x - 0.5) * maxTilt * 1.65;
    setTilt({ rx, ry });
    applyOpticalVars(x, y, rx, ry, true);
  };

  const handlePointerLeave = () => {
    setHovering(false);
    if (!autoOrbit) {
      setTilt({ rx: 0, ry: 0 });
      applyOpticalVars(0.5, 0.28, 0, 0, false);
    }
  };

  const handleAvatarFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || !onUploadAvatar) return;
    const f = files[0];
    if (!f.type.startsWith('image/')) return;
    try {
      const dataUrl = await resizeImageFileToDataUrl(f);
      onUploadAvatar(dataUrl);
    } catch {
      // ignore invalid image
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (!onUploadAvatar && !onUploadAvatarUrl) return;
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleAvatarFiles(e.dataTransfer.files);
      return;
    }
    if (onUploadAvatarUrl) {
      const htmlStr = e.dataTransfer.getData('text/html') || '';
      const srcMatch = htmlStr.match(/<img[^>]+src=["'](https:\/\/[^"']+)["']/i);
      const uriList = (e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain') || '').trim();
      const candidate = srcMatch?.[1] || (uriList.startsWith('https://') ? uriList.split('\n')[0].trim() : '');
      if (candidate) {
        onUploadAvatarUrl(candidate);
      }
    }
  };

  const baseFlipY = flipped ? 180 : 0;
  const transformStyle = `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${(baseFlipY + tilt.ry).toFixed(2)}deg) scale3d(${
    hovering ? 1.035 : 1
  }, ${hovering ? 1.035 : 1}, 1)`;

  return (
    <div
      className={`tcg-scene ${isRevealing ? 'card-emerge-anim' : ''} ${
        !compact && specialRole
          ? `tcg-aura-role-${specialRole}`
          : !compact && (tier === 'UR' || tier === 'SSR' || tier === 'SR')
            ? `tcg-aura-${tier}`
            : ''
      }`}
    >
      {/* Floating Sovereign Emblems OR 4-point pixel diamond sparkles around VIP / UR / SSR full cards */}
      {!compact && (specialRole || tier === 'UR' || tier === 'SSR') && (
        <>
          <span
            className="card-orbit-glint text-amber-300 text-sm"
            style={{ top: '2%', left: '4%', animationDelay: '0s' }}
          >
            {sovereignMeta ? sovereignMeta.orbitIcon : '✦'}
          </span>
          <span
            className="card-orbit-glint text-sky-300 text-xs"
            style={{ top: '12%', right: '4%', animationDelay: '0.6s' }}
          >
            ✦
          </span>
          <span
            className="card-orbit-glint text-pink-300 text-xs"
            style={{ bottom: '12%', left: '4%', animationDelay: '1.2s' }}
          >
            ✦
          </span>
          <span
            className="card-orbit-glint text-yellow-200 text-sm"
            style={{ bottom: '4%', right: '5%', animationDelay: '1.8s' }}
          >
            {sovereignMeta ? sovereignMeta.orbitIcon : '✦'}
          </span>
        </>
      )}

      <div
        ref={wrapRef}
        onPointerEnter={() => setHovering(true)}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onClick={() => {
          if (onClickCard) onClickCard();
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onFlip?.();
        }}
        onDragOver={(e) => {
          if (!onUploadAvatar && !onUploadAvatarUrl) return;
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        style={{ transform: transformStyle }}
        className={`tcg-card-wrap ${compact ? 'tcg-compact' : ''} ${!hovering && !autoOrbit ? 'tcg-flip-transition' : ''}`}
      >
        {/* ==================== FRONT FACE ==================== */}
        <div
          className={`tcg-face ${specialRole ? `tcg-role-${specialRole}` : `tcg-rarity-${tier}`} ${
            !hovering && !autoOrbit ? 'tcg-idle-sweep' : ''
          }`}
        >
          <div className="tcg-inner-frame">
            {/* Sovereign Exclusive Top Ribbon (Founder / BigBro / Official Staff / Forum Moderator) */}
            {specialRole && sovereignMeta && (
              <div
                className={`${compact ? 'px-1.5 py-0.5 text-[8px]' : 'px-3 py-1 text-[10px]'} font-black tracking-wider flex items-center justify-between gap-1 border-b border-black/40 shadow`}
                style={{ background: sovereignMeta.ribbonBg, color: sovereignMeta.ribbonText }}
                title={roleInfo?.emotion_blessing || roleInfo?.label}
              >
                <span className="truncate">
                  {compact
                    ? roleInfo?.short_label || sovereignMeta.orbitIcon
                    : roleInfo?.code === 'moderator'
                      ? `${roleInfo.short_label} · ${roleInfo.cohort || '镇坛护法'}`
                      : roleInfo?.label || sovereignMeta.label}
                </span>
                {!compact && (
                  <span className="text-[8.5px] font-mono opacity-90 shrink-0 uppercase">
                    {roleInfo?.banner || 'VIP'}
                  </span>
                )}
              </div>
            )}

            {/* Top Header Strip */}
            <div className={`${compact ? 'px-1.5 pt-1.5 pb-1' : 'px-3 pt-2.5 pb-1.5'} flex items-center justify-between gap-1`}>
              <div className="flex items-center gap-1 min-w-0">
                <span
                  className={`${compact ? 'text-[8.5px] px-1 py-0.5' : 'text-[11px] px-2 py-0.5'} font-black rounded-[3px] tracking-wide shrink-0 border border-black/30 shadow-sm`}
                  style={{
                    background: sovereignMeta ? sovereignMeta.ribbonBg : rStyle.badgeBg,
                    color: sovereignMeta ? sovereignMeta.ribbonText : rStyle.text,
                  }}
                >
                  {topLeftBadge}
                </span>
                <span className={`${compact ? 'text-[11px]' : 'text-[15px]'} font-black text-white truncate tracking-tight`}>
                  {card.username}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {!compact && <span className="text-[10px] font-bold text-amber-300/80">HP</span>}
                <span className={`${compact ? 'text-[10px]' : 'text-[15px]'} font-black font-mono text-amber-300 leading-none`}>
                  {hp}
                </span>
                <span
                  className={`${compact ? 'w-3 h-3' : 'w-4 h-4'} rounded-full border border-white/55 shadow-inner ml-0.5`}
                  style={{ background: `radial-gradient(circle at 35% 35%, #fff, ${elem1.main} 45%, ${elem1.deep})` }}
                  title={card.primary_type}
                />
              </div>
            </div>

            {/* Center Artwork Frame (Real Forum Avatar OR 16-bit Pixel Quant-Pokémon Creature) */}
            <div
              className={`${compact ? 'mx-2' : 'mx-3'} relative flex-1 min-h-0 rounded-[4px] overflow-hidden border-2 group`}
              style={{
                borderColor: dragOver ? '#38bdf8' : `${elem1.main}aa`,
                boxShadow: `inset 0 0 24px rgba(0,0,0,0.65), 0 0 14px ${elem1.main}36`,
              }}
            >
              {card.avatar_data_url && !preferPixelArt ? (
                <img
                  src={card.avatar_data_url}
                  alt={card.username}
                  className="w-full h-full object-cover select-none pointer-events-none"
                />
              ) : (
                <PixelCreatureArt
                  card={card}
                  c1={elem1.main}
                  c2={elem2.main}
                  compact={compact}
                  variantOffset={artVariant}
                />
              )}

              {/* Top-Left Market Domain (A股/B圈/科学家/多修) + Element Pills */}
              <div className="absolute top-1.5 left-1.5 z-10 flex items-center gap-1 flex-wrap max-w-[78%]">
                <span
                  className={`${compact ? 'text-[8px] px-1 py-0.5' : 'text-[10px] px-1.5 py-0.5'} font-black border text-white shadow`}
                  style={{ background: domStyle.bg, borderColor: domStyle.color }}
                  title={`修炼流派：${domCode}`}
                >
                  {domCode}
                </span>
                <span
                  className={`${compact ? 'text-[8px] px-1.5 py-0.5' : 'text-[10px] px-2 py-0.5'} font-bold backdrop-blur-md border text-white`}
                  style={{ background: `${elem1.deep}d4`, borderColor: `${elem1.main}99` }}
                >
                  {card.primary_type}
                </span>
                {!compact && card.secondary_type && (
                  <span
                    className="text-[10px] px-2 py-0.5 font-bold backdrop-blur-md border text-white"
                    style={{ background: `${elem2.deep}d4`, borderColor: `${elem2.main}99` }}
                  >
                    {card.secondary_type}
                  </span>
                )}
              </div>

              {/* Top-Right Captured Pokéball Stamp */}
              {card.is_captured && (
                <div
                  className={`absolute top-1.5 right-1.5 z-20 inline-flex items-center gap-1 ${
                    compact ? 'p-1' : 'px-1.5 py-0.5'
                  } bg-black/78 border border-emerald-400/75 shadow-lg`}
                  title={`已使用${card.pokeball_meta?.label || '精灵球'}捕获（关注中）`}
                >
                  <PixelPokeballIcon type={card.pokeball_type || 'poke'} size={compact ? 14 : 16} />
                  {!compact && (
                    <span className="text-[9.5px] font-black text-emerald-300 tracking-wide">已捕获</span>
                  )}
                </div>
              )}

              {/* Avatar Upload / Paste Helper Trigger */}
              {!compact && (onUploadAvatar || onOpenAvatarHelper) && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      handleAvatarFiles(e.target.files);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onOpenAvatarHelper) {
                        onOpenAvatarHelper();
                      } else {
                        fileInputRef.current?.click();
                      }
                    }}
                    className="absolute bottom-1.5 right-1.5 z-20 inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-black/80 text-white border border-white/30 opacity-85 group-hover:opacity-100 hover:bg-sky-400 hover:text-slate-950 transition cursor-pointer"
                    title="点击贴真实论坛头像（支持打开主页复制头像后 Cmd+V 秒贴、拖图或传文件）"
                  >
                    <Camera className="w-3 h-3" />
                    <span>{card.avatar_data_url ? '换头像' : '贴真头像'}</span>
                  </button>
                </>
              )}
            </div>

            {/* Epithet Title Plate (never fights for space with numbers!) */}
            <div
              className={`${compact ? 'mx-2 mt-1 px-1.5 py-0.5 text-[8.5px]' : 'mx-3 mt-1.5 px-2.5 py-0.5 text-[10.5px]'} font-bold text-center truncate border border-b-0`}
              style={{
                background: 'linear-gradient(90deg, rgba(15,23,42,0.95), rgba(30,41,59,0.98), rgba(15,23,42,0.95))',
                borderColor: 'rgba(148,163,184,0.32)',
                color: '#e2e8f0',
              }}
            >
              {compact ? card.title_epithet : `${card.dex_no} · 「${card.title_epithet}」`}
            </div>

            {/* Dedicated Pixel Icon Stat Strip (Seeds + Gold/Silver Hulus — 100% Untruncated!) */}
            <div
              className={`${compact ? 'mx-2 mb-1 px-1.5 py-0.5 text-[9px] gap-1.5' : 'mx-3 mb-1.5 px-2.5 py-1 text-[11px] gap-2'} border flex items-center justify-center flex-wrap font-mono font-black`}
              style={{
                background: 'rgba(6, 10, 20, 0.92)',
                borderColor: specialRole ? `${roleInfo?.color || '#fbbf24'}88` : 'rgba(148,163,184,0.32)',
              }}
            >
              <span
                className="inline-flex items-center gap-1 text-emerald-300 shrink-0 whitespace-nowrap"
                title={`可见帖累计葫芦籽：${stats.total_votes} 颗`}
              >
                <PixelSeedIcon size={compact ? 11 : 13} />
                <span>{stats.total_votes}</span>
              </span>

              <span className="text-slate-600 select-none">|</span>

              {goldCnt > 0 && (
                <span
                  className="inline-flex items-center gap-0.5 text-amber-300 shrink-0 whitespace-nowrap"
                  title={`${huluSourceLabel}金葫芦：${goldCnt} 个（1金=100银）`}
                >
                  <PixelHuluIcon kind="gold" size={compact ? 11 : 13} />
                  <span>{goldCnt}金</span>
                </span>
              )}

              {(silverRem > 0 || goldCnt === 0) && (
                <span
                  className="inline-flex items-center gap-0.5 text-slate-100 shrink-0 whitespace-nowrap"
                  title={`${huluSourceLabel}折合 ${totalSilver} 银葫芦`}
                >
                  <PixelHuluIcon kind="silver" size={compact ? 11 : 13} />
                  <span>{goldCnt > 0 ? `${silverRem}银` : `${totalSilver}银`}</span>
                </span>
              )}

              {!compact && goldCnt > 0 && (
                <span className="text-[9.5px] font-normal text-sky-300/90 shrink-0 whitespace-nowrap">
                  ({isCalibrated ? '✓核验' : `共${totalSilver}银`})
                </span>
              )}
            </div>

            {/* Lower Flagship Moves (shows EX Sovereign Ultimate Move + top real move!) */}
            {!compact ? (
              <div className="px-3 pb-1.5 space-y-1.5">
                {(card.signature_moves || []).slice(0, 2).map((mv) => {
                  const mc = (ELEMENT_COLORS[mv.element] || elem1).main;
                  const isEx = Boolean(mv.is_sovereign_move);
                  return (
                    <div
                      key={mv.is_sovereign_move ? 'sovereign-ex' : mv.thread_id || mv.slot}
                      className={`pt-1.5 border-t ${isEx ? 'border-amber-400/50' : 'border-white/10'}`}
                    >
                      <div className="flex items-center gap-1.5">
                        {isEx ? (
                          <span className="text-[9px] font-black px-1 py-0.2 bg-amber-400 text-slate-950 shrink-0">
                            EX
                          </span>
                        ) : (
                          <span
                            className="w-2.5 h-2.5 shrink-0 border border-white/45"
                            style={{ background: mc }}
                          />
                        )}
                        <span
                          className={`text-[12px] font-extrabold truncate flex-1 ${
                            isEx ? 'text-amber-200' : 'text-white'
                          }`}
                        >
                          {mv.move_name}
                        </span>
                        <span className="text-[11px] font-black font-mono text-amber-300 shrink-0">
                          {isEx ? '奥义' : `${mv.votes}籽`}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-300/85 line-clamp-1 mt-0.5 leading-snug">
                        {mv.effect}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : null}

            {/* Foil Card Footer */}
            <div
              className={`${compact ? 'px-2 py-1 text-[8.5px]' : 'px-3 py-1.5 text-[10px]'} mt-auto flex items-center justify-between border-t border-white/10 bg-black/40`}
            >
              <span className="text-amber-300 tracking-widest font-bold">{displayStars}</span>
              <span className="text-slate-300 font-mono truncate">
                {compact ? craftLabel : `${craftLabel} · 彩虹小图鉴`}
              </span>
            </div>
          </div>

          {/* Multi-Layer Physical Foil + Exclusive Sovereign Divine Rays + Born-Fixed TCG Craft + Sparkles + Glare */}
          {specialRole && <div className={`tcg-sovereign-rays tcg-sovereign-rays-${specialRole}`} />}
          <div className={`tcg-foil-layer tcg-foil-${specialRole ? 'UR' : tier}`} />
          <div className={`tcg-craft-layer tcg-craft-${activeCraft}`} />
          {(specialRole || tier === 'UR' || tier === 'SSR' || tier === 'SR') && <div className="tcg-sparkle-layer" />}
          {(tier === 'UR' || tier === 'SSR') && <div className="tcg-sparkle-layer-2" />}
          <div className="tcg-glare-layer" />
          {isMaintaining && <div className="card-maintain-polish" />}
        </div>

        {/* ==================== BACK FACE (180° FLIPPED) ==================== */}
        <div className={`tcg-face tcg-face-back tcg-rarity-${tier}`}>
          <div
            className="tcg-inner-frame p-3 justify-between relative"
            style={{
              background: 'radial-gradient(circle at 50% 45%, #1e293b 0%, #0b1224 65%, #060913 100%)',
            }}
          >
            <svg
              viewBox="0 0 200 200"
              className="absolute inset-0 m-auto w-44 h-44 opacity-[0.08] pointer-events-none"
              aria-hidden="true"
            >
              <circle cx="100" cy="100" r="88" fill="none" stroke="#fff" strokeWidth="14" />
              <line x1="12" y1="100" x2="188" y2="100" stroke="#fff" strokeWidth="14" />
              <circle cx="100" cy="100" r="24" fill="#060913" stroke="#fff" strokeWidth="12" />
            </svg>

            <div className="relative z-10 flex items-center justify-between border-b border-white/15 pb-2">
              <div>
                <div className="text-[10px] font-mono text-sky-400 font-bold">
                  {card.dex_no} · 背面档案
                </div>
                <div className="text-sm font-black text-white">
                  {card.username} · {tier} {rStyle.label}
                </div>
              </div>
              {onFlip && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onFlip();
                  }}
                  className="p-1.5 bg-white/10 hover:bg-white/20 text-white border border-white/15 cursor-pointer"
                  title="翻回正面"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="relative z-10 my-1">
              <RadarHexagon radar={card.radar} color={elem1.main} size={172} />
            </div>

            <div className="relative z-10 p-2.5 bg-black/50 border border-white/15 space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-slate-400">投籽 × 葫芦稀有度核算</span>
                <span className="font-mono font-black text-amber-300">
                  PWR {card.rarity_detail?.power_score || 0}
                </span>
              </div>
              <div className="text-[11px] font-mono text-sky-300 font-bold">
                {card.rarity_detail?.formula_text || `${stats.total_votes} 投籽 + ${stats.total_hulus} 葫芦×25`}
              </div>
              {card.signature_quote && (
                <p className="text-[10px] italic text-slate-300 line-clamp-2 pt-1 border-t border-white/10">
                  “{card.signature_quote}”
                </p>
              )}
            </div>
          </div>

          <div className={`tcg-foil-layer tcg-foil-${tier}`} />
          <div className={`tcg-craft-layer tcg-craft-${activeCraft}`} />
          {(tier === 'UR' || tier === 'SSR') && <div className="tcg-sparkle-layer" />}
          <div className="tcg-glare-layer" />
        </div>
      </div>
    </div>
  );
}
