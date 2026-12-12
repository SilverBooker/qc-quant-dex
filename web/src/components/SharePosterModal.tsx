import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ClipboardCopy,
  Copy,
  Download,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ELEMENT_COLORS,
  FOIL_CRAFTS,
  MARKET_DOMAIN_COLORS,
  RARITY_COLORS,
  getDefaultFoilCraft,
  getFoilCraftLabel,
  type FoilCraftCode,
} from './TcgCard3D';
import { deriveFlavorStamps, resolvePixelArtSpec } from './PixelCreatureArt';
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

export interface PosterExportResult {
  ok?: boolean;
  copied?: boolean;
  saved_path?: string | null;
  filename?: string;
  size_bytes?: number;
  clipboard_error?: string | null;
  message?: string;
  error?: string;
}

interface SharePosterModalProps {
  card: GodProfile;
  foilCraft?: FoilCraftCode;
  artVariant?: number;
  preferPixelArt?: boolean;
  runtimeMode?: 'mcp-app' | 'web';
  onExportPosterPng?: (opts: {
    png_base64: string;
    filename: string;
    copy_to_clipboard: boolean;
    save_to_disk: boolean;
  }) => Promise<PosterExportResult>;
  onClose: () => void;
  onCopyMarkdown: () => void;
  onNotify: (text: string, kind?: 'ok' | 'err') => void;
}

const FONT_STACK =
  '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const MONO_STACK = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

const RADAR_LABELS: { key: keyof RadarStats; label: string }[] = [
  { key: 'strategy', label: '策略' },
  { key: 'engineering', label: '工程' },
  { key: 'influence', label: '人气' },
  { key: 'stamina', label: '肝度' },
  { key: 'rigor', label: '严谨' },
  { key: 'charm', label: '口碑' },
];

function fitSingleLine(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean || maxWidth <= 12) return '';
  if (ctx.measureText(clean).width <= maxWidth) return clean;
  let lo = 0;
  let hi = clean.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const candidate = clean.slice(0, mid).trimEnd() + '…';
    if (ctx.measureText(candidate).width <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return lo > 0 ? clean.slice(0, lo).trimEnd() + '…' : '…';
}

function wrapChineseLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean || maxWidth <= 12 || maxLines <= 0) return [];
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
        lines[lines.length - 1] = fitSingleLine(ctx, lines[lines.length - 1] + '…', maxWidth);
        return lines;
      }
    } else {
      cur = test;
    }
  }
  if (cur.trim() && lines.length < maxLines) {
    lines.push(fitSingleLine(ctx, cur.trim(), maxWidth));
  }
  return lines;
}

