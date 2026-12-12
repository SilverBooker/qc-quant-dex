import React, { useMemo, useState } from 'react';
import { ExternalLink, RefreshCw, Sparkles, Trophy, X } from 'lucide-react';
import { ELEMENT_COLORS, RARITY_COLORS } from './TcgCard3D';
import { resolvePixelArtSpec } from './PixelCreatureArt';
import { playPixelClick } from '../sound';
import type { GodProfile, RarityCode } from '../types';

export interface GymBadgeItem {
  id: string;
  icon: string;
  title: string;
  desc: string;
  unlocked: boolean;
  progress: string;
  accent: string;
}

/** Compute 10 authentic Pokémon-Gym-style collector badges from the user's real deck */
export function computeGymBadges(profiles: GodProfile[]): GymBadgeItem[] {
  const total = profiles.length;
  const captured = profiles.filter((p) => p.is_captured).length;
  const urCount = profiles.filter((p) => p.tier === 'UR').length;
  const hasA = profiles.some((p) => (p.domain_tags || [p.market_domain]).some((d) => String(d).includes('A')));
  const hasB = profiles.some((p) => (p.domain_tags || [p.market_domain]).some((d) => String(d).includes('B')));
  const hasSci = profiles.some((p) => (p.domain_tags || [p.market_domain]).some((d) => String(d).includes('科')));
  const baseDomains = (hasA ? 1 : 0) + (hasB ? 1 : 0) + (hasSci ? 1 : 0);
  const multiDom = profiles.filter((p) => p.market_domain?.includes('双修') || p.market_domain?.includes('三修')).length;
  const vipCount = profiles.filter((p) => Boolean(p.special_role)).length;
  const nightOwls = profiles.filter((p) => (p.chrono_label || '').includes('深夜')).length;
  const aiNative = profiles.filter((p) => p.primary_type === 'AI原生系' || p.secondary_type === 'AI原生系').length;
  const deepCount = profiles.filter((p) => p.analysis_depth === 'ai_deep').length;
  const voteDnaCount = profiles.filter((p) => Boolean(p.vote_dna)).length;

  return [
    {
      id: 'first-steps',
      icon: '🎯',
      title: '初出茅庐',
      desc: '捕获关注 ≥ 3 位量化宝贝',
      unlocked: captured >= 3,
      progress: `${Math.min(captured, 3)}/3`,
      accent: '#34d399',
    },
    {
      id: 'bounty-hunter',
      icon: '⚡',
      title: '赏金猎人',
      desc: '捕获关注 ≥ 10 位量化宝贝',
      unlocked: captured >= 10,
      progress: `${Math.min(captured, 10)}/10`,
      accent: '#fbbf24',
    },
    {
      id: 'ur-collector',
      icon: '👑',
      title: '虹彩收藏家',
      desc: '集齐 ≥ 3 张 UR 虹彩神卡',
      unlocked: urCount >= 3,
      progress: `${Math.min(urCount, 3)}/3`,
      accent: '#f59e0b',
    },
    {
      id: 'tri-realm',
      icon: '🌈',
      title: '全流派制霸',
      desc: '集齐 A股 / B圈 / 科学家三大阵地',
      unlocked: baseDomains >= 3,
      progress: `${baseDomains}/3`,
      accent: '#38bdf8',
    },
    {
      id: 'dual-master',
      icon: '⚔️',
      title: '跨界多修迷',
      desc: '收入 ≥ 3 位双修或三修高手',
      unlocked: multiDom >= 3,
      progress: `${Math.min(multiDom, 3)}/3`,
      accent: '#c084fc',
    },
    {
      id: 'guardian-hall',
      icon: '🛡️',
      title: '护法集结令',
      desc: '收入 ≥ 2 张官方/版主/BigBro 尊享卡',
      unlocked: vipCount >= 2,
      progress: `${Math.min(vipCount, 2)}/2`,
      accent: '#a855f7',
    },
    {
      id: 'night-club',
      icon: '🌙',
      title: '午夜俱乐部',
      desc: '收入 ≥ 2 位深夜修仙党',
      unlocked: nightOwls >= 2,
      progress: `${Math.min(nightOwls, 2)}/2`,
      accent: '#818cf8',
    },
    {
      id: 'ai-vanguard',
      icon: '🤖',
      title: '赛博先锋团',
      desc: '收入 ≥ 2 位 AI原生系作者',
      unlocked: aiNative >= 2,
      progress: `${Math.min(aiNative, 2)}/2`,
      accent: '#22d3ee',
    },
    {
      id: 'deep-scholar',
      icon: '📖',
      title: '深度鉴赏家',
      desc: '完成 ≥ 3 份 AI 深度精读攻略',
      unlocked: deepCount >= 3,
      progress: `${Math.min(deepCount, 3)}/3`,
      accent: '#f472b6',
    },
    {
      id: 'social-master',
      icon: '🏆',
      title: '量化社交大师',
      desc: '卡册收录 ≥ 25 位量化宝贝',
      unlocked: total >= 25 || voteDnaCount >= 3,
      progress: total >= 25 ? `${total}/25` : `${Math.min(total, 25)}/25`,
      accent: '#facc15',
    },
  ];
}

