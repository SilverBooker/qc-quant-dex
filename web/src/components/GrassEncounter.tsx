import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Footprints, RefreshCw, Sparkles, Trees } from 'lucide-react';
import PixelCreatureArt, { PixelPokeballIcon } from './PixelCreatureArt';
import { ELEMENT_COLORS, MARKET_DOMAIN_COLORS, RARITY_COLORS } from './TcgCard3D';
import { playPixelClick, playPokeballSequence, playPackReveal } from '../sound';
import type { GodProfile, GrassZone, MarketDomainCode, RarityCode, WildEncounter } from '../types';

const DEFAULT_ZONES: GrassZone[] = [
  { code: 'all', label: '全坛旷野草丛', query: '', essence: false, domain: 'all', color: '#22c55e' },
  { code: 'a_share', label: 'A股沃土草丛', query: '选股', essence: false, domain: 'A股', color: '#ef4444' },
  { code: 'crypto', label: 'B圈风暴草丛', query: '选币', essence: false, domain: 'B圈', color: '#f59e0b' },
  { code: 'scientist', label: '科学家密林', query: 'MCP', essence: false, domain: '科学家', color: '#06b6d4' },
  { code: 'essence', label: '精华深草秘境', query: '策略', essence: true, domain: 'all', color: '#a855f7' },
];

type GrassPhase = 'idle' | 'rustling' | 'encountered' | 'throwing' | 'caught';

interface GrassEncounterProps {
  zones?: GrassZone[];
  onExploreGrass: (zone: string, excludeIds: string[]) => Promise<{ ok: boolean; wild?: WildEncounter; zone_label?: string; error?: string }>;
  onCatchWild: (authorId: string, capture: boolean) => Promise<{ ok: boolean; action?: string; card?: GodProfile; message?: string; error?: string }>;
  onViewInDex: (authorId: string) => void;
  onOpenLink: (url: string) => void;
}