function downscaleCanvasDataUrl(canvas: HTMLCanvasElement, scale = 0.72): string | null {
  try {
    const tmp = document.createElement('canvas');
    tmp.width = Math.max(320, Math.round(canvas.width * scale));
    tmp.height = Math.max(320, Math.round(canvas.height * scale));
    const tctx = tmp.getContext('2d');
    if (!tctx) return null;
    tctx.imageSmoothingEnabled = true;
    tctx.imageSmoothingQuality = 'high';
    tctx.drawImage(canvas, 0, 0, tmp.width, tmp.height);
    return tmp.toDataURL('image/png');
  } catch {
    return null;
  }
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx < 0) return null;
    const header = dataUrl.slice(0, commaIdx);
    const b64 = dataUrl.slice(commaIdx + 1);
    const mimeMatch = header.match(/data:([^;]+);base64/i);
    const mime = mimeMatch ? mimeMatch[1] : 'image/png';
    const binary = atob(b64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

function loadCorsSafeImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    let settled = false;
    const done = (img: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      resolve(img);
    };
    const timer = window.setTimeout(() => done(null), 4000);
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      window.clearTimeout(timer);
      done(img.naturalWidth > 0 && img.naturalHeight > 0 ? img : null);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      done(null);
    };
    img.src = src;
  });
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
  } else if (spec.biome === 'candle-dojo') {
    bgGrad.addColorStop(0, '#170815');
    bgGrad.addColorStop(0.5, '#3b0d24');
    bgGrad.addColorStop(1, '#0d1e15');
  } else if (spec.biome === 'server-vault') {
    bgGrad.addColorStop(0, '#040914');
    bgGrad.addColorStop(0.55, '#0b203b');
    bgGrad.addColorStop(1, '#040812');
  } else if (spec.biome === 'alchemy-lab') {
    bgGrad.addColorStop(0, '#120624');
    bgGrad.addColorStop(0.55, '#2e1065');
    bgGrad.addColorStop(1, '#063327');
  } else if (spec.biome === 'moon-base') {
    bgGrad.addColorStop(0, '#02040d');
    bgGrad.addColorStop(0.55, '#0a1026');
    bgGrad.addColorStop(1, '#1e293b');
  } else {
    bgGrad.addColorStop(0, '#070b1a');
    bgGrad.addColorStop(0.55, '#13203d');
    bgGrad.addColorStop(1, '#090d16');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(x, y, w, h);

  // Starfield
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 14; i++) {
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = i % 4 === 0 ? '#fef08a' : i % 3 === 0 ? '#bae6fd' : '#ffffff';
    const sx0 = x + ((spec.seed * (i + 3) * 19) % (w - 16)) + 8;
    const sy0 = y + ((spec.seed * (i + 5) * 13) % Math.floor(h * 0.48)) + 8;
    ctx.fillRect(sx0, sy0, i % 3 === 0 ? 3 : 2, i % 3 === 0 ? 3 : 2);
  }

  // Rich 10-biome pixel scenery
  ctx.globalAlpha = 0.72;
  if (spec.biome === 'aurora-glacier') {
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(x, y + 18, w * 0.65, 8);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x + w * 0.25, y + 28, w * 0.75, 8);
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(x + w * 0.45, y + 38, w * 0.55, 6);
    ctx.fillStyle = '#082f49';
    ctx.fillRect(x, y + h - 32, w, 32);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(x, y + h - 32, w, 3);
  } else if (spec.biome === 'magma-forge') {
    ctx.fillStyle = '#2b0c12';
    ctx.beginPath();
    ctx.moveTo(x, y + h - 30);
    ctx.lineTo(x + 30, y + h - 78);
    ctx.lineTo(x + 62, y + h - 30);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + w - 62, y + h - 30);
    ctx.lineTo(x + w - 28, y + h - 84);
    ctx.lineTo(x + w, y + h - 30);
    ctx.fill();
    ctx.fillStyle = '#450a0a';
    ctx.fillRect(x, y + h - 30, w, 30);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(x, y + h - 30, w, 5);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(x + 18, y + h - 18, 42, 4);
  } else if (spec.biome === 'sky-island') {
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(x + 12, y + 20, 32, 8);
    ctx.fillRect(x + w - 42, y + 26, 30, 8);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(x + 22, y + h - 32, w - 44, 10);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(x + 34, y + h - 22, w - 68, 12);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x + w - 48, y + h - 26, 9, 26);
  } else if (spec.biome === 'oriental-peak') {
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(x + 18, y + 16, 28, 28);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(x + 22, y + 20, 20, 20);
    ctx.fillStyle = '#2a0a14';
    ctx.fillRect(x + w - 44, y + h - 68, 32, 5);
    ctx.fillRect(x + w - 40, y + h - 63, 24, 33);
    ctx.fillStyle = '#1f0910';
    ctx.fillRect(x, y + h - 30, w, 30);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(x, y + h - 30, w, 3);
  } else if (spec.biome === 'cosmic-nebula') {
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(x + 16, y + 20, 20, 20);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(x + 8, y + 28, 36, 4);
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(x + 24, y + h - 32, w - 48, 18);
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(x + 30, y + h - 34, w - 60, 4);
  } else if (spec.biome === 'candle-dojo') {
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(x + 10, y + 36, 40, 5);
    ctx.fillRect(x + 16, y + 41, 5, h - 71);
    ctx.fillRect(x + 38, y + 41, 5, h - 71);
    [26, 40, 54, 68].forEach((bh, idx) => {
      const bx0 = x + w - 58 + idx * 13;
      ctx.fillStyle = idx === 1 ? '#ef4444' : '#22c55e';
      ctx.fillRect(bx0, y + h - 30 - bh, 8, bh);
    });
    ctx.fillStyle = '#0d1a14';
    ctx.fillRect(x, y + h - 30, w, 30);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(x, y + h - 30, w, 3);
  } else if (spec.biome === 'server-vault') {
    [10, 32, w - 46, w - 24].forEach((rx0, idx) => {
      ctx.fillStyle = '#0c192c';
      ctx.fillRect(x + rx0, y + 24, 18, h - 54);
      for (let j = 0; j < 6; j++) {
        ctx.fillStyle = (idx + j) % 3 === 0 ? '#4ade80' : (idx + j) % 3 === 1 ? '#38bdf8' : '#facc15';
        ctx.fillRect(x + rx0 + 3, y + 32 + j * 14, 4, 4);
      }
    });
    ctx.fillStyle = '#050b18';
    ctx.fillRect(x, y + h - 30, w, 30);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(x, y + h - 30, w, 3);
  } else if (spec.biome === 'alchemy-lab') {
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 14, y + 22, 24, 24);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(x + 16, y + h - 46, 12, 16);
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(x + w - 28, y + h - 50, 12, 20);
    ctx.fillStyle = '#120b24';
    ctx.fillRect(x, y + h - 30, w, 30);
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(x, y + h - 30, w, 3);
  } else if (spec.biome === 'moon-base') {
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(x + 16, y + 14, 24, 24);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(x + 20, y + 18, 9, 8);
    ctx.fillRect(x + 26, y + 26, 9, 8);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x + w - 30, y + h - 64, 10, 26);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(x + w - 28, y + h - 70, 6, 6);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(x + w - 28, y + h - 38, 6, 8);
    ctx.fillStyle = '#334155';
    ctx.fillRect(x, y + h - 30, w, 30);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(x, y + h - 30, w, 3);
  } else {
    ctx.fillStyle = c1;
    ctx.fillRect(x, y + h - 32, w, 2);
    for (let i = 0; i < 11; i++) {
      const ch = 14 + ((i * 19 + spec.seed) % 34);
      ctx.fillStyle = i % 3 === 0 ? c2 : c1;
      ctx.fillRect(x + 8 + i * Math.floor(w / 11), y + h - 32 - ch, 8, ch);
    }
  }
  ctx.globalAlpha = 1;

  // Pedestal glow shadow
  ctx.fillStyle = 'rgba(0,0,0,0.52)';
  ctx.fillRect(x + Math.round(w * 0.24), y + h - 36, Math.round(w * 0.52), 8);

  const pixelSize = Math.floor((Math.min(w, h) * 0.6) / 16);
  const sprW = pixelSize * 16;
  const sx = Math.round(x + (w - sprW) / 2);
  const sy = Math.round(y + (h - sprW) / 2 - 6);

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
    ctx.fillRect(sx + sprW / 2 - 16, sy - 14, 32, 7);
    ctx.fillRect(sx + sprW / 2 - 16, sy - 20, 6, 7);
    ctx.fillRect(sx + sprW / 2 - 3, sy - 23, 6, 10);
    ctx.fillRect(sx + sprW / 2 + 10, sy - 20, 6, 7);
  } else if (card.tier === 'SSR') {
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(sx + sprW / 2 - 22, sy - 12, 44, 4);
  }

  // Bottom Pixel Specimen Nameplate inside Artwork Box
  const specTag = `${spec.isShiny ? '★' : ''}${spec.creature.name}·${spec.biomeLabel}`;
  ctx.fillStyle = 'rgba(6, 10, 20, 0.84)';
  ctx.fillRect(x + 4, y + h - 21, w - 8, 16);
  ctx.strokeStyle = spec.isShiny ? 'rgba(250, 204, 21, 0.7)' : 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 4, y + h - 21, w - 8, 16);
  ctx.fillStyle = spec.isShiny ? '#fef08a' : '#e2e8f0';
  ctx.font = `700 9px ${MONO_STACK}`;
  ctx.fillText(fitSingleLine(ctx, specTag, w - 14), x + 7, y + h - 9.5);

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

