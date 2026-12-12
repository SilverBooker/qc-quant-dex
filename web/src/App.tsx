import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  Clock,
  Copy,
  ExternalLink,
  Gift,
  Grid,
  HeartHandshake,
  Image as ImageIcon,
  Link2,
  MessageCircleHeart,
  Orbit,
  Palette,
  Radio,
  RefreshCw,
  RotateCw,
  ScrollText,
  Search,
  ShieldCheck,
  Sparkles,
  Sprout,
  Star,
  Swords,
  Trash2,
  Trees,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
  X,
} from 'lucide-react';
import { initTransport, type HostAdapter } from './transport';
import TcgCard3D, {
  BioClockBars,
  DualRadarHexagon,
  ELEMENT_COLORS,
  FOIL_CRAFTS,
  MARKET_DOMAIN_COLORS,
  RARITY_COLORS,
  getDefaultFoilCraft,
  getFoilCraftLabel,
  resizeImageFileToDataUrl,
  type FoilCraftCode,
} from './components/TcgCard3D';
import {
  PixelHuluIcon,
  PixelLensIcon,
  PixelPokeballIcon,
  PixelSeedIcon,
  deriveFlavorStamps,
  resolvePixelArtSpec,
} from './components/PixelCreatureArt';
import PackOpener from './components/PackOpener';
import GrassEncounter from './components/GrassEncounter';
import SharePosterModal from './components/SharePosterModal';
import SynergyPosterModal from './components/SynergyPosterModal';
import { DailyFortuneModal, GymBadgesShelf } from './components/DexBonusPanels';
import {
  playMaintenanceChime,
  playPixelClick,
  playPokeballSequence,
  playReleaseChime,
  playSovereignFanfare,
  setSoundEnabled,
} from './sound';
import type {
  CapturedFeedItem,
  DexDashboardState,
  GodProfile,
  MarketDomainCode,
  PokeballCode,
  RarityCode,
  SignatureMove,
  SpecialRoleCode,
  SynergyDetail,
  SynergyPartnerRank,
  WildEncounter,
} from './types';

type HardwareShell = 'crimson' | 'obsidian';
type LcdTab = 'guide' | 'moves' | 'synergy' | 'evo' | 'stats';

const RARITY_LIST: RarityCode[] = ['UR', 'SSR', 'SR', 'R', 'N'];
const DOMAIN_LIST: MarketDomainCode[] = ['A股', 'B圈', '科学家', 'AB双修', 'B科双修', 'A科双修', 'AB科三修'];

function pokeballForTier(tier: RarityCode): PokeballCode {
  if (tier === 'UR') return 'master';
  if (tier === 'SSR') return 'ultra';
  if (tier === 'SR') return 'great';
  return 'poke';
}

function computeLocalSynergyPair(cardA: GodProfile, cardB: GodProfile): SynergyDetail {
  const axes: { key: keyof GodProfile['radar']; label: string }[] = [
    { key: 'strategy', label: '策略' },
    { key: 'engineering', label: '工程' },
    { key: 'influence', label: '人气' },
    { key: 'stamina', label: '肝度' },
    { key: 'rigor', label: '严谨' },
    { key: 'charm', label: '口碑' },
  ];
  const combined = { strategy: 70, engineering: 70, influence: 70, stamina: 70, rigor: 70, charm: 70 };
  let sumMax = 0;
  let compBonus = 0;
  const complements: string[] = [];
  axes.forEach((ax) => {
    const va = Number(cardA.radar?.[ax.key] ?? 65);
    const vb = Number(cardB.radar?.[ax.key] ?? 65);
    const mx = Math.max(va, vb);
    combined[ax.key] = mx;
    sumMax += mx;
    const diff = Math.abs(va - vb);
    if (diff >= 10) {
      compBonus += Math.min(4, diff / 4);
      const leader = va >= vb ? cardA.username : cardB.username;
      const partner = va >= vb ? cardB.username : cardA.username;
      complements.push(`${leader} 的「${ax.label}({${Math.max(va, vb)}})」强力补强 ${partner}`.replace('{', '').replace('}', ''));
    }
  });
  const elemBonus = cardA.primary_type !== cardB.primary_type ? 6 : 2;
  const domBonus = cardA.market_domain !== cardB.market_domain ? 5 : 2;
  const roleBonus = (cardA.special_role ? 4 : 0) + (cardB.special_role ? 4 : 0);
  const avgEnv = Math.round(sumMax / 6);
  const score = Math.max(60, Math.min(99, Math.round(avgEnv * 0.85 + compBonus + elemBonus + domBonus + roleBonus)));
  const bondTitle =
    cardA.market_domain !== cardB.market_domain
      ? `${cardA.market_domain} × ${cardB.market_domain} 跨界双擎`
      : cardA.primary_type !== cardB.primary_type
        ? `${cardA.primary_type} × ${cardB.primary_type} 黄金互补`
        : `${cardA.primary_type} 同频共振拍档`;
  if (complements.length === 0) {
    complements.push(`${cardA.username}（${cardA.primary_type}）与 ${cardB.username}（${cardB.primary_type}）六维均衡共振，适合互相校验回测。`);
  }
  const movesA = (cardA.signature_moves || []).filter((m) => !m.is_sovereign_move).slice(0, 2);
  const movesB = (cardB.signature_moves || []).filter((m) => !m.is_sovereign_move).slice(0, 2);
  const roadmap: SynergyDetail['roadmap'] = [];
  for (let i = 0; i < 2; i++) {
    if (movesA[i]) {
      roadmap.push({
        step: roadmap.length + 1,
        author: cardA.username,
        element: movesA[i].element,
        move_name: movesA[i].move_name,
        thread_title: movesA[i].thread_title || movesA[i].move_name,
        thread_id: movesA[i].thread_id,
        url: movesA[i].url,
        power_label: movesA[i].power_label,
      });
    }
    if (movesB[i]) {
      roadmap.push({
        step: roadmap.length + 1,
        author: cardB.username,
        element: movesB[i].element,
        move_name: movesB[i].move_name,
        thread_title: movesB[i].thread_title || movesB[i].move_name,
        thread_id: movesB[i].thread_id,
        url: movesB[i].url,
        power_label: movesB[i].power_label,
      });
    }
  }
  return {
    bond_title: bondTitle,
    synergy_score: score,
    sovereign_bonus: roleBonus,
    team_types: Array.from(new Set([cardA.primary_type, cardB.primary_type])),
    team_domains: Array.from(new Set([cardA.market_domain, cardB.market_domain])),
    combined_radar: combined,
    team_envelope_avg: avgEnv,
    complements: complements.slice(0, 4),
    roadmap,
  };
}

function buildLocalSynergyState(
  cardA: GodProfile,
  allProfiles: GodProfile[],
  preferredPartnerId: string
): { partners: SynergyPartnerRank[]; partnerCard: GodProfile | null; synergy: SynergyDetail | null } | null {
  const others = allProfiles.filter((p) => p.author_id !== cardA.author_id);
  if (others.length === 0) return null;
  const ranked = others
    .map((other) => {
      const syn = computeLocalSynergyPair(cardA, other);
      return {
        other,
        syn,
        rank: {
          author_id: other.author_id,
          dex_no: other.dex_no,
          username: other.username,
          tier: other.tier,
          market_domain: other.market_domain,
          primary_type: other.primary_type,
          title_epithet: other.title_epithet,
          is_captured: Boolean(other.is_captured),
          bond_title: syn.bond_title,
          synergy_score: syn.synergy_score,
        } as SynergyPartnerRank,
      };
    })
    .sort((a, b) => b.syn.synergy_score - a.syn.synergy_score);

  const chosen =
    (preferredPartnerId && ranked.find((r) => r.other.author_id === preferredPartnerId)) || ranked[0];
  return {
    partners: ranked.map((r) => r.rank),
    partnerCard: chosen.other,
    synergy: chosen.syn,
  };
}