export default function GrassEncounter({
  zones,
  onExploreGrass,
  onCatchWild,
  onViewInDex,
  onOpenLink,
}: GrassEncounterProps) {
  const zoneList = zones && zones.length > 0 ? zones : DEFAULT_ZONES;
  const [selectedZone, setSelectedZone] = useState<string>('all');
  const [phase, setPhase] = useState<GrassPhase>('idle');
  const [wild, setWild] = useState<WildEncounter | null>(null);
  const [caughtCard, setCaughtCard] = useState<GodProfile | null>(null);
  const [resultMsg, setResultMsg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [seenIds, setSeenIds] = useState<string[]>([]);
  const [sessionCatches, setSessionCatches] = useState<number>(0);

  const activeZone = useMemo(
    () => zoneList.find((z) => z.code === selectedZone) || zoneList[0],
    [zoneList, selectedZone]
  );

  const stepIntoGrass = async (overrideZone?: string) => {
    const zCode = overrideZone || selectedZone;
    if (phase === 'rustling' || phase === 'throwing') return;
    playPixelClick();
    setErrorMsg(null);
    setCaughtCard(null);
    setResultMsg('');
    setPhase('rustling');

    const minRustle = new Promise((r) => setTimeout(r, 560));
    const [res] = await Promise.all([onExploreGrass(zCode, seenIds.slice(-8)), minRustle]);

    if (!res.ok || !res.wild) {
      setPhase('idle');
      setErrorMsg(res.error || '草丛里风平浪静，换片区域试试！');
      return;
    }

    setWild(res.wild);
    setSeenIds((prev) => [...prev.slice(-10), res.wild!.author_id]);
    playPackReveal(res.wild.tier);
    setPhase('encountered');
  };

  const handleThrowOrScan = async (capture: boolean) => {
    if (!wild || phase === 'throwing') return;
    setErrorMsg(null);
    if (capture) {
      playPokeballSequence();
      setPhase('throwing');
    } else {
      playPixelClick();
      setPhase('throwing');
    }

    const minDelay = new Promise((r) => setTimeout(r, capture ? 1320 : 420));
    const [res] = await Promise.all([onCatchWild(wild.author_id, capture), minDelay]);

    if (!res.ok || !res.card) {
      setPhase('encountered');
      setErrorMsg(res.error || '精灵球弹开了，请稍后再试！');
      return;
    }

    setCaughtCard(res.card);
    setResultMsg(res.message || (capture ? `叮！成功捕获「${res.card.username}」（已关注）！` : `已收录「${res.card.username}」！`));
    if (capture) setSessionCatches((c) => c + 1);
    setPhase('caught');
  };

  const wildProfileMock: GodProfile | null = useMemo(() => {
    if (!wild) return null;
    return {
      author_id: wild.author_id,
      dex_no: wild.dex_no,
      username: wild.username,
      title_epithet: '野生量化宝贝',
      tier: wild.tier,
      rarity_detail: wild.rarity_detail,
      market_domain: wild.market_domain,
      domain_tags: wild.domain_tags,
      primary_type: wild.primary_type,
      analysis_depth: 'auto_fast',
      one_liner: wild.sample_title,
      ability_name: '',
      ability_desc: '',
      quirk_name: '',
      quirk_desc: '',
      habitat_boards: [wild.category_name],
      active_span: '',
      chrono_label: '',
      peak_hours: '',
      hour_hist: [],
      sample_stats: {
        sample_threads: 1,
        sample_threads_label: '1+',
        has_more_sample: true,
        essence_count: 0,
        total_votes: wild.sample_votes,
        total_hulus: wild.sample_hulus,
        max_single_votes: wild.sample_votes,
        scope_note: '',
      },
      radar: { strategy: 75, engineering: 75, influence: 75, stamina: 75, rigor: 75, charm: 75 },
      evolution_chain: [],
      signature_moves: [],
      lore_notes: [],
      tags: [],
      avatar_data_url: wild.avatar_data_url,
    };
  }, [wild]);

  const wildTier: RarityCode = (wild?.tier || 'R') as RarityCode;
  const rStyle = RARITY_COLORS[wildTier];
  const domCode: MarketDomainCode = (wild?.market_domain || 'B圈') as MarketDomainCode;
  const domStyle = MARKET_DOMAIN_COLORS[domCode] || MARKET_DOMAIN_COLORS['B圈'];
  const elemColor = ELEMENT_COLORS[wild?.primary_type || '多因子系'] || ELEMENT_COLORS['多因子系'];

  return (
    <div className="space-y-3.5">
      {/* Grass Zone Selector */}
      <div className="dex-lcd p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
          <span className="text-emerald-400 font-bold tracking-wider flex items-center gap-1.5">
            <Trees className="w-3.5 h-3.5" />
            <span>TALL GRASS RADAR · 选择草丛生态区，偶遇野生量化宝贝</span>
          </span>
          <span className="text-amber-300 font-bold">
            本次草丛战果：{sessionCatches} 只捕获
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {zoneList.map((z) => {
            const active = selectedZone === z.code;
            return (
              <button
                key={z.code}
                type="button"
                onClick={() => {
                  playPixelClick();
                  setSelectedZone(z.code);
                }}
                className={`dex-key text-xs px-3 py-1.5 font-bold cursor-pointer ${
                  active ? 'dex-key-captured' : ''
                }`}
              >
                {z.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 16-Bit Tall Grass / Pixel Battle Screen */}
      <div className="dex-screen-bay min-h-[470px] p-4 sm:p-5 flex flex-col justify-between relative overflow-hidden">
        {errorMsg && (
          <div className="mb-3 px-3.5 py-2 bg-red-950/95 border-2 border-red-500 text-red-100 text-xs z-30">
            {errorMsg}
          </div>
        )}

        {/* IDLE OR RUSTLING: 16-bit Pixel Tall Grass Field */}
        {(phase === 'idle' || phase === 'rustling') && (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 relative z-10 py-4">
            {phase === 'rustling' && (
              <div className="absolute inset-0 bg-emerald-300/20 pointer-events-none wild-alert-flash" />
            )}

            {/* Pixel Tall Grass Illustration SVG (clickable!) */}
            <div
              onClick={() => stepIntoGrass()}
              className={`relative w-full max-w-[520px] h-[250px] border-4 border-black overflow-hidden cursor-pointer shadow-2xl ${
                phase === 'rustling' ? 'grass-rustle-shake' : ''
              }`}
              style={{
                background: 'linear-gradient(180deg, #0b1b34 0%, #10324a 45%, #0f4c3a 70%, #092c22 100%)',
              }}
              title="点击草丛探索野生量化宝贝！"
            >
              <svg viewBox="0 0 260 125" shapeRendering="crispEdges" className="w-full h-full">
                {/* Pixel Sky Stars & Moon */}
                <rect x="22" y="14" width="3" height="3" fill="#fef08a" />
                <rect x="74" y="22" width="2" height="2" fill="#ffffff" />
                <rect x="148" y="12" width="3" height="3" fill="#bae6fd" />
                <rect x="218" y="16" width="16" height="16" fill="#fef08a" opacity="0.85" />
                <rect x="222" y="18" width="10" height="10" fill="#0b1b34" opacity="0.35" />

                {/* Distant Pixel Forest Silhouette */}
                {Array.from({ length: 13 }, (_, i) => (
                  <g key={i} transform={`translate(${i * 22 - 4}, ${46 + (i % 2) * 5})`}>
                    <rect x="6" y="0" width="8" height="6" fill="#064e3b" />
                    <rect x="2" y="6" width="16" height="10" fill="#065f46" />
                    <rect x="0" y="16" width="20" height="14" fill="#047857" />
                  </g>
                ))}

                {/* Lush 16-bit Pixel Tall Grass Foreground Rows */}
                <rect x="0" y="72" width="260" height="53" fill="#065f46" />
                <g className="grass-sway">
                  {Array.from({ length: 26 }, (_, i) => {
                    const x = i * 10;
                    const h = 14 + (i % 3) * 4;
                    return (
                      <g key={i}>
                        <rect x={x + 1} y={84 - h} width="3" height={h} fill="#22c55e" />
                        <rect x={x + 5} y={88 - h} width="3" height={h - 2} fill="#16a34a" />
                        <rect x={x + 2} y={84 - h} width="2" height="4" fill="#86efac" />
                      </g>
                    );
                  })}
                </g>
                <g className="grass-sway" style={{ animationDelay: '0.6s' }}>
                  {Array.from({ length: 24 }, (_, i) => {
                    const x = i * 11 + 3;
                    const h = 16 + ((i + 1) % 3) * 4;
                    return (
                      <g key={i}>
                        <rect x={x} y={114 - h} width="4" height={h} fill="#15803d" />
                        <rect x={x + 5} y={118 - h} width="3" height={h - 3} fill="#22c55e" />
                        <rect x={x + 1} y={114 - h} width="2" height="3" fill="#4ade80" />
                      </g>
                    );
                  })}
                </g>

                {/* Exclamation Alert Bubble when rustling! */}
                {phase === 'rustling' && (
                  <g transform="translate(114, 28)">
                    <rect x="0" y="0" width="32" height="32" fill="#090d16" />
                    <rect x="3" y="3" width="26" height="26" fill="#fef08a" />
                    <rect x="13" y="7" width="6" height="12" fill="#dc2626" />
                    <rect x="13" y="21" width="6" height="5" fill="#dc2626" />
                  </g>
                )}
              </svg>

              <div className="absolute bottom-2.5 inset-x-3 px-3 py-1.5 bg-black/80 border-2 border-emerald-400/75 text-center text-xs font-mono text-emerald-200">
                {phase === 'rustling'
                  ? `！${activeZone.label}的草丛剧烈晃动起来了……`
                  : `当前区域：${activeZone.label} · 点击草丛或下方按钮开始探索`}
              </div>
            </div>

            <button
              type="button"
              onClick={() => stepIntoGrass()}
              disabled={phase === 'rustling'}
              className="dex-key dex-key-captured px-6 py-2.5 text-sm font-black inline-flex items-center gap-2 cursor-pointer"
            >
              {phase === 'rustling' ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Footprints className="w-4 h-4" />
              )}
              <span>{phase === 'rustling' ? '沙沙沙……有量化宝贝靠近！' : `钻入「${activeZone.label}」遇怪`}</span>
            </button>
          </div>
        )}

        {/* ENCOUNTERED / THROWING / CAUGHT: Retro GBA Pokémon Battle Arena */}
        {(phase === 'encountered' || phase === 'throwing' || phase === 'caught') && wild && wildProfileMock && (
          <div className="flex-1 flex flex-col justify-between gap-4 relative z-10">
            {/* Top Battle Field: Left GBA Enemy Status Plate + Right Wild Sprite Platform */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center flex-1 py-2">
              {/* Left: Classic GBA Wild Pokémon Status Plate */}
              <div className="md:col-span-7 space-y-3">
                <div className="p-3.5 bg-slate-950/95 border-4 border-emerald-400/80 shadow-[6px_6px_0_#090d16] space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className="text-xs font-black px-2 py-0.5 border border-black"
                        style={{ background: rStyle.badgeBg, color: rStyle.text }}
                      >
                        {wildTier}
                      </span>
                      <span
                        className="text-[11px] font-black px-2 py-0.5 border text-white"
                        style={{ background: domStyle.bg, borderColor: domStyle.color }}
                      >
                        {domCode}
                      </span>
                      <span
                        className="text-[11px] font-bold px-2 py-0.5 border text-white"
                        style={{ background: `${elemColor.deep}cc`, borderColor: elemColor.main }}
                      >
                        {wild.primary_type}
                      </span>
                    </div>
                    <span className="font-mono text-xs text-amber-300 font-black">
                      Lv.{wild.rarity_detail?.hp || 120}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-lg sm:text-xl font-black text-white">{wild.username}</h3>
                    <span className="font-mono text-xs text-sky-400">{wild.dex_no}</span>
                  </div>

                  {/* Classic Retro HP Bar */}
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono font-black text-amber-400">HP</span>
                    <div className="flex-1 h-3 bg-slate-800 border-2 border-black overflow-hidden">
                      <div
                        className="h-full transition-all duration-500"
                        style={{
                          width: phase === 'caught' ? '15%' : '100%',
                          background: phase === 'caught' ? '#f59e0b' : '#22c55e',
                        }}
                      />
                    </div>
                    <span className="text-[10px] font-mono text-slate-300">
                      {wild.sample_votes}籽 / {wild.rarity_detail?.hulu_short || `${wild.sample_hulus}银`}
                    </span>
                  </div>

                  <div className="pt-1.5 border-t border-slate-800 text-xs text-slate-300">
                    <span className="text-slate-400">出没线索：</span>
                    <button
                      type="button"
                      onClick={() => onOpenLink(`https://bbs.quantclass.cn/thread/${wild.sample_thread_id}`)}
                      className="text-sky-300 hover:underline font-semibold cursor-pointer text-left"
                    >
                      《{wild.sample_title}》
                    </button>
                  </div>
                </div>

                {/* Classic Retro Dialogue Message Box */}
                <div className="p-3 bg-black/80 border-4 border-slate-300 text-xs sm:text-sm font-bold text-white leading-relaxed">
                  {phase === 'throwing'
                    ? `去吧！【${wild.recommended_ball_label}】！正在摇晃捕获「${wild.username}」……`
                    : phase === 'caught'
                      ? resultMsg
                      : `！野生的 [${wildTier} · ${domCode}] 量化宝贝「${wild.username}」从${activeZone.label}跳出来了！要抛出【${wild.recommended_ball_label}】捕获（关注）吗？`}
                </div>
              </div>

              {/* Right: Wild Quant-Pokémon Sprite Platform + Pokéball Throw Overlay */}
              <div className="md:col-span-5 flex items-center justify-center relative">
                <div className="w-[230px] h-[220px] border-4 border-black relative overflow-hidden shadow-[8px_8px_0_#090d16] wild-pop-in">
                  {wild.avatar_data_url ? (
                    <img
                      src={wild.avatar_data_url}
                      alt={wild.username}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <PixelCreatureArt card={wildProfileMock} c1={elemColor.main} c2={domStyle.color} />
                  )}

                  {phase === 'throwing' && (
                    <div className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center gap-2 z-30">
                      <div className="capture-ball-stage">
                        <PixelPokeballIcon type={wild.recommended_ball} size={76} />
                      </div>
                      <span className="text-[11px] font-black text-amber-300 font-mono">
                        摇晃捕获中...
                      </span>
                    </div>
                  )}

                  {phase === 'caught' && (
                    <div className="absolute inset-0 bg-emerald-950/65 flex flex-col items-center justify-center gap-2 z-30">
                      <div className="rarity-stamp-pop flex flex-col items-center gap-1.5">
                        <PixelPokeballIcon type={caughtCard?.pokeball_type || wild.recommended_ball} size={56} />
                        <span className="px-2.5 py-0.5 bg-emerald-400 text-slate-950 border-2 border-black text-xs font-black">
                          GET! 已收入图鉴
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom 2x2 Classic Pokémon Battle Command Menu */}
            {phase === 'caught' && caughtCard ? (
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2 border-t-2 border-slate-800">
                <button
                  type="button"
                  onClick={() => onViewInDex(caughtCard.author_id)}
                  className="dex-key dex-key-active px-4 py-2 text-xs sm:text-sm font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>打开图鉴机看「{caughtCard.username}」长攻略</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => stepIntoGrass()}
                  className="dex-key dex-key-captured px-4 py-2 text-xs sm:text-sm font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Footprints className="w-4 h-4" />
                  <span>继续钻草丛</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t-2 border-slate-800">
                <button
                  type="button"
                  onClick={() => handleThrowOrScan(true)}
                  disabled={phase === 'throwing'}
                  className="dex-key dex-key-capture py-2.5 px-3 text-xs sm:text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <PixelPokeballIcon type={wild.recommended_ball} size={18} />
                  <span>丢{wild.recommended_ball_label}捕获（关注+收录）</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleThrowOrScan(false)}
                  disabled={phase === 'throwing'}
                  className="dex-key dex-key-active py-2.5 px-3 text-xs sm:text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>扫入图鉴（仅收录不关注）</span>
                </button>
                <button
                  type="button"
                  onClick={() => stepIntoGrass()}
                  disabled={phase === 'throwing'}
                  className="dex-key dex-key-gold py-2 px-3 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Footprints className="w-3.5 h-3.5" />
                  <span>继续钻草丛（换一只）</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playPixelClick();
                    setWild(null);
                    setPhase('idle');
                  }}
                  disabled={phase === 'throwing'}
                  className="dex-key py-2 px-3 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <span>🏃 溜了（退出草丛）</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
