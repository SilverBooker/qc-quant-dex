"""Core business service for qc-quant-dex (Rainbow Quant Pokédex)."""

from __future__ import annotations

import random
import re
from datetime import datetime, timezone
from typing import Any

from .avatar import fetch_pasted_image_url
from .config import (
    APP_NAME,
    APP_SLOGAN,
    APP_TITLE,
    ELEMENT_TYPES,
    MARKET_DOMAINS,
    MAX_DOSSIER_THREADS,
    POKEBALL_TYPES,
    RADAR_AXES,
    RARITY_ORDER,
    RARITY_TIERS,
    VOTE_MEANINGS,
    compute_rarity,
    default_pokeball_for_tier,
)
from .exporter import (
    copy_text_to_clipboard,
    export_dex_collection,
    export_poster_png,
    render_forum_share_markdown,
)
from .profiler import (
    build_auto_profile,
    compute_synergy,
    infer_market_domain,
    infer_single_thread_element,
    is_water_reply,
)
from .public_profile import fetch_public_profile_and_vote_dna
from .qc_bridge import QcBridge
from .roles import SPECIAL_ROLES, parse_role_roster_from_thread_82846
from .storage import QuantDexStorage

THREAD_REF_RE = re.compile(r"(?:thread/|#|^)(\d{3,8})(?:$|\b)")
USER_REF_RE = re.compile(r"(?:user/)(\d{1,8})(?:$|\b)")

BOOSTER_PACK_THEMES: dict[str, dict[str, Any]] = {
    "hall_of_fame": {
        "code": "hall_of_fame",
        "series": "VOL.01",
        "label": "分享会封神包",
        "domain_tag": "全坛",
        "tagline": "策略分享会殿堂 · 金银葫芦神兽高爆池",
        "query": "",
        "fallback_query": "分享会",
        "order": "votes",
        "essence": False,
        "color": "#f59e0b",
        "accent": "#dc2626",
        "ball": "master",
    },
    "crypto_neutral": {
        "code": "crypto_neutral",
        "series": "VOL.02",
        "label": "B圈选币中性包",
        "domain_tag": "B圈",
        "tagline": "保温杯多空错配 · 资金费率 · 浪淘沙/沧浪亭",
        "query": "选币",
        "fallback_query": "保温杯",
        "order": "votes",
        "essence": True,
        "color": "#f59e0b",
        "accent": "#7c3aed",
        "ball": "ultra",
    },
    "ashare_alpha": {
        "code": "ashare_alpha",
        "series": "VOL.03",
        "label": "大A千因子轮动包",
        "domain_tag": "A股",
        "tagline": "千因子选股 · 小市值/概念分域 · 风火轮动/凌烟阁",
        "query": "选股",
        "fallback_query": "大A",
        "order": "votes",
        "essence": True,
        "color": "#ef4444",
        "accent": "#991b1b",
        "ball": "ultra",
    },
    "scientist_lab": {
        "code": "scientist_lab",
        "series": "VOL.04",
        "label": "科学家秘境包",
        "domain_tag": "科学家",
        "tagline": "科学家船队 · PerpDEX · 链上执行与微结构",
        "query": "科学家",
        "fallback_query": "链上",
        "order": "votes",
        "essence": False,
        "color": "#06b6d4",
        "accent": "#1e3a8a",
        "ball": "master",
    },
    "rainbow_mcp": {
        "code": "rainbow_mcp",
        "series": "VOL.05",
        "label": "彩虹MCP进化包",
        "domain_tag": "AI生态",
        "tagline": "官方MCP大赛 · Agent Skill · AI自动化投研",
        "query": "MCP",
        "fallback_query": "Agent",
        "order": "votes",
        "essence": False,
        "color": "#38bdf8",
        "accent": "#a855f7",
        "ball": "great",
    },
    "tooling_forge": {
        "code": "tooling_forge",
        "series": "VOL.06",
        "label": "开源外挂工坊包",
        "domain_tag": "工程",
        "tagline": "马代查看器 · Polars零侵入加速 · 实盘监控看板",
        "query": "外挂",
        "fallback_query": "查看器",
        "order": "votes",
        "essence": False,
        "color": "#0ea5e9",
        "accent": "#0f766e",
        "ball": "great",
    },
    "timing_risk": {
        "code": "timing_risk",
        "series": "VOL.07",
        "label": "仓管择时风控包",
        "domain_tag": "风控",
        "tagline": "牛熊温度计 · 均线/流动性择时 · 多策略仓管",
        "query": "择时",
        "fallback_query": "仓位",
        "order": "votes",
        "essence": True,
        "color": "#10b981",
        "accent": "#b45309",
        "ball": "ultra",
    },
    "lore_academy": {
        "code": "lore_academy",
        "series": "VOL.08",
        "label": "万字书院布道包",
        "domain_tag": "方法论",
        "tagline": "万字软知识 · 小白搓因子攻略 · 体系化复盘",
        "query": "小白",
        "fallback_query": "深入浅出",
        "order": "votes",
        "essence": True,
        "color": "#a855f7",
        "accent": "#ec4899",
        "ball": "great",
    },
    "live_pulse": {
        "code": "live_pulse",
        "series": "VOL.09",
        "label": "实时热帖新星盲盒",
        "domain_tag": "最新",
        "tagline": "今日论坛最鲜活发帖 · 抢先捕获明日黑马宝贝",
        "query": "",
        "fallback_query": "",
        "order": "latest",
        "essence": False,
        "color": "#22c55e",
        "accent": "#0284c7",
        "ball": "poke",
    },
}

PACK_CODE_ALIASES: dict[str, str] = {
    "hot": "hall_of_fame",
    "coin": "crypto_neutral",
    "timing": "timing_risk",
    "eng": "tooling_forge",
    "mcp": "rainbow_mcp",
}

GRASS_ZONES: dict[str, dict[str, Any]] = {
    "all": {"code": "all", "label": "全坛旷野草丛", "query": "", "essence": False, "domain": "all", "color": "#22c55e"},
    "a_share": {"code": "a_share", "label": "A股沃土草丛", "query": "选股", "essence": False, "domain": "A股", "color": "#ef4444"},
    "crypto": {"code": "crypto", "label": "B圈风暴草丛", "query": "选币", "essence": False, "domain": "B圈", "color": "#f59e0b"},
    "scientist": {"code": "scientist", "label": "科学家密林", "query": "MCP", "essence": False, "domain": "科学家", "color": "#06b6d4"},
    "essence": {"code": "essence", "label": "精华深草秘境", "query": "策略", "essence": True, "domain": "all", "color": "#a855f7"},
}


