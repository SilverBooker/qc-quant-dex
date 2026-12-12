"""SQLite persistence for Pokédex cards, Seed × Hulu rarity scores, avatars, and encounters."""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .config import (
    ELEMENT_TYPES,
    MARKET_DOMAINS,
    MAX_AVATAR_DATA_CHARS,
    POKEBALL_TYPES,
    RARITY_TIERS,
    compute_rarity,
    default_pokeball_for_tier,
    format_dex_no,
    get_db_path,
    normalize_element,
    normalize_market_domain,
    normalize_tier,
)
from .presets import get_preset_profiles
from .profiler import (
    AUTO_GUIDE_TEMPLATE_VER,
    LEGACY_AUTO_EPITHETS,
    build_auto_ability_name,
    build_auto_epithet,
    build_auto_one_liner,
    build_auto_quirk_name,
    build_auto_social_guide,
    extract_focus_topics,
    infer_market_domain,
    normalize_social_guide,
    resolve_auto_persona_archetype,
)
from .roles import ROLE_PRIORITY, SPECIAL_ROLES, apply_sovereign_bonuses, normalize_special_role, resolve_special_role


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


class QuantDexStorage:
    """Local user-scoped SQLite storage (`~/.quantclass_mcp/quant_dex/quant_dex.db`)."""

    def __init__(self, db_path: Path | None = None, *, auto_seed_presets: bool = True) -> None:
        self.db_path = db_path or get_db_path()
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()
        if auto_seed_presets:
            self.seed_presets_if_empty()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, timeout=10)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL")
        return conn

    def _init_schema(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS profiles (
                    author_id TEXT PRIMARY KEY,
                    dex_no TEXT NOT NULL,
                    username TEXT NOT NULL,
                    title_epithet TEXT NOT NULL DEFAULT '',
                    tier TEXT NOT NULL DEFAULT 'R',
                    market_domain TEXT NOT NULL DEFAULT 'B圈',
                    primary_type TEXT NOT NULL DEFAULT '多因子系',
                    secondary_type TEXT NOT NULL DEFAULT '',
                    analysis_depth TEXT NOT NULL DEFAULT 'auto_fast',
                    total_votes INTEGER NOT NULL DEFAULT 0,
                    total_hulus INTEGER NOT NULL DEFAULT 0,
                    power_score INTEGER NOT NULL DEFAULT 0,
                    essence_count INTEGER NOT NULL DEFAULT 0,
                    avatar_data_url TEXT NOT NULL DEFAULT '',
                    user_note TEXT NOT NULL DEFAULT '',
                    is_starred INTEGER NOT NULL DEFAULT 0,
                    is_captured INTEGER NOT NULL DEFAULT 0,
                    captured_at TEXT NOT NULL DEFAULT '',
                    pokeball_type TEXT NOT NULL DEFAULT '',
                    card_json TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS encounters (
                    author_id TEXT PRIMARY KEY,
                    username TEXT NOT NULL,
                    sample_thread_id TEXT NOT NULL DEFAULT '',
                    sample_title TEXT NOT NULL DEFAULT '',
                    sample_votes INTEGER NOT NULL DEFAULT 0,
                    sample_hulus INTEGER NOT NULL DEFAULT 0,
                    is_essence INTEGER NOT NULL DEFAULT 0,
                    category_name TEXT NOT NULL DEFAULT '',
                    inferred_type TEXT NOT NULL DEFAULT '多因子系',
                    spotted_topic TEXT NOT NULL DEFAULT '',
                    spotted_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS kv_meta (
                    k TEXT PRIMARY KEY,
                    v TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                """
            )
            # Safe schema migration for pre-v2 DBs
            cols = {r["name"] for r in conn.execute("PRAGMA table_info(profiles)").fetchall()}
            if "total_hulus" not in cols:
                conn.execute("ALTER TABLE profiles ADD COLUMN total_hulus INTEGER NOT NULL DEFAULT 0")
            if "power_score" not in cols:
                conn.execute("ALTER TABLE profiles ADD COLUMN power_score INTEGER NOT NULL DEFAULT 0")
            if "avatar_data_url" not in cols:
                conn.execute("ALTER TABLE profiles ADD COLUMN avatar_data_url TEXT NOT NULL DEFAULT ''")
            if "is_captured" not in cols:
                conn.execute("ALTER TABLE profiles ADD COLUMN is_captured INTEGER NOT NULL DEFAULT 0")
            if "captured_at" not in cols:
                conn.execute("ALTER TABLE profiles ADD COLUMN captured_at TEXT NOT NULL DEFAULT ''")
            if "pokeball_type" not in cols:
                conn.execute("ALTER TABLE profiles ADD COLUMN pokeball_type TEXT NOT NULL DEFAULT ''")
            if "market_domain" not in cols:
                conn.execute("ALTER TABLE profiles ADD COLUMN market_domain TEXT NOT NULL DEFAULT 'B圈'")

            # Recompute new Hulu-dominant rarity & migrate legacy '多修' into exact AB双修/B科双修/A科双修/AB科三修
            rows = conn.execute("SELECT author_id, tier, market_domain, card_json FROM profiles").fetchall()
            for r in rows:
                data = json.loads(r["card_json"])
                changed = False
                st = data.get("sample_stats") or {}
                v = int(st.get("total_votes") or 0)
                h = int(st.get("total_hulus") or 0)
                mv = int(st.get("max_single_votes") or 0)
                rar = compute_rarity(v, h, mv)
                old_rar = data.get("rarity_detail") or {}
                if (
                    r["tier"] != rar["code"]
                    or old_rar.get("seed_weight") != rar["seed_weight"]
                    or old_rar.get("power_score") != rar["power_score"]
                ):
                    data["tier"] = rar["code"]
                    data["tier_meta"] = rar["meta"]
                    data["rarity_detail"] = rar
                    changed = True

                dom = data.get("market_domain")
                dtags = data.get("domain_tags")
                needs_dom_refresh = (
                    not dom
                    or dom not in MARKET_DOMAINS
                    or dom == "多修"
                    or old_rar.get("seed_weight") != rar["seed_weight"]
                )
                if needs_dom_refresh:
                    pseudo_threads = [
                        {
                            "title": m.get("thread_title") or m.get("move_name") or "",
                            "snippet": m.get("effect") or "",
                            "vote_count": int(m.get("votes") or 0),
                            "hulu_count": int(m.get("hulus") or 0),
                            "is_essence": bool(m.get("is_essence")),
                            "category_name": "",
                        }
                        for m in (data.get("signature_moves") or [])
                    ]
                    if not pseudo_threads:
                        pseudo_threads = [{"title": data.get("one_liner") or "", "category_name": " ".join(data.get("habitat_boards") or [])}]
                    dom, dtags = infer_market_domain(pseudo_threads)
                    data["market_domain"] = dom
                    data["domain_tags"] = dtags
                    data["market_domain_meta"] = MARKET_DOMAINS[dom]
                    changed = True

                if not data.get("social_guide"):
                    data["social_guide"] = build_auto_social_guide(
                        username=str(data.get("username") or f"坛友#{r['author_id']}"),
                        primary_type=str(data.get("primary_type") or "多因子系"),
                        secondary_type=str(data.get("secondary_type") or ""),
                        market_domain=dom,
                        domain_tags=dtags or [dom],
                        habitat_boards=list(data.get("habitat_boards") or []),
                        chrono_label=str(data.get("chrono_label") or "活跃"),
                        active_span=str(data.get("active_span") or "论坛足迹"),
                        total_votes=v,
                        total_hulus=h,
                        sample_threads_label=str(st.get("sample_threads_label") or st.get("sample_threads") or 1),
                        essence_count=int(st.get("essence_count") or 0),
                        signature_moves=list(data.get("signature_moves") or []),
                    )
                    changed = True

                if changed or r["market_domain"] != dom:
                    conn.execute(
                        "UPDATE profiles SET tier=?, market_domain=?, total_votes=?, total_hulus=?, power_score=?, card_json=? WHERE author_id=?",
                        (rar["code"], dom, v, h, rar["power_score"], json.dumps(data, ensure_ascii=False), r["author_id"]),
                    )

    def seed_presets_if_empty(self) -> None:
        with self._connect() as conn:
            cnt = conn.execute("SELECT COUNT(*) FROM profiles").fetchone()[0]
        if cnt == 0:
            for preset in get_preset_profiles():
                self.upsert_profile(preset)

    def upsert_profile(self, card: dict[str, Any]) -> dict[str, Any]:
        author_id = str(card.get("author_id") or "").strip()
        if not author_id:
            raise ValueError("author_id 不能为空")

        now = _utc_now()
        existing = self.get_profile(author_id)

        merged = dict(existing or {})
        for k, v in card.items():
            if v is not None and v != "" and v != [] and v != {}:
                merged[k] = v
            elif k not in merged:
                merged[k] = v

        merged["author_id"] = author_id
        merged["dex_no"] = format_dex_no(author_id)
        merged["username"] = str(merged.get("username") or f"坛友#{author_id}").strip()

        stats = merged.get("sample_stats") or {}
        total_votes = int(stats.get("total_votes") or 0)
        visible_hulus = int(stats.get("total_hulus") or 0)
        max_single_votes = int(stats.get("max_single_votes") or 0)
        essence_count = int(stats.get("essence_count") or 0)

        # Preserve or apply user-calibrated profile Hulu total (e.g. 20+ Gold Hulus verified on forum profile)
        if "manual_hulu_override" in card:
            cal_raw = card.get("manual_hulu_override")
            merged["manual_hulu_override"] = cal_raw if isinstance(cal_raw, dict) and cal_raw.get("active", True) else None
        else:
            merged["manual_hulu_override"] = (existing or {}).get("manual_hulu_override")

        cal_obj = merged.get("manual_hulu_override")
        is_cal = isinstance(cal_obj, dict) and bool(cal_obj.get("active", True))
        total_hulus = (
            max(0, int(cal_obj.get("gold") or 0) * 100 + int(cal_obj.get("silver") or 0))
            if is_cal
            else visible_hulus
        )

        # Compute authoritative 5-tier Seed × Hulu rarity!
        if total_votes > 0 or total_hulus > 0:
            rarity_detail = compute_rarity(
                total_votes,
                total_hulus,
                max_single_votes,
                visible_thread_hulus=visible_hulus,
                is_calibrated=is_cal,
            )
        else:
            code = normalize_tier(merged.get("tier"))
            rarity_detail = compute_rarity(0, 0, 0, visible_thread_hulus=0, is_calibrated=False)
            rarity_detail["code"] = code
            rarity_detail["meta"] = RARITY_TIERS[code]

        merged["tier"] = rarity_detail["code"]
        merged["tier_meta"] = rarity_detail["meta"]
        merged["rarity_detail"] = rarity_detail
        dom = normalize_market_domain(merged.get("market_domain") or (existing or {}).get("market_domain"))
        merged["market_domain"] = dom
        merged["market_domain_meta"] = MARKET_DOMAINS[dom]
        if not merged.get("domain_tags"):
            merged["domain_tags"] = [dom]
        merged["primary_type"] = normalize_element(merged.get("primary_type"))
        sec = str(merged.get("secondary_type") or "").strip()
        merged["secondary_type"] = normalize_element(sec, "") if sec and normalize_element(sec, "") != merged["primary_type"] else ""
        merged["primary_type_meta"] = ELEMENT_TYPES.get(merged["primary_type"], ELEMENT_TYPES["多因子系"])
        merged["secondary_type_meta"] = ELEMENT_TYPES.get(merged["secondary_type"]) if merged["secondary_type"] else None

        if not merged.get("social_guide"):
            merged["social_guide"] = build_auto_social_guide(
                username=merged["username"],
                primary_type=merged["primary_type"],
                secondary_type=merged["secondary_type"],
                market_domain=dom,
                domain_tags=list(merged.get("domain_tags") or [dom]),
                habitat_boards=list(merged.get("habitat_boards") or []),
                chrono_label=str(merged.get("chrono_label") or "活跃"),
                active_span=str(merged.get("active_span") or "论坛足迹"),
                total_votes=total_votes,
                total_hulus=total_hulus,
                sample_threads_label=str(stats.get("sample_threads_label") or stats.get("sample_threads") or 1),
                essence_count=essence_count,
                signature_moves=list(merged.get("signature_moves") or []),
                tier=merged["tier"],
                homework_skipped=int(stats.get("homework_skipped") or 0),
            )
        else:
            merged["social_guide"] = normalize_social_guide(
                merged.get("social_guide"),
                list(merged.get("signature_moves") or []),
            )

        avatar_url = str(
            merged.get("avatar_data_url")
            if "avatar_data_url" in card
            else (existing or {}).get("avatar_data_url") or ""
        )
        if len(avatar_url) > MAX_AVATAR_DATA_CHARS:
            avatar_url = avatar_url[:MAX_AVATAR_DATA_CHARS]
        merged["avatar_data_url"] = avatar_url

        user_note = str(merged.get("user_note") if "user_note" in card else (existing or {}).get("user_note") or "")
        is_starred = bool(merged.get("is_starred") if "is_starred" in card else (existing or {}).get("is_starred", False))
        is_captured = bool(merged.get("is_captured") if "is_captured" in card else (existing or {}).get("is_captured", False))
        raw_ball = str(
            merged.get("pokeball_type")
            if "pokeball_type" in card
            else (existing or {}).get("pokeball_type") or ""
        ).strip().lower()
        if is_captured:
            pokeball_type = raw_ball if raw_ball in POKEBALL_TYPES else default_pokeball_for_tier(merged["tier"])
            captured_at = str(
                merged.get("captured_at")
                or (existing or {}).get("captured_at")
                or now
            )
        else:
            pokeball_type = ""
            captured_at = ""

        merged["user_note"] = user_note
        merged["is_starred"] = is_starred
        merged["is_captured"] = is_captured
        merged["captured_at"] = captured_at
        merged["pokeball_type"] = pokeball_type
        merged["pokeball_meta"] = POKEBALL_TYPES.get(pokeball_type) if pokeball_type else None

        # Resolve verified or manually claimed Sovereign Forum Role & apply 4-dimension VIP boosts!
        manual_role = merged.get("manual_role") if "manual_role" in card else (existing or {}).get("manual_role")
        if manual_role is not None:
            merged["manual_role"] = str(manual_role).strip().lower()
        role_meta = resolve_special_role(
            author_id,
            merged["username"],
            manual_role=merged.get("manual_role"),
            dynamic_roster=self.get_dynamic_role_roster(),
        )
        merged.pop("interaction_profile", None)
        merged.pop("profile_mode", None)
        apply_sovereign_bonuses(merged, role_meta)
        rarity_detail = merged["rarity_detail"]

        merged["updated_at"] = now
        created_at = (existing or {}).get("created_at") or now
        merged["created_at"] = created_at

        # Don't duplicate giant avatar string inside card_json (stored in dedicated column)
        json_copy = dict(merged)
        json_copy.pop("avatar_data_url", None)

        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO profiles (
                    author_id, dex_no, username, title_epithet, tier, market_domain,
                    primary_type, secondary_type, analysis_depth,
                    total_votes, total_hulus, power_score, essence_count,
                    avatar_data_url, user_note, is_starred,
                    is_captured, captured_at, pokeball_type,
                    card_json, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(author_id) DO UPDATE SET
                    dex_no=excluded.dex_no,
                    username=excluded.username,
                    title_epithet=excluded.title_epithet,
                    tier=excluded.tier,
                    market_domain=excluded.market_domain,
                    primary_type=excluded.primary_type,
                    secondary_type=excluded.secondary_type,
                    analysis_depth=excluded.analysis_depth,
                    total_votes=excluded.total_votes,
                    total_hulus=excluded.total_hulus,
                    power_score=excluded.power_score,
                    essence_count=excluded.essence_count,
                    avatar_data_url=excluded.avatar_data_url,
                    user_note=excluded.user_note,
                    is_starred=excluded.is_starred,
                    is_captured=excluded.is_captured,
                    captured_at=excluded.captured_at,
                    pokeball_type=excluded.pokeball_type,
                    card_json=excluded.card_json,
                    updated_at=excluded.updated_at
                """,
                (
                    author_id,
                    merged["dex_no"],
                    merged["username"],
                    str(merged.get("title_epithet") or "实战派研究员"),
                    merged["tier"],
                    merged["market_domain"],
                    merged["primary_type"],
                    merged["secondary_type"],
                    str(merged.get("analysis_depth") or "auto_fast"),
                    total_votes,
                    total_hulus,
                    rarity_detail["power_score"],
                    essence_count,
                    avatar_url,
                    user_note,
                    1 if is_starred else 0,
                    1 if is_captured else 0,
                    captured_at,
                    pokeball_type,
                    json.dumps(json_copy, ensure_ascii=False),
                    created_at,
                    now,
                ),
            )
        return merged

    def get_profile(self, author_id: str, *, include_avatar: bool = True) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM profiles WHERE author_id = ?", (str(author_id).strip(),)).fetchone()
        if not row:
            return None
        return self._hydrate_row(row, include_avatar=include_avatar)

    def _hydrate_row(self, row: sqlite3.Row, *, include_avatar: bool = True) -> dict[str, Any]:
        data = json.loads(row["card_json"])
        st = data.get("sample_stats") or {}
        v = int(st.get("total_votes") or row["total_votes"] or 0)
        vis_h = int(st.get("total_hulus") or 0)
        cal_obj = data.get("manual_hulu_override")
        is_cal = isinstance(cal_obj, dict) and bool(cal_obj.get("active", True))
        h = (
            max(0, int(cal_obj.get("gold") or 0) * 100 + int(cal_obj.get("silver") or 0))
            if is_cal
            else (vis_h or int(row["total_hulus"] or 0))
        )
        mv = int(st.get("max_single_votes") or 0)
        rar = (
            compute_rarity(v, h, mv, visible_thread_hulus=vis_h, is_calibrated=is_cal)
            if (v > 0 or h > 0)
            else (data.get("rarity_detail") or compute_rarity(0, 0, 0))
        )
        data["tier"] = rar["code"]
        data["tier_meta"] = RARITY_TIERS.get(rar["code"], RARITY_TIERS["R"])
        data["rarity_detail"] = rar
        dom = normalize_market_domain(
            (row["market_domain"] if "market_domain" in row.keys() else None) or data.get("market_domain")
        )
        data["market_domain"] = dom
        data["market_domain_meta"] = MARKET_DOMAINS[dom]
        if not data.get("domain_tags"):
            data["domain_tags"] = [dom]
        data["primary_type_meta"] = ELEMENT_TYPES.get(row["primary_type"], ELEMENT_TYPES["多因子系"])
        data["secondary_type_meta"] = ELEMENT_TYPES.get(row["secondary_type"]) if row["secondary_type"] else None
        data["user_note"] = row["user_note"]
        data["is_starred"] = bool(row["is_starred"])
        is_cap = bool(row["is_captured"]) if "is_captured" in row.keys() else False
        ball = (row["pokeball_type"] or "") if "pokeball_type" in row.keys() else ""
        if is_cap and ball not in POKEBALL_TYPES:
            ball = default_pokeball_for_tier(rar["code"])
        data["is_captured"] = is_cap
        data["captured_at"] = (row["captured_at"] or "") if "captured_at" in row.keys() else ""
        data["pokeball_type"] = ball if is_cap else ""
        data["pokeball_meta"] = POKEBALL_TYPES.get(ball) if is_cap else None
        raw_av = row["avatar_data_url"] or ""
        data["has_avatar"] = bool(raw_av)
        data["avatar_data_url"] = raw_av if include_avatar else ""
        data.pop("interaction_profile", None)
        data.pop("profile_mode", None)
        role_meta = resolve_special_role(
            str(data.get("author_id") or row["author_id"]),
            str(data.get("username") or row["username"]),
            manual_role=data.get("manual_role"),
            dynamic_roster=self.get_dynamic_role_roster(),
        )
        apply_sovereign_bonuses(data, role_meta)
        # Auto-upgrade legacy v1 auto_fast cards (like 0-seed N-tier trainers) on read without touching ai_deep!
        if str(data.get("analysis_depth") or "auto_fast") != "ai_deep" and str(data.get("author_id") or "") != "5091":
            sg_cur = data.get("social_guide") if isinstance(data.get("social_guide"), dict) else {}
            if sg_cur.get("_template_ver") != AUTO_GUIDE_TEMPLATE_VER:
                moves_list = list(data.get("signature_moves") or [])
                for mv in moves_list:
                    if isinstance(mv, dict) and not mv.get("is_sovereign_move") and str(mv.get("power_label") or "").strip() == "0 籽":
                        mv["power_label"] = "实验记录"
                hw_skip = int(st.get("homework_skipped") or 0)
                ess_cnt = int(st.get("essence_count") or row["essence_count"] or 0)
                arch = resolve_auto_persona_archetype(
                    tier=str(data.get("tier") or "N"),
                    total_votes=v,
                    total_hulus=h,
                    essence_count=ess_cnt,
                    has_sovereign_role=bool(role_meta),
                )
                spot = sg_cur.get("sovereign_spotlight")
                upgraded_sg = build_auto_social_guide(
                    username=str(data.get("username") or row["username"]),
                    primary_type=str(data.get("primary_type") or row["primary_type"]),
                    secondary_type=str(data.get("secondary_type") or ""),
                    market_domain=dom,
                    domain_tags=list(data.get("domain_tags") or [dom]),
                    habitat_boards=list(data.get("habitat_boards") or []),
                    chrono_label=str(data.get("chrono_label") or "活跃"),
                    active_span=str(data.get("active_span") or "论坛足迹"),
                    total_votes=v,
                    total_hulus=h,
                    sample_threads_label=str(st.get("sample_threads_label") or st.get("sample_threads") or 1),
                    essence_count=ess_cnt,
                    signature_moves=moves_list,
                    tier=str(data.get("tier") or "N"),
                    homework_skipped=hw_skip,
                    has_sovereign_role=bool(role_meta),
                )
                if spot:
                    upgraded_sg["sovereign_spotlight"] = spot
                data["social_guide"] = upgraded_sg
                data["signature_moves"] = moves_list
                uid_str = str(data.get("author_id") or row["author_id"])
                uname_str = str(data.get("username") or row["username"])
                p_elem = str(data.get("primary_type") or row["primary_type"])
                chrono_str = str(data.get("chrono_label") or "")
                real_m = [m for m in moves_list if isinstance(m, dict) and not m.get("is_sovereign_move")]
                focus_topics = extract_focus_topics(real_m)
                cur_ep = str(data.get("title_epithet") or "").strip()
                if not cur_ep or cur_ep in LEGACY_AUTO_EPITHETS:
                    data["title_epithet"] = build_auto_epithet(
                        p_elem,
                        arch,
                        market_domain=dom,
                        focus_topics=focus_topics,
                        chrono_label=chrono_str,
                        author_id=uid_str,
                        username=uname_str,
                    )
                cur_ab = str(data.get("ability_name") or "").strip()
                if not cur_ab or cur_ab.endswith(("专精", "探索")):
                    data["ability_name"] = build_auto_ability_name(p_elem, arch, author_id=uid_str, username=uname_str)
                cur_qk = str(data.get("quirk_name") or "").strip()
                if not cur_qk or cur_qk == "出没节律":
                    data["quirk_name"] = build_auto_quirk_name(chrono_str, author_id=uid_str, username=uname_str)
                if arch == "peer":
                    top_t = str((real_m[0].get("thread_title") or real_m[0].get("move_name")) if real_m else "实战实验")
                    if "实战派，代表作" in str(data.get("one_liner") or ""):
                        data["one_liner"] = build_auto_one_liner(
                            habitat_boards=list(data.get("habitat_boards") or []),
                            market_domain=dom,
                            primary_type=p_elem,
                            top_title=top_t,
                            archetype="peer",
                            homework_skipped=hw_skip,
                        )
        if data.get("social_guide"):
            data["social_guide"] = normalize_social_guide(
                data.get("social_guide"),
                list(data.get("signature_moves") or []),
            )
        return data

    def get_dynamic_role_roster(self) -> dict[str, dict[str, str]]:
        try:
            with self._connect() as conn:
                row = conn.execute("SELECT v FROM kv_meta WHERE k = 'role_roster_82846'").fetchone()
            if row and row["v"]:
                parsed = json.loads(row["v"])
                if isinstance(parsed, dict):
                    return parsed
        except Exception:
            pass
        return {}

    def save_dynamic_role_roster(self, roster: dict[str, dict[str, str]]) -> None:
        now = _utc_now()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO kv_meta (k, v, updated_at) VALUES ('role_roster_82846', ?, ?)
                ON CONFLICT(k) DO UPDATE SET v=excluded.v, updated_at=excluded.updated_at
                """,
                (json.dumps(roster, ensure_ascii=False), now),
            )

    def set_manual_role(self, author_id: str, role: str) -> dict[str, Any] | None:
        existing = self.get_profile(author_id, include_avatar=True)
        if not existing:
            return None
        raw = (role or "").strip().lower()
        if raw in ("auto", ""):
            existing["manual_role"] = ""
        elif raw == "none":
            existing["manual_role"] = "none"
        else:
            norm = normalize_special_role(raw)
            existing["manual_role"] = norm if norm else ""
        return self.upsert_profile(existing)

    def set_manual_hulu_calibration(
        self,
        author_id: str,
        *,
        gold: int = 0,
        silver: int = 0,
        clear: bool = False,
    ) -> dict[str, Any] | None:
        existing = self.get_profile(author_id, include_avatar=True)
        if not existing:
            return None
        if clear:
            existing["manual_hulu_override"] = None
        else:
            g = max(0, min(999, int(gold or 0)))
            s = max(0, min(99999, int(silver or 0)))
            existing["manual_hulu_override"] = {
                "active": True,
                "gold": g,
                "silver": s,
                "total_silver": g * 100 + s,
                "updated_at": _utc_now(),
            }
        return self.upsert_profile(existing)

    def list_profiles(
        self,
        *,
        element: str | None = None,
        market_domain: str | None = None,
        tier: str | None = None,
        query: str | None = None,
        captured_only: bool = False,
        sort_by: str = "power_desc",
        limit: int = 100,
        include_avatar: bool = True,
    ) -> list[dict[str, Any]]:
        clauses = ["1=1"]
        params: list[Any] = []
        if captured_only:
            clauses.append("is_captured = 1")
        if market_domain and market_domain != "all":
            clauses.append("market_domain = ?")
            params.append(market_domain)
        if element and element != "all":
            clauses.append("(primary_type = ? OR secondary_type = ?)")
            params.extend([element, element])
        if tier and tier != "all":
            clauses.append("tier = ?")
            params.append(tier.upper())
        if query and query.strip():
            q = f"%{query.strip()}%"
            clauses.append("(username LIKE ? OR title_epithet LIKE ? OR dex_no LIKE ? OR card_json LIKE ?)")
            params.extend([q, q, q, q])

        order_sql = {
            "power_desc": "is_starred DESC, power_score DESC, total_votes DESC",
            "votes_desc": "is_starred DESC, total_votes DESC, total_hulus DESC",
            "hulus_desc": "is_starred DESC, total_hulus DESC, total_votes DESC",
            "recent": "updated_at DESC",
            "dex_asc": "CAST(author_id AS INTEGER) ASC",
        }.get(sort_by, "is_starred DESC, power_score DESC, total_votes DESC")

        sql = f"SELECT * FROM profiles WHERE {' AND '.join(clauses)} ORDER BY {order_sql} LIMIT ?"
        params.append(int(limit))
        with self._connect() as conn:
            rows = conn.execute(sql, params).fetchall()
        return [self._hydrate_row(r, include_avatar=include_avatar) for r in rows]

    def update_avatar(self, author_id: str, avatar_data_url: str) -> dict[str, Any] | None:
        clean = (avatar_data_url or "").strip()
        if clean and not clean.startswith("data:image/"):
            raise ValueError("头像必须是 data:image/... 格式的图片数据")
        if len(clean) > MAX_AVATAR_DATA_CHARS:
            raise ValueError("头像体积过大，请压缩后再上传")
        with self._connect() as conn:
            cur = conn.execute(
                "UPDATE profiles SET avatar_data_url = ?, updated_at = ? WHERE author_id = ?",
                (clean, _utc_now(), str(author_id).strip()),
            )
            if cur.rowcount == 0:
                return None
        return self.get_profile(author_id, include_avatar=True)

    def set_captured(
        self,
        author_id: str,
        *,
        captured: bool,
        pokeball_type: str | None = None,
    ) -> dict[str, Any] | None:
        aid = str(author_id).strip()
        existing = self.get_profile(aid, include_avatar=False)
        if not existing:
            return None
        now = _utc_now()
        if captured:
            ball = (pokeball_type or "").strip().lower()
            if ball not in POKEBALL_TYPES:
                ball = default_pokeball_for_tier(existing.get("tier"))
            cap_at = existing.get("captured_at") or now
        else:
            ball = ""
            cap_at = ""
        with self._connect() as conn:
            conn.execute(
                "UPDATE profiles SET is_captured = ?, captured_at = ?, pokeball_type = ?, updated_at = ? WHERE author_id = ?",
                (1 if captured else 0, cap_at, ball, now, aid),
            )
        return self.get_profile(aid, include_avatar=True)

    def update_user_note_or_star(
        self,
        author_id: str,
        *,
        user_note: str | None = None,
        is_starred: bool | None = None,
    ) -> dict[str, Any] | None:
        existing = self.get_profile(author_id)
        if not existing:
            return None
        if user_note is not None:
            existing["user_note"] = str(user_note)
        if is_starred is not None:
            existing["is_starred"] = bool(is_starred)
        return self.upsert_profile(existing)

    def delete_profile(self, author_id: str) -> bool:
        with self._connect() as conn:
            cur = conn.execute("DELETE FROM profiles WHERE author_id = ?", (str(author_id).strip(),))
            return cur.rowcount > 0

    def upsert_encounters(self, items: list[dict[str, Any]], topic_label: str = "") -> int:
        now = _utc_now()
        saved = 0
        with self._connect() as conn:
            for it in items:
                aid = str(it.get("author_id") or "").strip()
                if not aid:
                    continue
                votes = int(it.get("sample_votes") or 0)
                conn.execute(
                    """
                    INSERT INTO encounters (
                        author_id, username, sample_thread_id, sample_title,
                        sample_votes, sample_hulus, is_essence, category_name,
                        inferred_type, spotted_topic, spotted_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(author_id) DO UPDATE SET
                        username=excluded.username,
                        sample_thread_id=CASE WHEN excluded.sample_votes >= encounters.sample_votes THEN excluded.sample_thread_id ELSE encounters.sample_thread_id END,
                        sample_title=CASE WHEN excluded.sample_votes >= encounters.sample_votes THEN excluded.sample_title ELSE encounters.sample_title END,
                        sample_votes=MAX(encounters.sample_votes, excluded.sample_votes),
                        sample_hulus=MAX(encounters.sample_hulus, excluded.sample_hulus),
                        is_essence=MAX(encounters.is_essence, excluded.is_essence),
                        category_name=excluded.category_name,
                        inferred_type=excluded.inferred_type,
                        spotted_topic=excluded.spotted_topic,
                        spotted_at=excluded.spotted_at
                    """,
                    (
                        aid,
                        str(it.get("username") or f"坛友#{aid}"),
                        str(it.get("sample_thread_id") or ""),
                        str(it.get("sample_title") or f"论坛主题帖 #{it.get('sample_thread_id') or ''}"),
                        votes,
                        int(it.get("sample_hulus") or 0),
                        1 if it.get("is_essence") else 0,
                        str(it.get("category_name") or ""),
                        normalize_element(it.get("inferred_type")),
                        topic_label,
                        now,
                    ),
                )
                saved += 1
        return saved

    def list_encounters(self, limit: int = 40) -> list[dict[str, Any]]:
        with self._connect() as conn:
            unlocked_ids = {r[0] for r in conn.execute("SELECT author_id FROM profiles").fetchall()}
            rows = conn.execute(
                "SELECT * FROM encounters ORDER BY (sample_votes + sample_hulus * 25) DESC, spotted_at DESC LIMIT ?",
                (int(limit),),
            ).fetchall()
        out: list[dict[str, Any]] = []
        for r in rows:
            d = dict(r)
            d["dex_no"] = format_dex_no(d["author_id"])
            d["is_essence"] = bool(d["is_essence"])
            d["unlocked"] = d["author_id"] in unlocked_ids
            d["type_meta"] = ELEMENT_TYPES.get(d["inferred_type"], ELEMENT_TYPES["多因子系"])
            d["preview_rarity"] = compute_rarity(d["sample_votes"], d["sample_hulus"], d["sample_votes"])["code"]
            out.append(d)
        return out

    def get_counts(self) -> dict[str, Any]:
        with self._connect() as conn:
            total_unlocked = conn.execute("SELECT COUNT(*) FROM profiles").fetchone()[0]
            captured_count = conn.execute("SELECT COUNT(*) FROM profiles WHERE is_captured = 1").fetchone()[0]
            deep_count = conn.execute("SELECT COUNT(*) FROM profiles WHERE analysis_depth = 'ai_deep'").fetchone()[0]
            enc_count = conn.execute("SELECT COUNT(*) FROM encounters").fetchone()[0]
            type_rows = conn.execute("SELECT primary_type, COUNT(*) as c FROM profiles GROUP BY primary_type").fetchall()
            tier_rows = conn.execute("SELECT tier, COUNT(*) as c FROM profiles GROUP BY tier").fetchall()
        return {
            "unlockedCount": total_unlocked,
            "capturedCount": captured_count,
            "deepCount": deep_count,
            "encounterCount": enc_count,
            "typeCounts": {r["primary_type"]: r["c"] for r in type_rows},
            "tierCounts": {r["tier"]: r["c"] for r in tier_rows},
        }