export default function App() {
  const [adapter, setAdapter] = useState<HostAdapter | null>(null);
  const [dash, setDash] = useState<DexDashboardState | null>(null);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; kind?: 'ok' | 'err' } | null>(null);

  // Pixel Pokédex hardware state
  const [shell, setShell] = useState<HardwareShell>(() => {
    try {
      const saved = window.localStorage.getItem('qc_rainbow_dex_shell');
      return saved === 'obsidian' ? 'obsidian' : 'crimson';
    } catch {
      return 'crimson';
    }
  });
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [autoOrbit, setAutoOrbit] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'dex' | 'grass' | 'binder' | 'pack'>('dex');
  const [lcdTab, setLcdTab] = useState<LcdTab>('guide');
  const [selectedId, setSelectedId] = useState<string>('5091');
  const [cardFlipped, setCardFlipped] = useState<boolean>(false);
  const [replayCard, setReplayCard] = useState<GodProfile | null>(null);
  const [artVariantMap, setArtVariantMap] = useState<Record<string, number>>({});
  const [pixelPreviewMap, setPixelPreviewMap] = useState<Record<string, boolean>>({});
  const [foilOverrideMap, setFoilOverrideMap] = useState<Record<string, FoilCraftCode>>({});

  // Friendship / Synergy state
  const [synergyState, setSynergyState] = useState<{
    partners: SynergyPartnerRank[];
    partnerCard: GodProfile | null;
    synergy: SynergyDetail | null;
  } | null>(null);
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>('');

  // Capture / Release visual overlay state
  const [captureAnim, setCaptureAnim] = useState<{
    ball: PokeballCode;
    username: string;
    phase: 'wobbling' | 'caught';
  } | null>(null);
  const [releaseTarget, setReleaseTarget] = useState<GodProfile | null>(null);

  // Binder filters & Captured Follow Feed
  const [capturedOnly, setCapturedOnly] = useState<boolean>(false);
  const [roleViewFilter, setRoleViewFilter] = useState<'all' | 'vip'>('all');
  const [domainFilter, setDomainFilter] = useState<'all' | MarketDomainCode>('all');
  const [rarityFilter, setRarityFilter] = useState<'all' | RarityCode>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'power_desc' | 'votes_desc' | 'hulus_desc'>('power_desc');
  const [capturedFeed, setCapturedFeed] = useState<{
    items: CapturedFeedItem[];
    note: string;
    checked: number;
  } | null>(null);

  // Modals & Maintenance state
  const [maintainingId, setMaintainingId] = useState<string | null>(null);
  const [calGoldInput, setCalGoldInput] = useState<string>('0');
  const [calSilverInput, setCalSilverInput] = useState<string>('0');
  const [sharePosterCard, setSharePosterCard] = useState<GodProfile | null>(null);
  const [showSynergyPoster, setShowSynergyPoster] = useState<boolean>(false);
  const [showDailyFortune, setShowDailyFortune] = useState<boolean>(false);
  const [syncingVoteDnaId, setSyncingVoteDnaId] = useState<string | null>(null);
  const [avatarModalCard, setAvatarModalCard] = useState<GodProfile | null>(null);
  const [avatarUrlInput, setAvatarUrlInput] = useState<string>('');
  const [voteTarget, setVoteTarget] = useState<{ move: SignatureMove; amount: number } | null>(null);
  const [promptFallback, setPromptFallback] = useState<string | null>(null);
  const [promptCopied, setPromptCopied] = useState<boolean>(false);
  const promptTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const hydratedSlimRef = useRef<boolean>(false);
  const quickAvatarInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (text: string, kind: 'ok' | 'err' = 'ok') => {
    setToast({ text, kind });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3800);
  };

  useEffect(() => {
    setSoundEnabled(soundOn);
  }, [soundOn]);

  useEffect(() => {
    initTransport({
      onDashboard: (next) => {
        setDash(next);
        if (
          next.activeTab === 'dex' ||
          next.activeTab === 'grass' ||
          next.activeTab === 'binder' ||
          next.activeTab === 'pack'
        ) {
          setActiveTab(next.activeTab);
        }
        if (next.selectedAuthorId) setSelectedId(next.selectedAuthorId);
      },
      onToolLoading: (loading, label) => setBusyLabel(loading ? label || '扫描中...' : null),
    }).then(setAdapter);
  }, []);

  // Auto-hydrate full profiles & avatars after slim snapshot (<64 KB ZCode cap)
  useEffect(() => {
    if (!adapter || !dash?.isSlimSnapshot || hydratedSlimRef.current) return;
    hydratedSlimRef.current = true;
    adapter
      .callTool('app_get_dashboard', {
        active_tab: dash.activeTab,
        selected_author_id: dash.selectedAuthorId,
      })
      .then((full) => {
        if (full && full.app === 'qc-quant-dex') {
          setDash(full as unknown as DexDashboardState);
        }
      })
      .catch(() => {});
  }, [adapter, dash]);

  const profiles = dash?.profiles || [];
  const capturedCount = useMemo(
    () => profiles.filter((p) => Boolean(p.is_captured)).length,
    [profiles]
  );
  const vipCount = useMemo(
    () => profiles.filter((p) => Boolean(p.special_role)).length,
    [profiles]
  );

  const sortedProfiles = useMemo(() => {
    return [...profiles].sort((a, b) => {
      if (Boolean(b.is_starred) !== Boolean(a.is_starred)) return b.is_starred ? 1 : -1;
      if (sortBy === 'votes_desc') return (b.sample_stats?.total_votes || 0) - (a.sample_stats?.total_votes || 0);
      if (sortBy === 'hulus_desc') {
        return (
          (b.rarity_detail?.hulus ?? b.sample_stats?.total_hulus ?? 0) -
          (a.rarity_detail?.hulus ?? a.sample_stats?.total_hulus ?? 0)
        );
      }
      return (b.rarity_detail?.power_score || 0) - (a.rarity_detail?.power_score || 0);
    });
  }, [profiles, sortBy]);

  const binderProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedProfiles.filter((p) => {
      if (capturedOnly && !p.is_captured) return false;
      if (roleViewFilter === 'vip' && !p.special_role) return false;
      if (domainFilter !== 'all' && p.market_domain !== domainFilter) return false;
      if (rarityFilter !== 'all' && p.tier !== rarityFilter) return false;
      if (!q) return true;
      return [
        p.username,
        p.dex_no,
        p.title_epithet,
        p.special_role_meta?.label || '',
        p.special_role_meta?.cohort || '',
        p.market_domain || '',
        p.primary_type,
        p.secondary_type || '',
        ...(p.tags || []),
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [sortedProfiles, capturedOnly, roleViewFilter, domainFilter, rarityFilter, searchQuery]);

  const selectedIndex = useMemo(() => {
    const idx = sortedProfiles.findIndex((p) => p.author_id === selectedId);
    return idx >= 0 ? idx : 0;
  }, [sortedProfiles, selectedId]);

  const selectedCard: GodProfile | null = sortedProfiles[selectedIndex] || null;

  useEffect(() => {
    if (!selectedCard) return;
    const effH = selectedCard.rarity_detail?.hulus ?? selectedCard.sample_stats?.total_hulus ?? 0;
    const g = selectedCard.rarity_detail?.gold_hulus ?? Math.floor(effH / 100);
    const s = selectedCard.rarity_detail?.silver_hulus ?? (effH % 100);
    setCalGoldInput(String(g));
    setCalSilverInput(String(s));
  }, [selectedCard?.author_id, selectedCard?.rarity_detail?.hulus, selectedCard?.rarity_detail?.is_calibrated]);

  // Auto-load Friendship Synergy rankings whenever viewing `羁绊配合` tab (instant local compute + server enrich!)
  useEffect(() => {
    if (!selectedCard || lcdTab !== 'synergy') return;
    let cancelled = false;
    const targetPid = selectedPartnerId && selectedPartnerId !== selectedCard.author_id ? selectedPartnerId : '';
    const localFallback = buildLocalSynergyState(selectedCard, profiles, targetPid);
    if (localFallback) {
      setSynergyState(localFallback);
      if (!targetPid && localFallback.partnerCard) {
        setSelectedPartnerId(localFallback.partnerCard.author_id);
      }
    } else {
      setSynergyState(null);
    }
    if (!adapter || profiles.length < 2) return;
    adapter
      .callTool('app_rank_synergies', {
        author_id: selectedCard.author_id,
        partner_id: targetPid || undefined,
      })
      .then((res) => {
        if (cancelled || !res?.ok) return;
        const pCard = (res.selectedPartner as GodProfile) || null;
        const srvPartners = (res.partners as SynergyPartnerRank[]) || [];
        if (srvPartners.length === 0) return;
        setSynergyState({
          partners: srvPartners,
          partnerCard: pCard,
          synergy: (res.synergy as SynergyDetail) || null,
        });
        if (pCard && pCard.author_id !== selectedPartnerId) {
          setSelectedPartnerId(pCard.author_id);
        }
      })
      .catch(() => {
        // Local fallback already populated smoothly — zero false empty-state!
      });
    return () => {
      cancelled = true;
    };
  }, [adapter, selectedCard?.author_id, lcdTab, selectedPartnerId, profiles.length]);

  const stepCard = (delta: number) => {
    if (sortedProfiles.length <= 1) return;
    playPixelClick();
    const nextIdx = (selectedIndex + delta + sortedProfiles.length) % sortedProfiles.length;
    setSelectedId(sortedProfiles[nextIdx].author_id);
    setSelectedPartnerId('');
    setCardFlipped(false);
  };

  // Global keyboard arrows + Cmd/Ctrl+V image OR image-URL paste onto current card!
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (activeTab === 'dex') {
        if (e.key === 'ArrowLeft') stepCard(-1);
        if (e.key === 'ArrowRight') stepCard(1);
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          playPixelClick();
          setCardFlipped((f) => !f);
        }
      }
    };
    const onPaste = async (e: ClipboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const targetCard = avatarModalCard || selectedCard;
      if (!targetCard || !adapter) return;
      const items = e.clipboardData?.items;
      if (items) {
        for (let i = 0; i < items.length; i++) {
          if (items[i].type.startsWith('image/')) {
            const blob = items[i].getAsFile();
            if (blob) {
              try {
                const dataUrl = await resizeImageFileToDataUrl(blob);
                await handleUploadAvatar(targetCard.author_id, dataUrl);
                setAvatarModalCard(null);
              } catch {
                showToast('剪贴板图片解析失败', 'err');
              }
            }
            return;
          }
        }
      }
      const pastedText = (e.clipboardData?.getData('text/plain') || '').trim();
      if (pastedText.startsWith('https://')) {
        await handleUploadAvatarFromUrl(targetCard.author_id, pastedText);
        setAvatarModalCard(null);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('paste', onPaste);
    };
  }, [activeTab, selectedCard, avatarModalCard, selectedIndex, sortedProfiles, adapter]);

  const toggleShell = () => {
    playPixelClick();
    const next: HardwareShell = shell === 'crimson' ? 'obsidian' : 'crimson';
    setShell(next);
    try {
      window.localStorage.setItem('qc_rainbow_dex_shell', next);
    } catch {
      // ignore
    }
  };

  const handleUploadAvatar = async (authorId: string, dataUrl: string) => {
    if (!adapter) return;
    setBusyLabel('正在写入实体卡头像...');
    try {
      const res = await adapter.callTool('app_set_avatar', {
        author_id: authorId,
        avatar_data_url: dataUrl,
      });
      if (!res?.ok) {
        showToast(String(res?.error || '保存头像失败'), 'err');
        return;
      }
      if (res.dashboard) setDash(res.dashboard as DexDashboardState);
      showToast(dataUrl ? '已将真实论坛头像贴上 3D 闪卡！' : '已恢复 16-bit 像素精灵原画');
    } finally {
      setBusyLabel(null);
    }
  };

  const handleUploadAvatarFromUrl = async (authorId: string, imageUrl: string) => {
    if (!adapter || !imageUrl.trim()) return;
    setBusyLabel('正在拉取粘贴的图片链接...');
    try {
      const res = await adapter.callTool('app_set_avatar_from_url', {
        author_id: authorId,
        image_url: imageUrl.trim(),
      });
      if (!res?.ok) {
        showToast(String(res?.error || '链接读取失败，建议右键头像『复制图片』后按 Cmd+V'), 'err');
        return;
      }
      if (res.dashboard) setDash(res.dashboard as DexDashboardState);
      setAvatarUrlInput('');
      setAvatarModalCard(null);
      showToast('已从图片链接拉取并贴上 3D 闪卡！');
    } finally {
      setBusyLabel(null);
    }
  };

  const handleMaintainCard = async (card: GodProfile) => {
    if (!adapter || maintainingId) return;
    playPixelClick();
    setMaintainingId(card.author_id);
    setBusyLabel(`正在保养更新「${card.username}」卡面...`);
    try {
      const res = await adapter.callTool('app_maintain_card', { author_id: card.author_id });
      if (!res?.ok) {
        showToast(String(res?.error || '保养更新失败，请确认本机 qc 已登录'), 'err');
        return;
      }
      if (res.dashboard) setDash(res.dashboard as DexDashboardState);
      playMaintenanceChime();
      const diff = (res.maintenance_diff as { summary?: string }) || {};
      showToast(diff.summary || `✨ 已保养更新「${card.username}」至最新论坛状态！`);
    } finally {
      setTimeout(() => setMaintainingId(null), 900);
      setBusyLabel(null);
    }
  };

  const handleMaintainCaptured = async () => {
    if (!adapter) return;
    playPixelClick();
    setBusyLabel('正在批量保养已捕获关注卡...');
    try {
      const res = await adapter.callTool('app_maintain_captured', { limit: 5 });
      if (!res?.ok) {
        showToast(String(res?.error || '批量保养失败'), 'err');
        return;
      }
      if (res.dashboard) setDash(res.dashboard as DexDashboardState);
      playMaintenanceChime();
      showToast(String(res.message || '✨ 已批量保养关注卡至最新状态！'));
    } finally {
      setBusyLabel(null);
    }
  };

  const handleCaptureAuthor = async (card: GodProfile, withOverlay = true) => {
    if (!adapter) return;
    const ball = pokeballForTier((card.tier || 'R') as RarityCode);
    playPokeballSequence();

    if (withOverlay) {
      setCaptureAnim({ ball, username: card.username, phase: 'wobbling' });
    }

    const apiPromise = adapter.callTool('app_capture_author', {
      author_id: card.author_id,
      pokeball_type: ball,
    });

    if (withOverlay) {
      await new Promise((r) => setTimeout(r, 1250));
      setCaptureAnim((prev) => (prev ? { ...prev, phase: 'caught' } : null));
    }

    const res = await apiPromise;
    if (res?.ok && res.dashboard) {
      setDash(res.dashboard as DexDashboardState);
    }

    if (withOverlay) {
      setTimeout(() => setCaptureAnim(null), 920);
    }

    if (res?.ok) {
      showToast(String(res.message || `叮！已捕获「${card.username}」（已关注）`));
    } else {
      showToast(String(res?.error || '捕获失败'), 'err');
    }
  };

  const handleConfirmRelease = async () => {
    if (!adapter || !releaseTarget) return;
    const target = releaseTarget;
    setReleaseTarget(null);
    playReleaseChime();
    setBusyLabel('正在放生...');
    try {
      const res = await adapter.callTool('app_release_author', {
        author_id: target.author_id,
      });
      if (!res?.ok) {
        showToast(String(res?.error || '放生失败'), 'err');
        return;
      }
      if (res.dashboard) setDash(res.dashboard as DexDashboardState);
      showToast(String(res.message || `已放生「${target.username}」（已取消关注，图鉴档案保留）`));
    } finally {
      setBusyLabel(null);
    }
  };

  const handleCheckCapturedUpdates = async () => {
    if (!adapter) return;
    playPixelClick();
    setBusyLabel('巡检已捕获量化宝贝最新发帖...');
    try {
      const res = await adapter.callTool('app_check_captured_updates', { limit_authors: 6 });
      if (!res?.ok) {
        showToast(String(res?.error || '巡检动态失败'), 'err');
        return;
      }
      setCapturedFeed({
        items: (res.items as CapturedFeedItem[]) || [],
        note: String(res.note || ''),
        checked: Number(res.captured_checked || 0),
      });
      showToast(`已巡检 ${res.captured_checked || 0} 位已捕获量化宝贝的最新动态`);
    } finally {
      setBusyLabel(null);
    }
  };

  const handleSyncForumRoles = async () => {
    if (!adapter) return;
    setBusyLabel('正在从官方帖 #82846 同步 BigBro 与版主名单...');
    try {
      const res = await adapter.callTool('app_sync_forum_roles', {});
      if (res?.dashboard) setDash(res.dashboard as DexDashboardState);
      if (res?.ok) {
        playSovereignFanfare('moderator');
        showToast(String(res.message || '已同步最新尊享名单！'));
      } else {
        showToast(String(res?.error || '同步名单失败'), 'err');
      }
    } finally {
      setBusyLabel(null);
    }
  };

  const handleSetSpecialRole = async (card: GodProfile, role: string) => {
    if (!adapter) return;
    setBusyLabel('正在更新尊享身份徽章...');
    try {
      const res = await adapter.callTool('app_set_special_role', {
        author_id: card.author_id,
        role,
      });
      if (res?.dashboard) setDash(res.dashboard as DexDashboardState);
      if (res?.ok) {
        const nextCard = res.card as GodProfile | undefined;
        if (nextCard?.special_role) {
          playSovereignFanfare(nextCard.special_role as SpecialRoleCode);
        }
        showToast(String(res.message || '身份徽章已更新！'));
      } else {
        showToast(String(res?.error || '更新失败'), 'err');
      }
    } finally {
      setBusyLabel(null);
    }
  };

  const handleCalibrateHulus = async (card: GodProfile, clear = false) => {
    if (!adapter) return;
    playPixelClick();
    const gold = Math.max(0, Math.min(999, parseInt(calGoldInput || '0', 10) || 0));
    const silver = Math.max(0, Math.min(99999, parseInt(calSilverInput || '0', 10) || 0));
    setBusyLabel(clear ? '正在恢复可见帖自动统计...' : '正在保存主页累计葫芦核验...');
    try {
      const res = await adapter.callTool('app_calibrate_hulus', {
        author_id: card.author_id,
        gold,
        silver,
        clear,
      });
      if (res?.dashboard) setDash(res.dashboard as DexDashboardState);
      if (res?.ok) {
        playMaintenanceChime();
        showToast(String(res.message || '葫芦校准已更新！'));
      } else {
        showToast(String(res?.error || '校准失败'), 'err');
      }
    } finally {
      setBusyLabel(null);
    }
  };

  const handleSyncVoteDna = async (card: GodProfile) => {
    if (!adapter || syncingVoteDnaId) return;
    playPixelClick();
    setSyncingVoteDnaId(card.author_id);
    setBusyLabel(`同步「${card.username}」投籽DNA与主页档案...`);
    try {
      const res = await adapter.callTool('app_sync_vote_dna', { author_id: card.author_id });
      if (res?.dashboard) setDash(res.dashboard as DexDashboardState);
      if (res?.ok) {
        playMaintenanceChime();
        showToast(String(res.message || '🧬 投籽DNA与主页核验同步成功！'));
      } else {
        showToast(String(res?.error || '同步失败'), 'err');
      }
    } finally {
      setSyncingVoteDnaId(null);
      setBusyLabel(null);
    }
  };

  const handleJumpOrUnlockAuthor = async (authorId: string, username: string) => {
    playPixelClick();
    const exists = profiles.find((p) => p.author_id === authorId);
    if (exists) {
      setSelectedId(exists.author_id);
      setActiveTab('dex');
      setLcdTab('guide');
      showToast(`🎴 已切换到「${exists.username}」图鉴卡片！`);
      return;
    }
    if (!adapter) return;
    setBusyLabel(`正在图鉴解锁「${username}」...`);
    try {
      const res = await adapter.callTool('app_quick_unlock', { author_query: authorId });
      if (res?.dashboard) setDash(res.dashboard as DexDashboardState);
      if (res?.ok && (res.card as GodProfile)?.author_id) {
        playMaintenanceChime();
        setSelectedId((res.card as GodProfile).author_id);
        setActiveTab('dex');
        setLcdTab('guide');
        showToast(`✨ 已解锁并收入「${username}」到彩虹小图鉴！`);
      } else {
        showToast(String(res?.error || `暂未能解锁「${username}」`), 'err');
      }
    } finally {
      setBusyLabel(null);
    }
  };

  const handleExploreGrass = async (zone: string, excludeIds: string[]) => {
    if (!adapter) return { ok: false, error: '连接未就绪' };
    setBusyLabel('草丛探索中...');
    try {
      const res = await adapter.callTool('app_wild_encounter', {
        zone,
        exclude_ids: excludeIds,
      });
      if (!res?.ok) return { ok: false, error: String(res?.error || '未发现野生量化宝贝') };
      return {
        ok: true,
        wild: res.wild as WildEncounter,
        zone_label: String(res.zone_label || ''),
      };
    } finally {
      setBusyLabel(null);
    }
  };

  const handleCatchWild = async (authorId: string, capture: boolean) => {
    if (!adapter) return { ok: false, error: '连接未就绪' };
    setBusyLabel(capture ? '正在投球捕获并建立档案...' : '正在扫描建档...');
    try {
      const res = await adapter.callTool('app_grass_catch', {
        author_id: authorId,
        capture,
      });
      if (!res?.ok) return { ok: false, error: String(res?.error || '捕获失败') };
      if (res.dashboard) setDash(res.dashboard as DexDashboardState);
      return {
        ok: true,
        action: String(res.action || ''),
        card: res.card as GodProfile,
        message: String(res.message || ''),
      };
    } finally {
      setBusyLabel(null);
    }
  };

  const handleOpenPack = async (packType: string, targetQuery?: string) => {
    if (!adapter) return { ok: false, error: '连接未就绪' };
    setBusyLabel('拆包扫描中...');
    try {
      const res = await adapter.callTool('app_open_pack', {
        pack_type: packType,
        target_query: targetQuery || '',
      });
      if (!res?.ok) {
        return { ok: false, error: String(res?.error || '拆包失败') };
      }
      if (res.dashboard) setDash(res.dashboard as DexDashboardState);
      return {
        ok: true,
        card: res.card as GodProfile,
        is_new_unlock: Boolean(res.is_new_unlock),
        pack_label: String(res.pack_label || ''),
        hit_thread_title: String(res.hit_thread_title || ''),
      };
    } finally {
      setBusyLabel(null);
    }
  };

  const handleToggleStar = async (card: GodProfile) => {
    if (!adapter) return;
    playPixelClick();
    const res = await adapter.callTool('app_update_note', {
      author_id: card.author_id,
      is_starred: !card.is_starred,
    });
    if (res?.ok && res.dashboard) setDash(res.dashboard as DexDashboardState);
  };

  const handleCopyShareCard = async (card: GodProfile) => {
    if (!adapter) return;
    playPixelClick();
    const res = await adapter.callTool('app_share_markdown', { author_id: card.author_id });
    const md = String(res?.markdown || '');
    if (!md) return;
    const copied = await adapter.copyText(md);
    if (copied) {
      showToast('✅ 晒卡文字已复制到剪贴板，可直接 Cmd+V 贴到论坛评论区！');
    } else {
      setPromptCopied(false);
      setPromptFallback(md);
    }
  };

  const handleExportPosterPng = async (opts: {
    png_base64: string;
    filename: string;
    copy_to_clipboard: boolean;
    save_to_disk: boolean;
  }) => {
    if (!adapter) return { ok: false, error: '连接未就绪' };
    return (await adapter.callTool('app_export_poster_png', opts)) as {
      ok?: boolean;
      copied?: boolean;
      saved_path?: string | null;
      filename?: string;
      size_bytes?: number;
      clipboard_error?: string | null;
      message?: string;
      error?: string;
    };
  };

  const handleExportCard = async (authorIds?: string[]) => {
    if (!adapter) return;
    playPixelClick();
    setBusyLabel('导出 3D 全息 HTML 闪卡...');
    try {
      const res = await adapter.callTool('app_export_cards', {
        author_ids: authorIds,
        fmt: 'both',
      });
      if (!res?.ok) {
        showToast(String(res?.error || '导出失败'), 'err');
        return;
      }
      showToast(`已导出 ${res.exported_count} 套 3D HTML 闪卡至 ${res.output_dir}`);
    } finally {
      setBusyLabel(null);
    }
  };

  const triggerDeepUpgrade = async (card: GodProfile) => {
    if (!adapter) return;
    playPixelClick();
    const prompt = [
      `请用彩虹小图鉴（qc-quant-dex）深度鉴定「${card.username}」（author_id=${card.author_id}）并撰写贴合实际的论坛社交攻略：`,
      `1. 调 collect_author_dossier(author_query="${card.author_id}", max_threads=3) 精读其原帖正文与去水评论区；`,
      `2. 严格按真实发帖内容与段位实事求是定位（普通/成长中同学请用「同路研友」口吻提炼其具体研究方向与交流切入点，切忌把 0 籽或少量作业帖尬吹成封神大佬），起一个有量化社区梗、有画面感且不撞车的 4-10 字专属称号（如「永续空军大统领」「AI一人公司带头大哥」「小市值炼丹学徒」「凌晨三点回测仙人」），核实 7 档流派（A股/B圈/科学家/AB双修/B科双修/A科双修/AB科三修）、双属性、三段进化、招牌帖子、真实金句，并撰写 300-500 字社交攻略（social_guide：人物全貌、破冰话题、交流贴士、组队定位、入坑必读 reading_order 含 step/label/title/thread_id/reason），调 upsert_god_profile 写入彩虹小图鉴。`,
    ].join('\n');
    const res = await adapter.sendToChat(prompt);
    if (res.sent) {
      showToast('已发送深度攻略鉴定指令，请稍候图鉴升级...');
    } else {
      const okCopied = Boolean(res.copied);
      setPromptCopied(okCopied);
      setPromptFallback(prompt);
      if (okCopied) {
        showToast('✅ AI 扩写攻略指令已复制到剪贴板，去 AI 对话框 Cmd+V 发送即可！');
      }
    }
  };

  const handleConfirmVote = async () => {
    if (!adapter || !voteTarget) return;
    setBusyLabel(`投出 ${voteTarget.amount} 籽...`);
    try {
      const res = await adapter.callTool('confirm_vote_thread', {
        thread_id: voteTarget.move.thread_id,
        amount: voteTarget.amount,
        confirmed: true,
      });
      setVoteTarget(null);
      if (!res?.ok) {
        showToast(String(res?.error || '投籽未成功'), 'err');
        return;
      }
      showToast(`已给《${voteTarget.move.move_name}》投出 ${res.meaning}！`);
    } finally {
      setBusyLabel(null);
    }
  };

  if (!dash) {
    return (
      <div className="min-h-[380px] flex flex-col items-center justify-center gap-3 p-6 text-sm text-sky-300 font-mono">
        <RefreshCw className="w-5 h-5 animate-spin" />
        <span>BOOTING 彩虹小图鉴 PIXEL DEX...</span>
      </div>
    );
  }

  const rarityCode: RarityCode = (selectedCard?.tier && RARITY_LIST.includes(selectedCard.tier)
    ? selectedCard.tier
    : 'R') as RarityCode;
  const rMeta = RARITY_COLORS[rarityCode];
  const elemMain = (selectedCard && ELEMENT_COLORS[selectedCard.primary_type]?.main) || '#38bdf8';
  const domCode: MarketDomainCode = (
    selectedCard?.market_domain && DOMAIN_LIST.includes(selectedCard.market_domain)
      ? selectedCard.market_domain
      : 'B圈'
  ) as MarketDomainCode;
  const domStyle = MARKET_DOMAIN_COLORS[domCode];
  const effectiveHulus = selectedCard?.rarity_detail?.hulus ?? (selectedCard?.sample_stats?.total_hulus || 0);
  const huluShort = selectedCard?.rarity_detail?.hulu_short || `${effectiveHulus}银`;
  const goldHulus = selectedCard?.rarity_detail?.gold_hulus ?? Math.floor(effectiveHulus / 100);
  const silverHulus = selectedCard?.rarity_detail?.silver_hulus ?? (effectiveHulus % 100);
  const isCalibratedHulu = Boolean(selectedCard?.rarity_detail?.is_calibrated);

  return (
    <div className="min-h-screen w-full max-w-[1140px] mx-auto px-2.5 sm:px-4 py-3 sm:py-5">
      {/* Pixel Bottom-Center HUD Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-[90] max-w-md w-[calc(100%-24px)] sm:w-auto px-3.5 py-2.5 text-xs font-bold shadow-2xl border-2 flex items-center justify-between gap-3 ${
            toast.kind === 'err'
              ? 'bg-red-950/95 text-red-100 border-red-400'
              : 'bg-slate-950/95 text-amber-200 border-amber-400'
          }`}
        >
          <span>{toast.text}</span>
          <button onClick={() => setToast(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ==================== RETRO PIXEL-ART POKÉDEX HARDWARE CHASSIS ==================== */}
      <div className={`pokedex-shell ${shell === 'crimson' ? 'shell-crimson' : 'shell-obsidian'} space-y-3`}>
        {/* Four Corner Pixel Screws */}
        <span className="pixel-rivet top-2 left-2" />
        <span className="pixel-rivet top-2 right-2" />
        <span className="pixel-rivet bottom-2 left-2" />
        <span className="pixel-rivet bottom-2 right-2" />

        {/* TOP PIXEL HARDWARE BEZEL: 16-bit Blue Optical Lens + Brand + Slogan */}
        <header className="flex flex-wrap items-center justify-between gap-3 px-2 pt-0.5">
          <div className="flex items-center gap-3 min-w-0">
            <PixelLensIcon scanning={Boolean(busyLabel)} />

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`dex-led dex-led-red ${busyLabel ? 'dex-led-blink' : ''}`} />
                <span
                  className={`dex-led dex-led-yellow ${busyLabel ? 'dex-led-blink' : ''}`}
                  style={{ animationDelay: '0.16s' }}
                />
                <span
                  className={`dex-led dex-led-green ${busyLabel ? 'dex-led-blink' : ''}`}
                  style={{ animationDelay: '0.32s' }}
                />
                <span className="text-[10px] font-mono font-bold tracking-[0.16em] text-amber-200 uppercase ml-1 hidden sm:inline">
                  RAINBOW QUANT DEX · PIXEL EDITION
                </span>
              </div>
              <div className="flex items-baseline gap-2.5 flex-wrap mt-0.5">
                <h1 className="text-lg sm:text-2xl font-black tracking-tight text-white drop-shadow-[0_2px_0_#090d16]">
                  彩虹小图鉴
                </h1>
                <span className="text-[11px] font-bold px-2 py-0.5 bg-black/45 border border-amber-300/60 text-amber-200 tracking-wide">
                  去成为量化社交大师吧！捕获论坛里的每一位量化宝贝
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {busyLabel && (
              <span className="text-[11px] font-mono px-2.5 py-1 bg-black/75 text-sky-300 border-2 border-sky-400 inline-flex items-center gap-1.5">
                <RefreshCw className="w-3 h-3 animate-spin" />
                <span>{busyLabel}</span>
              </span>
            )}

            <button
              type="button"
              onClick={() => {
                playPixelClick();
                setShowDailyFortune(true);
              }}
              className="dex-key dex-key-gold text-[11px] font-black px-2.5 py-1.5 inline-flex items-center gap-1 cursor-pointer"
              title="抽取今日量化运势、守护量化宝贝与必读好帖"
            >
              <span>🎋</span>
              <span>今日运势</span>
            </button>

            <button
              type="button"
              onClick={() => setSoundOn((v) => !v)}
              className="dex-key text-[11px] font-bold px-2 py-1.5 inline-flex items-center gap-1 cursor-pointer"
              title="开关 8-bit 图鉴机音效"
            >
              {soundOn ? (
                <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-slate-400" />
              )}
              <span className="hidden sm:inline">{soundOn ? '音效开' : '静音'}</span>
            </button>

            <button
              type="button"
              onClick={toggleShell}
              className="dex-key text-[11px] font-bold px-2.5 py-1.5 inline-flex items-center gap-1 cursor-pointer"
              title="切换像素机壳配色"
            >
              <Palette className="w-3.5 h-3.5 text-amber-300" />
              <span>{shell === 'crimson' ? '黑曜机壳' : '经典红壳'}</span>
            </button>

            {adapter?.mode === 'mcp-app' && (
              <button
                type="button"
                onClick={async () => {
                  const res = await adapter.openWebWorkbench();
                  if (res.ok) showToast('已在浏览器打开宽屏彩虹小图鉴');
                }}
                className="dex-key dex-key-gold text-[11px] font-black px-2.5 py-1.5 inline-flex items-center gap-1 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>网页大屏</span>
              </button>
            )}
          </div>
        </header>

        {/* Classic Pokédex Stepped Ridge Divider */}
        <div className="dex-ridge-bar" />

        {/* ==================== MODE 1: PIXEL POKÉDEX DUAL-SCREEN MACHINE ==================== */}
        {activeTab === 'dex' && selectedCard && (
          <main className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* LEFT BAY: Retro Pixel Bezel + 3D Holographic Card + Capture Overlay + Cross D-Pad */}
            <section className="lg:col-span-5 flex flex-col gap-3">
              <div className="dex-bezel flex-1 flex flex-col gap-2.5">
                {/* Top Bezel Indicator Bar: Fixed Born Craft Readout + 3D Orbit */}
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 bg-red-600 border-2 border-black inline-block" />
                    <span className="text-[10px] font-mono font-black text-slate-800 dark:text-slate-300">
                      #{selectedIndex + 1}/{sortedProfiles.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        playPixelClick();
                        const defCraft = getDefaultFoilCraft(selectedCard);
                        const curCraft = foilOverrideMap[selectedCard.author_id] || defCraft;
                        const idx = FOIL_CRAFTS.findIndex((f) => f.code === curCraft);
                        const nextCraft =
                          idx === FOIL_CRAFTS.length - 1
                            ? defCraft
                            : FOIL_CRAFTS[(idx + 1) % FOIL_CRAFTS.length].code;
                        setFoilOverrideMap((m) => ({ ...m, [selectedCard.author_id]: nextCraft }));
                        showToast(`✨ 已切换实体闪膜：${getFoilCraftLabel(nextCraft)}`);
                      }}
                      className="text-[9.5px] font-mono font-black px-1.5 py-0.5 bg-black/85 hover:bg-amber-400 hover:text-slate-950 text-amber-300 border border-black cursor-pointer transition"
                      title="点击试穿 7 大实体全息闪膜工艺（VIP 卡循环后可切回专属神膜）"
                    >
                      ✦ {getFoilCraftLabel(foilOverrideMap[selectedCard.author_id] || getDefaultFoilCraft(selectedCard))}
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        playPixelClick();
                        const nextVar = (artVariantMap[selectedCard.author_id] || 0) + 1;
                        setArtVariantMap((m) => ({ ...m, [selectedCard.author_id]: nextVar }));
                        setPixelPreviewMap((m) => ({ ...m, [selectedCard.author_id]: true }));
                        const nextSpec = resolvePixelArtSpec(
                          selectedCard,
                          elemMain,
                          (selectedCard.secondary_type && ELEMENT_COLORS[selectedCard.secondary_type]?.main) || elemMain,
                          nextVar
                        );
                        showToast(
                          `🎲 卡图切换：${nextSpec.isShiny ? '★异色 ' : ''}${nextSpec.creature.name} · ${nextSpec.biomeLabel}`
                        );
                      }}
                      className="text-[10px] font-mono font-black px-2 py-0.5 border-2 border-black bg-purple-950 text-purple-200 hover:bg-purple-400 hover:text-slate-950 inline-flex items-center gap-1 cursor-pointer transition"
                      title="在 24 只量化神兽 × 10 大生态 × 12 套异色间切换卡图（不会删除已贴真头像）"
                    >
                      <Palette className="w-3 h-3" />
                      <span>换卡图</span>
                    </button>

                    {selectedCard.avatar_data_url && pixelPreviewMap[selectedCard.author_id] && (
                      <button
                        type="button"
                        onClick={() => {
                          playPixelClick();
                          setPixelPreviewMap((m) => ({ ...m, [selectedCard.author_id]: false }));
                          showToast('👤 已切回真实论坛头像');
                        }}
                        className="text-[10px] font-mono font-black px-1.5 py-0.5 border-2 border-black bg-emerald-950 text-emerald-200 hover:bg-emerald-400 hover:text-slate-950 cursor-pointer transition"
                        title="切回真实论坛头像"
                      >
                        真头像
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        playPixelClick();
                        setAutoOrbit((v) => !v);
                      }}
                      className={`text-[10px] font-mono font-black px-2 py-0.5 border-2 border-black inline-flex items-center gap-1 cursor-pointer transition ${
                        autoOrbit
                          ? 'bg-sky-400 text-slate-950'
                          : 'bg-slate-900 text-slate-200 hover:bg-slate-800'
                      }`}
                      title="开启 3D 自动巡展，免鼠标自动倾斜展示全息闪光"
                    >
                      <Orbit className={`w-3 h-3 ${autoOrbit ? 'animate-spin' : ''}`} />
                      <span>{autoOrbit ? '巡展中' : '3D 巡展'}</span>
                    </button>
                  </div>
                </div>

                {/* Recessed OLED Display Bay */}
                <div className="dex-screen-bay flex-1 p-4 sm:p-5 flex items-center justify-center min-h-[420px]">
                  <TcgCard3D
                    card={selectedCard}
                    flipped={cardFlipped}
                    onFlip={() => {
                      playPixelClick();
                      setCardFlipped((f) => !f);
                    }}
                    onUploadAvatar={(dataUrl) => handleUploadAvatar(selectedCard.author_id, dataUrl)}
                    onUploadAvatarUrl={(url) => handleUploadAvatarFromUrl(selectedCard.author_id, url)}
                    onOpenAvatarHelper={() => {
                      playPixelClick();
                      setAvatarUrlInput('');
                      setAvatarModalCard(selectedCard);
                    }}
                    isMaintaining={maintainingId === selectedCard.author_id}
                    autoOrbit={autoOrbit}
                    foilCraft={foilOverrideMap[selectedCard.author_id]}
                    artVariant={artVariantMap[selectedCard.author_id] || 0}
                    preferPixelArt={Boolean(pixelPreviewMap[selectedCard.author_id])}
                  />

                  {/* Pokéball Capture Throw & 3-Wobble Animation Overlay */}
                  {captureAnim && (
                    <div className="absolute inset-0 z-40 bg-black/78 flex flex-col items-center justify-center gap-3 p-4">
                      <div className="relative flex items-center justify-center">
                        <div className="capture-ball-stage">
                          <PixelPokeballIcon type={captureAnim.ball} size={84} />
                        </div>
                        {captureAnim.phase === 'caught' && (
                          <>
                            {[
                              { sx: '-56px', sy: '-44px' },
                              { sx: '56px', sy: '-44px' },
                              { sx: '-62px', sy: '28px' },
                              { sx: '62px', sy: '28px' },
                              { sx: '0px', sy: '-66px' },
                            ].map((st, idx) => (
                              <span
                                key={idx}
                                className="absolute left-1/2 top-1/2 text-amber-300 text-xl font-black capture-star-pop"
                                style={{ '--sx': st.sx, '--sy': st.sy } as React.CSSProperties}
                              >
                                ★
                              </span>
                            ))}
                          </>
                        )}
                      </div>
                      <div
                        className={`px-3.5 py-1.5 border-2 border-black text-xs font-black tracking-wide ${
                          captureAnim.phase === 'caught'
                            ? 'bg-emerald-400 text-slate-950 rarity-stamp-pop'
                            : 'bg-amber-400 text-slate-950'
                        }`}
                      >
                        {captureAnim.phase === 'caught'
                          ? `叮！成功捕获「${captureAnim.username}」（已关注）`
                          : `精灵球摇晃捕获「${captureAnim.username}」中...`}
                      </div>
                    </div>
                  )}
                </div>

                {/* Hidden File Input for direct avatar upload */}
                <input
                  ref={quickAvatarInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      try {
                        const url = await resizeImageFileToDataUrl(f);
                        await handleUploadAvatar(selectedCard.author_id, url);
                      } catch {
                        showToast('图片解析失败', 'err');
                      }
                    }
                    e.target.value = '';
                  }}
                />

                {/* Bottom Bezel Authentic 8-Bit Cross D-Pad + Speaker Grilles + Action Keys */}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2.5">
                    <div className="pixel-dpad" aria-label="图鉴十字方向键">
                      <div />
                      <button
                        type="button"
                        onClick={() => {
                          playPixelClick();
                          setCardFlipped((f) => !f);
                        }}
                        className="pixel-dpad-btn"
                        title="翻转闪卡 (↑)"
                      >
                        ▲
                      </button>
                      <div />
                      <button
                        type="button"
                        onClick={() => stepCard(-1)}
                        disabled={sortedProfiles.length <= 1}
                        className="pixel-dpad-btn"
                        title="上一张闪卡 (←)"
                      >
                        ◀
                      </button>
                      <div className="pixel-dpad-center">
                        <div className="pixel-dpad-dot" />
                      </div>
                      <button
                        type="button"
                        onClick={() => stepCard(1)}
                        disabled={sortedProfiles.length <= 1}
                        className="pixel-dpad-btn"
                        title="下一张闪卡 (→)"
                      >
                        ▶
                      </button>
                      <div />
                      <button
                        type="button"
                        onClick={() => {
                          playPixelClick();
                          setCardFlipped((f) => !f);
                        }}
                        className="pixel-dpad-btn"
                        title="翻转闪卡 (↓)"
                      >
                        ▼
                      </button>
                      <div />
                    </div>

                    <div className="pixel-speaker-vents hidden sm:flex" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        playPixelClick();
                        setCardFlipped((f) => !f);
                      }}
                      className="dex-key text-[11px] font-bold px-2.5 py-1.5 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5 text-sky-400" />
                      <span>{cardFlipped ? '正面' : '翻背'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        playPixelClick();
                        setAvatarUrlInput('');
                        setAvatarModalCard(selectedCard);
                      }}
                      className="dex-key text-[11px] font-bold px-2.5 py-1.5 inline-flex items-center gap-1 cursor-pointer"
                      title="粘贴/上传真实论坛头像，或直接按 Cmd+V"
                    >
                      <Camera className="w-3.5 h-3.5 text-emerald-400" />
                      <span>贴头像</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleMaintainCard(selectedCard)}
                      disabled={Boolean(maintainingId)}
                      className="dex-key text-[11px] font-bold px-2.5 py-1.5 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      title="保养更新：拉取该作者最新原创发帖，更新金银葫芦、葫芦籽、稀有度与精准流派"
                    >
                      <Wrench className={`w-3.5 h-3.5 text-amber-300 ${maintainingId === selectedCard.author_id ? 'animate-spin' : ''}`} />
                      <span>保养</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        playPixelClick();
                        setReplayCard(selectedCard);
                        setActiveTab('pack');
                      }}
                      className="dex-key dex-key-gold text-[11px] font-black px-2.5 py-1.5 inline-flex items-center gap-1 cursor-pointer"
                      title="重播这张闪卡的开卡包光柱动画"
                    >
                      <Gift className="w-3.5 h-3.5" />
                      <span>开包</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* RIGHT BAY: Retro Pixel OLED Data Console (5 Rich Tabs) */}
            <section className="lg:col-span-7 flex flex-col gap-3">
              <div className="dex-lcd p-4 sm:p-5 flex-1 flex flex-col gap-3.5">
                {/* LCD Header: Identity + Market Domain + Gold/Silver Hulus + Capture/Release */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 pb-3 border-b-2 border-slate-800">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className="text-xs font-black px-2 py-0.5 border border-black/40 shadow"
                        style={{ background: rMeta.badgeBg, color: rMeta.text }}
                      >
                        {rarityCode} · {rMeta.label}
                      </span>
                      <span
                        className="text-[11px] font-black px-2 py-0.5 border text-white"
                        style={{ background: domStyle.bg, borderColor: domStyle.color }}
                        title={`实际原创发帖流派：${domCode}`}
                      >
                        {domCode}
                      </span>
                      <span className="font-mono text-xs text-sky-400 font-bold">{selectedCard.dex_no}</span>
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-amber-200 font-mono whitespace-nowrap">
                        <span className="inline-flex items-center gap-0.5 text-emerald-300">
                          <PixelSeedIcon size={12} />
                          <span>{selectedCard.sample_stats?.total_votes || 0}籽</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            playPixelClick();
                            setLcdTab('stats');
                          }}
                          className="inline-flex items-center gap-0.5 text-amber-300 hover:underline cursor-pointer"
                          title={
                            isCalibratedHulu
                              ? '已按论坛主页累计葫芦核验校准，点击查看或修改'
                              : '当前为官方 qc 可见公开帖统计（不含2024前老帖/船长讲师/年度颁奖），点此可按主页总数校准'
                          }
                        >
                          <PixelHuluIcon kind={goldHulus > 0 ? 'gold' : 'silver'} size={12} />
                          <span>{huluShort}</span>
                          {(selectedCard.platinum_hulus || 0) > 0 && (
                            <span className="ml-0.5 px-1 py-0 text-[9px] bg-cyan-500/20 border border-cyan-300/70 text-cyan-200 font-black">
                              💎{selectedCard.platinum_hulus}铂金
                            </span>
                          )}
                          {isCalibratedHulu ? (
                            <span className="ml-0.5 px-1 py-0 text-[9px] bg-emerald-500/20 border border-emerald-400/60 text-emerald-300">
                              ✓核验
                            </span>
                          ) : (
                            <span className="ml-0.5 px-1 py-0 text-[9px] bg-slate-800 border border-slate-600 text-slate-300">
                              可见帖
                            </span>
                          )}
                        </button>
                      </span>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap mt-1.5">
                      <h2 className="text-xl font-black text-white">{selectedCard.username}</h2>
                      <span
                        className="text-xs font-bold px-2 py-0.5 border"
                        style={{
                          background: `${elemMain}20`,
                          color: elemMain,
                          borderColor: `${elemMain}66`,
                        }}
                      >
                        「{selectedCard.title_epithet}」
                      </span>
                      {selectedCard.honorary_title && (
                        <span className="text-[10.5px] font-black px-1.5 py-0.5 bg-indigo-950 border border-indigo-400/75 text-indigo-200">
                          🏅 {selectedCard.honorary_title}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                      {deriveFlavorStamps(
                        selectedCard,
                        (!selectedCard.avatar_data_url || Boolean(pixelPreviewMap[selectedCard.author_id])) &&
                          resolvePixelArtSpec(
                            selectedCard,
                            elemMain,
                            (selectedCard.secondary_type && ELEMENT_COLORS[selectedCard.secondary_type]?.main) || elemMain,
                            artVariantMap[selectedCard.author_id] || 0
                          ).isShiny
                      ).map((st) => (
                        <span
                          key={st.label}
                          className="text-[10px] font-black px-1.5 py-0.5 border inline-flex items-center gap-1"
                          style={{ background: st.bg, borderColor: st.border, color: st.color }}
                        >
                          <span>{st.icon}</span>
                          <span>{st.label}</span>
                        </span>
                      ))}
                    </div>
                    <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{selectedCard.one_liner}</p>
                    {selectedCard.special_role_meta && (
                      <div
                        className="mt-2 px-2.5 py-1.5 border-2 text-[11px] font-bold flex items-center justify-between gap-2 flex-wrap"
                        style={{
                          background: `${selectedCard.special_role_meta.bg}cc`,
                          borderColor: selectedCard.special_role_meta.color,
                          color: '#fef9c3',
                        }}
                      >
                        <span>
                          {selectedCard.special_role_meta.short_label} · {selectedCard.special_role_meta.cohort || selectedCard.special_role_meta.label}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 bg-black/55 border border-white/25 text-amber-200">
                          专享特效：{selectedCard.special_role_meta.exclusive_foil_label}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Capture (关注) / Release (取关) + Star + Profile Link */}
                  <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-1.5 shrink-0">
                    <div className="flex items-center gap-1.5">
                      {!selectedCard.is_captured ? (
                        <button
                          type="button"
                          onClick={() => handleCaptureAuthor(selectedCard, true)}
                          disabled={Boolean(captureAnim)}
                          className="dex-key dex-key-capture px-3 py-1.5 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                          title="抛出精灵球捕获该量化宝贝（代表关注）"
                        >
                          <PixelPokeballIcon type={pokeballForTier(rarityCode)} size={16} />
                          <span>捕获 · 关注</span>
                        </button>
                      ) : (
                        <>
                          <span className="px-2.5 py-1.5 bg-emerald-500/20 border-2 border-emerald-400 text-emerald-300 text-xs font-black inline-flex items-center gap-1.5">
                            <PixelPokeballIcon type={selectedCard.pokeball_type || 'poke'} size={15} />
                            <span>{selectedCard.pokeball_meta?.label || '精灵球'} · 已关注</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              playPixelClick();
                              setReleaseTarget(selectedCard);
                            }}
                            className="dex-key px-2.5 py-1.5 text-xs font-bold text-slate-200 hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                            title="放生该量化宝贝（代表取消关注，保留图鉴记录）"
                          >
                            <Wind className="w-3.5 h-3.5" />
                            <span>放生</span>
                          </button>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleStar(selectedCard)}
                        className="p-1.5 bg-slate-900 border border-slate-700 hover:border-amber-400 cursor-pointer"
                        title="置顶星标"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            selectedCard.is_starred ? 'fill-amber-400 text-amber-400' : 'text-slate-400'
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          adapter?.openLink(`https://bbs.quantclass.cn/user/${selectedCard.author_id}`);
                          showToast('已打开论坛主页：右键头像「复制图片」切回这里按 Cmd+V 即可贴上闪卡！');
                        }}
                        className="px-2 py-1 bg-slate-900 border border-slate-700 hover:border-sky-400 text-[11px] text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                        title="打开论坛作者主页（顺手右键头像『复制图片』回来按 Cmd+V 秒贴）"
                      >
                        <span>论坛主页</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* 5 LCD Sub-Screen Tabs: 大神攻略 | 招牌招式 | 羁绊配合 | 进化作息 | 稀有度 */}
                <div className="grid grid-cols-5 gap-1 p-1 bg-black/65 border-2 border-slate-800">
                  {[
                    { id: 'guide' as LcdTab, label: '大神攻略', icon: ScrollText },
                    { id: 'moves' as LcdTab, label: '招牌招式', icon: Swords },
                    { id: 'synergy' as LcdTab, label: '羁绊配合', icon: HeartHandshake },
                    { id: 'evo' as LcdTab, label: '进化作息', icon: Clock },
                    { id: 'stats' as LcdTab, label: '稀有度', icon: Trophy },
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = lcdTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          playPixelClick();
                          setLcdTab(item.id);
                        }}
                        className={`py-1.5 px-1 text-[10.5px] sm:text-xs font-bold whitespace-nowrap inline-flex items-center justify-center gap-1 cursor-pointer transition ${
                          active
                            ? 'bg-sky-500/25 text-sky-300 border border-sky-400'
                            : 'text-slate-400 hover:text-white border border-transparent'
                        }`}
                      >
                        <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 hidden sm:inline" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* ==================== TAB 1: 大神攻略（长文社交手册） ==================== */}
                {lcdTab === 'guide' && (
                  <div className="space-y-3 flex-1 overflow-y-auto max-h-[430px] pr-1">
                    {/* Sovereign VIP Emotional Blessing & Insider Guide Spotlight */}
                    {selectedCard.special_role_meta && (
                      <div
                        className="p-3.5 border-2 space-y-2"
                        style={{
                          background: `linear-gradient(125deg, ${selectedCard.special_role_meta.bg}ee, rgba(9,13,22,0.96))`,
                          borderColor: selectedCard.special_role_meta.color,
                        }}
                      >
                        <div className="text-xs font-black flex items-center justify-between gap-2 flex-wrap" style={{ color: selectedCard.special_role_meta.color }}>
                          <span>
                            {selectedCard.social_guide?.sovereign_spotlight?.badge || `${selectedCard.special_role_meta.short_label} 尊享殿堂认证`} · {selectedCard.special_role_meta.cohort || selectedCard.special_role_meta.label}
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 bg-black/55 border border-amber-300/40 text-amber-200">
                            ✦ {selectedCard.special_role_meta.exclusive_foil_label}
                          </span>
                        </div>
                        <p className="text-[11.5px] text-amber-100/95 leading-relaxed">
                          {selectedCard.social_guide?.sovereign_spotlight?.summary || selectedCard.special_role_meta.emotion_blessing}
                        </p>
                        {selectedCard.social_guide?.sovereign_spotlight?.perks && (
                          <ul className="space-y-1 text-[11px] text-amber-200/90 list-none p-0 m-0 pt-1 border-t border-white/10">
                            {selectedCard.social_guide.sovereign_spotlight.perks.map((pk, idx) => (
                              <li key={idx} className="flex gap-1.5 leading-snug">
                                <span className="text-amber-400 shrink-0">✦</span>
                                <span>{pk}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}

                    {/* Long-form Comprehensive Persona Overview */}
                    <div className="p-3.5 bg-slate-900/90 border-2 border-sky-500/40 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs font-black text-sky-300 inline-flex items-center gap-1.5">
                          <ScrollText className="w-3.5 h-3.5" />
                          <span>
                            {rarityCode === 'N' && !selectedCard.special_role
                              ? '训练家速写 · 同路交友攻略'
                              : '人物全貌长文 · 论坛社交攻略'}
                          </span>
                        </span>
                        {selectedCard.analysis_depth === 'ai_deep' ? (
                          <span className="text-[10px] font-mono px-2 py-0.5 bg-purple-500/20 border border-purple-400/50 text-purple-200">
                            ✦ AI 深度精读版
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => triggerDeepUpgrade(selectedCard)}
                            className="text-[10px] font-mono px-2 py-0.5 bg-purple-500/15 hover:bg-purple-500/30 border border-purple-400/50 text-purple-200 cursor-pointer"
                            title="当前为 0-Token 自动速写版，点击生成 AI 精读原帖正文指令"
                          >
                            ⚡ 自动速写版 · 点此 AI 深度精读
                          </button>
                        )}
                      </div>

                      <div className="space-y-2 text-xs text-slate-200 leading-relaxed">
                        {(selectedCard.social_guide?.overview || selectedCard.one_liner)
                          .replace(/\\n/g, '\n')
                          .split(/\n\n+/)
                          .filter(Boolean)
                          .map((para, idx) => (
                            <p key={idx} className="m-0">
                              {para}
                            </p>
                          ))}
                      </div>
                    </div>

                    {/* Social Icebreakers + Ask Tips + Collab Positioning */}
                    {selectedCard.social_guide && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="p-3 bg-slate-900/85 border-2 border-emerald-500/35 space-y-1.5">
                          <div className="text-xs font-black text-emerald-300 inline-flex items-center gap-1.5">
                            <MessageCircleHeart className="w-3.5 h-3.5" />
                            <span>论坛破冰聊什么最投机</span>
                          </div>
                          <ul className="space-y-1.5 text-[11.5px] text-slate-300 list-none p-0 m-0">
                            {(selectedCard.social_guide.icebreakers || []).map((tip, i) => (
                              <li key={i} className="flex gap-1.5 leading-snug">
                                <span className="text-emerald-400 font-mono shrink-0">{i + 1}.</span>
                                <span>{tip}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="p-3 bg-slate-900/85 border-2 border-amber-500/35 space-y-2">
                          <div>
                            <div className="text-xs font-black text-amber-300">
                              {rarityCode === 'N' && !selectedCard.special_role ? '同路交流小贴士' : '提问礼仪与避坑贴士'}
                            </div>
                            <p className="text-[11.5px] text-slate-300 leading-snug mt-1">
                              {selectedCard.social_guide.ask_tips}
                            </p>
                          </div>
                          <div className="pt-1.5 border-t border-slate-800">
                            <div className="text-xs font-black text-purple-300">组队协作定位</div>
                            <p className="text-[11.5px] text-slate-300 leading-snug mt-1">
                              {selectedCard.social_guide.collab_style}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Vote DNA & Verified Public Forum Profile (0 qc quota!) */}
                    <div className="p-3 bg-slate-900/90 border-2 border-emerald-500/40 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-black text-emerald-300 inline-flex items-center gap-1.5">
                          <span>🧬 投籽口味 DNA & 主页核验</span>
                          {selectedCard.vote_dna && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 bg-emerald-500/15 border border-emerald-400/50 text-emerald-200">
                              累计送出 {selectedCard.vote_dna.vote_record_count} 次投籽
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSyncVoteDna(selectedCard)}
                          disabled={Boolean(syncingVoteDnaId)}
                          className="dex-key text-[11px] font-bold px-2.5 py-1 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          title="免耗读帖额度：从论坛公开主页一键核验累计金银/铂金葫芦、同步真实头像并分析 TA 的投籽审美口味"
                        >
                          <RefreshCw
                            className={`w-3 h-3 text-emerald-300 ${
                              syncingVoteDnaId === selectedCard.author_id ? 'animate-spin' : ''
                            }`}
                          />
                          <span>{selectedCard.vote_dna ? '刷新投籽DNA' : '同步投籽DNA & 真头像'}</span>
                        </button>
                      </div>

                      {selectedCard.vote_dna ? (
                        <div className="space-y-2 text-[11.5px]">
                          <p className="text-slate-200 leading-relaxed">{selectedCard.vote_dna.contrast_insight}</p>

                          {selectedCard.vote_dna.top_voted_authors.length > 0 && (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[10.5px] font-bold text-slate-400">TA 最常投籽的大神：</span>
                              {selectedCard.vote_dna.top_voted_authors.map((fa) => (
                                <button
                                  key={fa.author_id}
                                  type="button"
                                  onClick={() => handleJumpOrUnlockAuthor(fa.author_id, fa.username)}
                                  className="text-[10.5px] font-bold px-2 py-0.5 bg-black/65 border border-emerald-400/45 text-emerald-200 hover:bg-emerald-400 hover:text-slate-950 cursor-pointer transition"
                                  title="点击直接查看或解锁 TA 最常赏识的这位作者"
                                >
                                  🌱 {fa.username} ×{fa.count}
                                </button>
                              ))}
                            </div>
                          )}

                          {selectedCard.vote_dna.recent_voted.length > 0 && (
                            <div className="space-y-1 pt-1 border-t border-slate-800">
                              <div className="text-[10px] font-mono text-slate-400">近期投籽赏识好帖（点击直达）：</div>
                              {selectedCard.vote_dna.recent_voted.slice(0, 3).map((vt) => (
                                <div key={vt.thread_id} className="flex items-center justify-between gap-2 text-[11px]">
                                  <button
                                    type="button"
                                    onClick={() => adapter?.openLink(vt.url)}
                                    className="text-slate-200 hover:text-sky-300 truncate text-left cursor-pointer"
                                    title={vt.title}
                                  >
                                    • {vt.is_essence ? '🌟 ' : ''}
                                    {vt.title}
                                  </button>
                                  <span className="text-[10px] font-mono text-slate-400 shrink-0">
                                    by {vt.author}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-400 leading-relaxed">
                          点击右上角按钮，0 读帖额度自动拉取 TA 的公开投籽偏好、最常投籽大神、主页官方累计金银/铂金葫芦与真实论坛头像（哪怕 0 发帖普通同学也能看出审美 DNA！）。
                        </p>
                      )}
                    </div>

                    {/* Recommended Reading Path 1 -> 2 -> 3 */}
                    {selectedCard.social_guide?.reading_order && selectedCard.social_guide.reading_order.length > 0 && (
                      <div className="p-3 bg-slate-900/85 border-2 border-slate-800 space-y-1.5">
                        <div className="text-xs font-black text-white">新人入坑必读路径（1 → 2 → 3）</div>
                        <div className="space-y-1.5">
                          {selectedCard.social_guide.reading_order.map((rd, idx) => {
                            const stepNum = rd.step || idx + 1;
                            const stepLabel = rd.label || (idx === 0 ? '入门破冰' : idx === 1 ? '核心精读' : '进阶延伸');
                            const stepTitle = rd.title || (rd.thread_id ? `论坛主题帖 #${rd.thread_id}` : rd.reason || `必读推荐 ${stepNum}`);
                            const targetUrl = rd.url || (rd.thread_id ? `https://bbs.quantclass.cn/thread/${rd.thread_id}` : '');
                            return (
                              <div
                                key={`${stepNum}-${rd.thread_id || idx}`}
                                className="p-2 bg-black/50 border border-slate-800 hover:border-sky-400/50 space-y-1"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="min-w-0 flex items-center gap-2">
                                    <span className="text-[10px] font-mono font-black px-1.5 py-0.5 bg-sky-500/20 text-sky-300 border border-sky-400/40 shrink-0">
                                      STEP {stepNum} · {stepLabel}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => targetUrl && adapter?.openLink(targetUrl)}
                                      className="text-xs font-bold text-white hover:text-sky-300 truncate text-left cursor-pointer"
                                      title={stepTitle}
                                    >
                                      {stepTitle}
                                    </button>
                                  </div>
                                  {rd.power_label && (
                                    <span className="text-[10.5px] font-mono text-amber-300 shrink-0">{rd.power_label}</span>
                                  )}
                                </div>
                                {rd.reason && rd.reason !== stepTitle && (
                                  <div className="text-[11px] text-slate-400 leading-snug pl-1">
                                    ↳ {rd.reason}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Original Quote & Community Lore */}
                    {selectedCard.signature_quote && (
                      <blockquote className="p-3 bg-black/55 border-l-4 border-amber-400 text-xs italic text-slate-200 leading-relaxed m-0">
                        “{selectedCard.signature_quote}”
                        {selectedCard.quote_source && (
                          <span className="not-italic text-slate-400 ml-1.5">—— {selectedCard.quote_source}</span>
                        )}
                      </blockquote>
                    )}
                  </div>
                )}

                {/* ==================== TAB 2: 招牌招式（含尊享 EX 奥义！） ==================== */}
                {lcdTab === 'moves' && (
                  <div className="space-y-2 flex-1 overflow-y-auto max-h-[430px] pr-1">
                    {(selectedCard.signature_moves || []).slice(0, 5).map((mv) => {
                      const mc = ELEMENT_COLORS[mv.element]?.main || elemMain;
                      const isEx = Boolean(mv.is_sovereign_move);
                      return (
                        <div
                          key={isEx ? 'sovereign-ex' : mv.thread_id || mv.slot}
                          className={`p-3 border-2 transition flex flex-col gap-1.5 ${
                            isEx
                              ? 'bg-gradient-to-r from-amber-950/75 via-purple-950/65 to-slate-900 border-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.22)]'
                              : 'bg-slate-900/85 border-slate-800 hover:border-sky-400/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2 min-w-0">
                              {isEx ? (
                                <span className="text-[10px] font-black px-2 py-0.5 shrink-0 bg-amber-400 text-slate-950 border border-amber-200">
                                  {mv.sovereign_badge || '👑 尊享 EX 奥义'}
                                </span>
                              ) : (
                                <span
                                  className="text-[10px] font-bold px-2 py-0.5 shrink-0 border"
                                  style={{ background: `${mc}22`, color: mc, borderColor: `${mc}66` }}
                                >
                                  {mv.element}
                                </span>
                              )}
                              <span className={`font-bold text-sm truncate ${isEx ? 'text-amber-200' : 'text-white'}`}>
                                {mv.move_name}
                              </span>
                            </div>
                            <span className="font-mono text-xs font-bold text-amber-300 shrink-0">
                              {mv.power_label}
                            </span>
                          </div>
                          <p className={`text-xs leading-relaxed ${isEx ? 'text-amber-100/90' : 'text-slate-300'}`}>
                            {mv.effect}
                          </p>
                          <div className="flex items-center justify-between pt-1 border-t border-white/10">
                            <button
                              type="button"
                              onClick={() =>
                                adapter?.openLink(mv.url || `https://bbs.quantclass.cn/thread/${mv.thread_id}`)
                              }
                              className="text-xs font-semibold inline-flex items-center gap-1 hover:underline cursor-pointer"
                              style={{ color: isEx ? '#fde047' : mc }}
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              <span>{isEx ? `查看尊享规则帖 #${mv.thread_id}` : `读原帖 #${mv.thread_id}`}</span>
                            </button>
                            {!isEx && (
                              <button
                                type="button"
                                onClick={() => setVoteTarget({ move: mv, amount: 3 })}
                                className="text-[11px] font-bold px-2.5 py-0.5 bg-amber-500/15 text-amber-300 border border-amber-400/45 hover:bg-amber-500/25 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Sprout className="w-3 h-3" />
                                <span>补投籽</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* ==================== TAB 3: 友情羁绊 & 配合模块 ==================== */}
                {lcdTab === 'synergy' && (
                  <div className="space-y-3 flex-1 overflow-y-auto max-h-[430px] pr-1">
                    {profiles.length < 2 || !synergyState || synergyState.partners.length === 0 ? (
                      <div className="py-10 text-center text-xs text-slate-400 space-y-2">
                        <p>当前图鉴至少需要 2 位量化宝贝才能激活「友情羁绊与配合」分析！</p>
                        <button
                          type="button"
                          onClick={() => setActiveTab('grass')}
                          className="dex-key dex-key-captured px-4 py-2 text-xs font-black cursor-pointer"
                        >
                          去草丛偶遇抓一位新拍档
                        </button>
                      </div>
                    ) : (
                      <>
                        {/* Best Partner Quick Pills + Full Partner Selector */}
                        <div className="p-3 bg-slate-900/90 border-2 border-purple-500/45 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-black text-purple-300 inline-flex items-center gap-1.5">
                              <HeartHandshake className="w-3.5 h-3.5" />
                              <span>友情羁绊拍档选择（自动推荐最佳互补）</span>
                            </span>
                            <select
                              value={selectedPartnerId}
                              onChange={(e) => {
                                playPixelClick();
                                setSelectedPartnerId(e.target.value);
                              }}
                              className="text-xs px-2 py-1 bg-black/75 border border-purple-400/50 text-white outline-none cursor-pointer"
                            >
                              {synergyState.partners.map((pt) => (
                                <option key={pt.author_id} value={pt.author_id}>
                                  {pt.username}（{pt.market_domain}·{pt.primary_type} · 契合 {pt.synergy_score}%）
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {synergyState.partners.slice(0, 3).map((pt) => {
                              const isSel = pt.author_id === synergyState.partnerCard?.author_id;
                              return (
                                <button
                                  key={pt.author_id}
                                  type="button"
                                  onClick={() => {
                                    playPixelClick();
                                    setSelectedPartnerId(pt.author_id);
                                  }}
                                  className={`text-[11px] px-2.5 py-1 border-2 font-bold cursor-pointer transition ${
                                    isSel
                                      ? 'bg-purple-500/30 border-purple-300 text-white'
                                      : 'bg-black/50 border-slate-700 text-slate-300 hover:border-purple-400/60'
                                  }`}
                                >
                                  {pt.username} [{pt.market_domain}] · {pt.synergy_score}%
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {synergyState.synergy && synergyState.partnerCard && (
                          <>
                            {/* Synergy Header + Dual 6D Radar */}
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-3 bg-slate-900/85 border-2 border-slate-800 items-center">
                              <div className="sm:col-span-6 space-y-2">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <span className="text-xs font-black text-amber-300">
                                    ⚡ {synergyState.synergy.bond_title}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    {(synergyState.synergy.sovereign_bonus || 0) > 0 && (
                                      <span className="text-[10px] font-mono font-black px-1.5 py-0.5 bg-amber-400/20 border border-amber-400/70 text-amber-200">
                                        ✦ 尊享加成 +{synergyState.synergy.sovereign_bonus}
                                      </span>
                                    )}
                                    <span className="font-mono text-sm font-black text-emerald-300">
                                      {synergyState.synergy.synergy_score}% 契合
                                    </span>
                                  </div>
                                </div>
                                <div className="w-full h-2.5 bg-black/70 border border-slate-700 overflow-hidden">
                                  <div
                                    className="h-full"
                                    style={{
                                      width: `${synergyState.synergy.synergy_score}%`,
                                      background: 'linear-gradient(90deg, #38bdf8, #c084fc, #fbbf24)',
                                    }}
                                  />
                                </div>
                                <ul className="space-y-1.5 text-[11px] text-slate-300 list-none p-0 m-0 pt-1">
                                  {synergyState.synergy.complements.map((c, idx) => (
                                    <li key={idx} className="leading-snug">
                                      • {c}
                                    </li>
                                  ))}
                                </ul>
                                <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                                  <div className="flex items-center gap-3 text-[10px] font-mono">
                                    <span style={{ color: elemMain }}>■ {selectedCard.username}</span>
                                    <span className="text-amber-300">┅ {synergyState.partnerCard.username}</span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      playPixelClick();
                                      setShowSynergyPoster(true);
                                    }}
                                    className="dex-key dex-key-gold text-[11px] font-black px-2.5 py-1 inline-flex items-center gap-1 cursor-pointer"
                                    title="生成 2x 高清双人羁绊合体战卡海报，一键复制到剪贴板晒图"
                                  >
                                    <ImageIcon className="w-3.5 h-3.5" />
                                    <span>生成双人合体海报</span>
                                  </button>
                                </div>
                              </div>

                              <div className="sm:col-span-6">
                                <DualRadarHexagon
                                  radarA={selectedCard.radar}
                                  radarB={synergyState.partnerCard.radar}
                                  colorA={elemMain}
                                  colorB="#fbbf24"
                                  size={172}
                                />
                              </div>
                            </div>

                            {/* 4-Step Joint Learning & Social Roadmap */}
                            <div className="p-3 bg-slate-900/85 border-2 border-slate-800 space-y-1.5">
                              <div className="text-xs font-black text-white">
                                双人配合联学路线（{selectedCard.username} × {synergyState.partnerCard.username}）
                              </div>
                              <div className="space-y-1.5">
                                {synergyState.synergy.roadmap.map((step) => (
                                  <div
                                    key={`${step.step}-${step.thread_id}`}
                                    className="flex items-center justify-between gap-2 p-2 bg-black/50 border border-slate-800"
                                  >
                                    <div className="min-w-0 flex items-center gap-2">
                                      <span className="text-[10px] font-mono font-black px-1.5 py-0.5 bg-purple-500/20 text-purple-300 border border-purple-400/40 shrink-0">
                                        {step.step}. {step.author}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => adapter?.openLink(step.url)}
                                        className="text-xs font-bold text-white hover:text-sky-300 truncate text-left cursor-pointer"
                                      >
                                        {step.move_name}
                                      </button>
                                    </div>
                                    <span className="text-[10px] font-mono text-amber-300 shrink-0">
                                      {step.power_label}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* ==================== TAB 4: 进化作息 ==================== */}
                {lcdTab === 'evo' && (
                  <div className="space-y-3 flex-1">
                    <div className="space-y-2">
                      {(selectedCard.evolution_chain || []).map((st, idx) => (
                        <div
                          key={idx}
                          className="p-3 bg-slate-900/85 border-2 border-slate-800 flex flex-col gap-1"
                        >
                          <div className="flex items-center justify-between text-[11px] font-mono">
                            <span className="font-black" style={{ color: elemMain }}>
                              {st.stage} · {st.form_name}
                            </span>
                            <span className="text-slate-400">{st.era}</span>
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">{st.highlight}</p>
                          {st.thread_id && (
                            <button
                              type="button"
                              onClick={() => adapter?.openLink(`https://bbs.quantclass.cn/thread/${st.thread_id}`)}
                              className="text-[11px] text-sky-400 hover:underline inline-flex items-center gap-1 self-start cursor-pointer mt-0.5"
                            >
                              <span>查看里程碑 #{st.thread_id}</span>
                              <ExternalLink className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="p-3 bg-slate-900/85 border-2 border-slate-800 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-white">24 小时发帖生物钟</span>
                        <span className="text-indigo-300 font-mono text-[11px]">{selectedCard.chrono_label}</span>
                      </div>
                      <BioClockBars hist={selectedCard.hour_hist} accent={elemMain} />
                      <div className="text-[11px] text-slate-400 pt-0.5">
                        常驻版块：{(selectedCard.habitat_boards || []).join(' · ')} ｜ 活跃跨度：{selectedCard.active_span}
                      </div>
                    </div>
                  </div>
                )}

                {/* ==================== TAB 5: 金银葫芦 & 稀有度核算 ==================== */}
                {lcdTab === 'stats' && (
                  <div className="space-y-3 flex-1">
                    {/* Gold × Silver Cumulative Hulu Medal Breakdown */}
                    <div className="p-3.5 bg-slate-900/90 border-2 border-amber-400/50 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs font-black text-amber-300">
                          {isCalibratedHulu
                            ? '✓ 主页核验累计金银葫芦（1金=100银 · 葫芦籽降权 0.2×）'
                            : '可见帖统计金银葫芦（1金=100银 · 葫芦籽降权 0.2×）'}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleMaintainCard(selectedCard)}
                          disabled={Boolean(maintainingId)}
                          className="dex-key dex-key-active text-[10.5px] font-black px-2.5 py-1 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          title="卡片保养更新：重新拉取最新原创帖，刷新可见帖统计与精确流派（保留主页葫芦核验）"
                        >
                          <Wrench className={`w-3 h-3 ${maintainingId === selectedCard.author_id ? 'animate-spin' : ''}`} />
                          <span>保养更新</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="p-2 bg-amber-500/15 border-2 border-amber-400/60 flex flex-col items-center gap-0.5">
                          <div className="text-[10px] font-mono text-amber-200 inline-flex items-center gap-1">
                            <PixelHuluIcon kind="gold" size={12} />
                            <span>{isCalibratedHulu ? '核验金葫芦' : '可见帖金葫芦'}</span>
                          </div>
                          <div className="text-lg font-black font-mono text-amber-300">{goldHulus} 金</div>
                        </div>
                        <div className="p-2 bg-slate-800/90 border-2 border-slate-500/70 flex flex-col items-center gap-0.5">
                          <div className="text-[10px] font-mono text-slate-300 inline-flex items-center gap-1">
                            <PixelHuluIcon kind="silver" size={12} />
                            <span>{isCalibratedHulu ? '核验银葫芦' : '可见帖银葫芦'}</span>
                          </div>
                          <div className="text-lg font-black font-mono text-slate-100">
                            {goldHulus > 0 ? `${silverHulus} 银` : `${effectiveHulus} 银`}
                          </div>
                        </div>
                        <div className="p-2 bg-emerald-500/15 border-2 border-emerald-400/60 flex flex-col items-center gap-0.5">
                          <div className="text-[10px] font-mono text-emerald-200 inline-flex items-center gap-1">
                            <PixelSeedIcon size={12} />
                            <span>可见帖葫芦籽</span>
                          </div>
                          <div className="text-lg font-black font-mono text-emerald-300">
                            {selectedCard.sample_stats?.total_votes || 0}
                          </div>
                        </div>
                      </div>

                      {/* Honest qc API Scope Explanation + Manual Forum-Profile Calibration */}
                      <div className="p-2.5 bg-black/50 border border-slate-700/80 space-y-2">
                        <div className="text-[10.5px] text-slate-300 leading-relaxed">
                          {isCalibratedHulu ? (
                            <span>
                              <strong className="text-emerald-300">✓ 已按论坛主页核验校准</strong>
                              （官方 <code className="text-sky-300">qc</code> 当前可见公开帖单帖合计{' '}
                              <span className="font-mono text-amber-200">
                                {selectedCard.rarity_detail?.visible_hulu_short || `${selectedCard.sample_stats?.total_hulus || 0}银`}
                              </span>
                              ，保养更新时会自动保留你的核验记录）。
                            </span>
                          ) : (
                            <span>
                              <strong className="text-amber-300">统计口径说明：</strong>
                              官方 <code className="text-sky-300">qc</code> 暂未开放用户主页总葫芦接口，当前仅汇总可见公开帖的单帖葫芦（不含
                              2024 年前老帖、船长/讲师/年度颁奖及未授权专享区葫芦）。如已在论坛主页核对真实累计总数，可直接校准：
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <label className="inline-flex items-center gap-1 text-[11px] font-mono text-amber-200">
                            <input
                              type="number"
                              min={0}
                              max={999}
                              value={calGoldInput}
                              onChange={(e) => setCalGoldInput(e.target.value)}
                              className="w-14 px-1.5 py-1 bg-slate-950 border border-amber-400/60 text-amber-300 font-black text-center text-xs outline-none"
                              aria-label="主页累计金葫芦数"
                            />
                            <span>金</span>
                          </label>
                          <label className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-200">
                            <input
                              type="number"
                              min={0}
                              max={99999}
                              value={calSilverInput}
                              onChange={(e) => setCalSilverInput(e.target.value)}
                              className="w-16 px-1.5 py-1 bg-slate-950 border border-slate-600 text-slate-100 font-black text-center text-xs outline-none"
                              aria-label="主页累计银葫芦数"
                            />
                            <span>银</span>
                          </label>
                          <button
                            type="button"
                            onClick={() => handleCalibrateHulus(selectedCard, false)}
                            className="dex-key dex-key-gold text-[10.5px] font-black px-2.5 py-1 cursor-pointer"
                          >
                            保存主页核验
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              adapter?.openLink(`https://bbs.quantclass.cn/user/${selectedCard.author_id}`)
                            }
                            className="dex-key text-[10.5px] font-bold px-2 py-1 inline-flex items-center gap-1 cursor-pointer"
                            title="打开论坛个人主页核对累计金银葫芦"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>去主页核对</span>
                          </button>
                          {isCalibratedHulu && (
                            <button
                              type="button"
                              onClick={() => handleCalibrateHulus(selectedCard, true)}
                              className="dex-key text-[10.5px] font-bold px-2 py-1 text-slate-300 cursor-pointer"
                            >
                              恢复可见帖统计
                            </button>
                          )}
                        </div>
                      </div>

                      {selectedCard.sample_stats?.scope_note && (
                        <div className="text-[10.5px] text-slate-400 font-mono">
                          {selectedCard.sample_stats.scope_note}
                          {selectedCard.last_maintained_at
                            ? ` · 上次保养：${selectedCard.last_maintained_at.slice(0, 10)}`
                            : ''}
                        </div>
                      )}

                      {selectedCard.rarity_detail?.role_bonus && (
                        <div className="px-2.5 py-1.5 bg-amber-500/15 border border-amber-400/55 text-[11px] font-bold text-amber-200 flex items-center justify-between gap-2 flex-wrap">
                          <span>
                            ✦ 尊享身份加成：{selectedCard.rarity_detail.role_bonus.label} +{selectedCard.rarity_detail.role_bonus.power_bonus} 声望
                          </span>
                          <span className="font-mono text-amber-300">
                            稀有度保底 {selectedCard.rarity_detail.role_bonus.tier_floor}
                          </span>
                        </div>
                      )}

                      <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-800">
                        <span className="font-mono text-sky-300">
                          {selectedCard.rarity_detail?.formula_text}
                        </span>
                        <span className="font-mono font-black text-amber-300">
                          {rarityCode} {rMeta.label}
                        </span>
                      </div>

                      <div className="w-full h-3 bg-black/75 overflow-hidden border border-slate-700">
                        <div
                          className="h-full transition-all"
                          style={{
                            width: `${selectedCard.rarity_detail?.progress_pct || 100}%`,
                            background: rMeta.badgeBg,
                          }}
                        />
                      </div>

                      <div className="grid grid-cols-5 gap-1 pt-0.5 text-center font-mono text-[10px]">
                        {(['N', 'R', 'SR', 'SSR', 'UR'] as RarityCode[]).map((code) => {
                          const isCurrent = code === rarityCode;
                          return (
                            <div
                              key={code}
                              className={`py-1 border ${
                                isCurrent
                                  ? 'border-amber-300 text-white font-black bg-amber-400/20'
                                  : 'border-slate-800 text-slate-500'
                              }`}
                            >
                              {code}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="p-3 bg-slate-900/85 border-2 border-slate-800 space-y-1">
                        <div className="text-xs font-bold" style={{ color: elemMain }}>
                          特性 · {selectedCard.ability_name}
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">{selectedCard.ability_desc}</p>
                      </div>
                      <div className="p-3 bg-slate-900/85 border-2 border-slate-800 space-y-1">
                        <div className="text-xs font-bold text-amber-300">
                          印记 · {selectedCard.quirk_name}
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">{selectedCard.quirk_desc}</p>
                      </div>
                    </div>

                    {/* Anonymous Moderator / VIP Role Verification Bar */}
                    <div className="p-3 bg-slate-900/85 border-2 border-purple-500/35 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-black text-purple-300 flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>论坛尊享身份徽章（匿名版主 / 新晋官方手动核验）</span>
                        </div>
                        <div className="text-[10.5px] text-slate-400 mt-0.5">
                          #82846 公开版主、10 位 BigBro 与官方账号自动点亮；匿名版主也可在此手动解锁专享特效
                        </div>
                      </div>
                      <select
                        value={selectedCard.manual_role || 'auto'}
                        onChange={(e) => handleSetSpecialRole(selectedCard, e.target.value)}
                        className="px-2.5 py-1.5 bg-black/75 border-2 border-purple-400/60 text-xs font-bold text-white outline-none cursor-pointer"
                      >
                        <option value="auto">自动识别（#82846 官方名单）</option>
                        <option value="moderator">🛡️ 论坛版主（紫晶圣盾雷闪）</option>
                        <option value="bigbro">🔱 BIGBRO（紫金星穹神冕）</option>
                        <option value="official">🌈 官方天团（彩虹极光棱镜）</option>
                        <option value="founder">👑 创始人（创世黑金圣光）</option>
                        <option value="none">关闭尊享特效（常规闪卡）</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* Bottom Action Strip on Right Console */}
                <div className="pt-3 border-t-2 border-slate-800 flex flex-wrap items-center justify-between gap-2 mt-auto">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        playPixelClick();
                        setSharePosterCard(selectedCard);
                      }}
                      className="dex-key dex-key-gold text-xs font-black px-3 py-1.5 inline-flex items-center gap-1.5 cursor-pointer"
                      title="自由勾选分享模块，一键生成高清 PNG 分享图并复制到剪贴板！"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>生成分享图</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMaintainCard(selectedCard)}
                      disabled={Boolean(maintainingId)}
                      className="dex-key text-xs font-bold px-3 py-1.5 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      title="将这张闪卡保养更新到最新论坛状态"
                    >
                      <Wrench className="w-3.5 h-3.5 text-amber-300" />
                      <span>保养更新</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyShareCard(selectedCard)}
                      className="dex-key text-xs font-bold px-3 py-1.5 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5 text-sky-400" />
                      <span>复制文字卡</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerDeepUpgrade(selectedCard)}
                      className="dex-key text-xs font-bold px-3 py-1.5 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                      <span>AI 扩写攻略</span>
                    </button>
                  </div>

                  {profiles.length > 1 && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!adapter) return;
                        const res = await adapter.callTool('app_delete_profile', {
                          author_id: selectedCard.author_id,
                        });
                        if (res?.dashboard) {
                          setDash(res.dashboard as DexDashboardState);
                          showToast('已移出本地卡册');
                        }
                      }}
                      className="p-1.5 text-slate-500 hover:text-red-400 cursor-pointer"
                      title="彻底移出本地卡册"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </section>
          </main>
        )}

        {/* ==================== MODE 2: TALL GRASS WILD ENCOUNTER ==================== */}
        {activeTab === 'grass' && (
          <main>
            <GrassEncounter
              zones={dash.taxonomy.grassZones}
              onExploreGrass={handleExploreGrass}
              onCatchWild={handleCatchWild}
              onViewInDex={(aid) => {
                setSelectedId(aid);
                setLcdTab('guide');
                setCardFlipped(false);
                setActiveTab('dex');
              }}
              onOpenLink={(url) => adapter?.openLink(url)}
            />
          </main>
        )}

        {/* ==================== MODE 3: 3D COLLECTOR BINDER & FOLLOW ROSTER ==================== */}
        {activeTab === 'binder' && (
          <main className="dex-lcd p-4 space-y-4">
            {/* Follow Roster Toggle + Live Captured Updates Radar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-slate-800">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    playPixelClick();
                    setCapturedOnly(false);
                    setRoleViewFilter('all');
                  }}
                  className={`dex-key text-xs px-3 py-1.5 font-black cursor-pointer ${
                    !capturedOnly && roleViewFilter === 'all' ? 'dex-key-active' : ''
                  }`}
                >
                  全部闪卡 ({profiles.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playPixelClick();
                    setCapturedOnly(true);
                    setRoleViewFilter('all');
                  }}
                  className={`dex-key text-xs px-3 py-1.5 font-black inline-flex items-center gap-1.5 cursor-pointer ${
                    capturedOnly ? 'dex-key-captured' : ''
                  }`}
                >
                  <PixelPokeballIcon type="poke" size={14} />
                  <span>已捕获关注 ({capturedCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playPixelClick();
                    setCapturedOnly(false);
                    setRoleViewFilter(roleViewFilter === 'vip' ? 'all' : 'vip');
                  }}
                  className={`dex-key text-xs px-3 py-1.5 font-black cursor-pointer ${
                    roleViewFilter === 'vip' ? 'dex-key-gold' : ''
                  }`}
                >
                  👑 尊享身份 ({vipCount})
                </button>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleSyncForumRoles}
                  className="dex-key text-xs font-bold px-3 py-1.5 inline-flex items-center gap-1.5 cursor-pointer"
                  title="从官方公开帖 #82846 同步最新 BigBro 与版主名单"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-purple-300" />
                  <span>同步版主名单</span>
                </button>
                <button
                  type="button"
                  onClick={handleMaintainCaptured}
                  disabled={capturedCount === 0}
                  className="dex-key text-xs font-bold px-3 py-1.5 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                  title="批量将已捕获（关注）的量化宝贝闪卡保养更新到最新战绩"
                >
                  <Wrench className="w-3.5 h-3.5 text-sky-400" />
                  <span>批量保养关注卡</span>
                </button>
                <button
                  type="button"
                  onClick={handleCheckCapturedUpdates}
                  disabled={capturedCount === 0}
                  className="dex-key dex-key-gold text-xs font-black px-3 py-1.5 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                  title="拉取已捕获（关注）量化宝贝的最近可见发帖动态"
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>巡检关注动态</span>
                </button>
              </div>
            </div>

            {/* 10 Pokémon-Gym Achievement Badges Shelf */}
            <GymBadgesShelf profiles={profiles} />

            {/* Market Domain Filter Strip (A股 / B圈 / 科学家 / AB双修 / B科双修 / A科双修 / AB科三修) */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-mono text-slate-400 mr-1">实发流派：</span>
              <button
                type="button"
                onClick={() => setDomainFilter('all')}
                className={`text-xs px-2.5 py-1 font-bold cursor-pointer border-2 ${
                  domainFilter === 'all'
                    ? 'bg-white text-slate-950 border-black'
                    : 'bg-slate-900 text-slate-300 border-slate-700'
                }`}
              >
                全部流派
              </button>
              {DOMAIN_LIST.filter((dom) => {
                const cnt = profiles.filter((p) => (!capturedOnly || p.is_captured) && p.market_domain === dom).length;
                return cnt > 0 || dom === 'A股' || dom === 'B圈' || dom === '科学家' || dom === domainFilter;
              }).map((dom) => {
                const cnt = profiles.filter((p) => (!capturedOnly || p.is_captured) && p.market_domain === dom).length;
                const active = domainFilter === dom;
                const ds = MARKET_DOMAIN_COLORS[dom];
                return (
                  <button
                    key={dom}
                    type="button"
                    onClick={() => setDomainFilter(active ? 'all' : dom)}
                    className="text-xs px-2.5 py-1 font-black cursor-pointer border-2 transition"
                    style={
                      active
                        ? { background: ds.bg, color: '#ffffff', borderColor: ds.color }
                        : { background: '#0f172a', color: '#cbd5e1', borderColor: '#334155' }
                    }
                  >
                    {dom} ({cnt})
                  </button>
                );
              })}
            </div>

            {/* Captured Follow Live Feed Panel (when fetched) */}
            {capturedFeed && (
              <div className="p-3 bg-slate-900/95 border-2 border-emerald-400/55 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-black text-emerald-300">
                    FOLLOW RADAR · 已捕获关注量化宝贝最新动态（巡检 {capturedFeed.checked} 位）
                  </span>
                  <button
                    type="button"
                    onClick={() => setCapturedFeed(null)}
                    className="text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {capturedFeed.items.length === 0 ? (
                  <p className="text-xs text-slate-400">{capturedFeed.note || '暂未拉取到最新帖子。'}</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[210px] overflow-y-auto pr-1">
                    {capturedFeed.items.map((it) => (
                      <div
                        key={it.thread_id}
                        className="p-2.5 bg-black/55 border border-slate-700 hover:border-emerald-400/60 flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[10.5px]">
                            <PixelPokeballIcon type={it.pokeball_type} size={13} />
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedId(it.author_id);
                                setActiveTab('dex');
                              }}
                              className="font-bold text-emerald-300 hover:underline cursor-pointer"
                            >
                              {it.username}
                            </button>
                            <span className="text-slate-500 font-mono">{it.created_at.slice(0, 10)}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => adapter?.openLink(it.url)}
                            className="text-left text-xs font-bold text-white hover:text-sky-300 line-clamp-1 mt-0.5 cursor-pointer"
                          >
                            {it.title}
                          </button>
                          <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                            {it.votes} 籽 · {it.hulus} 银葫芦 {it.category ? `· ${it.category}` : ''}
                          </div>
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-1" />
                      </div>
                    ))}
                  </div>
                )}
                <div className="text-[10px] text-slate-400">{capturedFeed.note}</div>
              </div>
            )}

            {/* Rarity Filters & Search */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setRarityFilter('all')}
                  className={`text-xs px-2.5 py-1 font-bold cursor-pointer border-2 ${
                    rarityFilter === 'all'
                      ? 'bg-white text-slate-950 border-black'
                      : 'bg-slate-900 text-slate-300 border-slate-700'
                  }`}
                >
                  全部稀有度
                </button>
                {RARITY_LIST.map((r) => {
                  const cnt = profiles.filter(
                    (p) =>
                      (!capturedOnly || p.is_captured) &&
                      (domainFilter === 'all' || p.market_domain === domainFilter) &&
                      p.tier === r
                  ).length;
                  const active = rarityFilter === r;
                  const rc = RARITY_COLORS[r];
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRarityFilter(active ? 'all' : r)}
                      className="text-xs px-2.5 py-1 font-black cursor-pointer border-2 transition"
                      style={
                        active
                          ? { background: rc.badgeBg, color: rc.text, borderColor: '#090d16' }
                          : { background: '#0f172a', color: '#cbd5e1', borderColor: '#334155' }
                      }
                    >
                      {r} ({cnt})
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-black/60 border-2 border-slate-700">
                  <Search className="w-3.5 h-3.5 text-slate-400" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="搜昵称 / 流派 / 称号..."
                    className="bg-transparent text-xs text-white outline-none w-32 sm:w-40"
                  />
                </div>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'power_desc' | 'votes_desc' | 'hulus_desc')}
                  className="text-xs px-2.5 py-1.5 bg-black/60 border-2 border-slate-700 text-slate-200 outline-none cursor-pointer"
                >
                  <option value="power_desc">按声望稀有度</option>
                  <option value="votes_desc">按累计投籽</option>
                  <option value="hulus_desc">按累计金银葫芦</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {binderProfiles.map((card) => (
                <TcgCard3D
                  key={card.author_id}
                  card={card}
                  compact
                  onClickCard={() => {
                    playPixelClick();
                    setSelectedId(card.author_id);
                    setCardFlipped(false);
                    setActiveTab('dex');
                  }}
                />
              ))}
            </div>

            {binderProfiles.length === 0 && (
              <div className="py-12 text-center text-xs text-slate-400 space-y-2">
                <p>当前筛选条件下还没有收录的量化宝贝，去草丛偶遇或拆一包新卡包吧！</p>
                <div className="flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCapturedOnly(false);
                      setDomainFilter('all');
                      setRarityFilter('all');
                      setActiveTab('grass');
                    }}
                    className="dex-key dex-key-captured px-4 py-2 text-xs font-black cursor-pointer"
                  >
                    去草丛偶遇
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCapturedOnly(false);
                      setDomainFilter('all');
                      setRarityFilter('all');
                      setActiveTab('pack');
                    }}
                    className="dex-key dex-key-gold px-4 py-2 text-xs font-black cursor-pointer"
                  >
                    去拆卡包
                  </button>
                </div>
              </div>
            )}
          </main>
        )}

        {/* ==================== MODE 4: BN-STYLE BOOSTER PACK THEATER ==================== */}
        {activeTab === 'pack' && (
          <main>
            <PackOpener
              packs={dash.taxonomy.packThemes}
              encounters={dash.encounters || []}
              replayCard={replayCard}
              onClearReplay={() => setReplayCard(null)}
              onOpenPack={handleOpenPack}
              onSelectCardInDex={(aid) => {
                setReplayCard(null);
                setSelectedId(aid);
                setCardFlipped(false);
                setActiveTab('dex');
              }}
              onUploadAvatar={handleUploadAvatar}
              onUploadAvatarUrl={handleUploadAvatarFromUrl}
              onCaptureCard={async (card) => {
                await handleCaptureAuthor(card, false);
              }}
              onSyncRoles={handleSyncForumRoles}
            />
          </main>
        )}

        {/* BOTTOM PIXEL HARDWARE MODE KEYS (4 Classic Handheld Keys) */}
        <footer className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              playPixelClick();
              setReplayCard(null);
              setActiveTab('dex');
            }}
            className={`dex-key py-2.5 px-2.5 text-xs sm:text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'dex' ? 'dex-key-active' : ''
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>图鉴机</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playPixelClick();
              setReplayCard(null);
              setActiveTab('grass');
            }}
            className={`dex-key py-2.5 px-2.5 text-xs sm:text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'grass' ? 'dex-key-captured' : ''
            }`}
          >
            <Trees className="w-4 h-4 shrink-0" />
            <span>草丛偶遇</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playPixelClick();
              setReplayCard(null);
              setActiveTab('binder');
            }}
            className={`dex-key py-2.5 px-2.5 text-xs sm:text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'binder' ? 'dex-key-active' : ''
            }`}
          >
            <Grid className="w-4 h-4 shrink-0" />
            <span>
              闪卡册 ({profiles.length}·捕{capturedCount})
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              playPixelClick();
              setActiveTab('pack');
            }}
            className={`dex-key py-2.5 px-2.5 text-xs sm:text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'pack' ? 'dex-key-gold' : ''
            }`}
          >
            <Gift className="w-4 h-4 shrink-0" />
            <span>拆卡包</span>
          </button>
        </footer>

        <div className="text-center text-[10px] font-mono text-white/70 tracking-wide px-6">
          彩虹小图鉴 · 可见帖金银葫芦统计（支持主页核验校准 · 1金=100银）· 过滤作业贴 · 支持卡片保养与定制分享图
        </div>
      </div>

      {/* ==================== MODAL 0: CUSTOM SHARE POSTER STUDIO (COPY PNG TO CLIPBOARD) ==================== */}
      {sharePosterCard && (
        <SharePosterModal
          card={sharePosterCard}
          foilCraft={foilOverrideMap[sharePosterCard.author_id]}
          artVariant={artVariantMap[sharePosterCard.author_id] || 0}
          preferPixelArt={Boolean(pixelPreviewMap[sharePosterCard.author_id])}
          runtimeMode={adapter?.mode}
          onExportPosterPng={handleExportPosterPng}
          onClose={() => setSharePosterCard(null)}
          onCopyMarkdown={() => handleCopyShareCard(sharePosterCard)}
          onNotify={(txt, kind) => showToast(txt, kind)}
        />
      )}

      {/* ==================== MODAL 0B: SYNERGY DUO BOND POSTER STUDIO ==================== */}
      {showSynergyPoster && selectedCard && synergyState?.partnerCard && synergyState?.synergy && (
        <SynergyPosterModal
          cardA={selectedCard}
          cardB={synergyState.partnerCard}
          synergy={synergyState.synergy}
          artVariantA={artVariantMap[selectedCard.author_id] || 0}
          artVariantB={artVariantMap[synergyState.partnerCard.author_id] || 0}
          runtimeMode={adapter?.mode}
          onExportPosterPng={handleExportPosterPng}
          onClose={() => setShowSynergyPoster(false)}
          onNotify={(txt, kind) => showToast(txt, kind)}
        />
      )}

      {/* ==================== MODAL 0C: DAILY QUANT FORTUNE DRAW ==================== */}
      {showDailyFortune && (
        <DailyFortuneModal
          profiles={profiles}
          onSelectCard={(aid) => {
            setSelectedId(aid);
            setActiveTab('dex');
            setLcdTab('guide');
          }}
          onOpenLink={(url) => adapter?.openLink(url)}
          onClose={() => setShowDailyFortune(false)}
        />
      )}

      {/* ==================== MODAL 1: 1-STEP REAL FORUM AVATAR HELPER ==================== */}
      {avatarModalCard && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="max-w-md w-full p-5 bg-slate-950 border-4 border-sky-400 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-sm sm:text-base text-white flex items-center gap-2">
                <Camera className="w-4 h-4 text-sky-400" />
                <span>为「{avatarModalCard.username}」贴真实论坛头像</span>
              </h3>
              <button
                onClick={() => setAvatarModalCard(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-slate-900 border-2 border-slate-700 text-xs text-slate-300 space-y-1.5 leading-relaxed">
              <div className="font-bold text-amber-300">⚡ 官方 qc 0.3.0 暂未返回头像字段，2 秒即可贴真头像</div>
              <div>
                点下方「打开论坛主页」→ 在头像上右键
                <strong className="text-sky-300">「复制图片」</strong> → 切回这里直接按{' '}
                <kbd className="px-1.5 py-0.5 bg-black border border-slate-600 font-mono text-[11px] text-amber-300">
                  Cmd+V
                </kbd>
                （或直接把网页上的头像拖到卡片上）！
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  adapter?.openLink(`https://bbs.quantclass.cn/user/${avatarModalCard.author_id}`);
                  showToast('已打开主页：右键头像「复制图片」切回此页按 Cmd+V 即可秒贴！');
                }}
                className="dex-key dex-key-gold py-2 px-3 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>打开论坛主页</span>
              </button>
              <button
                type="button"
                onClick={() => quickAvatarInputRef.current?.click()}
                className="dex-key dex-key-active py-2 px-3 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>选择本地图片</span>
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] text-slate-400 font-mono flex items-center gap-1">
                <Link2 className="w-3.5 h-3.5" />
                <span>或粘贴公开头像链接（右键『复制图片地址』）</span>
              </div>
              <div className="flex gap-2">
                <input
                  value={avatarUrlInput}
                  onChange={(e) => setAvatarUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && avatarUrlInput.trim()) {
                      handleUploadAvatarFromUrl(avatarModalCard.author_id, avatarUrlInput);
                    }
                  }}
                  placeholder="https://..."
                  className="flex-1 min-w-0 px-2.5 py-1.5 bg-black/70 border-2 border-slate-700 text-xs text-white outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  onClick={() => handleUploadAvatarFromUrl(avatarModalCard.author_id, avatarUrlInput)}
                  disabled={!avatarUrlInput.trim()}
                  className="dex-key px-3 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-40"
                >
                  拉取
                </button>
              </div>
            </div>

            {avatarModalCard.avatar_data_url && (
              <div className="pt-2 border-t border-slate-800 flex justify-between items-center">
                <span className="text-[11px] text-slate-400">当前已贴真实头像</span>
                <button
                  type="button"
                  onClick={async () => {
                    await handleUploadAvatar(avatarModalCard.author_id, '');
                    setAvatarModalCard(null);
                  }}
                  className="text-xs text-rose-400 hover:underline cursor-pointer"
                >
                  清除并恢复像素精灵图
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== MODAL 2: RELEASE (放生 / 取消关注) CONFIRMATION ==================== */}
      {releaseTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="max-w-sm w-full p-5 bg-slate-950 border-4 border-rose-500 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-sm sm:text-base text-white flex items-center gap-2">
                <Wind className="w-4 h-4 text-rose-400" />
                <span>确认放生（取消关注）？</span>
              </h3>
              <button
                onClick={() => setReleaseTarget(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-slate-300 space-y-1.5 leading-relaxed">
              <p>
                确定要将 <strong className="text-white">{releaseTarget.username}</strong> 放生回归论坛旷野吗？
              </p>
              <p className="text-slate-400">
                放生后将移出「已捕获关注」列表（不再参与动态巡检），但他的图鉴攻略与 3D 闪卡会继续保留在卡册中，随时可再次丢球捕获。
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReleaseTarget(null)}
                className="dex-key px-3.5 py-1.5 text-xs font-bold cursor-pointer"
              >
                再留一会
              </button>
              <button
                type="button"
                onClick={handleConfirmRelease}
                className="dex-key dex-key-capture px-4 py-1.5 text-xs font-black cursor-pointer"
              >
                确认放生 · 取关
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 3: VOTE CONFIRMATION ==================== */}
      {voteTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="max-w-md w-full p-5 bg-slate-950 border-4 border-amber-400 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-sm sm:text-base text-white flex items-center gap-2">
                <Sprout className="w-4 h-4 text-amber-400" />
                <span>确认给代表作补投籽</span>
              </h3>
              <button onClick={() => setVoteTarget(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-slate-300 space-y-1">
              <div>
                代表作：<strong>{voteTarget.move.thread_title || voteTarget.move.move_name}</strong>（#{voteTarget.move.thread_id}）
              </div>
              <div className="text-slate-400">投籽不可撤销，请选择数量：</div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { n: 1, title: '1 籽', desc: '很有帮助' },
                { n: 2, title: '2 籽', desc: '受益匪浅' },
                { n: 3, title: '3 籽', desc: '醍醐灌顶' },
              ].map((opt) => (
                <button
                  key={opt.n}
                  type="button"
                  onClick={() => setVoteTarget({ ...voteTarget, amount: opt.n })}
                  className={`p-2.5 border-2 text-center cursor-pointer transition ${
                    voteTarget.amount === opt.n
                      ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-black'
                      : 'bg-slate-900 border-slate-700 text-slate-300'
                  }`}
                >
                  <div className="text-sm font-black">{opt.title}</div>
                  <div className="text-[11px] opacity-80">{opt.desc}</div>
                </button>
              ))}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setVoteTarget(null)}
                className="dex-key px-3.5 py-1.5 text-xs cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmVote}
                className="dex-key dex-key-gold px-4 py-1.5 text-xs font-black cursor-pointer"
              >
                确认投出 {voteTarget.amount} 籽
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 4: COPYABLE SHARE / AI PROMPT FALLBACK ==================== */}
      {promptFallback && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="max-w-lg w-full p-5 bg-slate-950 border-4 border-sky-400 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-sm text-white">AI 扩写攻略 / 晒卡指令</h3>
              <button
                type="button"
                onClick={() => {
                  setPromptFallback(null);
                  setPromptCopied(false);
                }}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {promptCopied && (
              <div className="px-3 py-1.5 bg-emerald-950/90 border border-emerald-500/70 text-emerald-200 text-xs font-bold">
                ✅ 已写入剪贴板！切到 AI 对话框直接 Cmd+V / Ctrl+V 发送即可开始扩写。
              </div>
            )}
            <textarea
              ref={promptTextareaRef}
              readOnly
              value={promptFallback}
              rows={7}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full p-3 bg-black/70 border-2 border-slate-700 text-xs font-mono text-slate-200 outline-none select-all"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={async () => {
                  playPixelClick();
                  promptTextareaRef.current?.focus();
                  promptTextareaRef.current?.select();
                  const ok = adapter ? await adapter.copyText(promptFallback) : false;
                  if (ok) {
                    setPromptCopied(true);
                    showToast('✅ 已复制到剪贴板！去对话框直接 Cmd+V 发送即可');
                  } else {
                    showToast('已自动全选上方文本框，按 Cmd+C / Ctrl+C 即可复制', 'err');
                  }
                }}
                className={`dex-key px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                  promptCopied ? 'dex-key-captured' : 'dex-key-active'
                }`}
              >
                {promptCopied ? '✓ 已复制！再次复制' : '一键复制'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPromptFallback(null);
                  setPromptCopied(false);
                }}
                className="dex-key px-3.5 py-1.5 text-xs cursor-pointer"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
