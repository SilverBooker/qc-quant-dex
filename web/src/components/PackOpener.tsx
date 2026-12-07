import React, { useMemo, useRef, useState } from 'react';
import { ArrowRight, Dices, RotateCcw, Scissors, Sparkles, Target, Zap } from 'lucide-react';
import TcgCard3D, {
  RARITY_COLORS,
  getDefaultFoilCraft,
  getFoilCraftLabel,
} from './TcgCard3D';
import { PixelPokeballIcon } from './PixelCreatureArt';
import { playPackCharge, playPackReveal, playPixelClick, playSovereignFanfare } from '../sound';
import type { EncounterItem, GodProfile, PackTheme, PokeballCode, RarityCode, SpecialRoleCode } from '../types';

const DEFAULT_PACKS: PackTheme[] = [
  {
    code: 'hall_of_fame',
    series: 'VOL.01',
    label: '分享会封神包',
    domain_tag: '全坛',
    tagline: '策略分享会殿堂 · 金银葫芦神兽高爆池',
    query: '',
    essence: false,
    color: '#f59e0b',
    accent: '#dc2626',
    ball: 'master',
  },
  {
    code: 'crypto_neutral',
    series: 'VOL.02',
    label: 'B圈选币中性包',
    domain_tag: 'B圈',
    tagline: '保温杯多空错配 · 资金费率 · 浪淘沙/沧浪亭',
    query: '选币',
    essence: true,
    color: '#f59e0b',
    accent: '#7c3aed',
    ball: 'ultra',
  },
  {
    code: 'ashare_alpha',
    series: 'VOL.03',
    label: '大A千因子轮动包',
    domain_tag: 'A股',
    tagline: '千因子选股 · 小市值/概念分域 · 风火轮动/凌烟阁',
    query: '选股',
    essence: true,
    color: '#ef4444',
    accent: '#991b1b',
    ball: 'ultra',
  },
  {
    code: 'scientist_lab',
    series: 'VOL.04',
    label: '科学家秘境包',
    domain_tag: '科学家',
    tagline: '科学家船队 · PerpDEX · 链上执行与微结构',
    query: '科学家',
    essence: false,
    color: '#06b6d4',
    accent: '#1e3a8a',
    ball: 'master',
  },
  {
    code: 'rainbow_mcp',
    series: 'VOL.05',
    label: '彩虹MCP进化包',
    domain_tag: 'AI生态',
    tagline: '官方MCP大赛 · Agent Skill · AI自动化投研',
    query: 'MCP',
    essence: false,
    color: '#38bdf8',
    accent: '#a855f7',
    ball: 'great',
  },
  {
    code: 'tooling_forge',
    series: 'VOL.06',
    label: '开源外挂工坊包',
    domain_tag: '工程',
    tagline: '马代查看器 · Polars零侵入加速 · 实盘监控看板',
    query: '外挂',
    essence: false,
    color: '#0ea5e9',
    accent: '#0f766e',
    ball: 'great',
  },
  {
    code: 'timing_risk',
    series: 'VOL.07',
    label: '仓管择时风控包',
    domain_tag: '风控',
    tagline: '牛熊温度计 · 均线/流动性择时 · 多策略仓管',
    query: '择时',
    essence: true,
    color: '#10b981',
    accent: '#b45309',
    ball: 'ultra',
  },
  {
    code: 'lore_academy',
    series: 'VOL.08',
    label: '万字书院布道包',
    domain_tag: '方法论',
    tagline: '万字软知识 · 小白搓因子攻略 · 体系化复盘',
    query: '小白',
    essence: true,
    color: '#a855f7',
    accent: '#ec4899',
    ball: 'great',
  },
  {
    code: 'live_pulse',
    series: 'VOL.09',
    label: '实时热帖新星盲盒',
    domain_tag: '最新',
    tagline: '今日论坛最鲜活发帖 · 抢先捕获明日黑马宝贝',
    query: '',
    order: 'latest',
    essence: false,
    color: '#22c55e',
    accent: '#0284c7',
    ball: 'poke',
  },
];

type Phase = 'sealed' | 'charging' | 'cracking' | 'burst' | 'revealed';