class QuantDexService:
    """Bounded, official-guardrail-compliant Pokédex service for QuantClass authors."""

    def __init__(
        self,
        *,
        bridge: QcBridge | None = None,
        storage: QuantDexStorage | None = None,
        enable_public_http: bool | None = None,
    ) -> None:
        self.bridge = bridge or QcBridge()
        self.storage = storage or QuantDexStorage()
        # Automatically disable live public HTTP inside unit tests with injected fake bridges
        self._enable_public_http = (
            bool(enable_public_http) if enable_public_http is not None else type(self.bridge) is QcBridge
        )

    def _enrich_card_with_public_profile(
        self,
        card: dict[str, Any],
        *,
        fetch_avatar: bool = True,
        force_hulu_sync: bool = False,
    ) -> dict[str, Any]:
        """Softly enrich a stored card with public profile Hulus, real avatar, honorary title & Vote DNA."""
        if not self._enable_public_http:
            return card
        aid = str(card.get("author_id") or "").strip()
        if not aid.isdigit():
            return card
        try:
            pub = fetch_public_profile_and_vote_dna(
                aid,
                own_domain=str(card.get("market_domain") or "B圈"),
                own_element=str(card.get("primary_type") or "多因子系"),
                fallback_username=str(card.get("username") or ""),
            )
        except Exception:
            return card
        if not pub:
            return card

        patch: dict[str, Any] = {
            "author_id": aid,
            "vote_dna": pub["vote_dna"],
            "public_user_type": pub["user_type"],
        }
        if pub.get("honorary_title"):
            patch["honorary_title"] = pub["honorary_title"]
        if pub.get("platinum_hulus"):
            patch["platinum_hulus"] = pub["platinum_hulus"]

        # Auto-verify official cumulative Gold/Silver Hulus when higher than visible-thread sum
        verified_silver = int(pub.get("total_silver_verified") or 0)
        cur_cal = card.get("manual_hulu_override")
        is_user_manual = isinstance(cur_cal, dict) and cur_cal.get("active") and cur_cal.get("source") != "public_profile_api"
        vis_hulus = int((card.get("sample_stats") or {}).get("total_hulus") or 0)
        if verified_silver > 0 and (force_hulu_sync or (not is_user_manual and verified_silver > vis_hulus)):
            patch["manual_hulu_override"] = {
                "gold": verified_silver // 100,
                "silver": verified_silver % 100,
                "active": True,
                "source": "public_profile_api",
            }

        # Auto-recognize verified forum moderator / bigbro role from live userType if none set
        if not card.get("special_role"):
            if pub.get("user_type") == 5 and pub.get("honorary_title", "").lower() == "big bro":
                patch["manual_role"] = "bigbro"
            elif pub.get("user_type") == 4:
                patch["manual_role"] = "moderator"

        # Auto-download & cache real forum avatar if card doesn't have one yet
        if fetch_avatar and not card.get("has_avatar") and not card.get("avatar_data_url") and pub.get("avatar_url"):
            try:
                data_url = fetch_pasted_image_url(pub["avatar_url"], timeout_sec=6)
                if data_url:
                    patch["avatar_data_url"] = data_url
            except Exception:
                pass

        return self.storage.upsert_profile(patch)

    def sync_vote_dna(self, author_id: str) -> dict[str, Any]:
        """Explicitly sync an author's public forum profile, real avatar, verified Hulus & Vote DNA."""
        aid = str(author_id or "").strip()
        existing = self.storage.get_profile(aid, include_avatar=True)
        if not existing:
            return {"ok": False, "error": f"未找到图鉴 #{aid}"}
        pub = fetch_public_profile_and_vote_dna(
            aid,
            own_domain=str(existing.get("market_domain") or "B圈"),
            own_element=str(existing.get("primary_type") or "多因子系"),
            fallback_username=str(existing.get("username") or ""),
        )
        if not pub:
            return {"ok": False, "error": "暂时无法连接论坛公开主页接口，请稍后重试。"}

        patch: dict[str, Any] = {
            "author_id": aid,
            "vote_dna": pub["vote_dna"],
            "public_user_type": pub["user_type"],
        }
        if pub.get("honorary_title"):
            patch["honorary_title"] = pub["honorary_title"]
        if pub.get("platinum_hulus"):
            patch["platinum_hulus"] = pub["platinum_hulus"]

        verified_silver = int(pub.get("total_silver_verified") or 0)
        if verified_silver > 0:
            patch["manual_hulu_override"] = {
                "gold": verified_silver // 100,
                "silver": verified_silver % 100,
                "active": True,
                "source": "public_profile_api",
            }
        if not existing.get("special_role"):
            if pub.get("user_type") == 5 and pub.get("honorary_title", "").lower() == "big bro":
                patch["manual_role"] = "bigbro"
            elif pub.get("user_type") == 4:
                patch["manual_role"] = "moderator"

        avatar_synced = False
        if not existing.get("avatar_data_url") and pub.get("avatar_url"):
            try:
                data_url = fetch_pasted_image_url(pub["avatar_url"], timeout_sec=6)
                if data_url:
                    patch["avatar_data_url"] = data_url
                    avatar_synced = True
            except Exception:
                pass

        updated = self.storage.upsert_profile(patch)
        vd = updated.get("vote_dna") or {}
        rar = updated.get("rarity_detail") or {}
        parts = [f"累计送出 {vd.get('vote_record_count', 0)} 次投籽"]
        if verified_silver > 0:
            parts.append(f"主页核验 {rar.get('hulu_short', '')}")
        if pub.get("platinum_hulus"):
            parts.append(f"💎{pub['platinum_hulus']}铂金")
        if avatar_synced:
            parts.append("已自动同步真头像")
        msg = f"🧬 已同步「{updated['username']}」投籽DNA与主页档案：" + " · ".join(parts)
        return {
            "ok": True,
            "card": updated,
            "message": msg,
            "dashboard": self.build_dashboard_state(active_tab="dex", selected_author_id=updated["author_id"]),
        }

    def _compact_profile_for_slim(self, prof: dict[str, Any], keep_full: bool) -> dict[str, Any]:
        if keep_full:
            return prof
        return {
            "author_id": prof.get("author_id"),
            "dex_no": prof.get("dex_no"),
            "username": prof.get("username"),
            "title_epithet": prof.get("title_epithet"),
            "tier": prof.get("tier"),
            "tier_meta": prof.get("tier_meta"),
            "rarity_detail": prof.get("rarity_detail"),
            "market_domain": prof.get("market_domain", "B圈"),
            "market_domain_meta": prof.get("market_domain_meta"),
            "domain_tags": prof.get("domain_tags") or [],
            "primary_type": prof.get("primary_type"),
            "primary_type_meta": prof.get("primary_type_meta"),
            "secondary_type": prof.get("secondary_type"),
            "secondary_type_meta": prof.get("secondary_type_meta"),
            "analysis_depth": prof.get("analysis_depth"),
            "one_liner": str(prof.get("one_liner") or "")[:90],
            "ability_name": prof.get("ability_name"),
            "ability_desc": "",
            "quirk_name": prof.get("quirk_name"),
            "quirk_desc": "",
            "habitat_boards": (prof.get("habitat_boards") or [])[:2],
            "active_span": prof.get("active_span"),
            "chrono_label": prof.get("chrono_label"),
            "peak_hours": prof.get("peak_hours"),
            "hour_hist": prof.get("hour_hist") or [],
            "sample_stats": prof.get("sample_stats"),
            "radar": prof.get("radar"),
            "evolution_chain": [],
            "signature_moves": (prof.get("signature_moves") or [])[:1],
            "lore_notes": [],
            "tags": (prof.get("tags") or [])[:3],
            "has_avatar": prof.get("has_avatar", False),
            "avatar_data_url": "",
            "honorary_title": prof.get("honorary_title", ""),
            "platinum_hulus": prof.get("platinum_hulus", 0),
            "vote_dna": prof.get("vote_dna"),
            "is_starred": prof.get("is_starred", False),
            "is_captured": prof.get("is_captured", False),
            "captured_at": prof.get("captured_at", ""),
            "pokeball_type": prof.get("pokeball_type", ""),
            "pokeball_meta": prof.get("pokeball_meta"),
            "special_role": prof.get("special_role", ""),
            "special_role_meta": (
                {
                    "code": (prof.get("special_role_meta") or {}).get("code"),
                    "label": (prof.get("special_role_meta") or {}).get("label"),
                    "short_label": (prof.get("special_role_meta") or {}).get("short_label"),
                    "banner": (prof.get("special_role_meta") or {}).get("banner"),
                    "exclusive_foil": (prof.get("special_role_meta") or {}).get("exclusive_foil"),
                    "exclusive_foil_label": (prof.get("special_role_meta") or {}).get("exclusive_foil_label"),
                    "color": (prof.get("special_role_meta") or {}).get("color"),
                    "accent": (prof.get("special_role_meta") or {}).get("accent"),
                    "bg": (prof.get("special_role_meta") or {}).get("bg"),
                    "cohort": (prof.get("special_role_meta") or {}).get("cohort"),
                }
                if prof.get("special_role_meta")
                else None
            ),
        }

    def build_dashboard_state(
        self,
        *,
        active_tab: str = "dex",
        selected_author_id: str | None = None,
        element: str | None = None,
        tier: str | None = None,
        query: str | None = None,
        sort_by: str = "power_desc",
        slim_snapshot: bool = False,
    ) -> dict[str, Any]:
        limit = 8 if slim_snapshot else 120
        profiles = self.storage.list_profiles(
            element=element,
            tier=tier,
            query=query,
            sort_by=sort_by,
            limit=limit,
            include_avatar=not slim_snapshot,
        )
        all_profiles = (
            profiles
            if not (element or tier or query)
            else self.storage.list_profiles(limit=limit, include_avatar=not slim_snapshot)
        )
        encounters = self.storage.list_encounters(limit=6 if slim_snapshot else 45)
        counts = self.storage.get_counts()

        sel_id = str(selected_author_id or "").strip()
        if not sel_id and profiles:
            sel_id = profiles[0]["author_id"]
        elif not sel_id and all_profiles:
            sel_id = all_profiles[0]["author_id"]

        out_profiles = (
            [self._compact_profile_for_slim(p, keep_full=(p["author_id"] == sel_id)) for p in profiles]
            if slim_snapshot
            else profiles
        )

        return {
            "ok": True,
            "app": APP_NAME,
            "appTitle": APP_TITLE,
            "appSlogan": APP_SLOGAN,
            "activeTab": active_tab if active_tab in ("dex", "grass", "binder", "pack") else "dex",
            "selectedAuthorId": sel_id,
            "isSlimSnapshot": slim_snapshot,
            "stats": {
                **counts,
                "filteredCount": len(out_profiles),
                "scopeNote": "可见帖单帖统计（1金=100银；不含2024前老帖/船长讲师/年度颁奖，支持卡内主页核验校准）",
            },
            "taxonomy": {
                "elements": list(ELEMENT_TYPES.values()),
                "marketDomains": list(MARKET_DOMAINS.values()),
                "tiers": [RARITY_TIERS[k] for k in reversed(RARITY_ORDER)],
                "radarAxes": RADAR_AXES,
                "voteMeanings": [{"amount": k, "label": v} for k, v in VOTE_MEANINGS.items()],
                "packThemes": list(BOOSTER_PACK_THEMES.values()),
                "grassZones": list(GRASS_ZONES.values()),
                "pokeballs": list(POKEBALL_TYPES.values()),
                "specialRoles": [] if slim_snapshot else list(SPECIAL_ROLES.values()),
            },
            "profiles": out_profiles,
            "encounters": encounters,
        }

    def _extract_authors_from_threads(self, threads: list[dict[str, Any]], topic_label: str) -> list[dict[str, Any]]:
        by_author: dict[str, dict[str, Any]] = {}
        for t in threads:
            if not isinstance(t, dict):
                continue
            author = t.get("author") or {}
            aid = str(author.get("id") or "").strip()
            uname = str(author.get("username") or "").strip()
            if not aid or not uname:
                continue
            votes = int(t.get("vote_count") or 0)
            hulus = int(t.get("hulu_count") or 0)
            cat = t.get("category")
            cname = cat.get("name") if isinstance(cat, dict) else str(t.get("category_name") or "")
            elem = infer_single_thread_element(t)
            tid_str = str(t.get("id") or "")
            raw_title = str(t.get("title") or "").strip()
            safe_title = raw_title if raw_title else f"论坛主题帖 #{tid_str}"

            prev = by_author.get(aid)
            if prev is None or (votes + hulus * 25) > (prev["sample_votes"] + prev["sample_hulus"] * 25):
                by_author[aid] = {
                    "author_id": aid,
                    "username": uname,
                    "sample_thread_id": tid_str,
                    "sample_title": safe_title,
                    "sample_votes": votes,
                    "sample_hulus": hulus,
                    "is_essence": bool(t.get("is_essence")),
                    "category_name": str(cname or ""),
                    "inferred_type": elem,
                    "spotted_topic": topic_label,
                }
        return sorted(
            by_author.values(),
            key=lambda x: x["sample_votes"] + x["sample_hulus"] * 25,
            reverse=True,
        )

    def discover_authors(
        self,
        *,
        topic: str = "",
        order: str = "votes",
        essence_only: bool = False,
        limit: int = 25,
    ) -> dict[str, Any]:
        """Single-page bounded encounter discovery (`<= 30` threads, zero site-wide enumeration)."""
        clean_topic = (topic or "").strip()

        if clean_topic:
            m_thread = THREAD_REF_RE.search(clean_topic)
            if m_thread and ("thread/" in clean_topic or clean_topic.startswith("#") or clean_topic.isdigit()):
                tid = m_thread.group(1)
                tres = self.bridge.thread(tid)
                if not tres.ok or not isinstance(tres.data, dict):
                    return {"ok": False, "error": tres.error or f"未找到帖子 #{tid}"}
                spotted = self._extract_authors_from_threads([tres.data], f"帖子 #{tid}")
                self.storage.upsert_encounters(spotted, f"帖子 #{tid}")
                return {
                    "ok": True,
                    "topic": f"帖子 #{tid}",
                    "threads_checked": 1,
                    "has_more": False,
                    "spotted_count": len(spotted),
                    "spotted": self.storage.list_encounters(limit=45),
                    "dashboard": self.build_dashboard_state(active_tab="pack", slim_snapshot=True),
                }

        if clean_topic:
            res = self.bridge.search_threads(clean_topic, order=order, limit=limit, essence=essence_only)
            label = f"{clean_topic}" + ("（精华）" if essence_only else "")
        else:
            res = self.bridge.list_threads(order=order, limit=limit)
            label = "论坛热帖"

        if not res.ok:
            return {"ok": False, "error": res.error or "访问论坛失败"}

        threads = res.data if isinstance(res.data, list) else []
        spotted = self._extract_authors_from_threads(threads, label)
        self.storage.upsert_encounters(spotted, label)

        s_meta = (res.meta or {}).get("search") or (res.meta or {}).get("list") or {}
        has_more = bool(s_meta.get("has_more") or s_meta.get("total_capped"))
        return {
            "ok": True,
            "topic": label,
            "threads_checked": len(threads),
            "has_more": has_more,
            "spotted_count": len(spotted),
            "fresh_spotted": spotted,
            "spotted": self.storage.list_encounters(limit=45),
            "notice": res.notice,
            "dashboard": self.build_dashboard_state(active_tab="pack", slim_snapshot=True),
        }

    def open_booster_pack(
        self,
        *,
        pack_type: str = "hall_of_fame",
        target_query: str = "",
    ) -> dict[str, Any]:
        """Rip open a themed QuantClass Ecosystem Booster Pack or Master Ball targeted summon!"""
        clean_target = (target_query or "").strip()
        if clean_target or pack_type == "custom":
            if not clean_target:
                return {"ok": False, "error": "请输入要定向召唤的大神昵称、user/编号或代表帖 #编号。"}
            existing_ids = {p["author_id"] for p in self.storage.list_profiles(limit=200, include_avatar=False)}
            res = self.quick_unlock_author(clean_target)
            if not res.get("ok"):
                return res
            card = res["card"]
            return {
                "ok": True,
                "pack_type": "custom",
                "pack_series": "MASTER",
                "pack_label": "大师球定向召唤包",
                "hit_thread_title": "",
                "is_new_unlock": card["author_id"] not in existing_ids,
                "card": card,
                "dashboard": self.build_dashboard_state(
                    active_tab="pack",
                    selected_author_id=card["author_id"],
                ),
            }

        resolved_code = PACK_CODE_ALIASES.get(pack_type, pack_type)
        if resolved_code == "random":
            theme = random.choice(list(BOOSTER_PACK_THEMES.values()))
        else:
            theme = BOOSTER_PACK_THEMES.get(resolved_code, BOOSTER_PACK_THEMES["hall_of_fame"])

        disc = self.discover_authors(
            topic=str(theme.get("query") or ""),
            order=str(theme.get("order") or "votes"),
            essence_only=bool(theme.get("essence", False)),
            limit=25,
        )
        if not disc.get("ok"):
            return disc

        fresh = list(disc.get("fresh_spotted") or [])
        fb_query = str(theme.get("fallback_query") or "").strip()
        if len(fresh) < 3 and fb_query:
            disc2 = self.discover_authors(
                topic=fb_query,
                order=str(theme.get("order") or "votes"),
                essence_only=False,
                limit=25,
            )
            if disc2.get("ok"):
                seen_aids = {x["author_id"] for x in fresh}
                for item in (disc2.get("fresh_spotted") or []):
                    if item["author_id"] not in seen_aids:
                        fresh.append(item)
                        seen_aids.add(item["author_id"])

        # Isolate pack pulls strictly to this ecosystem's fresh hits (only fallback to full radar if 0 hits)
        unlocked_ids = {p["author_id"] for p in self.storage.list_profiles(limit=200, include_avatar=False)}
        candidates = fresh if fresh else list(disc.get("spotted") or [])
        uncollected = [e for e in candidates if e["author_id"] not in unlocked_ids]
        pool = uncollected[:10] if uncollected else candidates[:12]
        if not pool:
            return {"ok": False, "error": f"「{theme['label']}」暂时没扫到可见作者，换一包生态卡包试试。"}

        # Weight toward higher historical hulu & seed impact while keeping uncollected surprises fresh!
        weights = [max(10, int(e["sample_hulus"]) * 10 + int(e["sample_votes"] * 0.25)) for e in pool]
        chosen = random.choices(pool, weights=weights, k=1)[0]
        was_unlocked = chosen["author_id"] in unlocked_ids

        unlock_res = self.quick_unlock_author(chosen["author_id"])
        if not unlock_res.get("ok"):
            return unlock_res
        card = unlock_res["card"]
        return {
            "ok": True,
            "pack_type": theme["code"],
            "pack_series": theme["series"],
            "pack_label": f"{theme['series']} {theme['label']}",
            "hit_thread_title": chosen.get("sample_title") or "",
            "is_new_unlock": not was_unlocked,
            "card": card,
            "dashboard": self.build_dashboard_state(
                active_tab="pack",
                selected_author_id=card["author_id"],
            ),
        }

    def resolve_author_and_threads(self, author_query: str) -> dict[str, Any]:
        """Resolve nickname / user URL / thread URL / author_id into verified author + bounded thread sample."""
        raw = (author_query or "").strip().lstrip("@")
        if not raw:
            return {"ok": False, "error": "请输入论坛作者昵称、用户主页链接或某篇代表帖编号。"}

        author_id: str | None = None
        username: str | None = None
        seed_threads: list[dict[str, Any]] = []

        m_user = USER_REF_RE.search(raw)
        if m_user:
            author_id = m_user.group(1)
        elif raw.lower().startswith("no.") and raw[3:].strip().isdigit():
            author_id = str(int(raw[3:].strip()))

        if not author_id and ("thread/" in raw or raw.startswith("#")):
            m_tid = THREAD_REF_RE.search(raw)
            if m_tid:
                tres = self.bridge.thread(m_tid.group(1))
                if not tres.ok or not isinstance(tres.data, dict):
                    return {"ok": False, "error": tres.error or f"无法读取帖子 #{m_tid.group(1)}"}
                auth = tres.data.get("author") or {}
                author_id = str(auth.get("id") or "").strip() or None
                username = str(auth.get("username") or "").strip() or None
                seed_threads.append(tres.data)

        if not author_id and raw.isdigit():
            existing = self.storage.get_profile(raw, include_avatar=False)
            if existing:
                author_id = raw
                username = existing.get("username")
            else:
                probe = self.bridge.search_threads("的", author_id=raw, order="votes", limit=30)
                if probe.ok and isinstance(probe.data, list) and len(probe.data) > 0:
                    author_id = raw
                    username = str((probe.data[0].get("author") or {}).get("username") or f"坛友#{raw}")
                    seed_threads.extend(probe.data)
                else:
                    tres = self.bridge.thread(raw)
                    if tres.ok and isinstance(tres.data, dict):
                        auth = tres.data.get("author") or {}
                        author_id = str(auth.get("id") or "").strip() or None
                        username = str(auth.get("username") or "").strip() or None
                        seed_threads.append(tres.data)

        mention_threads: list[dict[str, Any]] = []
        if not author_id:
            for p in self.storage.list_profiles(query=raw, limit=20, include_avatar=False):
                if p["username"].lower() == raw.lower():
                    author_id = p["author_id"]
                    username = p["username"]
                    break
            if not author_id:
                for enc in self.storage.list_encounters(limit=60):
                    if enc["username"].lower() == raw.lower():
                        author_id = enc["author_id"]
                        username = enc["username"]
                        break

            s_res = self.bridge.search_threads(raw, order="votes", limit=30)
            if not s_res.ok and not author_id:
                return {"ok": False, "error": s_res.error or f"搜索「{raw}」失败"}
            s_list = s_res.data if isinstance(s_res.data, list) else []
            mention_threads.extend(s_list)

            if not author_id:
                candidates: dict[str, dict[str, Any]] = {}
                for t in s_list:
                    a = t.get("author") or {}
                    aid = str(a.get("id") or "").strip()
                    uname = str(a.get("username") or "").strip()
                    if not aid or not uname:
                        continue
                    if aid not in candidates:
                        candidates[aid] = {"author_id": aid, "username": uname, "hits": 0, "top_votes": 0}
                    candidates[aid]["hits"] += 1
                    candidates[aid]["top_votes"] = max(candidates[aid]["top_votes"], int(t.get("vote_count") or 0))

                exact = [c for c in candidates.values() if c["username"].lower() == raw.lower()]
                if len(exact) == 1:
                    author_id = exact[0]["author_id"]
                    username = exact[0]["username"]
                else:
                    partial = [
                        c for c in candidates.values()
                        if raw.lower() in c["username"].lower() or c["username"].lower() in raw.lower()
                    ]
                    partial.sort(key=lambda c: (c["hits"], c["top_votes"]), reverse=True)
                    if partial:
                        author_id = partial[0]["author_id"]
                        username = partial[0]["username"]

            if not author_id:
                return {
                    "ok": False,
                    "error": f"未在可见搜索结果中定位到作者「{raw}」。可直接输入该作者任意一篇帖子的编号（如 `#39527`）或 `user/编号` 精准召唤。",
                }

        by_id: dict[str, dict[str, Any]] = {}
        for t in seed_threads:
            if isinstance(t, dict) and str((t.get("author") or {}).get("id") or "") == str(author_id):
                by_id[str(t["id"])] = t
        for t in mention_threads:
            if isinstance(t, dict) and str((t.get("author") or {}).get("id") or "") == str(author_id):
                by_id[str(t["id"])] = t

        has_more_sample = False
        # 4 bounded high-recall probes so non-"的" high-hulu essence posts (e.g. #61016) are never missed!
        probes = [
            ("的", "votes", False),
            ("的", "latest", False),
            ("一", "votes", False),
            ("策略", "votes", True),
        ]
        for q_tok, order_mode, ess_flag in probes:
            r = self.bridge.search_threads(
                q_tok,
                author_id=author_id,
                order=order_mode,
                limit=30,
                essence=ess_flag,
            )
            if r.ok and isinstance(r.data, list):
                for t in r.data:
                    if isinstance(t, dict) and t.get("id"):
                        by_id[str(t["id"])] = t
                        if not username:
                            username = str((t.get("author") or {}).get("username") or "")
                s_meta = (r.meta or {}).get("search") or {}
                if s_meta.get("has_more") or s_meta.get("total_capped"):
                    has_more_sample = True

        if len(by_id) < 3 and username:
            r2 = self.bridge.search_threads(username[:16], author_id=author_id, order="votes", limit=30)
            if r2.ok and isinstance(r2.data, list):
                for t in r2.data:
                    if isinstance(t, dict) and t.get("id"):
                        by_id[str(t["id"])] = t

        if not username:
            username = f"坛友#{author_id}"

        authored_list = list(by_id.values())
        if not authored_list:
            return {
                "ok": False,
                "error": f"已识别作者 {username}（#{author_id}），但当前账号可见范围内暂未检索到其主题帖。",
            }

        if not mention_threads and username:
            m_res = self.bridge.search_threads(username[:24], order="votes", limit=15)
            if m_res.ok and isinstance(m_res.data, list):
                mention_threads = [
                    t for t in m_res.data
                    if isinstance(t, dict) and str((t.get("author") or {}).get("id") or "") != str(author_id)
                ]
        else:
            mention_threads = [
                t for t in mention_threads
                if isinstance(t, dict) and str((t.get("author") or {}).get("id") or "") != str(author_id)
            ]

        return {
            "ok": True,
            "author_id": str(author_id),
            "username": username,
            "authored_threads": authored_list,
            "mention_threads": mention_threads[:8],
            "has_more_sample": has_more_sample,
        }

    def quick_unlock_author(self, author_query: str) -> dict[str, Any]:
        resolved = self.resolve_author_and_threads(author_query)
        if not resolved.get("ok"):
            return resolved

        auto_card = build_auto_profile(
            author_id=resolved["author_id"],
            username=resolved["username"],
            threads=resolved["authored_threads"],
            has_more_sample=resolved["has_more_sample"],
        )
        existing = self.storage.get_profile(resolved["author_id"], include_avatar=True)
        now_iso = datetime.now(timezone.utc).isoformat()
        auto_card["last_maintained_at"] = now_iso
        if existing and existing.get("analysis_depth") == "ai_deep":
            existing["sample_stats"] = auto_card["sample_stats"]
            existing["rarity_detail"] = auto_card["rarity_detail"]
            existing["tier"] = auto_card["tier"]
            existing["market_domain"] = auto_card["market_domain"]
            existing["domain_tags"] = auto_card["domain_tags"]
            existing["habitat_boards"] = auto_card["habitat_boards"]
            existing["hour_hist"] = auto_card["hour_hist"]
            existing["chrono_label"] = auto_card["chrono_label"]
            existing["peak_hours"] = auto_card["peak_hours"]
            existing["active_span"] = auto_card["active_span"]
            existing["last_maintained_at"] = now_iso
            # Merge any brand-new high-vote move into moves if not yet listed
            existing_tids = {str(m.get("thread_id") or "") for m in (existing.get("signature_moves") or [])}
            for mv in (auto_card.get("signature_moves") or []):
                if str(mv.get("thread_id") or "") not in existing_tids and len(existing.get("signature_moves") or []) < 4:
                    existing.setdefault("signature_moves", []).append(mv)
            saved = self.storage.upsert_profile(existing)
        else:
            saved = self.storage.upsert_profile(auto_card)

        saved = self._enrich_card_with_public_profile(saved, fetch_avatar=True, force_hulu_sync=False)

        return {
            "ok": True,
            "card": saved,
            "dashboard": self.build_dashboard_state(
                active_tab="dex",
                selected_author_id=saved["author_id"],
                slim_snapshot=True,
            ),
        }

    def maintain_card(self, author_id: str, *, slim_snapshot: bool = False) -> dict[str, Any]:
        """Polish & refresh an existing Pokédex card to latest forum stats while preserving avatar, capture & deep guide."""
        aid = str(author_id).strip()
        before = self.storage.get_profile(aid, include_avatar=False)
        if not before:
            return {"ok": False, "error": f"未找到图鉴 #{aid}，无法执行保养更新。"}

        b_stats = before.get("sample_stats") or {}
        b_votes = int(b_stats.get("total_votes") or 0)
        b_hulus = int(b_stats.get("total_hulus") or 0)
        b_threads = int(b_stats.get("sample_threads") or 0)
        b_tier = str(before.get("tier") or "R")
        b_dom = str(before.get("market_domain") or "B圈")

        res = self.quick_unlock_author(aid)
        if not res.get("ok"):
            return res
        after = res["card"]
        a_stats = after.get("sample_stats") or {}
        a_votes = int(a_stats.get("total_votes") or 0)
        a_hulus = int(a_stats.get("total_hulus") or 0)
        a_threads = int(a_stats.get("sample_threads") or 0)
        a_tier = str(after.get("tier") or "R")
        a_dom = str(after.get("market_domain") or "B圈")

        dv = a_votes - b_votes
        dh = a_hulus - b_hulus
        dt = a_threads - b_threads

        changes: list[str] = []
        if dh != 0:
            changes.append(f"历史葫芦 {'+' if dh > 0 else ''}{dh} 银")
        if dv != 0:
            changes.append(f"葫芦籽 {'+' if dv > 0 else ''}{dv}")
        if dt > 0:
            changes.append(f"新增 {dt} 篇原创帖")
        if a_tier != b_tier:
            changes.append(f"稀有度 {b_tier} → {a_tier}")
        if a_dom != b_dom:
            changes.append(f"流派 {b_dom} → {a_dom}")

        h_short = (after.get("rarity_detail") or {}).get("hulu_short") or f"{a_hulus}银"
        summary = (
            f"✨ 保养完成！「{after['username']}」" + " · ".join(changes)
            if changes
            else f"✨ 保养完成！「{after['username']}」卡面已是最新状态（{a_dom} · {a_tier} · {a_votes}籽 · {h_short}）"
        )
        return {
            "ok": True,
            "card": after,
            "maintenance_diff": {
                "delta_votes": dv,
                "delta_hulus": dh,
                "delta_threads": dt,
                "tier_changed": a_tier != b_tier,
                "domain_changed": a_dom != b_dom,
                "summary": summary,
            },
            "dashboard": self.build_dashboard_state(
                active_tab="dex",
                selected_author_id=after["author_id"],
                slim_snapshot=slim_snapshot,
            ),
        }

    def maintain_captured_cards(self, *, limit: int = 5) -> dict[str, Any]:
        """Batch-maintain up to 5 captured (followed) cards to latest forum stats."""
        captured = self.storage.list_profiles(
            captured_only=True,
            sort_by="power_desc",
            limit=max(1, min(6, int(limit))),
            include_avatar=False,
        )
        if not captured:
            return {"ok": False, "error": "当前还没有已捕获（关注）的量化宝贝可供保养。"}
        updated_summaries: list[str] = []
        for prof in captured:
            r = self.maintain_card(prof["author_id"], slim_snapshot=False)
            if r.get("ok"):
                updated_summaries.append((r.get("maintenance_diff") or {}).get("summary", prof["username"]))
        return {
            "ok": True,
            "maintained_count": len(updated_summaries),
            "summaries": updated_summaries,
            "message": f"✨ 已批量保养 {len(updated_summaries)} 张已捕获关注卡至最新状态！",
            "dashboard": self.build_dashboard_state(active_tab="binder"),
        }

    def collect_author_dossier(self, author_query: str, *, max_threads: int = 3) -> dict[str, Any]:
        resolved = self.resolve_author_and_threads(author_query)
        if not resolved.get("ok"):
            return resolved

        auto_card = build_auto_profile(
            author_id=resolved["author_id"],
            username=resolved["username"],
            threads=resolved["authored_threads"],
            has_more_sample=resolved["has_more_sample"],
        )
        existing = self.storage.get_profile(resolved["author_id"], include_avatar=False)
        if not existing:
            self.storage.upsert_profile(auto_card)

        bounded_n = max(1, min(MAX_DOSSIER_THREADS, int(max_threads)))
        sorted_threads = sorted(
            resolved["authored_threads"],
            key=lambda x: (
                int(x.get("vote_count") or 0)
                + int(x.get("hulu_count") or 0) * 25
                + (40 if x.get("is_essence") else 0)
            ),
            reverse=True,
        )
        by_latest = sorted(
            [t for t in resolved["authored_threads"] if not str(t.get("title") or "").startswith(("【任务", "任务"))],
            key=lambda x: str(x.get("created_at") or ""),
            reverse=True,
        )
        selected = list(sorted_threads[:bounded_n])
        if by_latest and all(t["id"] != by_latest[0]["id"] for t in selected) and len(selected) >= 2:
            selected[-1] = by_latest[0]

        deep_samples: list[dict[str, Any]] = []
        for t in selected:
            tid = str(t["id"])
            tres = self.bridge.thread(tid)
            if not tres.ok or not isinstance(tres.data, dict):
                deep_samples.append({"thread_id": tid, "title": t.get("title"), "readable": False, "reason": tres.error})
                continue
            tdata = tres.data
            if tdata.get("can_view_content") is False:
                deep_samples.append({
                    "thread_id": tid,
                    "title": tdata.get("title") or t.get("title"),
                    "readable": False,
                    "reason": tdata.get("content_denied_reason") or "当前账号无权查看该帖正文，已严格跳过",
                })
                continue

            body = str(tdata.get("content_markdown") or "")[:3600]
            pres = self.bridge.posts(tid, order="oldest", limit=15)
            substantive_replies: list[dict[str, str]] = []
            if pres.ok and isinstance(pres.data, list):
                for p in pres.data:
                    txt = str(p.get("content_markdown") or "").strip()
                    if not is_water_reply(txt):
                        p_auth = str((p.get("author") or {}).get("username") or "坛友")
                        substantive_replies.append({
                            "author": p_auth,
                            "created_at": str(p.get("created_at") or "")[:10],
                            "excerpt": txt[:260],
                        })
                    if len(substantive_replies) >= 6:
                        break

            deep_samples.append({
                "thread_id": tid,
                "title": tdata.get("title") or t.get("title"),
                "url": tdata.get("url") or f"https://bbs.quantclass.cn/thread/{tid}",
                "category": (tdata.get("category") or {}).get("name") if isinstance(tdata.get("category"), dict) else "",
                "created_at": tdata.get("created_at"),
                "vote_count": tdata.get("vote_count", 0),
                "hulu_count": tdata.get("hulu_count", 0),
                "is_essence": bool(tdata.get("is_essence")),
                "readable": True,
                "body_excerpt": body,
                "peer_replies": substantive_replies,
            })

        return {
            "ok": True,
            "author_id": resolved["author_id"],
            "username": resolved["username"],
            "auto_baseline": auto_card,
            "all_threads_overview": [
                {
                    "id": str(t["id"]),
                    "title": t.get("title"),
                    "created_at": str(t.get("created_at") or "")[:16],
                    "category": (t.get("category") or {}).get("name") if isinstance(t.get("category"), dict) else "",
                    "votes": int(t.get("vote_count") or 0),
                    "hulus": int(t.get("hulu_count") or 0),
                    "is_essence": bool(t.get("is_essence")),
                    "url": t.get("url") or f"https://bbs.quantclass.cn/thread/{t['id']}",
                }
                for t in sorted(resolved["authored_threads"], key=lambda x: str(x.get("created_at") or ""), reverse=True)
            ],
            "deep_thread_samples": deep_samples,
            "community_mentions": [
                {
                    "id": str(m["id"]),
                    "title": m.get("title"),
                    "author": (m.get("author") or {}).get("username"),
                    "votes": int(m.get("vote_count") or 0),
                }
                for m in resolved["mention_threads"]
            ],
        }

    def upsert_god_profile(self, profile_input: dict[str, Any]) -> dict[str, Any]:
        payload = dict(profile_input)
        payload["analysis_depth"] = "ai_deep"
        saved = self.storage.upsert_profile(payload)
        return {
            "ok": True,
            "card": saved,
            "share_markdown": render_forum_share_markdown(saved),
            "dashboard": self.build_dashboard_state(
                active_tab="dex",
                selected_author_id=saved["author_id"],
                slim_snapshot=True,
            ),
        }

    def set_profile_avatar(self, *, author_id: str, avatar_data_url: str) -> dict[str, Any]:
        try:
            updated = self.storage.update_avatar(author_id, avatar_data_url)
        except ValueError as exc:
            return {"ok": False, "error": str(exc)}
        if not updated:
            return {"ok": False, "error": f"未找到图鉴 #{author_id}"}
        return {
            "ok": True,
            "card": updated,
            "dashboard": self.build_dashboard_state(active_tab="dex", selected_author_id=author_id),
        }

    def set_profile_avatar_from_url(self, *, author_id: str, image_url: str) -> dict[str, Any]:
        try:
            data_url = fetch_pasted_image_url(image_url)
        except ValueError as exc:
            return {"ok": False, "error": str(exc)}
        return self.set_profile_avatar(author_id=author_id, avatar_data_url=data_url)

    def capture_author(
        self,
        *,
        author_id: str,
        pokeball_type: str | None = None,
        slim_snapshot: bool = False,
    ) -> dict[str, Any]:
        updated = self.storage.set_captured(author_id, captured=True, pokeball_type=pokeball_type)
        if not updated:
            return {"ok": False, "error": f"未找到图鉴 #{author_id}，请先抽卡或收录该作者。"}
        ball_meta = updated.get("pokeball_meta") or POKEBALL_TYPES["poke"]
        return {
            "ok": True,
            "action": "captured",
            "pokeball_type": updated["pokeball_type"],
            "pokeball_label": ball_meta["label"],
            "message": f"叮！使用【{ball_meta['label']}】成功捕获「{updated['username']}」（已加入关注列表）",
            "card": updated,
            "dashboard": self.build_dashboard_state(
                active_tab="dex",
                selected_author_id=updated["author_id"],
                slim_snapshot=slim_snapshot,
            ),
        }

    def release_author(
        self,
        *,
        author_id: str,
        slim_snapshot: bool = False,
    ) -> dict[str, Any]:
        updated = self.storage.set_captured(author_id, captured=False)
        if not updated:
            return {"ok": False, "error": f"未找到图鉴 #{author_id}"}
        return {
            "ok": True,
            "action": "released",
            "message": f"已将「{updated['username']}」放生回归论坛旷野（已取消关注，图鉴档案仍保留）",
            "card": updated,
            "dashboard": self.build_dashboard_state(
                active_tab="dex",
                selected_author_id=updated["author_id"],
                slim_snapshot=slim_snapshot,
            ),
        }

    def check_captured_updates(self, *, limit_authors: int = 6) -> dict[str, Any]:
        """Bounded follow-feed check across captured authors (up to 6 authors, latest 3 threads each)."""
        captured = self.storage.list_profiles(
            captured_only=True,
            sort_by="power_desc",
            limit=max(1, min(8, int(limit_authors))),
            include_avatar=False,
        )
        if not captured:
            return {
                "ok": True,
                "captured_checked": 0,
                "items": [],
                "note": "你还没有捕获（关注）任何大神，先在图鉴机点『捕获』试试吧！",
            }

        feed: list[dict[str, Any]] = []
        seen_tids: set[str] = set()
        for prof in captured:
            aid = prof["author_id"]
            res = self.bridge.search_threads("的", author_id=aid, order="latest", limit=3)
            if not res.ok or not isinstance(res.data, list):
                continue
            for t in res.data:
                if not isinstance(t, dict):
                    continue
                tid = str(t.get("id") or "").strip()
                if not tid or tid in seen_tids:
                    continue
                seen_tids.add(tid)
                cat = t.get("category")
                cname = cat.get("name") if isinstance(cat, dict) else str(t.get("category_name") or "")
                feed.append({
                    "thread_id": tid,
                    "title": str(t.get("title") or "").strip() or f"论坛主题帖 #{tid}",
                    "author_id": aid,
                    "username": prof["username"],
                    "tier": prof["tier"],
                    "pokeball_type": prof.get("pokeball_type") or "poke",
                    "created_at": str(t.get("created_at") or "")[:16],
                    "votes": int(t.get("vote_count") or 0),
                    "hulus": int(t.get("hulu_count") or 0),
                    "is_essence": bool(t.get("is_essence")),
                    "category": cname,
                    "url": t.get("url") or f"https://bbs.quantclass.cn/thread/{tid}",
                })

        feed.sort(key=lambda x: x["created_at"], reverse=True)
        return {
            "ok": True,
            "captured_checked": len(captured),
            "items": feed[:18],
            "note": "关注列表保存在本地图鉴机（官方 qc 暂未开放线上关注写接口），已按需拉取已捕获大神最新可见发帖。",
        }

    def compare_synergy(self, author_id_a: str, author_id_b: str) -> dict[str, Any]:
        card_a = self.storage.get_profile(author_id_a, include_avatar=False)
        card_b = self.storage.get_profile(author_id_b, include_avatar=False)
        if not card_a or not card_b:
            return {"ok": False, "error": "请先选择两位已点亮图鉴的量化宝贝。"}
        return {
            "ok": True,
            "cardA": card_a,
            "cardB": card_b,
            "synergy": compute_synergy(card_a, card_b),
        }

    def rank_synergies(self, author_id: str, *, partner_id: str | None = None) -> dict[str, Any]:
        """Rank best friendship/synergy partners in the local Pokédex + compute detailed bond for chosen partner."""
        card_a = self.storage.get_profile(author_id, include_avatar=False)
        if not card_a:
            return {"ok": False, "error": f"未找到图鉴 #{author_id}"}
        others = [
            p for p in self.storage.list_profiles(limit=100, include_avatar=False)
            if p["author_id"] != card_a["author_id"]
        ]
        if not others:
            return {
                "ok": True,
                "cardA": card_a,
                "partners": [],
                "selectedPartner": None,
                "synergy": None,
            }

        ranked: list[dict[str, Any]] = []
        for other in others:
            syn = compute_synergy(card_a, other)
            ranked.append({
                "author_id": other["author_id"],
                "dex_no": other["dex_no"],
                "username": other["username"],
                "tier": other["tier"],
                "market_domain": other.get("market_domain", "B圈"),
                "primary_type": other["primary_type"],
                "title_epithet": other.get("title_epithet", ""),
                "is_captured": bool(other.get("is_captured")),
                "bond_title": syn["bond_title"],
                "synergy_score": syn["synergy_score"],
                "synergy": syn,
            })
        ranked.sort(key=lambda x: x["synergy_score"], reverse=True)

        chosen = None
        if partner_id:
            chosen = next((x for x in ranked if x["author_id"] == str(partner_id).strip()), None)
        if chosen is None:
            chosen = ranked[0]
        partner_card = self.storage.get_profile(chosen["author_id"], include_avatar=True)

        return {
            "ok": True,
            "cardA": card_a,
            "partners": [
                {k: v for k, v in item.items() if k != "synergy"}
                for item in ranked[:80]
            ],
            "selectedPartner": partner_card,
            "synergy": chosen["synergy"],
        }

    def wild_grass_encounter(
        self,
        *,
        zone: str = "all",
        exclude_ids: list[str] | None = None,
    ) -> dict[str, Any]:
        """Step into tall grass and encounter a random wild QuantClass forum author!"""
        z = GRASS_ZONES.get(zone, GRASS_ZONES["all"])
        excluded = {str(x).strip() for x in (exclude_ids or []) if str(x).strip()}

        all_enc = self.storage.list_encounters(limit=60)
        # Filter encounters for zone or refresh with a single bounded forum scan if pool is small
        if z["code"] != "all":
            matching = [
                e for e in all_enc
                if e["author_id"] not in excluded
                and (z["label"] in (e.get("spotted_topic") or "") or z["query"] in (e.get("sample_title") or ""))
            ]
        else:
            matching = [e for e in all_enc if e["author_id"] not in excluded]

        if len(matching) < 3:
            disc = self.discover_authors(
                topic=z["query"],
                essence_only=bool(z["essence"]),
                limit=25,
            )
            if disc.get("ok"):
                all_enc = self.storage.list_encounters(limit=60)
                matching = [e for e in all_enc if e["author_id"] not in excluded]
            elif not all_enc:
                return {"ok": False, "error": disc.get("error") or "草丛里安静得很，请确认本机 qc 已登录。"}

        if not matching:
            matching = all_enc
        if not matching:
            return {"ok": False, "error": "这片草丛暂时没有发现量化宝贝，换一片区域试试！"}

        # Strongly prefer uncaptured / undiscovered wild authors to keep exploration exciting
        captured_ids = {
            p["author_id"]
            for p in self.storage.list_profiles(captured_only=True, limit=200, include_avatar=False)
        }
        fresh = [e for e in matching if e["author_id"] not in captured_ids]
        pool = fresh if fresh else matching
        chosen = random.choice(pool[:16])

        existing_prof = self.storage.get_profile(chosen["author_id"], include_avatar=True)
        pseudo_thread = {
            "title": chosen.get("sample_title") or "",
            "category_name": chosen.get("category_name") or "",
        }
        dom, dom_tags = infer_market_domain([pseudo_thread])
        if existing_prof:
            dom = existing_prof.get("market_domain", dom)
            dom_tags = existing_prof.get("domain_tags") or dom_tags
            rar = existing_prof.get("rarity_detail") or compute_rarity(chosen["sample_votes"], chosen["sample_hulus"])
            primary_type = existing_prof.get("primary_type", chosen.get("inferred_type") or "多因子系")
        else:
            rar = compute_rarity(chosen["sample_votes"], chosen["sample_hulus"], chosen["sample_votes"])
            primary_type = chosen.get("inferred_type") or "多因子系"

        ball_rec = default_pokeball_for_tier(rar["code"])
        wild_payload = {
            "author_id": chosen["author_id"],
            "dex_no": chosen["dex_no"],
            "username": chosen["username"],
            "tier": rar["code"],
            "rarity_detail": rar,
            "market_domain": dom,
            "domain_tags": dom_tags,
            "primary_type": primary_type,
            "sample_thread_id": chosen.get("sample_thread_id", ""),
            "sample_title": chosen.get("sample_title", ""),
            "sample_votes": int(chosen.get("sample_votes") or 0),
            "sample_hulus": int(chosen.get("sample_hulus") or 0),
            "category_name": chosen.get("category_name") or "量化小论坛",
            "unlocked": bool(existing_prof),
            "is_captured": bool(existing_prof and existing_prof.get("is_captured")),
            "recommended_ball": ball_rec,
            "recommended_ball_label": POKEBALL_TYPES[ball_rec]["label"],
            "avatar_data_url": (existing_prof or {}).get("avatar_data_url", ""),
        }
        return {
            "ok": True,
            "zone": z["code"],
            "zone_label": z["label"],
            "wild": wild_payload,
            "pool_size": len(pool),
        }

    def catch_wild_encounter(self, *, author_id: str, capture: bool = True) -> dict[str, Any]:
        """Unlock a wild encountered author into the Pokédex and optionally throw a Pokéball to capture (follow) them."""
        unlock_res = self.quick_unlock_author(str(author_id).strip())
        if not unlock_res.get("ok"):
            return unlock_res
        card = unlock_res["card"]
        if capture:
            cap_res = self.capture_author(author_id=card["author_id"], slim_snapshot=False)
            if not cap_res.get("ok"):
                return cap_res
            return {
                "ok": True,
                "action": "caught",
                "pokeball_type": cap_res["pokeball_type"],
                "pokeball_label": cap_res["pokeball_label"],
                "message": cap_res["message"],
                "card": cap_res["card"],
                "dashboard": self.build_dashboard_state(active_tab="grass", selected_author_id=card["author_id"]),
            }
        return {
            "ok": True,
            "action": "scanned",
            "message": f"已将「{card['username']}」扫入彩虹小图鉴（未关注，可随时在图鉴机补丢球捕获）！",
            "card": card,
            "dashboard": self.build_dashboard_state(active_tab="grass", selected_author_id=card["author_id"]),
        }

    def update_profile_note(
        self,
        *,
        author_id: str,
        user_note: str | None = None,
        is_starred: bool | None = None,
    ) -> dict[str, Any]:
        updated = self.storage.update_user_note_or_star(
            author_id,
            user_note=user_note,
            is_starred=is_starred,
        )
        if not updated:
            return {"ok": False, "error": f"未找到图鉴 #{author_id}"}
        return {
            "ok": True,
            "card": updated,
            "dashboard": self.build_dashboard_state(active_tab="dex", selected_author_id=author_id),
        }

    def delete_profile(self, author_id: str) -> dict[str, Any]:
        self.storage.delete_profile(author_id)
        return {
            "ok": True,
            "dashboard": self.build_dashboard_state(active_tab="dex"),
        }

    def export_cards(
        self,
        *,
        author_ids: list[str] | None = None,
        fmt: str = "both",
        output_dir: str | None = None,
    ) -> dict[str, Any]:
        all_cards = self.storage.list_profiles(limit=200, include_avatar=True)
        if author_ids:
            wanted = {str(x).strip() for x in author_ids if str(x).strip()}
            cards = [c for c in all_cards if c["author_id"] in wanted]
        else:
            cards = all_cards
        return export_dex_collection(cards, fmt=fmt, output_dir=output_dir)

    def export_poster_png(
        self,
        *,
        png_base64: str,
        filename: str = "quant_dex_poster.png",
        copy_to_clipboard: bool = True,
        save_to_disk: bool = True,
        output_dir: str | None = None,
    ) -> dict[str, Any]:
        return export_poster_png(
            png_base64=png_base64,
            filename=filename,
            copy_to_clipboard=copy_to_clipboard,
            save_to_disk=save_to_disk,
            output_dir=output_dir,
        )

    def share_card_markdown(
        self,
        *,
        author_id: str,
        copy_to_clipboard: bool = False,
    ) -> dict[str, Any]:
        card = self.storage.get_profile(author_id, include_avatar=False)
        if not card:
            return {"ok": False, "error": "未找到该人物卡", "markdown": "", "copied": False}
        md = render_forum_share_markdown(card)
        copied = False
        clip_err = ""
        if copy_to_clipboard:
            copied, clip_err = copy_text_to_clipboard(md)
        return {
            "ok": True,
            "markdown": md,
            "copied": copied,
            "clipboard_error": clip_err or None,
        }

    def copy_text(self, *, text: str) -> dict[str, Any]:
        payload = str(text or "")
        if not payload.strip():
            return {"ok": False, "copied": False, "error": "复制内容不能为空"}
        if len(payload.encode("utf-8")) > 65536:
            return {"ok": False, "copied": False, "error": "文本过长，超过 64 KB 上限"}
        copied, clip_err = copy_text_to_clipboard(payload)
        return {
            "ok": copied,
            "copied": copied,
            "error": clip_err or None if not copied else None,
            "message": "✅ 已复制到系统剪贴板！" if copied else (clip_err or "系统剪贴板不可用"),
        }

    def confirm_vote_thread(
        self,
        *,
        thread_id: str,
        amount: int = 1,
        confirmed: bool = False,
    ) -> dict[str, Any]:
        tid = str(thread_id).strip()
        if amount not in VOTE_MEANINGS:
            return {"ok": False, "error": "投籽数量只能选择 1、2 或 3。"}
        meaning = VOTE_MEANINGS[amount]
        if not confirmed:
            st = self.bridge.vote_status(tid)
            return {
                "ok": True,
                "status": "confirmation_required",
                "thread_id": tid,
                "amount": amount,
                "meaning": meaning,
                "current_vote_status": st.data if st.ok else None,
                "message": f"请确认：是否给代表作帖子 #{tid} 投出 {meaning}？（确认后才会真正执行）",
            }
        res = self.bridge.vote(tid, amount, confirmed=True)
        if not res.ok:
            return {
                "ok": False,
                "error": res.error,
                "retryable": res.retryable,
                "outcome": res.outcome,
            }
        return {
            "ok": True,
            "status": "voted",
            "thread_id": tid,
            "amount": amount,
            "meaning": meaning,
            "data": res.data,
        }

    # ==================== Sovereign Forum Roles Sync & Calibration ====================

    def sync_forum_roles(self) -> dict[str, Any]:
        """Fetch official public thread #82846 via qc to sync latest BigBro & Moderator roster."""
        tres = self.bridge.thread("82846")
        if not tres.ok or not isinstance(tres.data, dict):
            return {"ok": False, "error": tres.error or "读取官方版主名单帖 #82846 失败"}
        md = str(tres.data.get("content_markdown") or tres.data.get("markdown") or "")
        roster = parse_role_roster_from_thread_82846(md)
        self.storage.save_dynamic_role_roster(roster)
        b_cnt = len(roster.get("bigbro") or {})
        m_cnt = len(roster.get("moderator") or {})
        return {
            "ok": True,
            "bigbro_count": b_cnt,
            "moderator_count": m_cnt,
            "message": f"✨ 已从官方帖 #82846 同步最新尊享名单：{b_cnt} 位 BigBro · {m_cnt} 位认证版主，稀有度/EX奥义/羁绊加成已自动点亮！",
            "dashboard": self.build_dashboard_state(active_tab="binder"),
        }

    def set_card_special_role(self, *, author_id: str, role: str) -> dict[str, Any]:
        """Verify/claim an anonymous moderator badge or reset role to auto-detection."""
        updated = self.storage.set_manual_role(author_id, role)
        if not updated:
            return {"ok": False, "error": f"未找到图鉴 #{author_id}"}
        rm = updated.get("special_role_meta")
        msg = (
            f"✨ 已为「{updated['username']}」点亮【{rm['label']}】、{updated['tier']} 保底与专享特效「{rm['exclusive_foil_label']}」！"
            if rm
            else f"已将「{updated['username']}」恢复为常规闪卡身份。"
        )
        return {
            "ok": True,
            "card": updated,
            "message": msg,
            "dashboard": self.build_dashboard_state(active_tab="dex", selected_author_id=updated["author_id"]),
        }

    def calibrate_card_hulus(
        self,
        *,
        author_id: str,
        gold: int = 0,
        silver: int = 0,
        clear: bool = False,
    ) -> dict[str, Any]:
        """Manually calibrate an author's verified forum-profile Gold/Silver Hulu total (or restore auto)."""
        updated = self.storage.set_manual_hulu_calibration(
            author_id,
            gold=gold,
            silver=silver,
            clear=clear,
        )
        if not updated:
            return {"ok": False, "error": f"未找到图鉴 #{author_id}"}
        rar = updated.get("rarity_detail") or {}
        if clear:
            msg = f"已恢复「{updated['username']}」为可见帖自动统计（{rar.get('hulu_short', '0银')} · {updated['tier']}）。"
        else:
            msg = f"✅ 已按主页核验校准「{updated['username']}」为 {rar.get('hulu_display', rar.get('hulu_short', ''))}（{updated['tier']} · PWR {rar.get('power_score', 0)}）！"
        return {
            "ok": True,
            "card": updated,
            "message": msg,
            "dashboard": self.build_dashboard_state(active_tab="dex", selected_author_id=updated["author_id"]),
        }
