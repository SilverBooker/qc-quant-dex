import React, { useEffect, useRef, useState } from 'react';
import { Check, ClipboardCopy, Copy, Download, Image as ImageIcon, Sparkles, X } from 'lucide-react';
import {
  ELEMENT_COLORS,
  MARKET_DOMAIN_COLORS,
  RARITY_COLORS,
  getDefaultFoilCraft,
  getFoilCraftLabel,
  type FoilCraftCode,
} from './TcgCard3D';
import { resolvePixelArtSpec } from './PixelCreatureArt';
import { playPixelClick, playShutterSnap } from '../sound';
import type { GodProfile, MarketDomainCode, RadarStats, RarityCode } from '../types';

export interface ShareModules {
  showHuluStats: boolean;
  showRadar: boolean;
  showMoves: boolean;
  showBioClock: boolean;
  showSocialGuide: boolean;
  showQuote: boolean;
}

interface SharePosterModalProps {
  card: GodProfile;
  foilCraft?: FoilCraftCode;
  artVariant?: number;
  onClose: () => void;
  onCopyMarkdown: () => void;
  onNotify: (text: string, kind?: 'ok' | 'err') => void;
}

const FONT_STACK = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const MONO_STACK = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

const RADAR_LABELS: { key: keyof RadarStats; label: string }[] = [
  { key: 'strategy', label: '策略' },
  { key: 'engineering', label: '工程' },
  { key: 'influence', label: '人气' },
  { key: 'stamina', label: '肝度' },
  { key: 'rigor', label: '严谨' },
  { key: 'charm', label: '口碑' },
];

function wrapChineseLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  // Keep ASCII words/numbers together while wrapping CJK characters naturally
  const tokens = clean.match(/[A-Za-z0-9_./+-]+|\s|./g) || [];
  const lines: string[] = [];
  let cur = '';
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const test = cur + tok;
    if (ctx.measureText(test).width > maxWidth && cur.trim().length > 0) {
      lines.push(cur.trimEnd());
      cur = tok.trimStart();
      if (lines.length >= maxLines) {
        lines[lines.length - 1] = lines[lines.length - 1].slice(0, -1) + '…';
        return lines;
      }
    } else {
      cur = test;
    }
  }
  if (cur.trim() && lines.length < maxLines) lines.push(cur.trim());
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawPixelSpriteOnCanvas(
  ctx: CanvasRenderingContext2D,
  card: GodProfile,
  x: number,
  y: number,
  w: number,
  h: number,
  c1: string,
  c2: string,
  artVariant = 0
) {
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 8);
  ctx.clip();

  const spec = resolvePixelArtSpec(card, c1, c2, artVariant);

  // Biome-specific pixel backdrop gradient
  const bgGrad = ctx.createLinearGradient(x, y, x, y + h);
  if (spec.biome === 'magma-forge') {
    bgGrad.addColorStop(0, '#1a070b');
    bgGrad.addColorStop(0.55, '#5b131e');
    bgGrad.addColorStop(1, '#260905');
  } else if (spec.biome === 'sky-island') {
    bgGrad.addColorStop(0, '#0c2748');
    bgGrad.addColorStop(0.55, '#0e5a6d');
    bgGrad.addColorStop(1, '#092b1a');
  } else if (spec.biome === 'oriental-peak') {
    bgGrad.addColorStop(0, '#1b0a1a');
    bgGrad.addColorStop(0.55, '#6b1931');
    bgGrad.addColorStop(1, '#1c080d');
  } else if (spec.biome === 'aurora-glacier') {
    bgGrad.addColorStop(0, '#051126');
    bgGrad.addColorStop(0.55, '#0e4257');
    bgGrad.addColorStop(1, '#071a2b');
  } else if (spec.biome === 'cosmic-nebula') {
    bgGrad.addColorStop(0, '#09061c');
    bgGrad.addColorStop(0.55, '#2b1358');
    bgGrad.addColorStop(1, '#081226');
  } else {
    bgGrad.addColorStop(0, '#070b1a');
    bgGrad.addColorStop(0.55, '#13203d');
    bgGrad.addColorStop(1, '#090d16');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(x, y, w, h);

  // Biome pixel accent details (stars + floor + aurora/lava/clouds)
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 12; i++) {
    ctx.globalAlpha = 0.65;
    const sx0 = x + ((spec.seed * (i + 3) * 19) % (w - 16)) + 8;
    const sy0 = y + ((spec.seed * (i + 5) * 13) % Math.floor(h * 0.45)) + 8;
    ctx.fillRect(sx0, sy0, i % 3 === 0 ? 3 : 2, i % 3 === 0 ? 3 : 2);
  }
  ctx.globalAlpha = 0.35;
  if (spec.biome === 'aurora-glacier') {
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(x, y + 18, w * 0.65, 8);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x + w * 0.25, y + 28, w * 0.75, 8);
  } else if (spec.biome === 'magma-forge') {
    ctx.fillStyle = '#f97316';
    ctx.fillRect(x, y + h - 28, w, 28);
  } else if (spec.biome === 'sky-island') {
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(x + 22, y + h - 30, w - 44, 10);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(x + 34, y + h - 20, w - 68, 12);
  } else {
    ctx.fillStyle = c1;
    ctx.fillRect(x, y + h - 34, w, 2);
    for (let i = 0; i < 11; i++) {
      const ch = 14 + ((i * 19 + spec.seed) % 34);
      ctx.fillStyle = i % 3 === 0 ? c2 : c1;
      ctx.fillRect(x + 8 + i * Math.floor(w / 11), y + h - 34 - ch, 8, ch);
    }
  }
  ctx.globalAlpha = 1;

  // Crisp 16x16 Pixel Quant-Pokémon Sprite from the expanded 16-creature catalog!
  const pixelSize = Math.floor((Math.min(w, h) * 0.62) / 16);
  const sprW = pixelSize * 16;
  const sx = Math.round(x + (w - sprW) / 2);
  const sy = Math.round(y + (h - sprW) / 2 - 4);

  ctx.imageSmoothingEnabled = false;
  spec.creature.matrix.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx++) {
      const ch = row[rx];
      if (ch === '.') continue;
      ctx.fillStyle = spec.palette[ch] || c1;
      ctx.fillRect(sx + rx * pixelSize, sy + ry * pixelSize, pixelSize, pixelSize);
    }
  });

  if (card.tier === 'UR') {
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(sx + sprW / 2 - 16, sy - 16, 32, 8);
    ctx.fillRect(sx + sprW / 2 - 16, sy - 22, 6, 8);
    ctx.fillRect(sx + sprW / 2 - 3, sy - 25, 6, 11);
    ctx.fillRect(sx + sprW / 2 + 10, sy - 22, 6, 8);
  } else if (card.tier === 'SSR') {
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(sx + sprW / 2 - 22, sy - 14, 44, 4);
  }

  // Subtle Cracked-Ice diagonal prism shard glints on poster art!
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.15, y);
  ctx.lineTo(x + w * 0.42, y);
  ctx.lineTo(x + w * 0.1, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + w * 0.72, y);
  ctx.lineTo(x + w * 0.84, y);
  ctx.lineTo(x + w * 0.5, y + h);
  ctx.lineTo(x + w * 0.42, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawMiniHuluIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, kind: 'gold' | 'silver') {
  const main = kind === 'gold' ? '#f59e0b' : '#cbd5e1';
  const hi = kind === 'gold' ? '#fef08a' : '#ffffff';
  const rib = kind === 'gold' ? '#ef4444' : '#38bdf8';
  ctx.fillStyle = main;
  ctx.beginPath();
  ctx.arc(cx, cy - 4, 4.5, 0, Math.PI * 2);
  ctx.arc(cx, cy + 4, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rib;
  ctx.fillRect(cx - 4.5, cy - 1, 9, 2.4);
  ctx.fillStyle = hi;
  ctx.fillRect(cx - 2.5, cy + 2, 2.5, 2.5);
}

function drawMiniSeedIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 1, 5.2, 6.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#bbf7d0';
  ctx.fillRect(cx - 2, cy - 2, 2.5, 3);
  ctx.fillStyle = '#4ade80';
  ctx.fillRect(cx + 1, cy - 8, 5, 3);
}