interface PackOpenerProps {
  packs?: PackTheme[];
  encounters: EncounterItem[];
  replayCard?: GodProfile | null;
  onClearReplay?: () => void;
  onOpenPack: (
    packType: string,
    targetQuery?: string
  ) => Promise<{
    ok: boolean;
    card?: GodProfile;
    is_new_unlock?: boolean;
    pack_label?: string;
    hit_thread_title?: string;
    error?: string;
  }>;
  onSelectCardInDex: (authorId: string) => void;
  onUploadAvatar: (authorId: string, dataUrl: string) => void;
  onUploadAvatarUrl?: (authorId: string, url: string) => void;
  onCaptureCard?: (card: GodProfile) => Promise<void>;
  onSyncRoles?: () => void;
}

const RARITY_TEASE_COPY: Record<RarityCode, { title: string; pillar: string; burst: string }> = {
  UR: {
    title: '⚡ 极高能虹彩波动 · 出 UR 虹彩神卡了！！',
    pillar:
      'linear-gradient(180deg, rgba(255,95,109,0.95), rgba(255,195,113,0.95), rgba(71,228,149,0.95), rgba(56,189,248,0.95), rgba(192,132,252,0.95))',
    burst: '#fbbf24',
  },
  SSR: {
    title: '⚡ 灿金传说光柱 · 出金了 SSR！！',
    pillar: 'linear-gradient(180deg, #ffffff, #fef08a, #f59e0b, #d97706)',
    burst: '#f59e0b',
  },
  SR: {
    title: '✨ 星辉紫青跃迁 · SR 典藏降临！',
    pillar: 'linear-gradient(180deg, #ffffff, #e879f9, #818cf8, #38bdf8)',
    burst: '#c084fc',
  },
  R: {
    title: '✦ 银闪共振 · R 精锐现身',
    pillar: 'linear-gradient(180deg, #ffffff, #bae6fd, #38bdf8)',
    burst: '#38bdf8',
  },
  N: {
    title: '✦ 训练家信号锁定',
    pillar: 'linear-gradient(180deg, #ffffff, #cbd5e1, #94a3b8)',
    burst: '#cbd5e1',
  },
};

