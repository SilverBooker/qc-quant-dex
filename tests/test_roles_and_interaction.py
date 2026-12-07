"""Unit tests for Sovereign Forum Roles (Founder / BigBro / Official / Moderator)
and their 4-Dimension Boosts (Rarity, EX Ultimate Move, Social Guide Spotlight, Synergy)."""

from __future__ import annotations

from pathlib import Path

from qc_quant_dex.profiler import build_auto_profile, compute_synergy
from qc_quant_dex.qc_bridge import QcBridge, QcResult
from qc_quant_dex.roles import (
    apply_sovereign_bonuses,
    parse_role_roster_from_thread_82846,
    resolve_special_role,
)
from qc_quant_dex.service import QuantDexService
from qc_quant_dex.storage import QuantDexStorage


def test_sovereign_roles_four_dimension_bonuses() -> None:
    # 1. Founder (邢不行): even with 0/7 hulus, directly elevated to UR + HP 380 + EX move + Guide spotlight!
    founder_card = build_auto_profile(
        author_id="5091",
        username="邢不行",
        threads=[
            {
                "id": "69424",
                "title": "邢不行逐年读巴菲特-1961年",
                "vote_count": 320,
                "hulu_count": 0,
                "is_essence": True,
                "created_at": "2025-10-06T21:17:27+08:00",
            }
        ],
    )
    f_role = resolve_special_role("5091", "邢不行")
    assert f_role is not None and f_role["code"] == "founder"
    apply_sovereign_bonuses(founder_card, f_role)
    assert founder_card["tier"] == "UR"
    assert founder_card["rarity_detail"]["hp"] == 380
    assert founder_card["rarity_detail"]["power_score"] >= 5000
    assert founder_card["signature_moves"][0]["is_sovereign_move"] is True
    assert "创世领航" in founder_card["signature_moves"][0]["move_name"]
    assert founder_card["social_guide"]["sovereign_spotlight"]["badge"].startswith("👑")

    # Idempotency check: re-applying does NOT stack radar or duplicate EX move
    radar_once = dict(founder_card["radar"])
    moves_once = len(founder_card["signature_moves"])
    apply_sovereign_bonuses(founder_card, f_role)
    assert founder_card["radar"] == radar_once
    assert len(founder_card["signature_moves"]) == moves_once

    # 2. BigBro (皮蛋瘦肉粥): elevated to UR + HP >= 320 + Ten-Gold EX Move
    bb_card = build_auto_profile(
        author_id="25391",
        username="皮蛋瘦肉粥",
        threads=[
            {
                "id": "77039",
                "title": "用AI把A股前600家公司的基本面全筛了一遍",
                "vote_count": 400,
                "hulu_count": 30,
                "is_essence": True,
                "created_at": "2025-11-01T20:00:00+08:00",
            }
        ],
    )
    bb_role = resolve_special_role("25391", "皮蛋瘦肉粥")
    assert bb_role is not None and bb_role["code"] == "bigbro"
    apply_sovereign_bonuses(bb_card, bb_role)
    assert bb_card["tier"] == "UR"
    assert bb_card["rarity_detail"]["hp"] >= 320
    assert "十金葫芦" in bb_card["signature_moves"][0]["move_name"]

    # 3. Official Staff (助教-索普): elevated to >= SSR
    off_card = build_auto_profile(
        author_id="5132",
        username="助教-索普",
        threads=[
            {
                "id": "95933",
                "title": "MCP每日精华帖推送应用",
                "vote_count": 18,
                "hulu_count": 0,
                "is_essence": False,
                "created_at": "2026-12-03T12:00:00+08:00",
            }
        ],
    )
    off_role = resolve_special_role("5132", "助教-索普")
    assert off_role is not None and off_role["code"] == "official"
    apply_sovereign_bonuses(off_card, off_role)
    assert off_card["tier"] == "SSR"
    assert off_card["rarity_detail"]["hp"] >= 260

    # 4. Synergy bonus with Founder & BigBro
    syn = compute_synergy(bb_card, founder_card)
    assert syn["sovereign_bonus"] >= 8
    assert "创世领航" in syn["bond_title"]
    assert syn["synergy_score"] >= 90


def test_dynamic_82846_parser_and_storage_sync(tmp_path: Path) -> None:
    sample_md = """
## 版主有谁
Bigbro： [@新十金大佬](https://bbs.quantclass.cn/user/777777)
2027年1月新增2位版主： [@新晋护法](https://bbs.quantclass.cn/user/666666)
## 谁能成为版主
"""
    parsed = parse_role_roster_from_thread_82846(sample_md)
    assert "777777" in parsed["bigbro"]
    assert parsed["moderator"]["666666"] == "2027.01 届版主"

    class _StubBridge(QcBridge):
        def thread(self, thread_id: str) -> QcResult:
            return QcResult(ok=True, data={"id": "82846", "content_markdown": sample_md}, meta={})

    storage = QuantDexStorage(db_path=tmp_path / "dex.db", auto_seed_presets=True)
    svc = QuantDexService(storage=storage, bridge=_StubBridge())
    res = svc.sync_forum_roles()
    assert res["ok"] is True
    assert res["bigbro_count"] == 1
    assert res["moderator_count"] == 1