export default function SharePosterModal({
  card,
  foilCraft,
  artVariant = 0,
  onClose,
  onCopyMarkdown,
  onNotify,
}: SharePosterModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [modules, setModules] = useState<ShareModules>({
    showHuluStats: true,
    showRadar: true,
    showMoves: true,
    showBioClock: false,
    showSocialGuide: false,
    showQuote: true,
  });
  const [copiedOk, setCopiedOk] = useState<boolean>(false);
  const [rendering, setRendering] = useState<boolean>(false);

  const applyPreset = (mode: 'compact' | 'full') => {
    playPixelClick();
    if (mode === 'compact') {
      setModules({
        showHuluStats: true,
        showRadar: true,
        showMoves: false,
        showBioClock: false,
        showSocialGuide: false,
        showQuote: true,
      });
    } else {
      setModules({
        showHuluStats: true,
        showRadar: true,
        showMoves: true,
        showBioClock: true,
        showSocialGuide: true,
        showQuote: true,
      });
    }
  };

  useEffect(() => {
    let cancelled = false;
    const renderPoster = async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      setRendering(true);

      // Load real user avatar image if present
      let avatarImg: HTMLImageElement | null = null;
      if (card.avatar_data_url) {
        avatarImg = await new Promise<HTMLImageElement | null>((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = card.avatar_data_url!;
        });
      }
      if (cancelled) return;

      const W = 620;
      const pad = 28;
      const innerW = W - pad * 2;
      const tier = (['UR', 'SSR', 'SR', 'R', 'N'].includes(card.tier) ? card.tier : 'R') as RarityCode;
      const rInfo = RARITY_COLORS[tier];
      const elem1 = ELEMENT_COLORS[card.primary_type] || ELEMENT_COLORS['工程系'];
      const elem2 = (card.secondary_type && ELEMENT_COLORS[card.secondary_type]) || elem1;
      const domCode = (card.market_domain && Object.prototype.hasOwnProperty.call(MARKET_DOMAIN_COLORS, card.market_domain)
        ? card.market_domain
        : 'B圈') as MarketDomainCode;
      const domStyle = MARKET_DOMAIN_COLORS[domCode];
      const stats = card.sample_stats || { total_votes: 0, total_hulus: 0, essence_count: 0 };
      const totalSilver = stats.total_hulus || 0;
      const goldCnt = card.rarity_detail?.gold_hulus ?? Math.floor(totalSilver / 100);
      const silverRem = card.rarity_detail?.silver_hulus ?? (totalSilver % 100);

      // Measure dynamic height accurately before painting
      const measureCtx = canvas.getContext('2d')!;
      measureCtx.font = `13px ${FONT_STACK}`;
      const guideText = (card.social_guide?.overview || card.one_liner || '').replace(/\n+/g, ' ');
      const guideLines = modules.showSocialGuide ? wrapChineseLines(measureCtx, guideText, innerW - 28, 6) : [];
      const iceTip = modules.showSocialGuide && card.social_guide?.icebreakers?.[0]
        ? wrapChineseLines(measureCtx, `破冰建议：${card.social_guide.icebreakers[0]}`, innerW - 28, 2)
        : [];
      const quoteLines = modules.showQuote && card.signature_quote
        ? wrapChineseLines(measureCtx, `“${card.signature_quote}”`, innerW - 36, 3)
        : [];

      let H = 26; // top margin
      const roleMeta = card.special_role_meta || null;
      if (roleMeta) H += 42; // Sovereign VIP emotional-value banner!
      H += 52; // brand header
      H += 198; // hero identity + avatar/sprite card
      if (modules.showHuluStats) H += 108;
      if (modules.showRadar) H += 224;
      if (modules.showMoves && (card.signature_moves || []).length > 0) {
        H += 44 + Math.min(3, card.signature_moves.length) * 58;
      }
      if (modules.showBioClock) H += 112;
      if (modules.showSocialGuide && guideLines.length > 0) {
        H += 56 + guideLines.length * 20 + (iceTip.length > 0 ? 14 + iceTip.length * 19 : 0);
      }
      if (modules.showQuote && quoteLines.length > 0) {
        H += 34 + quoteLines.length * 20;
      }
      H += 74; // bottom slogan footer + margin

      const dpr = 2;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      const ctx = canvas.getContext('2d')!;
      ctx.scale(dpr, dpr);

      // 1. Outer Metallic Sovereign VIP OR Rarity Gradient Foil Border
      const borderGrad = ctx.createLinearGradient(0, 0, W, H);
      if (roleMeta?.code === 'founder') {
        borderGrad.addColorStop(0, '#fef08a');
        borderGrad.addColorStop(0.35, '#f59e0b');
        borderGrad.addColorStop(0.68, '#dc2626');
        borderGrad.addColorStop(1, '#fbbf24');
      } else if (roleMeta?.code === 'bigbro') {
        borderGrad.addColorStop(0, '#f0abfc');
        borderGrad.addColorStop(0.4, '#fbbf24');
        borderGrad.addColorStop(0.75, '#c026d3');
        borderGrad.addColorStop(1, '#fef08a');
      } else if (roleMeta?.code === 'official') {
        borderGrad.addColorStop(0, '#ff5f6d');
        borderGrad.addColorStop(0.28, '#fef08a');
        borderGrad.addColorStop(0.55, '#4ade80');
        borderGrad.addColorStop(0.78, '#38bdf8');
        borderGrad.addColorStop(1, '#c084fc');
      } else if (roleMeta?.code === 'moderator') {
        borderGrad.addColorStop(0, '#c084fc');
        borderGrad.addColorStop(0.5, '#fde047');
        borderGrad.addColorStop(1, '#7c3aed');
      } else if (tier === 'UR') {
        borderGrad.addColorStop(0, '#ff5f6d');
        borderGrad.addColorStop(0.25, '#ffc371');
        borderGrad.addColorStop(0.5, '#47e495');
        borderGrad.addColorStop(0.75, '#38bdf8');
        borderGrad.addColorStop(1, '#c084fc');
      } else if (tier === 'SSR') {
        borderGrad.addColorStop(0, '#fef08a');
        borderGrad.addColorStop(0.45, '#f59e0b');
        borderGrad.addColorStop(1, '#b45309');
      } else if (tier === 'SR') {
        borderGrad.addColorStop(0, '#e879f9');
        borderGrad.addColorStop(0.5, '#818cf8');
        borderGrad.addColorStop(1, '#38bdf8');
      } else {
        borderGrad.addColorStop(0, '#e2e8f0');
        borderGrad.addColorStop(0.5, '#38bdf8');
        borderGrad.addColorStop(1, '#64748b');
      }
      ctx.fillStyle = borderGrad;
      ctx.fillRect(0, 0, W, H);

      // Inner Dark Obsidian Pixel Surface
      drawRoundedRect(ctx, 10, 10, W - 20, H - 20, 14);
      const bgGrad = ctx.createLinearGradient(0, 10, 0, H - 10);
      bgGrad.addColorStop(0, '#0f172a');
      bgGrad.addColorStop(0.55, '#090f1e');
      bgGrad.addColorStop(1, '#060a14');
      ctx.fillStyle = bgGrad;
      ctx.fill();

      // Subtle Pixel Grid Pattern
      ctx.strokeStyle = 'rgba(148,163,184,0.05)';
      ctx.lineWidth = 1;
      for (let gx = 16; gx < W - 16; gx += 20) {
        ctx.beginPath();
        ctx.moveTo(gx, 14);
        ctx.lineTo(gx, H - 14);
        ctx.stroke();
      }

      let y = 28;

      // Optional Sovereign Exclusive VIP Crown/Shield Banner at Top of Poster!
      if (roleMeta) {
        drawRoundedRect(ctx, pad, y, innerW, 30, 6);
        ctx.fillStyle = borderGrad;
        ctx.fill();
        ctx.fillStyle = '#090d16';
        ctx.font = `900 13px ${FONT_STACK}`;
        ctx.fillText(
          `${roleMeta.short_label} · ${roleMeta.cohort || roleMeta.label}   ｜   专享特效：${roleMeta.exclusive_foil_label}`,
          pad + 14,
          y + 20
        );
        y += 42;
      }

      // 2. Top Brand Bar (彩虹小图鉴 + Dex No + Foil Craft + Tier Badge)
      const activeCraft = foilCraft || getDefaultFoilCraft(card);
      ctx.fillStyle = '#38bdf8';
      ctx.font = `900 13px ${MONO_STACK}`;
      ctx.fillText(`RAINBOW QUANT DEX · ${card.dex_no} · ${getFoilCraftLabel(activeCraft)}`, pad, y + 16);

      // Rarity Pill on right
      const tierLabel = `${tier} · ${rInfo.label}`;
      ctx.font = `900 13px ${FONT_STACK}`;
      const tw = ctx.measureText(tierLabel).width + 22;
      drawRoundedRect(ctx, W - pad - tw, y, tw, 26, 4);
      ctx.fillStyle = borderGrad;
      ctx.fill();
      ctx.fillStyle = '#090d16';
      ctx.fillText(tierLabel, W - pad - tw + 11, y + 18);

      // Decorative divider
      y += 38;
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(pad, y, innerW, 2);
      y += 14;

      // 3. Hero Card Stage (Left: Avatar/Pixel Sprite | Right: Name, Epithet, Domain, Element, One-liner)
      const artSize = 172;
      if (avatarImg) {
        ctx.save();
        drawRoundedRect(ctx, pad, y, artSize, artSize, 8);
        ctx.clip();
        const side = Math.min(avatarImg.width, avatarImg.height);
        ctx.drawImage(
          avatarImg,
          (avatarImg.width - side) / 2,
          (avatarImg.height - side) / 2,
          side,
          side,
          pad,
          y,
          artSize,
          artSize
        );
        ctx.restore();
      } else {
        drawPixelSpriteOnCanvas(ctx, card, pad, y, artSize, artSize, elem1.main, elem2.main, artVariant);
      }
      ctx.strokeStyle = elem1.main;
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, pad, y, artSize, artSize, 8);
      ctx.stroke();

      // Right Hero Identity Details
      const rx = pad + artSize + 18;
      const rw = innerW - artSize - 18;

      // Badges Row: Market Domain + Element + Captured
      let bx = rx;
      const badges = [
        { text: domCode, bg: domStyle.bg, border: domStyle.color, fg: '#ffffff' },
        { text: card.primary_type, bg: elem1.deep, border: elem1.main, fg: '#ffffff' },
      ];
      if (card.secondary_type) {
        badges.push({ text: card.secondary_type, bg: elem2.deep, border: elem2.main, fg: '#ffffff' });
      }
      if (card.is_captured) {
        badges.push({ text: '已捕获', bg: '#064e3b', border: '#34d399', fg: '#6ee7b7' });
      }
      ctx.font = `800 11.5px ${FONT_STACK}`;
      badges.forEach((b) => {
        const bw = ctx.measureText(b.text).width + 14;
        if (bx + bw <= W - pad) {
          drawRoundedRect(ctx, bx, y + 2, bw, 22, 3);
          ctx.fillStyle = b.bg;
          ctx.fill();
          ctx.strokeStyle = b.border;
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = b.fg;
          ctx.fillText(b.text, bx + 7, y + 17);
          bx += bw + 6;
        }
      });

      // Username + HP
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 26px ${FONT_STACK}`;
      ctx.fillText(card.username.slice(0, 12), rx, y + 58);

      const hpStr = `HP ${card.rarity_detail?.hp || 180}`;
      ctx.font = `900 15px ${MONO_STACK}`;
      const hpW = ctx.measureText(hpStr).width;
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(hpStr, W - pad - hpW, y + 56);

      // Epithet
      ctx.fillStyle = elem1.main;
      ctx.font = `800 14px ${FONT_STACK}`;
      ctx.fillText(`「${card.title_epithet}」`, rx, y + 84);

      // One-liner wrapped
      ctx.fillStyle = '#cbd5e1';
      ctx.font = `12.5px ${FONT_STACK}`;
      const olLines = wrapChineseLines(ctx, card.one_liner || '', rw, 3);
      olLines.forEach((line, idx) => {
        ctx.fillText(line, rx, y + 108 + idx * 19);
      });

      // Stars & Habitat
      const stars = '★'.repeat(card.tier_meta?.stars || 3);
      ctx.fillStyle = '#fbbf24';
      ctx.font = `700 13px ${FONT_STACK}`;
      ctx.fillText(stars, rx, y + 168);
      ctx.fillStyle = '#94a3b8';
      ctx.font = `11px ${MONO_STACK}`;
      ctx.fillText(`活跃 ${card.active_span || '量化小论坛'}`, rx + 82, y + 167);

      y += artSize + 20;

      // 4. Module 1: Gold/Silver Hulu & Seed Medals (with Sovereign Role Bonus!)
      if (modules.showHuluStats) {
        drawRoundedRect(ctx, pad, y, innerW, 92, 8);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.fill();
        ctx.strokeStyle = roleMeta ? roleMeta.color : 'rgba(251, 191, 36, 0.45)';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        const colW = (innerW - 24) / 3;
        const boxes = [
          { label: '历史金葫芦 (1金=100银)', val: `${goldCnt} 金`, color: '#fbbf24', icon: 'gold' as const },
          { label: `历史银葫芦 (共${totalSilver}银)`, val: goldCnt > 0 ? `${silverRem} 银` : `${totalSilver} 银`, color: '#e2e8f0', icon: 'silver' as const },
          { label: '累计收获葫芦籽', val: `${stats.total_votes} 籽`, color: '#4ade80', icon: 'seed' as const },
        ];
        boxes.forEach((box, idx) => {
          const bx0 = pad + 12 + idx * colW;
          if (box.icon === 'seed') drawMiniSeedIcon(ctx, bx0 + 18, y + 36);
          else drawMiniHuluIcon(ctx, bx0 + 18, y + 36, box.icon);
          ctx.fillStyle = '#94a3b8';
          ctx.font = `700 10.5px ${FONT_STACK}`;
          ctx.fillText(box.label, bx0 + 34, y + 27);
          ctx.fillStyle = box.color;
          ctx.font = `900 20px ${MONO_STACK}`;
          ctx.fillText(box.val, bx0 + 34, y + 52);
        });

        ctx.fillStyle = '#7dd3fc';
        ctx.font = `700 11px ${MONO_STACK}`;
        ctx.fillText(
          `声望核算：${card.rarity_detail?.formula_text || ''}  ·  PWR ${card.rarity_detail?.power_score || 0}`,
          pad + 14,
          y + 79
        );

        y += 108;
      }

      // 5. Module 2: 6D Radar Hexagon
      if (modules.showRadar) {
        drawRoundedRect(ctx, pad, y, innerW, 208, 8);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(148,163,184,0.22)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Left: Radar chart; Right: Ability & Quirk
        const cx = pad + 126;
        const cy = y + 106;
        const rad = 64;

        [0.34, 0.67, 1].forEach((sc) => {
          ctx.beginPath();
          RADAR_LABELS.forEach((_, i) => {
            const ang = -Math.PI / 2 + (i * Math.PI) / 3;
            const px = cx + rad * sc * Math.cos(ang);
            const py = cy + rad * sc * Math.sin(ang);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.closePath();
          ctx.strokeStyle = 'rgba(148,163,184,0.24)';
          ctx.lineWidth = 1;
          ctx.stroke();
        });

        ctx.beginPath();
        RADAR_LABELS.forEach((ax, i) => {
          const ang = -Math.PI / 2 + (i * Math.PI) / 3;
          const v = Math.max(20, Math.min(100, Number(card.radar?.[ax.key] ?? 70))) / 100;
          const px = cx + rad * v * Math.cos(ang);
          const py = cy + rad * v * Math.sin(ang);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);

          const lx = cx + (rad + 24) * Math.cos(ang);
          const ly = cy + (rad + 20) * Math.sin(ang);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = `700 10.5px ${FONT_STACK}`;
          ctx.textAlign = 'center';
          ctx.fillText(`${ax.label} ${Math.round(v * 100)}`, lx, ly + 4);
        });
        ctx.textAlign = 'left';
        ctx.closePath();
        ctx.fillStyle = `${elem1.main}44`;
        ctx.fill();
        ctx.strokeStyle = elem1.main;
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Right column: Ability + Quirk
        const tx = pad + 260;
        const tw2 = innerW - 274;
        ctx.fillStyle = elem1.main;
        ctx.font = `900 13px ${FONT_STACK}`;
        ctx.fillText(`✦ 专属特性 · ${card.ability_name}`, tx, y + 36);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = `12px ${FONT_STACK}`;
        wrapChineseLines(ctx, card.ability_desc || '', tw2, 3).forEach((ln, i) => {
          ctx.fillText(ln, tx, y + 58 + i * 19);
        });

        ctx.fillStyle = '#fbbf24';
        ctx.font = `900 13px ${FONT_STACK}`;
        ctx.fillText(`✦ 社区印记 · ${card.quirk_name}`, tx, y + 128);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = `12px ${FONT_STACK}`;
        wrapChineseLines(ctx, card.quirk_desc || '', tw2, 3).forEach((ln, i) => {
          ctx.fillText(ln, tx, y + 150 + i * 19);
        });

        y += 224;
      }

      // 6. Module 3: Signature Moves (Top 3)
      if (modules.showMoves && (card.signature_moves || []).length > 0) {
        const moves = card.signature_moves.slice(0, 3);
        const blockH = 34 + moves.length * 56;
        drawRoundedRect(ctx, pad, y, innerW, blockH, 8);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(56,189,248,0.28)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#38bdf8';
        ctx.font = `900 12.5px ${FONT_STACK}`;
        ctx.fillText('⚔ 招牌代表作招式', pad + 14, y + 23);

        moves.forEach((mv, idx) => {
          const my = y + 36 + idx * 56;
          drawRoundedRect(ctx, pad + 12, my, innerW - 24, 48, 5);
          ctx.fillStyle = 'rgba(6, 10, 20, 0.78)';
          ctx.fill();
          const mc = (ELEMENT_COLORS[mv.element] || elem1).main;
          ctx.fillStyle = mc;
          ctx.fillRect(pad + 12, my, 4, 48);

          ctx.fillStyle = '#ffffff';
          ctx.font = `800 13px ${FONT_STACK}`;
          ctx.fillText(`[${mv.element}] ${mv.move_name.slice(0, 22)}`, pad + 24, my + 20);

          ctx.fillStyle = '#fbbf24';
          ctx.font = `800 11.5px ${MONO_STACK}`;
          const pl = mv.power_label || `${mv.votes}籽`;
          const pw = ctx.measureText(pl).width;
          ctx.fillText(pl, W - pad - 22 - pw, my + 20);

          ctx.fillStyle = '#94a3b8';
          ctx.font = `11.5px ${FONT_STACK}`;
          const eff = wrapChineseLines(ctx, mv.effect || '', innerW - 48, 1)[0] || '';
          ctx.fillText(eff, pad + 24, my + 39);
        });

        y += blockH + 14;
      }

      // 7. Module 4: 24h Bio-Clock Histogram
      if (modules.showBioClock) {
        drawRoundedRect(ctx, pad, y, innerW, 96, 8);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(129,140,248,0.35)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#c7d2fe';
        ctx.font = `900 12.5px ${FONT_STACK}`;
        ctx.fillText(`⏰ 24小时发帖生物钟 · ${card.chrono_label}`, pad + 14, y + 23);

        const hist = Array.isArray(card.hour_hist) && card.hour_hist.length === 24 ? card.hour_hist : new Array(24).fill(0);
        const maxV = Math.max(1, ...hist);
        const barW = (innerW - 28 - 23 * 3) / 24;
        hist.forEach((cnt, hr) => {
          const bh = cnt === 0 ? 4 : Math.max(8, Math.round((cnt / maxV) * 44));
          const bx0 = pad + 14 + hr * (barW + 3);
          const by0 = y + 76 - bh;
          ctx.fillStyle = cnt === 0 ? 'rgba(148,163,184,0.2)' : hr <= 4 || hr === 23 ? '#818cf8' : elem1.main;
          ctx.fillRect(bx0, by0, barW, bh);
        });
        ctx.fillStyle = '#64748b';
        ctx.font = `10px ${MONO_STACK}`;
        ['00h', '06h', '12h', '18h', '23h'].forEach((lbl, idx) => {
          ctx.fillText(lbl, pad + 14 + idx * ((innerW - 50) / 4), y + 90);
        });
        y += 112;
      }

      // 8. Module 5: Social Guide Excerpt & Icebreaker
      if (modules.showSocialGuide && guideLines.length > 0) {
        const gh = 42 + guideLines.length * 20 + (iceTip.length > 0 ? 14 + iceTip.length * 19 : 0);
        drawRoundedRect(ctx, pad, y, innerW, gh, 8);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(52,211,153,0.35)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#34d399';
        ctx.font = `900 12.5px ${FONT_STACK}`;
        ctx.fillText('📖 大神社交攻略节选', pad + 14, y + 23);

        ctx.fillStyle = '#e2e8f0';
        ctx.font = `12.5px ${FONT_STACK}`;
        guideLines.forEach((ln, i) => {
          ctx.fillText(ln, pad + 14, y + 45 + i * 20);
        });
        if (iceTip.length > 0) {
          const iy = y + 45 + guideLines.length * 20 + 8;
          ctx.fillStyle = '#fde047';
          ctx.font = `700 12px ${FONT_STACK}`;
          iceTip.forEach((ln, i) => {
            ctx.fillText(ln, pad + 14, iy + i * 19);
          });
        }
        y += gh + 14;
      }

      // 9. Module 6: Original Quote
      if (modules.showQuote && quoteLines.length > 0) {
        const qh = 22 + quoteLines.length * 20;
        drawRoundedRect(ctx, pad, y, innerW, qh, 6);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(pad, y, 4, qh);

        ctx.fillStyle = '#e2e8f0';
        ctx.font = `italic 12.5px ${FONT_STACK}`;
        quoteLines.forEach((ln, i) => {
          ctx.fillText(ln, pad + 14, y + 19 + i * 20);
        });
        y += qh + 12;
      }

      // 10. Viral Footer Watermark Strip
      const fy = H - 56;
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(pad, fy, innerW, 1.5);

      ctx.fillStyle = '#ffffff';
      ctx.font = `900 15px ${FONT_STACK}`;
      ctx.fillText('🌈 彩虹小图鉴', pad, fy + 25);

      ctx.fillStyle = '#fbbf24';
      ctx.font = `700 11.5px ${FONT_STACK}`;
      const slogan = '去成为量化社交大师吧！捕获论坛里的每一位量化宝贝';
      const sw = ctx.measureText(slogan).width;
      ctx.fillText(slogan, W - pad - sw, fy + 24);

      setRendering(false);
    };

    renderPoster();
    return () => {
      cancelled = true;
    };
  }, [card, modules, foilCraft, artVariant]);

  const handleCopyImageToClipboard = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('图片生成失败');
      if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
        throw new Error('当前内嵌环境限制图片写入剪贴板，已为你切换下载 PNG');
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      playShutterSnap();
      setCopiedOk(true);
      setTimeout(() => setCopiedOk(false), 2800);
      onNotify('✅ 高清晒卡图片已复制到剪贴板！去微信或论坛直接 Cmd+V 粘贴即可');
    } catch {
      // Graceful fallback: trigger PNG download so user never gets stuck
      handleDownloadPng();
      onNotify('当前窗口受剪贴板权限限制，已为你直接下载高清 PNG 图片！');
    }
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    playShutterSnap();
    const link = document.createElement('a');
    link.download = `彩虹小图鉴_${card.username}_${card.tier}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const toggleMod = (key: keyof ShareModules) => {
    playPixelClick();
    setModules((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/82 flex items-center justify-center p-3 sm:p-4">
      <div className="max-w-4xl w-full max-h-[92vh] bg-slate-950 border-4 border-amber-400 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 bg-slate-900 border-b-2 border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-amber-400" />
            <h3 className="font-black text-sm sm:text-base text-white">
              晒卡分享图工坊 · 自由定制模块，一键复制到剪贴板
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body: Left Module Selector + Right Live High-Res Preview */}
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          {/* Left Controls */}
          <div className="md:col-span-5 space-y-3">
            <div className="p-3 bg-slate-900 border-2 border-slate-800 space-y-2">
              <div className="text-[11px] font-mono text-amber-300 font-bold">QUICK PRESET · 快捷模版</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => applyPreset('compact')}
                  className="dex-key py-1.5 px-2 text-xs font-bold cursor-pointer"
                >
                  🃏 炫酷晒卡精简版
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('full')}
                  className="dex-key dex-key-active py-1.5 px-2 text-xs font-black cursor-pointer"
                >
                  📜 完整安利长图
                </button>
              </div>
            </div>

            <div className="p-3 bg-slate-900 border-2 border-slate-800 space-y-2">
              <div className="text-[11px] font-mono text-sky-300 font-bold">
                CUSTOM MODULES · 勾选你要晒的模块
              </div>
              <div className="space-y-1.5">
                {[
                  { key: 'showHuluStats' as const, label: '金银葫芦 × 葫芦籽战绩勋章墙' },
                  { key: 'showRadar' as const, label: '六维能力雷达图 & 专属特性' },
                  { key: 'showMoves' as const, label: '招牌代表作招式（Top 3）' },
                  { key: 'showBioClock' as const, label: '24 小时发帖生物钟波形' },
                  { key: 'showSocialGuide' as const, label: '长文大神社交攻略 & 破冰建议' },
                  { key: 'showQuote' as const, label: '原帖金句 & 彩虹小图鉴水印' },
                ].map((item) => (
                  <label
                    key={item.key}
                    className={`flex items-center justify-between gap-2 px-2.5 py-2 border-2 cursor-pointer text-xs font-bold transition ${
                      modules[item.key]
                        ? 'bg-sky-500/15 border-sky-400 text-white'
                        : 'bg-black/45 border-slate-800 text-slate-400 hover:border-slate-600'
                    }`}
                  >
                    <span>{item.label}</span>
                    <input
                      type="checkbox"
                      checked={modules[item.key]}
                      onChange={() => toggleMod(item.key)}
                      className="accent-amber-400 w-4 h-4 cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* Primary Viral Action: 1-Click Copy PNG Image directly to Clipboard! */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleCopyImageToClipboard}
                disabled={rendering}
                className={`w-full dex-key py-3 px-4 text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer ${
                  copiedOk ? 'dex-key-captured' : 'dex-key-gold'
                }`}
              >
                {copiedOk ? <Check className="w-4 h-4" /> : <ClipboardCopy className="w-4 h-4" />}
                <span>
                  {copiedOk ? '已写入剪贴板！去微信/论坛 Cmd+V 吧' : '复制高清图片到剪贴板'}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="dex-key py-2 px-3 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-sky-400" />
                  <span>保存高清 PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCopyMarkdown();
                  }}
                  className="dex-key py-2 px-3 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-amber-300" />
                  <span>复制文字晒卡</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Live 2x Retina Poster Preview */}
          <div className="md:col-span-7 flex flex-col items-center gap-2 bg-black/55 border-2 border-slate-800 p-3 max-h-[74vh] overflow-y-auto">
            <div className="text-[11px] font-mono text-slate-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>2× Retina 高清实时预览（勾选左侧模块即时更新）</span>
            </div>
            <canvas
              ref={canvasRef}
              className="w-full max-w-[440px] h-auto shadow-2xl border border-white/15"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
