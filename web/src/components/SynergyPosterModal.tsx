import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ClipboardCopy,
  Download,
  HeartHandshake,
  Loader2,
  X,
} from 'lucide-react';
import {
  ELEMENT_COLORS,
  MARKET_DOMAIN_COLORS,
  RARITY_COLORS,
} from './TcgCard3D';
import { resolvePixelArtSpec } from './PixelCreatureArt';
import type { PosterExportResult } from './SharePosterModal';
import { playPixelClick, playShutterSnap } from '../sound';
import type { GodProfile, MarketDomainCode, RadarStats, RarityCode, SynergyDetail } from '../types';

interface SynergyPosterModalProps {
  cardA: GodProfile;
  cardB: GodProfile;
  synergy: SynergyDetail;
  artVariantA?: number;
  artVariantB?: number;
  runtimeMode?: 'mcp-app' | 'web';
  onExportPosterPng?: (opts: {
    png_base64: string;
    filename: string;
    copy_to_clipboard: boolean;
    save_to_disk: boolean;
  }) => Promise<PosterExportResult>;
  onClose: () => void;
  onNotify: (text: string, kind?: 'ok' | 'err') => void;
}

const FONT_STACK =
  '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const MONO_STACK = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

const RADAR_AXES: { key: keyof RadarStats; label: string }[] = [
  { key: 'strategy', label: '策略' },
  { key: 'engineering', label: '工程' },
  { key: 'influence', label: '人气' },
  { key: 'stamina', label: '肝度' },
  { key: 'rigor', label: '严谨' },
  { key: 'charm', label: '口碑' },
];

function fitLine(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean || maxW <= 12) return '';
  if (ctx.measureText(clean).width <= maxW) return clean;
  let lo = 0;
  let hi = clean.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(clean.slice(0, mid).trimEnd() + '…').width <= maxW) lo = mid;
    else hi = mid - 1;
  }
  return lo > 0 ? clean.slice(0, lo).trimEnd() + '…' : '…';
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean || maxW <= 12 || maxLines <= 0) return [];
  const tokens = clean.match(/[A-Za-z0-9_./+-]+|\s|./g) || [];
  const out: string[] = [];
  let cur = '';
  for (const tok of tokens) {
    const test = cur + tok;
    if (ctx.measureText(test).width > maxW && cur.trim()) {
      out.push(cur.trimEnd());
      cur = tok.trimStart();
      if (out.length >= maxLines) {
        out[out.length - 1] = fitLine(ctx, out[out.length - 1] + '…', maxW);
        return out;
      }
    } else {
      cur = test;
    }
  }
  if (cur.trim() && out.length < maxLines) out.push(fitLine(ctx, cur.trim(), maxW));
  return out;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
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

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    let doneFlag = false;
    const finish = (img: HTMLImageElement | null) => {
      if (doneFlag) return;
      doneFlag = true;
      resolve(img);
    };
    const t = window.setTimeout(() => finish(null), 3500);
    const img = new Image();
    if (!src.startsWith('data:')) img.crossOrigin = 'anonymous';
    img.onload = () => {
      window.clearTimeout(t);
      finish(img.naturalWidth > 0 ? img : null);
    };
    img.onerror = () => {
      window.clearTimeout(t);
      finish(null);
    };
    img.src = src;
  });
}