function paintPosterCanvas(
  canvas: HTMLCanvasElement,
  card: GodProfile,
  modules: ShareModules,
  avatarImg: HTMLImageElement | null,
  foilCraft?: FoilCraftCode,
  artVariant = 0
): { width: number; height: number } {
  const W = 620;
  const pad = 28;
  const innerW = W - pad * 2;
  const tier = (['UR', 'SSR', 'SR', 'R', 'N'].includes(card.tier) ? card.tier : 'R') as RarityCode;
  const rInfo = RARITY_COLORS[tier];
  const elem1 = ELEMENT_COLORS[card.primary_type] || ELEMENT_COLORS['工程系'];
  const elem2 = (card.secondary_type && ELEMENT_COLORS[card.secondary_type]) || elem1;
  const domCode = (
    card.market_domain && Object.prototype.hasOwnProperty.call(MARKET_DOMAIN_COLORS, card.market_domain)
      ? card.market_domain
      : 'B圈'
  ) as MarketDomainCode;
  const domStyle = MARKET_DOMAIN_COLORS[domCode];
  const stats = card.sample_stats || { total_votes: 0, total_hulus: 0, essence_count: 0 };
  const totalSilver = card.rarity_detail?.hulus ?? (stats.total_hulus || 0);
  const goldCnt = card.rarity_detail?.gold_hulus ?? Math.floor(totalSilver / 100);
  const silverRem = card.rarity_detail?.silver_hulus ?? (totalSilver % 100);
  const isCalibrated = Boolean(card.rarity_detail?.is_calibrated);
  const roleMeta = card.special_role_meta || null;

  // Pass 1: Measure exact dynamic heights using an unscaled context
  canvas.width = W;
  canvas.height = 100;
  const mctx = canvas.getContext('2d');
  if (!mctx) throw new Error('无法初始化 2D 画布上下文');

  const rawFormula = card.rarity_detail?.formula_text || '';
  const powerScore = card.rarity_detail?.power_score || 0;
  const formulaFull = rawFormula
    ? `声望核算：${rawFormula}${rawFormula.includes(String(powerScore)) ? '' : ` · PWR ${powerScore}`}`
    : `声望核算：PWR ${powerScore}`;
  mctx.font = `700 10.5px ${MONO_STACK}`;
  const formulaLines = modules.showHuluStats ? wrapChineseLines(mctx, formulaFull, innerW - 28, 2) : [];
  const huluBoxH = 66 + Math.max(1, formulaLines.length) * 16;

  mctx.font = `12.5px ${FONT_STACK}`;
  const guideText = (card.social_guide?.overview || card.one_liner || '').replace(/\n+/g, ' ');
  const guideLines = modules.showSocialGuide ? wrapChineseLines(mctx, guideText, innerW - 28, 6) : [];
  mctx.font = `700 12px ${FONT_STACK}`;
  const iceTip =
    modules.showSocialGuide && card.social_guide?.icebreakers?.[0]
      ? wrapChineseLines(mctx, `破冰建议：${card.social_guide.icebreakers[0]}`, innerW - 28, 2)
      : [];
  const guideBoxH =
    guideLines.length > 0
      ? 46 + guideLines.length * 20 + (iceTip.length > 0 ? 12 + iceTip.length * 19 : 0)
      : 0;

  mctx.font = `italic 12.5px ${FONT_STACK}`;
  const quoteLines =
    modules.showQuote && card.signature_quote
      ? wrapChineseLines(mctx, `“${card.signature_quote}”`, innerW - 36, 3)
      : [];
  const quoteBoxH = quoteLines.length > 0 ? 24 + quoteLines.length * 20 : 0;

  const moves = modules.showMoves ? (card.signature_moves || []).slice(0, 3) : [];
  const movesBoxH = moves.length > 0 ? 36 + moves.length * 56 : 0;

  const artSize = 172;
  let totalH = 28; // top padding
  if (roleMeta) totalH += 42; // VIP top banner
  totalH += 52; // brand bar + divider
  totalH += artSize + 28; // hero card stage + flavor stamps row
  if (modules.showHuluStats) totalH += huluBoxH + 14;
  if (modules.showRadar) totalH += 208 + 14;
  if (movesBoxH > 0) totalH += movesBoxH + 14;
  if (modules.showBioClock) totalH += 98 + 14;
  if (guideBoxH > 0) totalH += guideBoxH + 14;
  if (quoteBoxH > 0) totalH += quoteBoxH + 14;
  const footerY = totalH + 4;
  const H = footerY + 54;

  // Pass 2: Paint at crisp 2x Retina DPR
  const dpr = 2;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法初始化高清画布上下文');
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

  // Optional Sovereign VIP Banner (deduplicated & strictly non-overflowing!)
  if (roleMeta) {
    drawRoundedRect(ctx, pad, y, innerW, 30, 6);
    ctx.fillStyle = borderGrad;
    ctx.fill();
    ctx.fillStyle = '#090d16';
    const rightTag = `✦ 专享：${roleMeta.exclusive_foil_label}`;
    ctx.font = `900 12px ${FONT_STACK}`;
    const rightTagW = ctx.measureText(rightTag).width;
    const rawCohort = (roleMeta.cohort || roleMeta.label || '').trim();
    const iconPrefix = (roleMeta.short_label || '').split(/\s+/)[0] || '';
    const shortCore = (roleMeta.short_label || '').slice(iconPrefix.length).trim();
    const leftRaw =
      rawCohort && shortCore && rawCohort.includes(shortCore)
        ? `${iconPrefix} ${rawCohort}`.trim()
        : `${roleMeta.short_label}${rawCohort ? ` · ${rawCohort}` : ''}`;
    const leftText = fitSingleLine(ctx, leftRaw, innerW - rightTagW - 36);
    ctx.fillText(leftText, pad + 12, y + 20);
    ctx.fillText(rightTag, W - pad - 12 - rightTagW, y + 20);
    y += 42;
  }

  // 2. Top Brand Bar (strictly bounded before Rarity Pill!)
  const activeCraft = foilCraft || getDefaultFoilCraft(card);
  const craftDisplay = foilCraft
    ? getFoilCraftLabel(foilCraft)
    : roleMeta
      ? roleMeta.exclusive_foil_label
      : getFoilCraftLabel(activeCraft);
  const tierLabel = `${tier} · ${rInfo.label}`;
  ctx.font = `900 13px ${FONT_STACK}`;
  const tw = ctx.measureText(tierLabel).width + 22;

  ctx.fillStyle = '#38bdf8';
  ctx.font = `900 12.5px ${MONO_STACK}`;
  const brandLine = fitSingleLine(
    ctx,
    `RAINBOW QUANT DEX · ${card.dex_no} · ${craftDisplay}`,
    innerW - tw - 14
  );
  ctx.fillText(brandLine, pad, y + 17);

  drawRoundedRect(ctx, W - pad - tw, y, tw, 26, 4);
  ctx.fillStyle = borderGrad;
  ctx.fill();
  ctx.fillStyle = '#090d16';
  ctx.font = `900 13px ${FONT_STACK}`;
  ctx.fillText(tierLabel, W - pad - tw + 11, y + 18);

  y += 38;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(pad, y, innerW, 2);
  y += 14;

  // 3. Hero Card Stage
  if (avatarImg) {
    ctx.save();
    drawRoundedRect(ctx, pad, y, artSize, artSize, 8);
    ctx.clip();
    const side = Math.min(avatarImg.naturalWidth || avatarImg.width, avatarImg.naturalHeight || avatarImg.height);
    const sw0 = avatarImg.naturalWidth || avatarImg.width;
    const sh0 = avatarImg.naturalHeight || avatarImg.height;
    ctx.drawImage(avatarImg, (sw0 - side) / 2, (sh0 - side) / 2, side, side, pad, y, artSize, artSize);
    ctx.restore();
  } else {
    drawPixelSpriteOnCanvas(ctx, card, pad, y, artSize, artSize, elem1.main, elem2.main, artVariant);
  }
  ctx.strokeStyle = roleMeta ? roleMeta.color : elem1.main;
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, pad, y, artSize, artSize, 8);
  ctx.stroke();

  const rx = pad + artSize + 18;
  const rw = innerW - artSize - 18;

  // Badges Row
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

  // Username + HP (strictly non-colliding)
  const hpStr = `HP ${card.rarity_detail?.hp || 180}`;
  ctx.font = `900 15px ${MONO_STACK}`;
  const hpW = ctx.measureText(hpStr).width;
  ctx.fillStyle = '#fbbf24';
  ctx.fillText(hpStr, W - pad - hpW, y + 56);

  ctx.fillStyle = '#ffffff';
  ctx.font = `900 25px ${FONT_STACK}`;
  ctx.fillText(fitSingleLine(ctx, card.username || '', rw - hpW - 12), rx, y + 58);

  // Epithet
  ctx.fillStyle = elem1.main;
  ctx.font = `800 14px ${FONT_STACK}`;
  ctx.fillText(fitSingleLine(ctx, `「${card.title_epithet || ''}」`, rw), rx, y + 84);

  // One-liner wrapped
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `12.5px ${FONT_STACK}`;
  const olLines = wrapChineseLines(ctx, card.one_liner || '', rw, 3);
  olLines.forEach((line, idx) => {
    ctx.fillText(line, rx, y + 108 + idx * 19);
  });

  // Stars & Habitat + Flavor Stamps
  const stars = '★'.repeat(card.tier_meta?.stars || 3);
  ctx.fillStyle = '#fbbf24';
  ctx.font = `700 13px ${FONT_STACK}`;
  ctx.fillText(stars, rx, y + 160);
  const starsW = ctx.measureText(stars).width;
  ctx.fillStyle = '#94a3b8';
  ctx.font = `11px ${MONO_STACK}`;
  ctx.fillText(
    fitSingleLine(ctx, `活跃 ${card.active_span || '量化小论坛'}`, rw - starsW - 12),
    rx + starsW + 10,
    y + 159
  );

  // Fun Quant Flavor Stamps Row
  const artSpec = resolvePixelArtSpec(card, elem1.main, elem2.main, artVariant);
  const stamps = deriveFlavorStamps(card, !avatarImg && artSpec.isShiny);
  let fx = rx;
  ctx.font = `800 10px ${FONT_STACK}`;
  stamps.forEach((st) => {
    const txt = `${st.icon} ${st.label}`;
    const sw0 = ctx.measureText(txt).width + 12;
    if (fx + sw0 <= W - pad) {
      drawRoundedRect(ctx, fx, y + 168, sw0, 18, 3);
      ctx.fillStyle = st.bg;
      ctx.fill();
      ctx.strokeStyle = st.border;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = st.color;
      ctx.fillText(txt, fx + 6, y + 180.5);
      fx += sw0 + 5;
    }
  });

  y += artSize + 28;

  // 4. Module 1: Gold/Silver Hulu & Seed Medals (dynamic 1-2 line formula, zero overflow!)
  if (modules.showHuluStats) {
    drawRoundedRect(ctx, pad, y, innerW, huluBoxH, 8);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fill();
    ctx.strokeStyle = roleMeta ? roleMeta.color : 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    const colW = (innerW - 24) / 3;
    const boxes = [
      {
        label: isCalibrated ? '✓ 主页核验 · 金葫芦' : '可见帖金葫芦 (1金=100银)',
        val: `${goldCnt} 金`,
        color: '#fbbf24',
        icon: 'gold' as const,
      },
      {
        label: isCalibrated ? `✓ 主页核验 · 银葫芦` : `可见帖银葫芦 (共${totalSilver}银)`,
        val: goldCnt > 0 ? `${silverRem} 银` : `${totalSilver} 银`,
        color: '#e2e8f0',
        icon: 'silver' as const,
      },
      { label: '可见帖累计葫芦籽', val: `${stats.total_votes} 籽`, color: '#4ade80', icon: 'seed' as const },
    ];
    boxes.forEach((box, idx) => {
      const bx0 = pad + 12 + idx * colW;
      if (box.icon === 'seed') drawMiniSeedIcon(ctx, bx0 + 16, y + 34);
      else drawMiniHuluIcon(ctx, bx0 + 16, y + 34, box.icon);
      ctx.fillStyle = '#94a3b8';
      ctx.font = `700 10px ${FONT_STACK}`;
      ctx.fillText(fitSingleLine(ctx, box.label, colW - 38), bx0 + 32, y + 25);
      ctx.fillStyle = box.color;
      ctx.font = `900 19px ${MONO_STACK}`;
      ctx.fillText(fitSingleLine(ctx, box.val, colW - 38), bx0 + 32, y + 49);
    });

    ctx.fillStyle = '#7dd3fc';
    ctx.font = `700 10.5px ${MONO_STACK}`;
    formulaLines.forEach((ln, idx) => {
      ctx.fillText(ln, pad + 14, y + 72 + idx * 16);
    });

    y += huluBoxH + 14;
  }

  // 5. Module 2: 6D Radar Hexagon
  if (modules.showRadar) {
    drawRoundedRect(ctx, pad, y, innerW, 208, 8);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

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

    const tx = pad + 260;
    const tw2 = innerW - 274;
    ctx.fillStyle = elem1.main;
    ctx.font = `900 13px ${FONT_STACK}`;
    ctx.fillText(fitSingleLine(ctx, `✦ 专属特性 · ${card.ability_name || ''}`, tw2), tx, y + 36);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `12px ${FONT_STACK}`;
    wrapChineseLines(ctx, card.ability_desc || '', tw2, 3).forEach((ln, i) => {
      ctx.fillText(ln, tx, y + 58 + i * 19);
    });

    ctx.fillStyle = '#fbbf24';
    ctx.font = `900 13px ${FONT_STACK}`;
    ctx.fillText(fitSingleLine(ctx, `✦ 社区印记 · ${card.quirk_name || ''}`, tw2), tx, y + 128);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `12px ${FONT_STACK}`;
    wrapChineseLines(ctx, card.quirk_desc || '', tw2, 3).forEach((ln, i) => {
      ctx.fillText(ln, tx, y + 150 + i * 19);
    });

    y += 208 + 14;
  }

  // 6. Module 3: Signature Moves (Top 3 — zero collision with EX / power badge!)
  if (moves.length > 0) {
    drawRoundedRect(ctx, pad, y, innerW, movesBoxH, 8);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56,189,248,0.28)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.font = `900 12.5px ${FONT_STACK}`;
    ctx.fillText('⚔ 招牌代表作招式', pad + 14, y + 23);

    moves.forEach((mv, idx) => {
      const my = y + 34 + idx * 56;
      drawRoundedRect(ctx, pad + 12, my, innerW - 24, 48, 5);
      ctx.fillStyle = 'rgba(6, 10, 20, 0.78)';
      ctx.fill();
      const mc = (ELEMENT_COLORS[mv.element] || elem1).main;
      ctx.fillStyle = mc;
      ctx.fillRect(pad + 12, my, 4, 48);

      ctx.fillStyle = '#fbbf24';
      ctx.font = `800 11px ${MONO_STACK}`;
      const pl = fitSingleLine(ctx, mv.power_label || `${mv.votes}籽`, 175);
      const pw = ctx.measureText(pl).width;
      ctx.fillText(pl, W - pad - 22 - pw, my + 20);

      ctx.fillStyle = '#ffffff';
      ctx.font = `800 12.5px ${FONT_STACK}`;
      const titleMaxW = innerW - 48 - pw - 10;
      ctx.fillText(fitSingleLine(ctx, `[${mv.element}] ${mv.move_name || ''}`, titleMaxW), pad + 24, my + 20);

      ctx.fillStyle = '#94a3b8';
      ctx.font = `11.5px ${FONT_STACK}`;
      const eff = wrapChineseLines(ctx, mv.effect || '', innerW - 48, 1)[0] || '';
      ctx.fillText(eff, pad + 24, my + 39);
    });

    y += movesBoxH + 14;
  }

  // 7. Module 4: 24h Bio-Clock Histogram
  if (modules.showBioClock) {
    drawRoundedRect(ctx, pad, y, innerW, 98, 8);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(129,140,248,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#c7d2fe';
    ctx.font = `900 12.5px ${FONT_STACK}`;
    ctx.fillText(
      fitSingleLine(ctx, `⏰ 24小时发帖生物钟 · ${card.chrono_label || ''}`, innerW - 28),
      pad + 14,
      y + 23
    );

    const hist =
      Array.isArray(card.hour_hist) && card.hour_hist.length === 24 ? card.hour_hist : new Array(24).fill(0);
    const maxV = Math.max(1, ...hist);
    const barW = (innerW - 28 - 23 * 3) / 24;
    hist.forEach((cnt, hr) => {
      const bh = cnt === 0 ? 4 : Math.max(8, Math.round((cnt / maxV) * 44));
      const bx0 = pad + 14 + hr * (barW + 3);
      const by0 = y + 77 - bh;
      ctx.fillStyle = cnt === 0 ? 'rgba(148,163,184,0.2)' : hr <= 4 || hr === 23 ? '#818cf8' : elem1.main;
      ctx.fillRect(bx0, by0, barW, bh);
    });
    ctx.fillStyle = '#64748b';
    ctx.font = `10px ${MONO_STACK}`;
    ['00h', '06h', '12h', '18h', '23h'].forEach((lbl, idx) => {
      ctx.fillText(lbl, pad + 14 + idx * ((innerW - 50) / 4), y + 91);
    });
    y += 98 + 14;
  }

  // 8. Module 5: Social Guide Excerpt & Icebreaker
  if (guideBoxH > 0) {
    drawRoundedRect(ctx, pad, y, innerW, guideBoxH, 8);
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
    y += guideBoxH + 14;
  }

  // 9. Module 6: Original Quote
  if (quoteBoxH > 0) {
    drawRoundedRect(ctx, pad, y, innerW, quoteBoxH, 6);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(pad, y, 4, quoteBoxH);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = `italic 12.5px ${FONT_STACK}`;
    quoteLines.forEach((ln, i) => {
      ctx.fillText(ln, pad + 14, y + 20 + i * 20);
    });
    y += quoteBoxH + 14;
  }

  // 10. Viral Footer Watermark Strip
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(pad, footerY, innerW, 1.5);

  ctx.fillStyle = '#ffffff';
  ctx.font = `900 15px ${FONT_STACK}`;
  const brandTitle = '🌈 彩虹小图鉴';
  ctx.fillText(brandTitle, pad, footerY + 26);
  const btW = ctx.measureText(brandTitle).width;

  ctx.fillStyle = '#fbbf24';
  ctx.font = `700 11.5px ${FONT_STACK}`;
  const slogan = fitSingleLine(
    ctx,
    '去成为量化社交大师吧！捕获论坛里的每一位量化宝贝',
    innerW - btW - 14
  );
  const sw = ctx.measureText(slogan).width;
  ctx.fillText(slogan, W - pad - sw, footerY + 25);

  return { width: canvas.width, height: canvas.height };
}