export function GymBadgesShelf({ profiles }: { profiles: GodProfile[] }) {
  const badges = useMemo(() => computeGymBadges(profiles), [profiles]);
  const unlockedCount = badges.filter((b) => b.unlocked).length;

  return (
    <div className="p-3 bg-slate-900/90 border-2 border-amber-400/35 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-300" />
          <span className="text-xs font-black text-amber-200 tracking-wide">
            量化道馆成就勋章柜（{unlockedCount} / {badges.length} 已点亮）
          </span>
        </div>
        <div className="w-32 h-2 bg-black/75 border border-slate-700 overflow-hidden">
          <div
            className="h-full transition-all"
            style={{
              width: `${Math.round((unlockedCount / badges.length) * 100)}%`,
              background: 'linear-gradient(90deg, #34d399, #38bdf8, #fbbf24)',
            }}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {badges.map((b) => (
          <div
            key={b.id}
            title={`${b.title}：${b.desc}（进度 ${b.progress}）`}
            className={`px-2 py-1.5 border text-left transition ${
              b.unlocked
                ? 'bg-black/70 border-amber-400/55 shadow'
                : 'bg-black/35 border-slate-800 opacity-55 grayscale'
            }`}
            style={b.unlocked ? { borderColor: `${b.accent}99` } : undefined}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-sm leading-none">{b.icon}</span>
              <span
                className="text-[9.5px] font-mono font-black px-1 py-0.2"
                style={{ color: b.unlocked ? b.accent : '#94a3b8' }}
              >
                {b.unlocked ? '✓达成' : b.progress}
              </span>
            </div>
            <div className="text-[11px] font-black text-white mt-1 truncate">{b.title}</div>
            <div className="text-[9.5px] text-slate-400 truncate">{b.desc}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

const FORTUNE_TIERS = [
  { rank: '大吉 · 净值新高', color: '#fbbf24', bg: '#451a03' },
  { rank: '上吉 · 稳健超额', color: '#34d399', bg: '#052e16' },
  { rank: '中吉 · 灵感爆发', color: '#38bdf8', bg: '#082f49' },
  { rank: '吉 · 避坑防雷', color: '#c084fc', bg: '#3b0764' },
];

const QUANT_DOS = [
  '先跑同口径对照组，再吹新因子有效',
  '去宝藏冷门帖楼下留一条真诚复现反馈',
  '核对滑点、资金费率与样本外衰减',
  '把旧策略参数平原拉出来体检一遍',
  '用双人羁绊找一位互补属性的船队拍档',
  '把今天读到的好思路沉淀进本地知识库',
];

const QUANT_DONTS = [
  '实盘手贱临时删掉振幅/市值过滤条件',
  '只看回测年化 300%，不看换手与最大回撤',
  '行情大跌时凭直觉手动拉黑策略选出的币',
  '连夜把 12 个参数调到完美过拟合',
  '用现货底仓当保证金满仓开山寨多头合约',
  '收藏了 50 篇干货帖却一篇都没跑过代码',
];

export function DailyFortuneModal({
  profiles,
  onSelectCard,
  onOpenLink,
  onClose,
}: {
  profiles: GodProfile[];
  onSelectCard: (authorId: string) => void;
  onOpenLink: (url: string) => void;
  onClose: () => void;
}) {
  const [reroll, setReroll] = useState<number>(0);

  const todayStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const fortune = useMemo(() => {
    const safePool = profiles.length > 0 ? profiles : [];
    let h = 37;
    const seedStr = `${todayStr}:fortune:${reroll}`;
    for (let i = 0; i < seedStr.length; i++) h = (h * 31 + seedStr.charCodeAt(i)) % 9973;

    const card = safePool.length > 0 ? safePool[h % safePool.length] : null;
    const tierObj = FORTUNE_TIERS[h % FORTUNE_TIERS.length];
    const good1 = QUANT_DOS[h % QUANT_DOS.length];
    const good2 = QUANT_DOS[(h + 2) % QUANT_DOS.length];
    const bad1 = QUANT_DONTS[(h >> 1) % QUANT_DONTS.length];
    const bad2 = QUANT_DONTS[((h >> 1) + 3) % QUANT_DONTS.length];
    const realMoves = (card?.signature_moves || []).filter((m) => !m.is_sovereign_move && m.url);
    const recMove = realMoves[0] || null;
    const elemColor = (card && ELEMENT_COLORS[card.primary_type]?.main) || '#38bdf8';
    const artSpec = card ? resolvePixelArtSpec(card, elemColor, '#fbbf24', reroll) : null;
    return { card, tierObj, good1, good2, bad1, bad2, recMove, artSpec, elemColor };
  }, [profiles, todayStr, reroll]);

  const card = fortune.card;
  const rMeta = card ? RARITY_COLORS[(card.tier || 'R') as RarityCode] || RARITY_COLORS.R : RARITY_COLORS.R;

  return (
    <div className="fixed inset-0 z-50 bg-black/82 flex items-center justify-center p-3">
      <div className="max-w-lg w-full bg-slate-950 border-4 border-amber-400 shadow-2xl overflow-hidden">
        <div className="px-4 py-3 bg-slate-900 border-b-2 border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-300" />
            <h3 className="font-black text-sm sm:text-base text-white">🎋 今日量化运势 · {todayStr}</h3>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <span
              className="text-sm font-black px-3 py-1 border-2"
              style={{
                background: fortune.tierObj.bg,
                borderColor: fortune.tierObj.color,
                color: fortune.tierObj.color,
              }}
            >
              ✦ {fortune.tierObj.rank}
            </span>
            <button
              type="button"
              onClick={() => {
                playPixelClick();
                setReroll((n) => n + 1);
              }}
              className="dex-key text-xs font-bold px-2.5 py-1 inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-amber-300" />
              <span>再摇一签</span>
            </button>
          </div>

          {card && (
            <div className="p-3 bg-slate-900/90 border-2 border-slate-800 space-y-2">
              <div className="text-[11px] font-mono text-sky-300 font-bold">TODAY'S LUCKY QUANT-MON · 今日守护宝贝</div>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className="text-[11px] font-black px-1.5 py-0.5"
                    style={{ background: rMeta.badgeBg, color: rMeta.text }}
                  >
                    {card.tier}
                  </span>
                  <span className="text-base font-black text-white">{card.username}</span>
                  <span className="text-xs font-bold" style={{ color: fortune.elemColor }}>
                    「{card.title_epithet}」
                  </span>
                </div>
                {fortune.artSpec && (
                  <span className="text-[10.5px] font-mono text-amber-200">
                    {fortune.artSpec.isShiny ? '★异色 ' : ''}
                    {fortune.artSpec.creature.name} · {fortune.artSpec.biomeLabel}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{card.one_liner}</p>

              {fortune.recMove && (
                <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono text-emerald-300 font-bold">今日必读推荐帖</div>
                    <div className="text-xs font-bold text-white truncate">
                      《{fortune.recMove.thread_title || fortune.recMove.move_name}》
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenLink(fortune.recMove!.url)}
                    className="dex-key text-[11px] font-bold px-2.5 py-1 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <ExternalLink className="w-3 h-3 text-sky-400" />
                    <span>直达读帖</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="p-2.5 bg-emerald-950/50 border border-emerald-500/45 space-y-1">
              <div className="font-black text-emerald-300">✅ 今日宜</div>
              <div className="text-slate-200 leading-snug">• {fortune.good1}</div>
              <div className="text-slate-200 leading-snug">• {fortune.good2}</div>
            </div>
            <div className="p-2.5 bg-rose-950/50 border border-rose-500/45 space-y-1">
              <div className="font-black text-rose-300">⛔ 今日忌</div>
              <div className="text-slate-200 leading-snug">• {fortune.bad1}</div>
              <div className="text-slate-200 leading-snug">• {fortune.bad2}</div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            {card && (
              <button
                type="button"
                onClick={() => {
                  playPixelClick();
                  onSelectCard(card.author_id);
                  onClose();
                }}
                className="dex-key dex-key-gold text-xs font-black px-3.5 py-1.5 cursor-pointer"
              >
                🎴 切到「{card.username}」闪卡
              </button>
            )}
            <button type="button" onClick={onClose} className="dex-key text-xs font-bold px-3 py-1.5 cursor-pointer">
              收下好运
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
