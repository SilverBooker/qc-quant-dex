"""Service guardrail tests and SEP-1865 / ZCode / Antigravity MCP Server contract tests."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

import pytest

from qc_quant_dex.config import APP_URI, get_static_html_path
from qc_quant_dex.qc_bridge import QcBridge, QcResult
from qc_quant_dex.server import create_server
from qc_quant_dex.service import QuantDexService
from qc_quant_dex.storage import QuantDexStorage


class FakeQcBridge(QcBridge):
    def __init__(self) -> None:
        super().__init__(qc_bin="qc-fake")
        self.calls: list[tuple[str, Any]] = []

    def list_threads(self, *, order: str = "votes", limit: int = 20, category_id: int | None = None) -> QcResult:
        self.calls.append(("list_threads", order, limit))
        return QcResult(
            ok=True,
            data=[
                {
                    "id": "36483",
                    "title": "【保温杯多空错配】不改变因子和参数，就可以让策略收益翻倍？",
                    "author": {"id": 46389, "username": "Tao"},
                    "category": {"id": 1, "name": "策略分享会"},
                    "created_at": "2024-01-26T15:41:43+08:00",
                    "vote_count": 1914,
                    "hulu_count": 45,
                    "is_essence": True,
                }
            ],
            meta={"list": {"has_more": True}},
        )

    def search_threads(
        self,
        query: str,
        *,
        order: str = "votes",
        limit: int = 25,
        author_id: int | str | None = None,
        essence: bool = False,
        only: str | None = None,
    ) -> QcResult:
        self.calls.append(("search_threads", query, author_id, order))
        return QcResult(
            ok=True,
            data=[
                {
                    "id": "36483",
                    "title": "【保温杯多空错配】不改变因子和参数，就可以让策略收益翻倍？",
                    "author": {"id": 46389, "username": "Tao"},
                    "category": {"id": 1, "name": "策略分享会"},
                    "created_at": "2024-01-26T15:41:43+08:00",
                    "vote_count": 1914,
                    "hulu_count": 45,
                    "is_essence": True,
                    "snippet": "多空周期错配思路详解。",
                },
                {
                    "id": "99999",
                    "title": "专享未授权策略帖",
                    "author": {"id": 46389, "username": "Tao"},
                    "category": {"id": 99, "name": "专享船队"},
                    "created_at": "2025-05-01T10:00:00+08:00",
                    "vote_count": 500,
                    "hulu_count": 10,
                    "is_essence": True,
                },
            ],
            meta={"search": {"has_more": False}},
        )

    def thread(self, thread_id: str) -> QcResult:
        self.calls.append(("thread", thread_id))
        if str(thread_id) == "99999":
            return QcResult(
                ok=True,
                data={
                    "id": "99999",
                    "title": "专享未授权策略帖",
                    "author": {"id": 46389, "username": "Tao"},
                    "can_view_content": False,
                    "content_denied_reason": "无船队访问权限",
                    "content_markdown": "SECRET_SHOULD_NEVER_LEAK",
                },
                meta={},
            )
        return QcResult(
            ok=True,
            data={
                "id": "36483",
                "title": "【保温杯多空错配】不改变因子和参数，就可以让策略收益翻倍？",
                "author": {"id": 46389, "username": "Tao"},
                "category": {"id": 1, "name": "策略分享会"},
                "created_at": "2024-01-26T15:41:43+08:00",
                "vote_count": 1914,
                "hulu_count": 45,
                "is_essence": True,
                "can_view_content": True,
                "content_markdown": "通过将多头和空头解耦为不同调仓周期，显著改善空头磨损。",
            },
            meta={},
        )

    def posts(self, thread_id: str, *, order: str = "oldest", limit: int = 15) -> QcResult:
        return QcResult(
            ok=True,
            data=[
                {"id": "1", "author": {"username": "路人A"}, "content_markdown": "666", "created_at": "2024-01-26"},
                {
                    "id": "2",
                    "author": {"username": "热心同学B"},
                    "content_markdown": "受老板启发，我写了一个不改底层代码的错期装饰器钩子验证了一下效果很稳！",
                    "created_at": "2024-03-02",
                },
            ],
            meta={},
        )

    def vote_status(self, thread_id: str) -> QcResult:
        return QcResult(ok=True, data={"voted": False}, meta={})

    def vote(self, thread_id: str, amount: int, *, confirmed: bool = False) -> QcResult:
        if not confirmed:
            return super().vote(thread_id, amount, confirmed=False)
        return QcResult(ok=True, data={"thread_id": thread_id, "amount": amount}, meta={})


def test_dossier_skips_protected_threads_and_vote_requires_confirmation(tmp_path: Path) -> None:
    bridge = FakeQcBridge()
    store = QuantDexStorage(tmp_path / "svc.db")
    svc = QuantDexService(bridge=bridge, storage=store)

    disc = svc.discover_authors(topic="")
    assert disc["ok"] is True
    assert disc["spotted_count"] == 1
    assert disc["spotted"][0]["username"] == "Tao"

    dossier = svc.collect_author_dossier("Tao", max_threads=2)
    assert dossier["ok"] is True
    assert dossier["author_id"] == "46389"
    samples = dossier["deep_thread_samples"]
    denied = [s for s in samples if s["thread_id"] == "99999"][0]
    assert denied["readable"] is False
    assert "SECRET_SHOULD_NEVER_LEAK" not in json.dumps(dossier, ensure_ascii=False)

    readable = [s for s in samples if s["thread_id"] == "36483"][0]
    assert readable["readable"] is True
    assert len(readable["peer_replies"]) == 1  # "666" water reply was filtered out!
    assert "错期装饰器" in readable["peer_replies"][0]["excerpt"]

    # Booster pack opening works end-to-end (55 hulus*10 + 2414*0.2 = 1033 -> SSR)
    pack_res = svc.open_booster_pack(pack_type="hot")
    assert pack_res["ok"] is True
    assert pack_res["card"]["author_id"] == "46389"
    assert pack_res["card"]["tier"] == "SSR"

    # Two-step vote confirmation guardrail
    preview = svc.confirm_vote_thread(thread_id="36483", amount=3, confirmed=False)
    assert preview["status"] == "confirmation_required"
    done = svc.confirm_vote_thread(thread_id="36483", amount=3, confirmed=True)
    assert done["status"] == "voted"

    # Capture (关注) & Release (取消关注) mechanics + Follow updates feed
    cap = svc.capture_author(author_id="46389")
    assert cap["ok"] is True
    assert cap["action"] == "captured"
    assert cap["pokeball_type"] == "ultra"  # SSR -> Ultra Ball
    assert cap["card"]["is_captured"] is True

    # Card Maintenance (保养更新) preserves capture & returns diff summary
    maint = svc.maintain_card("46389")
    assert maint["ok"] is True
    assert maint["card"]["is_captured"] is True
    assert "保养完成" in maint["maintenance_diff"]["summary"]

    feed = svc.check_captured_updates(limit_authors=6)
    assert feed["ok"] is True
    assert feed["captured_checked"] >= 1
    assert any(it["thread_id"] == "36483" for it in feed["items"])

    rel = svc.release_author(author_id="46389")
    assert rel["ok"] is True
    assert rel["action"] == "released"
    assert rel["card"]["is_captured"] is False
    # Releasing keeps the Pokédex card discovered in storage!
    assert store.get_profile("46389") is not None

    # Wild Grass Encounter + Catch + Friendship Synergy Ranking
    wild = svc.wild_grass_encounter(zone="all")
    assert wild["ok"] is True
    assert wild["wild"]["author_id"] == "46389"
    caught = svc.catch_wild_encounter(author_id="46389", capture=True)
    assert caught["ok"] is True
    assert caught["action"] == "caught"
    assert caught["card"]["is_captured"] is True

    syn = svc.rank_synergies("5091")
    assert syn["ok"] is True
    assert len(syn["partners"]) >= 1
    assert syn["synergy"]["synergy_score"] >= 80
    assert syn["synergy"]["sovereign_bonus"] >= 8

    # SSRF protection on user-pasted image URL helper
    bad_http = svc.set_profile_avatar_from_url(author_id="46389", image_url="http://example.com/a.png")
    assert bad_http["ok"] is False
    bad_local = svc.set_profile_avatar_from_url(author_id="46389", image_url="https://127.0.0.1/secret.png")
    assert bad_local["ok"] is False


@pytest.mark.anyio
async def test_mcp_server_single_pane_entrypoint_csp_and_zcode_64kb_cap(tmp_path: Path) -> None:
    bridge = FakeQcBridge()
    store = QuantDexStorage(tmp_path / "mcp.db")
    mcp, _, _ = create_server(bridge=bridge, storage=store)

    tools = await mcp.list_tools()
    pane_tools = [
        t.name
        for t in tools
        if ((t.meta or {}).get("com.google.antigravity/ui") or {}).get("entrypoints")
    ]
    # Must be strictly 1 entrypoint tool so Antigravity sidebar never shows duplicates!
    assert pane_tools == ["open_quant_dex"]

    ui_tools = [t.name for t in tools if ((t.meta or {}).get("ui") or {}).get("resourceUri") == APP_URI]
    assert "open_quant_dex" in ui_tools
    assert "upsert_god_profile" in ui_tools

    # Verify static/app.html is self-contained with 0 external HTTP scripts/links
    html_path = get_static_html_path()
    assert html_path.is_file()
    html_text = html_path.read_text(encoding="utf-8")
    assert not re.findall(r'<(?:script|link)\b[^>]*(?:src|href)=["\']https?://', html_text, re.I)

    # Verify initial structuredContent snapshot stays well under ZCode 64 KB (65,536 B) cap
    res = await mcp.call_tool("open_quant_dex", {})
    dumped = res.model_dump(by_alias=True) if hasattr(res, "model_dump") else {"structuredContent": res[1]}
    sc = dumped["structuredContent"]
    sc_bytes = len(json.dumps(sc, ensure_ascii=False).encode("utf-8"))
    assert sc_bytes < 65536


@pytest.mark.anyio
async def test_export_poster_png_and_bridge_registration(tmp_path: Path) -> None:
    import base64
    import struct
    import zlib

    bridge = FakeQcBridge()
    store = QuantDexStorage(tmp_path / "poster.db")
    mcp, svc, web = create_server(bridge=bridge, storage=store)

    # Registered in BOTH MCP tools and local web bridge
    tool_names = {t.name for t in await mcp.list_tools()}
    assert "app_export_poster_png" in tool_names
    assert "app_export_poster_png" in web._tool_handlers
    assert "app_copy_text" in tool_names
    assert "app_copy_text" in web._tool_handlers
    assert svc.copy_text(text="")["ok"] is False

    # Build a valid minimal 1x1 PNG
    def _chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    png_bytes = (
        b"\x89PNG\r\n\x1a\n"
        + _chunk(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0))
        + _chunk(b"IDAT", zlib.compress(b"\x00\xff\x00\x00"))
        + _chunk(b"IEND", b"")
    )
    data_url = "data:image/png;base64," + base64.b64encode(png_bytes).decode("ascii")

    saved = svc.export_poster_png(
        png_base64=data_url,
        filename="../彩虹小图鉴_邢不行_UR.png",
        copy_to_clipboard=False,
        save_to_disk=True,
        output_dir=str(tmp_path / "out"),
    )
    assert saved["ok"] is True
    assert saved["size_bytes"] == len(png_bytes)
    out_file = Path(saved["saved_path"])
    assert out_file.is_file()
    assert out_file.parent == (tmp_path / "out").resolve()
    assert out_file.read_bytes() == png_bytes

    bad = svc.export_poster_png(
        png_base64="data:image/png;base64,bm90LWEtcG5n",
        filename="bad.png",
        copy_to_clipboard=False,
        save_to_disk=True,
        output_dir=str(tmp_path / "out"),
    )
    assert bad["ok"] is False

    # Manual forum-profile Hulu calibration persists across maintain & resets cleanly
    assert "app_calibrate_hulus" in tool_names
    assert "app_calibrate_hulus" in web._tool_handlers
    cal = svc.calibrate_card_hulus(author_id="5091", gold=22, silver=49, clear=False)
    assert cal["ok"] is True
    c_rar = cal["card"]["rarity_detail"]
    assert c_rar["is_calibrated"] is True
    assert c_rar["gold_hulus"] == 22
    assert c_rar["silver_hulus"] == 49
    assert c_rar["hulus"] == 2249
    assert c_rar["hulu_source_label"] == "主页核验"
    # Preserved on reload from SQLite
    reloaded = store.get_profile("5091")
    assert reloaded is not None and reloaded["rarity_detail"]["is_calibrated"] is True
    assert reloaded["rarity_detail"]["hulus"] == 2249
    # Clearing restores visible-thread sum
    reset = svc.calibrate_card_hulus(author_id="5091", clear=True)
    assert reset["ok"] is True
    assert reset["card"]["rarity_detail"]["is_calibrated"] is False
    assert reset["card"]["rarity_detail"]["hulu_source_label"] == "可见帖统计"