function drawMiniPixelPortrait(
  ctx: CanvasRenderingContext2D,
  card: GodProfile,
  x: number,
  y: number,
  size: number,
  c1: string,
  c2: string,
  variant: number
) {
  ctx.save();
  roundRect(ctx, x, y, size, size, 8);
  ctx.clip();
  const spec = resolvePixelArtSpec(card, c1, c2, variant);
  const g = ctx.createLinearGradient(x, y, x, y + size);
  g.addColorStop(0, '#090d1e');
  g.addColorStop(0.6, `${c1}44`);
  g.addColorStop(1, '#070b14');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, size, size);

  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 8; i++) {
    ctx.globalAlpha = 0.65;
    ctx.fillRect(
      x + ((spec.seed * (i + 3) * 17) % (size - 12)) + 6,
      y + ((spec.seed * (i + 5) * 11) % Math.floor(size * 0.45)) + 6,
      2,
      2
    );
  }
  ctx.globalAlpha = 1;

  const px = Math.floor((size * 0.66) / 16);
  const sprW = px * 16;
  const sx = Math.round(x + (size - sprW) / 2);
  const sy = Math.round(y + (size - sprW) / 2 - 4);
  ctx.imageSmoothingEnabled = false;
  spec.creature.matrix.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx++) {
      const ch = row[rx];
      if (ch === '.') continue;
      ctx.fillStyle = spec.palette[ch] || c1;
      ctx.fillRect(sx + rx * px, sy + ry * px, px, px);
    }
  });

  ctx.fillStyle = 'rgba(6, 10, 20, 0.85)';
  ctx.fillRect(x + 4, y + size - 18, size - 8, 14);
  ctx.fillStyle = spec.isShiny ? '#fef08a' : '#cbd5e1';
  ctx.font = `700 8.5px ${MONO_STACK}`;
  ctx.fillText(
    fitLine(ctx, `${spec.isShiny ? '★' : ''}${spec.creature.name}·${spec.biomeLabel}`, size - 12),
    x + 6,
    y + size - 8
  );
  ctx.restore();
}