export default function SharePosterModal({
  card,
  foilCraft,
  artVariant = 0,
  preferPixelArt = false,
  runtimeMode = 'mcp-app',
  onExportPosterPng,
  onClose,
  onCopyMarkdown,
  onNotify,
}: SharePosterModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [localVariant, setLocalVariant] = useState<number>(artVariant);
  const [localFoil, setLocalFoil] = useState<FoilCraftCode | undefined>(foilCraft);
  const [usePixelArt, setUsePixelArt] = useState<boolean>(preferPixelArt || !card.avatar_data_url);
  const [modules, setModules] = useState<ShareModules>({
    showHuluStats: true,
    showRadar: true,
    showMoves: true,
    showBioClock: false,
    showSocialGuide: false,
    showQuote: true,
  });
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const [posterDims, setPosterDims] = useState<{ w: number; h: number } | null>(null);
  const [renderError, setRenderError] = useState<string>('');
  const [rendering, setRendering] = useState<boolean>(true);
  const [busyAction, setBusyAction] = useState<'copy' | 'save' | null>(null);
  const [copiedOk, setCopiedOk] = useState<boolean>(false);
  const [inlineFeedback, setInlineFeedback] = useState<{
    kind: 'ok' | 'warn' | 'err';
    text: string;
    savedPath?: string | null;
  } | null>(null);

  const posterFilename = `彩虹小图鉴_${card.username}_${card.tier}.png`;

  const applyPreset = (mode: 'compact' | 'full') => {
    playPixelClick();
    setInlineFeedback(null);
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
      setRenderError('');
      try {
        let avatarImg: HTMLImageElement | null = null;
        if (card.avatar_data_url && !usePixelArt) {
          avatarImg = await loadCorsSafeImage(card.avatar_data_url);
        }
        if (cancelled) return;

        let dims = paintPosterCanvas(canvas, card, modules, avatarImg, localFoil, localVariant);
        let dataUrl = '';
        try {
          dataUrl = canvas.toDataURL('image/png');
        } catch {
          // If an external avatar URL tainted the canvas, seamlessly fall back to pixel sprite
          dims = paintPosterCanvas(canvas, card, modules, null, localFoil, localVariant);
          dataUrl = canvas.toDataURL('image/png');
        }
        if (cancelled) return;

        const blob = dataUrlToBlob(dataUrl);
        setPreviewDataUrl(dataUrl);
        setPreviewBlob(blob);
        setPosterDims({ w: dims.width, h: dims.height });
      } catch (err) {
        if (!cancelled) {
          setRenderError(err instanceof Error ? err.message : '海报画布生成异常，请重试');
        }
      } finally {
        if (!cancelled) setRendering(false);
      }
    };

    renderPoster();
    return () => {
      cancelled = true;
    };
  }, [card, modules, localFoil, localVariant, usePixelArt]);

  const tryBrowserClipboardWrite = async (): Promise<boolean> => {
    if (!previewBlob) return false;
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) return false;
    try {
      // Pass pre-built blob synchronously inside click handler to preserve Safari/WebKit user gesture!
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': previewBlob })]);
      return true;
    } catch {
      return false;
    }
  };

  const triggerBrowserDownload = () => {
    if (!previewBlob && !previewDataUrl) return;
    const link = document.createElement('a');
    link.download = posterFilename;
    if (previewBlob) {
      const objUrl = URL.createObjectURL(previewBlob);
      link.href = objUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(objUrl), 4000);
    } else {
      link.href = previewDataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const invokeBackendExport = async (
    copyToClipboard: boolean,
    saveToDisk: boolean
  ): Promise<PosterExportResult | null> => {
    if (!onExportPosterPng || !previewDataUrl) return null;
    try {
      return await onExportPosterPng({
        png_base64: previewDataUrl,
        filename: posterFilename,
        copy_to_clipboard: copyToClipboard,
        save_to_disk: saveToDisk,
      });
    } catch {
      // Some MCP hosts cap single tool-call payloads around ~1 MB; retry once at ~0.72x scale
      const canvas = canvasRef.current;
      const smaller = canvas ? downscaleCanvasDataUrl(canvas, 0.72) : null;
      if (!smaller) throw new Error('主机限制了大体积图片传输，请尝试取消部分模块或右键预览图复制');
      return await onExportPosterPng({
        png_base64: smaller,
        filename: posterFilename,
        copy_to_clipboard: copyToClipboard,
        save_to_disk: saveToDisk,
      });
    }
  };

  const handleCopyImageToClipboard = async () => {
    if (!previewDataUrl || rendering || busyAction) return;
    setBusyAction('copy');
    setInlineFeedback(null);
    try {
      // In Web browser mode, try direct browser Clipboard API synchronously first (zero round-trip)
      if (runtimeMode === 'web') {
        const browserCopied = await tryBrowserClipboardWrite();
        if (browserCopied) {
          playShutterSnap();
          setCopiedOk(true);
          window.setTimeout(() => setCopiedOk(false), 3000);
          const msg = '✅ 高清晒卡图已复制到剪贴板！去微信或论坛直接 Cmd+V / Ctrl+V 粘贴即可';
          setInlineFeedback({ kind: 'ok', text: msg });
          onNotify(msg);
          return;
        }
      }

      // In MCP App sandboxed iframe (Antigravity / ZCode / Cursor / Claude) OR browser fallback:
      // use local Python backend to write genuine PNG directly into the OS system clipboard + exports/!
      if (onExportPosterPng) {
        const res = await invokeBackendExport(true, true);
        if (res?.ok && res.copied) {
          playShutterSnap();
          setCopiedOk(true);
          window.setTimeout(() => setCopiedOk(false), 3000);
          const msg = '✅ 已写入系统剪贴板！直接去微信或论坛 Cmd+V 粘贴即可';
          setInlineFeedback({ kind: 'ok', text: msg, savedPath: res.saved_path });
          onNotify(msg);
          return;
        }
        // Backend saved PNG but OS clipboard command unavailable -> also try browser clipboard once
        const browserRetry = await tryBrowserClipboardWrite();
        if (browserRetry) {
          playShutterSnap();
          setCopiedOk(true);
          window.setTimeout(() => setCopiedOk(false), 3000);
          const msg = '✅ 高清晒卡图已复制到剪贴板！去微信或论坛直接 Cmd+V 粘贴即可';
          setInlineFeedback({ kind: 'ok', text: msg, savedPath: res?.saved_path });
          onNotify(msg);
          return;
        }
        if (res?.ok && res.saved_path) {
          playShutterSnap();
          const msg = '系统剪贴板暂不可用，已保存高清 PNG 到本地目录（也可直接右键预览图 → 复制图像）';
          setInlineFeedback({ kind: 'warn', text: msg, savedPath: res.saved_path });
          onNotify(msg);
          return;
        }
        if (res?.error) {
          setInlineFeedback({ kind: 'err', text: `导出失败：${res.error}` });
          onNotify(res.error, 'err');
          return;
        }
      }

      // Standalone preview fallback (no backend bridge)
      const fallbackCopied = await tryBrowserClipboardWrite();
      if (fallbackCopied) {
        playShutterSnap();
        setCopiedOk(true);
        window.setTimeout(() => setCopiedOk(false), 3000);
        const msg = '✅ 高清晒卡图已复制到剪贴板！';
        setInlineFeedback({ kind: 'ok', text: msg });
        onNotify(msg);
      } else {
        triggerBrowserDownload();
        const msg = '当前窗口受剪贴板权限限制，已尝试触发 PNG 下载（也可右键预览图 → 复制图像）';
        setInlineFeedback({ kind: 'warn', text: msg });
        onNotify(msg);
      }
    } catch (err) {
      const browserLastChance = await tryBrowserClipboardWrite();
      if (browserLastChance) {
        playShutterSnap();
        setCopiedOk(true);
        window.setTimeout(() => setCopiedOk(false), 3000);
        const msg = '✅ 高清晒卡图已复制到剪贴板！去微信或论坛直接 Cmd+V 粘贴即可';
        setInlineFeedback({ kind: 'ok', text: msg });
        onNotify(msg);
      } else {
        const msg = err instanceof Error ? err.message : '复制图片失败，请右键预览图复制或点击保存 PNG';
        setInlineFeedback({ kind: 'err', text: msg });
        onNotify(msg, 'err');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadPng = async () => {
    if (!previewDataUrl || rendering || busyAction) return;
    setBusyAction('save');
    setInlineFeedback(null);
    try {
      let savedPath: string | null | undefined = null;
      if (onExportPosterPng) {
        const res = await invokeBackendExport(false, true);
        if (res?.ok) {
          savedPath = res.saved_path;
        } else if (res?.error) {
          setInlineFeedback({ kind: 'err', text: `保存失败：${res.error}` });
          onNotify(res.error, 'err');
          return;
        }
      }
      if (runtimeMode === 'web' || !onExportPosterPng) {
        triggerBrowserDownload();
      }
      playShutterSnap();
      const msg = savedPath
        ? '✅ 高清 PNG 海报已保存到本地导出目录！'
        : '✅ 已触发高清 PNG 图片下载！';
      setInlineFeedback({ kind: 'ok', text: msg, savedPath });
      onNotify(savedPath ? `${msg} ${savedPath}` : msg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '保存 PNG 失败';
      setInlineFeedback({ kind: 'err', text: msg });
      onNotify(msg, 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const toggleMod = (key: keyof ShareModules) => {
    playPixelClick();
    setInlineFeedback(null);
    setModules((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/82 flex items-center justify-center p-2 sm:p-4">
      <div className="max-w-4xl w-full max-h-[94vh] bg-slate-950 border-4 border-amber-400 shadow-2xl flex flex-col overflow-hidden">
        {/* Hidden high-DPI renderer canvas */}
        <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

        {/* Header */}
        <div className="px-3.5 py-2.5 bg-slate-900 border-b-2 border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <ImageIcon className="w-4 h-4 text-amber-400 shrink-0" />
            <h3 className="font-black text-xs sm:text-base text-white truncate">
              晒卡分享图工坊 · 自由定制模块，一键复制到剪贴板
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white cursor-pointer shrink-0 p-0.5"
            aria-label="关闭晒卡工坊"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Inline Feedback Banner (always visible inside modal, never buried behind backdrop!) */}
        {inlineFeedback && (
          <div
            className={`px-3.5 py-2 border-b-2 text-xs font-bold flex flex-col gap-0.5 shrink-0 ${
              inlineFeedback.kind === 'ok'
                ? 'bg-emerald-950/90 border-emerald-500/70 text-emerald-100'
                : inlineFeedback.kind === 'warn'
                ? 'bg-amber-950/90 border-amber-500/70 text-amber-100'
                : 'bg-red-950/90 border-red-500/70 text-red-100'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span>{inlineFeedback.text}</span>
              <button
                type="button"
                onClick={() => setInlineFeedback(null)}
                className="text-white/70 hover:text-white cursor-pointer text-[11px] shrink-0"
              >
                ✕
              </button>
            </div>
            {inlineFeedback.savedPath && (
              <div className="text-[10.5px] font-mono text-white/80 break-all">
                本地路径：{inlineFeedback.savedPath}
              </div>
            )}
          </div>
        )}

        {/* Body: Preview first on narrow 418px sidepane; Left controls + Right preview on desktop */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 grid grid-cols-1 md:grid-cols-12 gap-3.5 items-start">
          {/* Controls Column */}
          <div className="order-2 md:order-1 md:col-span-5 space-y-3">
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
              <div className="text-[11px] font-mono text-purple-300 font-bold">ART & FOIL · 百变卡图与闪膜</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playPixelClick();
                    setUsePixelArt(true);
                    setLocalVariant((v) => v + 1);
                  }}
                  className="dex-key py-1.5 px-2 text-xs font-bold cursor-pointer"
                  title="在 24 只量化神兽 × 10 大生态 × 12 套异色间切换卡图"
                >
                  🎲 换像素神兽
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playPixelClick();
                    const cur = localFoil || getDefaultFoilCraft(card);
                    const idx = FOIL_CRAFTS.findIndex((f) => f.code === cur);
                    const next = FOIL_CRAFTS[(idx + 1) % FOIL_CRAFTS.length].code;
                    setLocalFoil(next);
                  }}
                  className="dex-key py-1.5 px-2 text-xs font-bold cursor-pointer"
                  title="切换海报顶栏全息闪膜工艺标签"
                >
                  ✨ 换全息闪膜
                </button>
              </div>
              {card.avatar_data_url && (
                <button
                  type="button"
                  onClick={() => {
                    playPixelClick();
                    setUsePixelArt((v) => !v);
                  }}
                  className="w-full py-1 px-2 text-[11px] font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 cursor-pointer"
                >
                  {usePixelArt ? '👤 切回真实论坛头像' : '👾 切到像素神兽卡图'}
                </button>
              )}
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

            {/* Primary Viral Actions */}
            <div className="space-y-2 pt-0.5">
              <button
                type="button"
                onClick={handleCopyImageToClipboard}
                disabled={rendering || !previewDataUrl || busyAction !== null}
                className={`w-full dex-key py-3 px-4 text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${
                  copiedOk ? 'dex-key-captured' : 'dex-key-gold'
                }`}
              >
                {busyAction === 'copy' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : copiedOk ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <ClipboardCopy className="w-4 h-4" />
                )}
                <span>
                  {busyAction === 'copy'
                    ? '正在写入高清图片到剪贴板...'
                    : copiedOk
                    ? '已写入剪贴板！去微信/论坛 Cmd+V 吧'
                    : '复制高清图片到剪贴板'}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={rendering || !previewDataUrl || busyAction !== null}
                  className="dex-key py-2 px-3 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {busyAction === 'save' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-sky-400" />
                  )}
                  <span>{busyAction === 'save' ? '保存中...' : '保存高清 PNG'}</span>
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

          {/* Live Rendered PNG <img> Preview Column (First on narrow sidepane!) */}
          <div className="order-1 md:order-2 md:col-span-7 flex flex-col items-center gap-2 bg-black/55 border-2 border-slate-800 p-2.5 sm:p-3 md:max-h-[74vh] md:overflow-y-auto">
            <div className="w-full flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
              <span className="inline-flex items-center gap-1.5 truncate">
                <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>
                  {rendering
                    ? '正在生成 2× 高清海报...'
                    : posterDims
                    ? `2× 高清 PNG (${posterDims.w}×${posterDims.h})`
                    : '实时高清预览'}
                </span>
              </span>
              <span className="text-[10px] text-emerald-300/90 shrink-0">支持右键复制图像</span>
            </div>

            {renderError ? (
              <div className="w-full p-4 bg-red-950/60 border border-red-500/60 text-xs text-red-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                <span>{renderError}</span>
              </div>
            ) : previewDataUrl ? (
              <img
                src={previewDataUrl}
                alt={`${card.username} 彩虹小图鉴晒卡海报`}
                className="w-full max-w-[440px] h-auto shadow-2xl border border-white/15 select-auto"
              />
            ) : (
              <div className="w-full py-16 flex flex-col items-center justify-center gap-2 text-xs text-slate-400 font-mono">
                <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
                <span>GENERATING POSTER...</span>
              </div>
            )}

            {/* Quick action shortcut visible right beneath preview on narrow sidepane (<768px) */}
            <div className="w-full grid grid-cols-2 gap-2 md:hidden pt-1">
              <button
                type="button"
                onClick={handleCopyImageToClipboard}
                disabled={rendering || !previewDataUrl || busyAction !== null}
                className={`dex-key py-2 px-2.5 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                  copiedOk ? 'dex-key-captured' : 'dex-key-gold'
                }`}
              >
                {busyAction === 'copy' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : copiedOk ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <ClipboardCopy className="w-3.5 h-3.5" />
                )}
                <span>{copiedOk ? '已复制图片！' : '复制图片'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={rendering || !previewDataUrl || busyAction !== null}
                className="dex-key py-2 px-2.5 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-sky-400" />
                <span>保存 PNG</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