export default function PackOpener({
  packs,
  encounters,
  replayCard,
  onClearReplay,
  onOpenPack,
  onSelectCardInDex,
  onUploadAvatar,
  onUploadAvatarUrl,
  onCaptureCard,
  onSyncRoles,
}: PackOpenerProps) {
  const packList = packs && packs.length > 0 ? packs : DEFAULT_PACKS;
  const [selectedPack, setSelectedPack] = useState<string>(packList[0]?.code || 'hall_of_fame');
  const [customTarget, setCustomTarget] = useState<string>('');
  const [phase, setPhase] = useState<Phase>('sealed');
  const [pulledCard, setPulledCard] = useState<GodProfile | null>(null);
  const [pulledMeta, setPulledMeta] = useState<{ packLabel: string; hitTitle: string }>({
    packLabel: '',
    hitTitle: '',
  });
  const [isNewPull, setIsNewPull] = useState<boolean>(false);
  const [flipped, setFlipped] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const packRef = useRef<HTMLDivElement | null>(null);
  const [packTilt, setPackTilt] = useState({ rx: 0, ry: 0, hovering: false });
  const [slicePct, setSlicePct] = useState<number>(0);
  const slicingRef = useRef<boolean>(false);
  const sliceStartRef = useRef<number>(0);

  const activeTheme = useMemo(() => {
    if (replayCard) {
      return {
        code: 'replay',
        series: 'REPLAY',
        label: `${replayCard.username} · 限定返场包`,
        domain_tag: replayCard.market_domain || '全坛',
        tagline: `重温 ${replayCard.dex_no} 开包降临高光时刻`,
        color: RARITY_COLORS[(replayCard.tier || 'UR') as RarityCode]?.solid || '#f59e0b',
        accent: '#312e81',
        ball: (replayCard.pokeball_type || 'master') as PokeballCode,
      };
    }
    if (customTarget.trim()) {
      return {
        code: 'custom',
        series: 'MASTER',
        label: '大师球定向召唤包',
        domain_tag: '定向',
        tagline: `精准锁定目标「${customTarget.trim()}」`,
        color: '#a855f7',
        accent: '#ec4899',
        ball: 'master' as PokeballCode,
      };
    }
    const found = packList.find((p) => p.code === selectedPack) || packList[0];
    return {
      ...found,
      series: found.series || 'VOL.01',
      domain_tag: found.domain_tag || '全坛',
      tagline: found.tagline || '量化小讲堂主题生态卡包',
      accent: found.accent || '#1e1b4b',
      ball: (found.ball || 'ultra') as PokeballCode,
    };
  }, [packList, selectedPack, customTarget, replayCard]);

  const particles = useMemo(() => {
    const palette = ['#fbbf24', '#38bdf8', '#c084fc', '#47e495', '#fb7185', '#fef08a', '#ffffff'];
    return Array.from({ length: 36 }, (_, i) => {
      const ang = (i / 36) * Math.PI * 2 + (i % 2) * 0.08;
      const dist = 105 + (i % 4) * 52;
      return {
        id: i,
        px: `${Math.round(Math.cos(ang) * dist)}px`,
        py: `${Math.round(Math.sin(ang) * dist)}px`,
        color: palette[i % palette.length],
        w: i % 3 === 0 ? 10 : 6,
        h: i % 3 === 0 ? 5 : 6,
      };
    });
  }, []);

  const triggerOpen = async (overrideTarget?: string, overridePackCode?: string) => {
    if (phase !== 'sealed' && phase !== 'revealed') return;
    setErrorMsg(null);
    setFlipped(false);
    setSlicePct(100);
    setPhase('charging');
    playPackCharge();

    const minChargeDelay = new Promise((r) => setTimeout(r, 560));

    let resultCard: GodProfile | null = null;
    let isNew = false;
    let pLabel = activeTheme.label;
    let hTitle = '';

    if (replayCard && !overrideTarget && !overridePackCode) {
      await minChargeDelay;
      resultCard = replayCard;
      isNew = false;
      pLabel = `${replayCard.username} · 限定返场包`;
    } else {
      const target = overrideTarget !== undefined ? overrideTarget : customTarget.trim();
      const chosenCode = overridePackCode || (target ? 'custom' : selectedPack);
      const [res] = await Promise.all([onOpenPack(chosenCode, target), minChargeDelay]);
      if (!res.ok || !res.card) {
        setPhase('sealed');
        setSlicePct(0);
        setErrorMsg(res.error || '拆包未获取到作者，请确认本机 qc 已登录');
        return;
      }
      resultCard = res.card;
      isNew = Boolean(res.is_new_unlock);
      pLabel = res.pack_label || activeTheme.label;
      hTitle = res.hit_thread_title || '';
    }

    setPulledCard(resultCard);
    setPulledMeta({ packLabel: pLabel, hitTitle: hTitle });
    setIsNewPull(isNew);

    setPhase('cracking');
    const pulledTier = (['UR', 'SSR', 'SR', 'R', 'N'].includes(resultCard.tier)
      ? resultCard.tier
      : 'SR') as RarityCode;

    setTimeout(() => {
      setPhase('burst');
      const role = resultCard?.special_role as SpecialRoleCode | undefined;
      if (role) {
        playSovereignFanfare(role);
      } else {
        playPackReveal(pulledTier);
      }
      setTimeout(() => {
        setPhase('revealed');
      }, 420);
    }, 680);
  };

  const handleRandomMysteryPack = () => {
    if (phase !== 'sealed' && phase !== 'revealed') return;
    playPixelClick();
    onClearReplay?.();
    setCustomTarget('');
    const pick = packList[Math.floor(Math.random() * packList.length)];
    if (pick) {
      setSelectedPack(pick.code);
      triggerOpen('', pick.code);
    }
  };

  const resetPack = () => {
    playPixelClick();
    setPhase('sealed');
    setPulledCard(null);
    setFlipped(false);
    setSlicePct(0);
    setErrorMsg(null);
    onClearReplay?.();
  };

  const pulledRarity: RarityCode = (pulledCard?.tier && ['UR', 'SSR', 'SR', 'R', 'N'].includes(pulledCard.tier)
    ? pulledCard.tier
    : 'SR') as RarityCode;
  const rInfo = RARITY_COLORS[pulledRarity];
  const tease = RARITY_TEASE_COPY[pulledRarity];

  return (
    <div className="space-y-4">
      {/* QuantClass Forum Ecosystem Booster Pack Shelf (VOL.01 ~ VOL.09) */}
      <div className="dex-lcd p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-mono text-amber-300 font-bold tracking-wider">
            QUANTCLASS PACK SHOP · 量化小讲堂 9 大生态卡包货架（独立生态卡池）
          </div>
          <button
            type="button"
            onClick={handleRandomMysteryPack}
            disabled={phase === 'charging' || phase === 'cracking' || phase === 'burst'}
            className="dex-key dex-key-gold text-[11px] font-black px-3 py-1 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            title="随机挑选一包量化小讲堂生态卡包直接撕开！"
          >
            <Dices className="w-3.5 h-3.5" />
            <span>随机盲抽一包</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {packList.map((pk) => {
            const active = !replayCard && !customTarget.trim() && selectedPack === pk.code;
            return (
              <button
                key={pk.code}
                type="button"
                onClick={() => {
                  playPixelClick();
                  onClearReplay?.();
                  setCustomTarget('');
                  setSelectedPack(pk.code);
                  if (phase === 'revealed') setPhase('sealed');
                }}
                className={`text-left p-2.5 border-2 transition cursor-pointer relative overflow-hidden ${
                  active
                    ? 'border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.35)] scale-[1.01]'
                    : 'border-slate-700 hover:border-slate-500 bg-slate-900/85'
                }`}
                style={
                  active
                    ? {
                        background: `linear-gradient(135deg, ${pk.color}38 0%, ${pk.accent || '#1e1b4b'}66 65%, #090d16 100%)`,
                      }
                    : undefined
                }
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[9.5px] font-mono font-black px-1.5 py-0.5 bg-black/75 border border-white/20 text-amber-300 shrink-0">
                      {pk.series || 'VOL'}
                    </span>
                    <span className="text-xs font-black text-white truncate">{pk.label}</span>
                  </div>
                  <span
                    className="text-[9.5px] font-black px-1.5 py-0.5 text-white shrink-0 border border-black/40"
                    style={{ background: pk.color }}
                  >
                    {pk.domain_tag || '全坛'}
                  </span>
                </div>
                <div className="text-[10.5px] text-slate-300/85 truncate mt-1">
                  {pk.tagline || pk.label}
                </div>
              </button>
            );
          })}
        </div>

        {/* Master Ball Targeted Summon Bar */}
        <div className="pt-2 border-t border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="text-[11px] font-mono text-purple-300 font-bold flex items-center gap-1.5 shrink-0">
            <Target className="w-3.5 h-3.5" />
            <span>大师球定向卡包：</span>
          </div>
          <div className="flex gap-2 flex-1">
            <input
              value={customTarget}
              onChange={(e) => {
                onClearReplay?.();
                setCustomTarget(e.target.value);
                if (phase === 'revealed') setPhase('sealed');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && customTarget.trim()) triggerOpen();
              }}
              placeholder="输入任意坛友昵称（如 吴一帆 / 学废菌）或代表帖 #ID..."
              className="flex-1 min-w-0 px-3 py-1.5 bg-black/65 border-2 border-slate-700 text-xs text-white outline-none focus:border-purple-400"
            />
            <button
              type="button"
              onClick={() => triggerOpen()}
              disabled={!customTarget.trim() || phase === 'charging' || phase === 'cracking' || phase === 'burst'}
              className="dex-key dex-key-gold text-xs font-black px-3.5 py-1.5 shrink-0 cursor-pointer disabled:opacity-40"
            >
              定向撕包
            </button>
          </div>
        </div>

        {/* Sovereign VIP Quick Summon + Interactive Member Lab Shortcuts */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[10.5px] font-mono text-amber-300/90 font-bold">尊享直抽：</span>
          {[
            { label: '👑 邢不行（创始人）', target: '5091', style: 'border-amber-400/70 text-amber-200 bg-amber-950/50' },
            { label: '🔱 周涨停（BigBro）', target: '18837', style: 'border-fuchsia-400/70 text-fuchsia-200 bg-fuchsia-950/50' },
            { label: '🔱 皮蛋瘦肉粥（BigBro）', target: '25391', style: 'border-fuchsia-400/70 text-fuchsia-200 bg-fuchsia-950/50' },
            { label: '🌈 助教-林奇（官方）', target: '2292', style: 'border-sky-400/70 text-sky-200 bg-sky-950/50' },
          ].map((vip) => (
            <button
              key={vip.target}
              type="button"
              onClick={() => {
                setCustomTarget(vip.target);
                triggerOpen(vip.target, 'custom');
              }}
              className={`text-[10.5px] font-bold px-2 py-0.5 border cursor-pointer hover:brightness-125 transition ${vip.style}`}
            >
              {vip.label}
            </button>
          ))}
          {onSyncRoles && (
            <button
              type="button"
              onClick={onSyncRoles}
              className="text-[10.5px] font-bold px-2 py-0.5 border border-purple-400/60 bg-purple-950/40 text-purple-200 cursor-pointer hover:brightness-125"
              title="从官方 #82846 同步最新 BigBro 与版主名单"
            >
              🛡️ 同步#82846版主名单
            </button>
          )}
        </div>
      </div>

      {/* Main BN-Inspired 3D Mystery Pack Opening Theater */}
      <div className="dex-screen-bay min-h-[500px] p-5 flex flex-col items-center justify-center relative">
        {errorMsg && (
          <div className="mb-3 px-3.5 py-2 bg-red-950/95 border-2 border-red-500 text-red-100 text-xs z-30">
            {errorMsg}
          </div>
        )}

        {/* Stage 1 & 2 & 3: Sealed -> Charging -> BN Rarity Pillar Cracking */}
        {(phase === 'sealed' || phase === 'charging' || phase === 'cracking') && (
          <div className="flex flex-col items-center gap-3 relative z-10 w-full">
            {phase === 'cracking' && (
              <>
                <div className="bn-light-pillar" style={{ background: tease.pillar }} />
                <div
                  className="mb-1 px-4 py-1.5 border-2 border-black text-xs sm:text-sm font-black tracking-wider rarity-stamp-pop z-30"
                  style={{ background: rInfo.badgeBg, color: rInfo.text }}
                >
                  {tease.title}
                </div>
              </>
            )}

            {/* 3D Mouse-Tiltable Foil Booster Pack */}
            <div style={{ perspective: '1000px' }} className="relative flex flex-col items-center">
              <div
                ref={packRef}
                onClick={() => {
                  if (phase === 'sealed') triggerOpen();
                }}
                onPointerEnter={() => setPackTilt((p) => ({ ...p, hovering: true }))}
                onPointerMove={(e) => {
                  const el = packRef.current;
                  if (!el || phase !== 'sealed') return;
                  const rect = el.getBoundingClientRect();
                  const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
                  const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
                  setPackTilt({ rx: (0.5 - y) * 18, ry: (x - 0.5) * 22, hovering: true });
                  if (slicingRef.current) {
                    const delta = Math.max(0, e.clientX - sliceStartRef.current);
                    const pct = Math.min(100, Math.round((delta / Math.max(80, rect.width * 0.72)) * 100));
                    setSlicePct(pct);
                    if (pct >= 62) {
                      slicingRef.current = false;
                      triggerOpen();
                    }
                  }
                }}
                onPointerDown={(e) => {
                  if (phase !== 'sealed') return;
                  slicingRef.current = true;
                  sliceStartRef.current = e.clientX;
                }}
                onPointerUp={() => {
                  slicingRef.current = false;
                  if (phase === 'sealed') setSlicePct(0);
                }}
                onPointerLeave={() => {
                  slicingRef.current = false;
                  setPackTilt({ rx: 0, ry: 0, hovering: false });
                  if (phase === 'sealed') setSlicePct(0);
                }}
                style={
                  {
                    '--pack-glow': phase === 'cracking' ? tease.burst : activeTheme.color,
                    background: `linear-gradient(145deg, ${activeTheme.color} 0%, ${activeTheme.accent} 48%, #070b14 100%)`,
                    transform:
                      phase === 'sealed' && packTilt.hovering
                        ? `rotateX(${packTilt.rx.toFixed(1)}deg) rotateY(${packTilt.ry.toFixed(1)}deg) scale3d(1.04, 1.04, 1)`
                        : undefined,
                  } as React.CSSProperties
                }
                className={`pack-3d overflow-hidden flex flex-col justify-between ${
                  phase === 'sealed' && !packTilt.hovering ? 'pack-3d-idle' : ''
                } ${phase === 'charging' ? 'bn-pack-charging' : ''} ${
                  phase === 'cracking' ? 'bn-pack-cracking' : ''
                }`}
              >
                {/* Top Crimped Foil Seal + Live Laser Slice Progress */}
                <div className={`relative z-20 ${phase === 'cracking' ? 'pack-cap-fly' : ''}`}>
                  <div className="pack-crimp bg-white/15 border-b border-white/25" />
                  <div className="relative px-3 py-1.5 bg-black/65 border-b-2 border-dashed border-amber-300/85 flex items-center justify-center gap-1.5 text-[11px] font-black text-amber-300 tracking-wider">
                    {slicePct > 0 && (
                      <div
                        className="absolute inset-y-0 left-0 bg-amber-400/45 border-r-2 border-white transition-all duration-75"
                        style={{ width: `${slicePct}%` }}
                      />
                    )}
                    <Scissors className="w-3.5 h-3.5 relative z-10" />
                    <span className="relative z-10">
                      {phase === 'charging'
                        ? '能量蓄力中...'
                        : phase === 'cracking'
                          ? '正在破封！'
                          : '向右划开封膜 / 点击拆包'}
                    </span>
                  </div>
                </div>

                {/* Glowing Rarity Crack Overlay during Cracking Stage */}
                {phase === 'cracking' && (
                  <svg
                    viewBox="0 0 200 280"
                    className="absolute inset-0 w-full h-full z-30 pointer-events-none"
                    aria-hidden="true"
                  >
                    <path
                      d="M100 0 L86 76 L124 128 L78 192 L114 280"
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="6"
                      style={{ filter: `drop-shadow(0 0 12px ${tease.burst})` }}
                    />
                    <path
                      d="M86 76 L32 108 M124 128 L178 158 M78 192 L24 228"
                      fill="none"
                      stroke={tease.burst}
                      strokeWidth="4"
                    />
                  </svg>
                )}

                {/* Center QuantClass Ecosystem Pack Artwork */}
                <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-3.5 text-center gap-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono font-black px-2 py-0.5 bg-black/75 border border-amber-300/70 text-amber-300">
                      {activeTheme.series}
                    </span>
                    <span className="text-[10px] font-black px-2 py-0.5 bg-black/75 border border-white/30 text-white">
                      {activeTheme.domain_tag}生态
                    </span>
                  </div>

                  <div className="p-2.5 bg-black/55 border-2 border-amber-300/75 shadow-2xl">
                    <PixelPokeballIcon type={activeTheme.ball} size={52} />
                  </div>

                  <div>
                    <div className="text-[9px] font-mono tracking-[0.2em] text-amber-200/90 uppercase">
                      彩虹小图鉴 · QUANTCLASS
                    </div>
                    <div className="text-base font-black text-white mt-0.5 drop-shadow">
                      {activeTheme.label}
                    </div>
                    <div className="text-[10px] text-slate-200/90 mt-1 leading-snug px-1">
                      {activeTheme.tagline}
                    </div>
                  </div>
                </div>

                {/* Bottom Crimped Foil Edge */}
                <div className="pack-crimp bg-white/15 border-t border-white/20" />
                <div className="tcg-foil-layer tcg-foil-UR opacity-38" />
                <div className="tcg-craft-layer tcg-craft-cracked-ice opacity-35" />
              </div>

              <div
                className="bn-pedestal-ring -mt-2"
                style={{ '--pack-glow': phase === 'cracking' ? tease.burst : activeTheme.color } as React.CSSProperties}
              />
            </div>

            <button
              type="button"
              onClick={() => triggerOpen()}
              disabled={phase !== 'sealed'}
              className="dex-key dex-key-gold px-6 py-2.5 text-sm font-black tracking-wide inline-flex items-center gap-2 cursor-pointer mt-1 disabled:opacity-60"
            >
              <Zap className="w-4 h-4" />
              <span>
                {phase === 'charging'
                  ? '全息能量蓄力中...'
                  : phase === 'cracking'
                    ? '光柱爆发破封中...'
                    : `充能撕开「${activeTheme.series} ${activeTheme.label}」`}
              </span>
            </button>
          </div>
        )}

        {/* Stage 4: Shockwave Rings + Vertical Pillar + 36 Pixel Confetti Explosion */}
        {phase === 'burst' && (
          <div className="relative w-72 h-72 flex items-center justify-center">
            <div className="bn-light-pillar" style={{ background: tease.pillar }} />
            <div className="bn-shockwave" style={{ '--burst-color': tease.burst } as React.CSSProperties} />
            <div
              className="bn-shockwave"
              style={{ '--burst-color': '#ffffff', animationDelay: '0.12s' } as React.CSSProperties}
            />
            <div
              className="w-60 h-60 rounded-full pack-flash-burst"
              style={{
                background: `radial-gradient(circle, #ffffff 0%, ${rInfo.glow} 48%, transparent 74%)`,
              }}
            />
            {particles.map((pt) => (
              <span
                key={pt.id}
                className="pack-particle"
                style={
                  {
                    '--px': pt.px,
                    '--py': pt.py,
                    background: pt.color,
                    width: `${pt.w}px`,
                    height: `${pt.h}px`,
                    boxShadow: `0 0 12px ${pt.color}`,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        )}

        {/* Stage 5: Dramatic 360° -> 0° 3D Card Emerge & Reveal */}
        {phase === 'revealed' && pulledCard && (
          <div className="flex flex-col items-center gap-5 w-full max-w-md z-10 py-2">
            <div className="flex flex-col items-center gap-1.5 relative z-20">
              <div className="flex items-center gap-2 flex-wrap justify-center rarity-stamp-pop">
                <span
                  className="text-sm font-black px-3.5 py-1 border-2 border-black shadow-lg tracking-wider"
                  style={{ background: rInfo.badgeBg, color: rInfo.text }}
                >
                  {pulledRarity} · {rInfo.label}！
                </span>
                <span className="text-xs font-mono font-black px-2.5 py-1 bg-black/85 text-amber-300 border-2 border-amber-400">
                  ✦ {getFoilCraftLabel(getDefaultFoilCraft(pulledCard))}
                </span>
                {isNewPull && (
                  <span className="text-xs font-black px-2.5 py-1 bg-emerald-400 text-slate-950 border-2 border-black">
                    NEW 新收录
                  </span>
                )}
              </div>
              {pulledMeta.packLabel && (
                <div className="text-[11px] font-mono text-slate-300 text-center max-w-sm truncate">
                  来自【{pulledMeta.packLabel}】
                  {pulledMeta.hitTitle ? ` · 命中《${pulledMeta.hitTitle.slice(0, 22)}》` : ''}
                </div>
              )}
            </div>

            <div className="w-full max-w-[300px]">
              <TcgCard3D
                card={pulledCard}
                flipped={flipped}
                onFlip={() => setFlipped((f) => !f)}
                onUploadAvatar={(url) => {
                  onUploadAvatar(pulledCard.author_id, url);
                  setPulledCard({ ...pulledCard, avatar_data_url: url });
                }}
                onUploadAvatarUrl={
                  onUploadAvatarUrl ? (url) => onUploadAvatarUrl(pulledCard.author_id, url) : undefined
                }
                isRevealing
                autoOrbit
              />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {onCaptureCard && !pulledCard.is_captured && (
                <button
                  type="button"
                  onClick={async () => {
                    await onCaptureCard(pulledCard);
                    setPulledCard({ ...pulledCard, is_captured: true });
                  }}
                  className="dex-key dex-key-capture px-4 py-2 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <PixelPokeballIcon type="poke" size={16} />
                  <span>当场捕获（关注）</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onSelectCardInDex(pulledCard.author_id)}
                className="dex-key dex-key-active px-4 py-2 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>装入图鉴机细看</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={resetPack}
                className="dex-key px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>再拆一包</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Spotted Authors Wild Radar Strip */}
      {encounters.length > 0 && (
        <div className="dex-lcd p-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-emerald-400 font-bold">
              WILD RADAR · 已探测到的论坛作者线索（点任意一位直接拆专属卡包）
            </span>
            <span className="text-slate-400">{encounters.length} 位</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[210px] overflow-y-auto pr-1">
            {encounters.slice(0, 18).map((enc) => {
              const pr = (enc.preview_rarity || 'R') as RarityCode;
              const rc = RARITY_COLORS[pr];
              return (
                <button
                  key={enc.author_id}
                  type="button"
                  onClick={() => {
                    onClearReplay?.();
                    setCustomTarget(enc.username);
                    triggerOpen(enc.author_id);
                  }}
                  className="text-left p-2.5 bg-slate-900/90 border-2 border-slate-700 hover:border-amber-400 transition cursor-pointer flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="text-[9px] font-black px-1.5 py-0.2 border border-black/30"
                        style={{ background: rc.badgeBg, color: rc.text }}
                      >
                        {pr}
                      </span>
                      <span className="text-xs font-bold text-white truncate">{enc.username}</span>
                      {enc.unlocked && <span className="text-[9px] text-emerald-400 font-mono">已收录</span>}
                    </div>
                    <div className="text-[10.5px] text-slate-400 truncate mt-0.5">
                      {enc.sample_title}（{enc.sample_votes}籽/{enc.sample_hulus}银）
                    </div>
                  </div>
                  <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