function paintSynergyCanvas(
  canvas: HTMLCanvasElement,
  cardA: GodProfile,
  cardB: GodProfile,
  synergy: SynergyDetail,
  imgA: HTMLImageElement | null,
  imgB: HTMLImageElement | null,
  varA: number,
  varB: number
): { width: number; height: number } {
  const W = 620;
  const pad = 26;
  const innerW = W - pad * 2;
  const elemA = ELEMENT_COLORS[cardA.primary_type] || ELEMENT_COLORS['工程系'];
  const elemB = ELEMENT_COLORS[cardB.primary_type] || ELEMENT_COLORS['多因子系'];
  const tierA = (['UR', 'SSR', 'SR', 'R', 'N'].includes(cardA.tier) ? cardA.tier : 'R') as RarityCode;
  const tierB = (['UR', 'SSR', 'SR', 'R', 'N'].includes(cardB.tier) ? cardB.tier : 'R') as RarityCode;

  const roadmap = (synergy.roadmap || []).slice(0, 4);
  const roadmapH = roadmap.length > 0 ? 38 + roadmap.length * 44 : 0;
  const totalH = 26 + 44 + 216 + 14 + 224 + 14 + (roadmapH > 0 ? roadmapH + 14 : 0) + 52;

  const dpr = 2;
  canvas.width = W * dpr;
  canvas.height = totalH * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法初始化双人海报画布');
  ctx.scale(dpr, dpr);

  // Outer Rainbow-Gold Synergy Foil Border
  const borderGrad = ctx.createLinearGradient(0, 0, W, totalH);
  borderGrad.addColorStop(0, '#38bdf8');
  borderGrad.addColorStop(0.32, '#c084fc');
  borderGrad.addColorStop(0.68, '#fbbf24');
  borderGrad.addColorStop(1, '#34d399');
  ctx.fillStyle = borderGrad;
  ctx.fillRect(0, 0, W, totalH);

  // Inner Dark Obsidian Card Canvas
  roundRect(ctx, 10, 10, W - 20, totalH - 20, 14);
  const bg = ctx.createLinearGradient(0, 10, 0, totalH - 10);
  bg.addColorStop(0, '#10142a');
  bg.addColorStop(0.5, '#090d1b');
  bg.addColorStop(1, '#060811');
  ctx.fillStyle = bg;
  ctx.fill();

  let y = 26;

  // 1. Top Brand Header
  ctx.fillStyle = '#c084fc';
  ctx.font = `900 12px ${MONO_STACK}`;
  ctx.fillText('RAINBOW QUANT DEX · SYNERGY DUO BOND CARD', pad, y + 16);

  const scoreTag = `⚡ 契合度 ${synergy.synergy_score}%`;
  ctx.font = `900 13px ${FONT_STACK}`;
  const stW = ctx.measureText(scoreTag).width + 20;
  roundRect(ctx, W - pad - stW, y, stW, 24, 4);
  ctx.fillStyle = borderGrad;
  ctx.fill();
  ctx.fillStyle = '#090d16';
  ctx.fillText(scoreTag, W - pad - stW + 10, y + 16.5);

  y += 32;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(pad, y, innerW, 2);
  y += 12;

  // 2. Dual Hero VS / Bond Stage (216px tall)
  roundRect(ctx, pad, y, innerW, 216, 10);
  const stageGrad = ctx.createLinearGradient(pad, y, W - pad, y + 216);
  stageGrad.addColorStop(0, `${elemA.deep}55`);
  stageGrad.addColorStop(0.5, 'rgba(15, 23, 42, 0.92)');
  stageGrad.addColorStop(1, `${elemB.deep}55`);
  ctx.fillStyle = stageGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(192, 132, 252, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const drawHeroSide = (
    card: GodProfile,
    img: HTMLImageElement | null,
    elem: { main: string; deep: string },
    tier: RarityCode,
    varIdx: number,
    cx: number
  ) => {
    const pSize = 112;
    const px = cx - pSize / 2;
    const py = y + 16;
    if (img) {
      ctx.save();
      roundRect(ctx, px, py, pSize, pSize, 8);
      ctx.clip();
      const s = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
      ctx.drawImage(
        img,
        ((img.naturalWidth || img.width) - s) / 2,
        ((img.naturalHeight || img.height) - s) / 2,
        s,
        s,
        px,
        py,
        pSize,
        pSize
      );
      ctx.restore();
    } else {
      drawMiniPixelPortrait(ctx, card, px, py, pSize, elem.main, '#fbbf24', varIdx);
    }
    ctx.strokeStyle = elem.main;
    ctx.lineWidth = 2.6;
    roundRect(ctx, px, py, pSize, pSize, 8);
    ctx.stroke();

    // Tier pill
    const rInfo = RARITY_COLORS[tier];
    ctx.font = `900 10px ${MONO_STACK}`;
    const tbW = ctx.measureText(tier).width + 12;
    roundRect(ctx, px + 5, py + 5, tbW, 17, 3);
    ctx.fillStyle = rInfo.solid;
    ctx.fill();
    ctx.fillStyle = '#090d16';
    ctx.fillText(tier, px + 11, py + 17);

    // Name, Epithet, Domain
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 16px ${FONT_STACK}`;
    ctx.fillText(fitLine(ctx, card.username || '', 195), cx, py + pSize + 22);

    ctx.fillStyle = elem.main;
    ctx.font = `800 11.5px ${FONT_STACK}`;
    ctx.fillText(fitLine(ctx, `「${card.title_epithet || ''}」`, 195), cx, py + pSize + 40);

    const domCode = (card.market_domain || 'B圈') as MarketDomainCode;
    const domColor = MARKET_DOMAIN_COLORS[domCode]?.color || '#38bdf8';
    ctx.fillStyle = domColor;
    ctx.font = `700 10.5px ${MONO_STACK}`;
    ctx.fillText(fitLine(ctx, `${domCode} · ${card.primary_type}`, 195), cx, py + pSize + 57);
    ctx.textAlign = 'left';
  };

  drawHeroSide(cardA, imgA, elemA, tierA, varA, pad + 116);
  drawHeroSide(cardB, imgB, elemB, tierB, varB, W - pad - 116);

  // Center Glowing Synergy Emblem
  const midX = W / 2;
  const midY = y + 76;
  ctx.beginPath();
  ctx.arc(midX, midY, 34, 0, Math.PI * 2);
  ctx.fillStyle = '#090d1b';
  ctx.fill();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fef08a';
  ctx.font = `900 19px ${MONO_STACK}`;
  ctx.fillText(`${synergy.synergy_score}%`, midX, midY + 5);
  ctx.fillStyle = '#c084fc';
  ctx.font = `800 9.5px ${FONT_STACK}`;
  ctx.fillText('⚡ 羁绊合体', midX, midY + 20);

  // Bond Title Pill below center emblem
  const bondLabel = fitLine(ctx, `✦ ${synergy.bond_title}`, 176);
  ctx.font = `900 11.5px ${FONT_STACK}`;
  const bW = Math.min(186, ctx.measureText(bondLabel).width + 18);
  roundRect(ctx, midX - bW / 2, y + 124, bW, 24, 5);
  ctx.fillStyle = 'rgba(192, 132, 252, 0.25)';
  ctx.fill();
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#fef08a';
  ctx.fillText(bondLabel, midX, y + 140);
  if ((synergy.sovereign_bonus || 0) > 0) {
    ctx.fillStyle = '#fbbf24';
    ctx.font = `800 10px ${MONO_STACK}`;
    ctx.fillText(`👑 尊享加成 +${synergy.sovereign_bonus}`, midX, y + 166);
  }
  ctx.textAlign = 'left';

  y += 216 + 14;

  // 3. Dual Overlapping 6D Radar + Complements (224px tall)
  roundRect(ctx, pad, y, innerW, 224, 10);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const rCx = pad + 122;
  const rCy = y + 114;
  const rad = 64;

  [0.34, 0.67, 1].forEach((sc) => {
    ctx.beginPath();
    RADAR_AXES.forEach((_, i) => {
      const ang = -Math.PI / 2 + (i * Math.PI) / 3;
      const px = rCx + rad * sc * Math.cos(ang);
      const py = rCy + rad * sc * Math.sin(ang);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  const drawPoly = (radar: RadarStats, stroke: string, fill: string, dashed: boolean) => {
    ctx.save();
    if (dashed) ctx.setLineDash([5, 3]);
    ctx.beginPath();
    RADAR_AXES.forEach((ax, i) => {
      const ang = -Math.PI / 2 + (i * Math.PI) / 3;
      const v = Math.max(20, Math.min(100, Number(radar?.[ax.key] ?? 65))) / 100;
      const px = rCx + rad * v * Math.cos(ang);
      const py = rCy + rad * v * Math.sin(ang);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
  };

  drawPoly(cardB.radar, '#fbbf24', 'rgba(251, 191, 36, 0.22)', true);
  drawPoly(cardA.radar, elemA.main, `${elemA.main}40`, false);

  RADAR_AXES.forEach((ax, i) => {
    const ang = -Math.PI / 2 + (i * Math.PI) / 3;
    const lx = rCx + (rad + 22) * Math.cos(ang);
    const ly = rCy + (rad + 18) * Math.sin(ang);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `700 10.5px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.fillText(ax.label, lx, ly + 4);
  });
  ctx.textAlign = 'left';

  // Legend below radar
  ctx.font = `800 10px ${FONT_STACK}`;
  ctx.fillStyle = elemA.main;
  ctx.fillText(`■ ${fitLine(ctx, cardA.username, 90)}`, pad + 18, y + 210);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText(`┅ ${fitLine(ctx, cardB.username, 90)}`, pad + 126, y + 210);

  // Right column: Complements & Envelope Avg
  const cxR = pad + 248;
  const cwR = innerW - 262;
  ctx.fillStyle = '#38bdf8';
  ctx.font = `900 13px ${FONT_STACK}`;
  ctx.fillText(`⚔ 双人互补亮点 · 联合战力均分 ${synergy.team_envelope_avg}`, cxR, y + 32);

  let cyLine = y + 56;
  ctx.font = `12px ${FONT_STACK}`;
  (synergy.complements || []).slice(0, 4).forEach((comp) => {
    const ls = wrapLines(ctx, `• ${comp}`, cwR, 2);
    ctx.fillStyle = '#e2e8f0';
    ls.forEach((ln) => {
      if (cyLine < y + 206) {
        ctx.fillText(ln, cxR, cyLine);
        cyLine += 18;
      }
    });
    cyLine += 5;
  });

  y += 224 + 14;

  // 4. Joint 4-Step Reading Roadmap
  if (roadmap.length > 0) {
    roundRect(ctx, pad, y, innerW, roadmapH, 10);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#34d399';
    ctx.font = `900 12.5px ${FONT_STACK}`;
    ctx.fillText(`📖 合体联学必读路线（${cardA.username} × ${cardB.username}）`, pad + 14, y + 24);

    roadmap.forEach((st, idx) => {
      const ry = y + 34 + idx * 44;
      roundRect(ctx, pad + 12, ry, innerW - 24, 36, 5);
      ctx.fillStyle = 'rgba(6, 10, 20, 0.78)';
      ctx.fill();
      ctx.fillStyle = st.author === cardA.username ? elemA.main : '#fbbf24';
      ctx.fillRect(pad + 12, ry, 4, 36);

      ctx.fillStyle = '#fbbf24';
      ctx.font = `800 10.5px ${MONO_STACK}`;
      const pl = fitLine(ctx, st.power_label || '', 130);
      const pw = ctx.measureText(pl).width;
      ctx.fillText(pl, W - pad - 20 - pw, ry + 22);

      ctx.fillStyle = '#ffffff';
      ctx.font = `800 12px ${FONT_STACK}`;
      ctx.fillText(
        fitLine(ctx, `STEP ${st.step} [${st.author}] ${st.move_name || st.thread_title}`, innerW - 48 - pw - 8),
        pad + 22,
        ry + 22
      );
    });
    y += roadmapH + 14;
  }

  // 5. Viral Watermark Footer
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(pad, y, innerW, 1.5);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 14.5px ${FONT_STACK}`;
  ctx.fillText('🌈 彩虹小图鉴 · 双人羁绊合体战卡', pad, y + 25);
  ctx.fillStyle = '#fbbf24';
  ctx.font = `700 11px ${FONT_STACK}`;
  const sl = '去成为量化社交大师吧！捕获论坛里的每一位量化宝贝';
  ctx.fillText(sl, W - pad - ctx.measureText(sl).width, y + 24);

  return { width: canvas.width, height: canvas.height };
}

export default function SynergyPosterModal({
  cardA,
  cardB,
  synergy,
  artVariantA = 0,
  artVariantB = 0,
  runtimeMode = 'mcp-app',
  onExportPosterPng,
  onClose,
  onNotify,
}: SynergyPosterModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [usePixelArt, setUsePixelArt] = useState<boolean>(!cardA.avatar_data_url && !cardB.avatar_data_url);
  const [varA, setVarA] = useState<number>(artVariantA);
  const [varB, setVarB] = useState<number>(artVariantB);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [rendering, setRendering] = useState<boolean>(true);
  const [busy, setBusy] = useState<'copy' | 'save' | null>(null);
  const [copiedOk, setCopiedOk] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string; path?: string | null } | null>(null);

  const filename = `彩虹小图鉴_羁绊合体_${cardA.username}_x_${cardB.username}.png`;

  useEffect(() => {
    let cancelled = false;
    const paint = async () => {
      const cv = canvasRef.current;
      if (!cv) return;
      setRendering(true);
      try {
        const [imgA, imgB] = await Promise.all([
          !usePixelArt && cardA.avatar_data_url ? loadImg(cardA.avatar_data_url) : Promise.resolve(null),
          !usePixelArt && cardB.avatar_data_url ? loadImg(cardB.avatar_data_url) : Promise.resolve(null),
        ]);
        if (cancelled) return;
        paintSynergyCanvas(cv, cardA, cardB, synergy, imgA, imgB, varA, varB);
        let url = '';
        try {
          url = cv.toDataURL('image/png');
        } catch {
          paintSynergyCanvas(cv, cardA, cardB, synergy, null, null, varA, varB);
          url = cv.toDataURL('image/png');
        }
        if (!cancelled) setPreviewUrl(url);
      } catch (e) {
        if (!cancelled) setFeedback({ kind: 'err', text: e instanceof Error ? e.message : '绘制失败' });
      } finally {
        if (!cancelled) setRendering(false);
      }
    };
    paint();
    return () => {
      cancelled = true;
    };
  }, [cardA, cardB, synergy, usePixelArt, varA, varB]);

  const handleExport = async (mode: 'copy' | 'save') => {
    if (!previewUrl || busy) return;
    setBusy(mode);
    setFeedback(null);
    try {
      const res = onExportPosterPng
        ? await onExportPosterPng({
            png_base64: previewUrl,
            filename,
            copy_to_clipboard: mode === 'copy',
            save_to_disk: true,
          })
        : null;

      if (mode === 'copy') {
        if (res?.copied) {
          playShutterSnap();
          setCopiedOk(true);
          setTimeout(() => setCopiedOk(false), 2600);
          const msg = '✅ 双人羁绊合体海报已复制到剪贴板，去论坛直接 Cmd+V 粘贴！';
          setFeedback({ kind: 'ok', text: msg, path: res.saved_path });
          onNotify(msg);
        } else {
          const msg = res?.saved_path
            ? `已保存到本地（剪贴板受限），路径：${res.saved_path}`
            : '请右键上方预览图选择「复制图片」或点击保存 PNG。';
          setFeedback({ kind: 'ok', text: msg, path: res?.saved_path });
          onNotify(msg);
        }
      } else {
        if (runtimeMode === 'web' || !res?.saved_path) {
          const a = document.createElement('a');
          a.download = filename;
          a.href = previewUrl;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        }
        playShutterSnap();
        const msg = res?.saved_path ? '✅ 双人羁绊高清 PNG 已保存到本地！' : '✅ 已触发高清 PNG 下载！';
        setFeedback({ kind: 'ok', text: msg, path: res?.saved_path });
        onNotify(msg);
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/82 flex items-center justify-center p-2 sm:p-4">
      <div className="max-w-3xl w-full max-h-[94vh] bg-slate-950 border-4 border-purple-400 shadow-2xl flex flex-col overflow-hidden">
        <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
        <div className="px-3.5 py-2.5 bg-slate-900 border-b-2 border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <HeartHandshake className="w-4 h-4 text-purple-300 shrink-0" />
            <h3 className="font-black text-xs sm:text-base text-white truncate">
              双人羁绊合体海报 · {cardA.username} × {cardB.username}（{synergy.synergy_score}%）
            </h3>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer p-0.5">
            <X className="w-5 h-5" />
          </button>
        </div>

        {feedback && (
          <div
            className={`px-3.5 py-2 border-b-2 text-xs font-bold shrink-0 ${
              feedback.kind === 'ok'
                ? 'bg-emerald-950/90 border-emerald-500/70 text-emerald-100'
                : 'bg-red-950/90 border-red-500/70 text-red-100'
            }`}
          >
            <div>{feedback.text}</div>
            {feedback.path && <div className="text-[10.5px] font-mono text-white/80 break-all mt-0.5">{feedback.path}</div>}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  playPixelClick();
                  setUsePixelArt(true);
                  setVarA((v) => v + 1);
                  setVarB((v) => v + 1);
                }}
                className="dex-key text-xs font-bold px-2.5 py-1.5 cursor-pointer"
              >
                🎲 双人换像素神兽
              </button>
              {(cardA.avatar_data_url || cardB.avatar_data_url) && (
                <button
                  type="button"
                  onClick={() => {
                    playPixelClick();
                    setUsePixelArt((v) => !v);
                  }}
                  className="dex-key text-xs font-bold px-2.5 py-1.5 cursor-pointer"
                >
                  {usePixelArt ? '👤 切回真实头像' : '👾 切到像素神兽'}
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={rendering || Boolean(busy)}
                onClick={() => handleExport('copy')}
                className="dex-key dex-key-gold text-xs font-black px-3 py-1.5 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {busy === 'copy' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : copiedOk ? <Check className="w-3.5 h-3.5" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
                <span>{copiedOk ? '已复制！去粘贴' : '一键复制合体海报'}</span>
              </button>
              <button
                type="button"
                disabled={rendering || Boolean(busy)}
                onClick={() => handleExport('save')}
                className="dex-key dex-key-active text-xs font-black px-3 py-1.5 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {busy === 'save' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                <span>保存 PNG</span>
              </button>
            </div>
          </div>

          <div className="bg-black/75 border-2 border-slate-800 p-2 flex items-center justify-center min-h-[260px]">
            {rendering ? (
              <div className="text-xs font-mono text-purple-300 flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>正在合成 2x 高清双人羁绊战卡...</span>
              </div>
            ) : previewUrl ? (
              <img src={previewUrl} alt="双人羁绊合体海报" className="max-w-full max-h-[62vh] object-contain shadow-2xl" />
            ) : (
              <div className="text-xs text-red-300 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" />
                <span>未能生成预览图</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
