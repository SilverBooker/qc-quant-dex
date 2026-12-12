"""MCPServer entry point for qc-quant-dex (彩虹宝可梦大神图鉴 · SEP-1865 MCP App + Web Fallback)."""

from __future__ import annotations

import sys
from typing import Any, Literal

from mcp import types as mcp_types
from pydantic import BaseModel, ConfigDict, Field

try:
    from mcp.server.mcpserver import MCPServer as _BaseMCPServer
except ImportError:  # pragma: no cover
    from mcp.server.fastmcp import FastMCP as _BaseMCPServer  # type: ignore[no-redef]

from .config import APP_MIME_TYPE, APP_NAME, APP_SLOGAN, APP_TITLE, APP_URI, get_static_html_path
from .exporter import render_forum_share_markdown
from .qc_bridge import QcBridge
from .service import QuantDexService
from .storage import QuantDexStorage
from .web_fallback import LocalWebFallback

SERVER_INSTRUCTIONS = """
量化小论坛「彩虹小图鉴」（qc-quant-dex）官方合规 MCP App —— 去成为量化社交大师吧！捕获论坛里的每一位量化宝贝。
核心流程与规范：
1. 打开图鉴机：调 `open_quant_dex` 打开像素风实体图鉴机、3D 闪卡、草丛偶遇与大神社交攻略界面（若宿主不支持内嵌面板，调 `open_web_workbench` 在浏览器打开同款页面）。
2. 草丛偶遇 / 开卡包：调 `discover_forum_authors(topic=...)` 或 `quick_unlock_author(author_query=...)` 从单页高籽热帖或定向搜索收录量化宝贝，绝不遍历全站 ID 或推算全站规模。
3. 深度鉴定与社交攻略：
   - 先调 `collect_author_dossier(author_query=..., max_threads=3)` 拉取可见主题帖、24h 发帖生物钟与代表作正文和去水评论区（遇到 `readable=False` 无权正文严格跳过，绝不推测拼凑）；
   - 依据真实作品提炼封神称号、修炼流派（A股 / B圈 / 科学家 / 多修）、双属性系别、三段进化路线、四大成名招式、专属特性、真实金句，以及面向论坛社交的 300~500 字长文「大神攻略」（social_guide），调 `upsert_god_profile` 写入本地并刷新图鉴机；
   - 稀有度（UR / SSR / SR / R / N）由服务端按历史累计获得葫芦（1 金葫芦 = 100 银葫芦，非当前余额）与累计投籽数自动核算。
4. 捕获与放生：调 `capture_or_release_author(author_id=..., action="capture"|"release")` 可将量化宝贝标记为「已捕获（本地关注）」或「放生（取消关注，保留图鉴记录）」。
5. 写操作护栏：给代表作补投籽必须先展示 1/2/3 籽含义并经用户明确同意后才传 `confirmed=True` 调用 `confirm_vote_thread`。
""".strip()


class RadarStatsInput(BaseModel):
    model_config = ConfigDict(extra="ignore")
    strategy: int = Field(default=75, ge=30, le=99, description="策略 (30-99)")
    engineering: int = Field(default=75, ge=30, le=99, description="工程 (30-99)")
    influence: int = Field(default=75, ge=30, le=99, description="人气 (30-99)")
    stamina: int = Field(default=75, ge=30, le=99, description="肝度 (30-99)")
    rigor: int = Field(default=75, ge=30, le=99, description="严谨 (30-99)")
    charm: int = Field(default=75, ge=30, le=99, description="口碑 (30-99)")


class EvolutionStageInput(BaseModel):
    model_config = ConfigDict(extra="ignore")
    stage: str = Field(description="阶段标签，例如 'STAGE 1' / 'STAGE 2' / 'STAGE 3'")
    era: str = Field(description="真实时间段，例如 '2024 春' 或 '2025.07'")
    form_name: str = Field(description="该阶段形态名")
    highlight: str = Field(description="一句话概括该阶段的真实代表作突破")
    thread_id: str = Field(default="", description="对应代表帖 ID")
    thread_title: str = Field(default="", description="对应代表帖标题")


class SignatureMoveInput(BaseModel):
    model_config = ConfigDict(extra="ignore")
    slot: int = Field(default=1, ge=1, le=4, description="技能槽位 1..4")
    move_name: str = Field(description="精炼招式名（建议 6-14 字）")
    element: str = Field(
        default="多因子系",
        description="招式属性：工程系 / 多因子系 / 空头系 / 择时系 / 轮动系 / 实盘系 / 布道系 / AI原生系",
    )
    power_label: str = Field(description="真实战绩标签，如 '373 籽 · 18 葫芦'")
    votes: int = Field(default=0, description="该帖真实投籽数")
    hulus: int = Field(default=0, description="该帖真实葫芦数")
    is_essence: bool = Field(default=False, description="是否精华帖")
    thread_id: str = Field(description="原帖 ID")
    thread_title: str = Field(default="", description="原帖完整标题")
    url: str = Field(default="", description="原帖链接")
    effect: str = Field(description="一句话讲清这篇代表作解决了什么问题")


class ReadingStepInput(BaseModel):
    model_config = ConfigDict(extra="allow")
    step: int = Field(default=1, ge=1, le=10, description="阅读顺序编号（1, 2, 3...）")
    label: str = Field(default="", description="阶段标签，如 '入门破冰' / '核心精读' / '进阶延伸'")
    title: str = Field(default="", description="原帖标题或精炼标题（若留空会按 thread_id 自动补全）")
    thread_id: str = Field(default="", description="原帖数字 ID")
    url: str = Field(default="", description="原帖链接（可留空，服务端自动按 thread_id 补全）")
    power_label: str = Field(default="", description="战绩标签，如 '432 籽 · 23 葫芦'")
    reason: str = Field(default="", description="一句话推荐理由（为什么安排在这一步读）")


class SocialGuideInput(BaseModel):
    model_config = ConfigDict(extra="ignore")
    overview: str = Field(default="", description="300-500 字全面长文介绍，方便坛友深入了解其成长脉络、风格与社区形象")
    icebreakers: list[str] = Field(default_factory=list, description="2-3 条论坛社交破冰话题建议")
    ask_tips: str = Field(default="", description="向这位大佬提问或交流时的实用礼仪与避坑提示")
    collab_style: str = Field(default="", description="适合与哪类坛友组队或协作互补")
    reading_order: list[ReadingStepInput | dict[str, Any] | str] = Field(
        default_factory=list,
        description="1->2->3 新人必读顺序列表，每项推荐填 {step, label, title, thread_id, url, power_label, reason}",
    )


class GodProfileInput(BaseModel):
    model_config = ConfigDict(extra="ignore")
    author_id: str = Field(description="论坛作者数字 ID（来自 collect_author_dossier 返回）")
    username: str = Field(description="论坛作者昵称")
    title_epithet: str = Field(
        description="4-10 字有量化梗、有画面感的正向专属称号（如 '开源外挂炼金术士' / '永续空军大统领' / '小市值炼丹学徒' / '凌晨三点回测仙人'，切忌干瘪撞车）"
    )
    tier: str = Field(
        default="SR",
        description="稀有度（UR / SSR / SR / R / N；服务端会按历史累计投籽与金银葫芦自动核准）",
    )
    market_domain: str = Field(
        default="B圈",
        description="市场修炼流派（仅统计非作业原创帖）：A股 / B圈 / 科学家 / AB双修 / B科双修 / A科双修 / AB科三修",
    )
    domain_tags: list[str] = Field(default_factory=list, description="细分流派标签列表（多修可填 ['B圈','科学家','A股']）")
    primary_type: str = Field(
        description="主属性：工程系 / 多因子系 / 空头系 / 择时系 / 轮动系 / 实盘系 / 布道系 / AI原生系"
    )
    secondary_type: str = Field(default="", description="副属性（可选）")
    one_liner: str = Field(description="一句话定位（平实有辨识度）")
    ability_name: str = Field(description="专属特性名（4-8 字）")
    ability_desc: str = Field(description="1-2 句说明其核心技术风格")
    quirk_name: str = Field(default="出没特色", description="善意趣味特征名")
    quirk_desc: str = Field(default="", description="来自发帖作息或评论区真实互动的善意梗")
    signature_quote: str = Field(default="", description="摘自作者原帖的真实金句（切勿编造）")
    quote_source: str = Field(default="", description="金句出处，如 '摘自 #66101'")
    habitat_boards: list[str] = Field(default_factory=list, description="常驻版块列表")
    radar: RadarStatsInput = Field(default_factory=RadarStatsInput, description="六维能力值")
    evolution_chain: list[EvolutionStageInput] = Field(default_factory=list, description="2-3 段进化路线")
    signature_moves: list[SignatureMoveInput] = Field(default_factory=list, description="最多 4 个成名招式")
    social_guide: SocialGuideInput | None = Field(default=None, description="长文大神社交攻略（人物全貌、破冰话题、提问建议、必读顺序）")
    lore_notes: list[str] = Field(default_factory=list, description="2-3 条社区印记")
    tags: list[str] = Field(default_factory=list, description="3-5 个简短标签")


PANE_META: dict[str, Any] = {
    "ui": {"resourceUri": APP_URI},
    "com.google.antigravity/ui": {
        "entrypoints": [
            {"type": "aux_pane", "title": "彩虹小图鉴"},
            {"type": "global", "title": "彩虹小图鉴"},
        ]
    },
}

INLINE_META: dict[str, Any] = {"ui": {"resourceUri": APP_URI}}
APP_ONLY_META: dict[str, Any] = {"ui": {"visibility": ["app"]}}


def _tool_result(summary: str, payload: dict[str, Any], *, is_error: bool = False) -> mcp_types.CallToolResult:
    return mcp_types.CallToolResult(
        content=[mcp_types.TextContent(type="text", text=summary)],
        structuredContent=payload,
        isError=is_error,
    )


def _format_dex_summary(dash: dict[str, Any], heading: str = APP_TITLE) -> str:
    st = dash.get("stats") or {}
    profiles = dash.get("profiles") or []
    lines = [
        f"## {heading}",
        f"- 卡册已收录 **{st.get('unlockedCount', 0)}** 张大神闪卡 ｜ 已捕获关注 **{st.get('capturedCount', 0)}** 位 ｜ 待拆偶遇线索 **{st.get('encounterCount', 0)}** 位",
    ]
    if profiles:
        lines.append("\n### 当前图鉴卡册")
        for p in profiles[:6]:
            t_str = p["primary_type"] + (f"·{p['secondary_type']}" if p.get("secondary_type") else "")
            dom = p.get("market_domain", "B圈")
            s = p.get("sample_stats") or {}
            h_short = (p.get("rarity_detail") or {}).get("hulu_short") or f"{s.get('total_hulus', 0)}银"
            lines.append(
                f"- **[{p['tier']}][{dom}] {p['dex_no']} {p['username']}**「{p['title_epithet']}」({t_str}) — "
                f"{s.get('total_votes', 0)} 籽 · {h_short}"
            )
    return "\n".join(lines)


def create_server(
    *,
    service: QuantDexService | None = None,
    bridge: QcBridge | None = None,
    storage: QuantDexStorage | None = None,
) -> tuple[_BaseMCPServer, QuantDexService, LocalWebFallback]:
    svc = service or QuantDexService(bridge=bridge, storage=storage)

    web_handlers = {
        "app_get_dashboard": lambda a: svc.build_dashboard_state(
            active_tab=str(a.get("active_tab") or "dex"),
            selected_author_id=a.get("selected_author_id"),
            element=a.get("element"),
            tier=a.get("tier"),
            query=a.get("query"),
            sort_by=str(a.get("sort_by") or "power_desc"),
        ),
        "app_discover_authors": lambda a: svc.discover_authors(
            topic=str(a.get("topic") or ""),
            order=str(a.get("order") or "votes"),
            essence_only=bool(a.get("essence_only", False)),
            limit=int(a.get("limit") or 25),
        ),
        "app_open_pack": lambda a: svc.open_booster_pack(
            pack_type=str(a.get("pack_type") or "hot"),
            target_query=str(a.get("target_query") or ""),
        ),
        "app_quick_unlock": lambda a: svc.quick_unlock_author(
            author_query=str(a.get("author_query") or ""),
        ),
        "app_maintain_card": lambda a: svc.maintain_card(
            author_id=str(a.get("author_id") or ""),
        ),
        "app_maintain_captured": lambda a: svc.maintain_captured_cards(
            limit=int(a.get("limit") or 5),
        ),
        "app_set_avatar": lambda a: svc.set_profile_avatar(
            author_id=str(a.get("author_id") or ""),
            avatar_data_url=str(a.get("avatar_data_url") or ""),
        ),
        "app_set_avatar_from_url": lambda a: svc.set_profile_avatar_from_url(
            author_id=str(a.get("author_id") or ""),
            image_url=str(a.get("image_url") or ""),
        ),
        "app_capture_author": lambda a: svc.capture_author(
            author_id=str(a.get("author_id") or ""),
            pokeball_type=a.get("pokeball_type"),
        ),
        "app_release_author": lambda a: svc.release_author(
            author_id=str(a.get("author_id") or ""),
        ),
        "app_check_captured_updates": lambda a: svc.check_captured_updates(
            limit_authors=int(a.get("limit_authors") or 6),
        ),
        "app_compare_synergy": lambda a: svc.compare_synergy(
            author_id_a=str(a.get("author_id_a") or ""),
            author_id_b=str(a.get("author_id_b") or ""),
        ),
        "app_rank_synergies": lambda a: svc.rank_synergies(
            author_id=str(a.get("author_id") or ""),
            partner_id=a.get("partner_id"),
        ),
        "app_wild_encounter": lambda a: svc.wild_grass_encounter(
            zone=str(a.get("zone") or "all"),
            exclude_ids=a.get("exclude_ids"),
        ),
        "app_grass_catch": lambda a: svc.catch_wild_encounter(
            author_id=str(a.get("author_id") or ""),
            capture=bool(a.get("capture", True)),
        ),
        "app_update_note": lambda a: svc.update_profile_note(
            author_id=str(a.get("author_id") or ""),
            user_note=a.get("user_note"),
            is_starred=a.get("is_starred"),
        ),
        "app_delete_profile": lambda a: svc.delete_profile(str(a.get("author_id") or "")),
        "app_export_cards": lambda a: svc.export_cards(
            author_ids=a.get("author_ids"),
            fmt=str(a.get("fmt") or "both"),
            output_dir=a.get("output_dir"),
        ),
        "app_export_poster_png": lambda a: svc.export_poster_png(
            png_base64=str(a.get("png_base64") or ""),
            filename=str(a.get("filename") or "quant_dex_poster.png"),
            copy_to_clipboard=bool(a.get("copy_to_clipboard", True)),
            save_to_disk=bool(a.get("save_to_disk", True)),
            output_dir=a.get("output_dir"),
        ),
        "app_share_markdown": lambda a: svc.share_card_markdown(
            author_id=str(a.get("author_id") or ""),
            copy_to_clipboard=bool(a.get("copy_to_clipboard", False)),
        ),
        "app_copy_text": lambda a: svc.copy_text(text=str(a.get("text") or "")),
        "confirm_vote_thread": lambda a: svc.confirm_vote_thread(
            thread_id=str(a.get("thread_id") or ""),
            amount=int(a.get("amount") or 1),
            confirmed=bool(a.get("confirmed", False)),
        ),
        "app_sync_forum_roles": lambda a: svc.sync_forum_roles(),
        "app_sync_vote_dna": lambda a: svc.sync_vote_dna(author_id=str(a.get("author_id") or "")),
        "app_set_special_role": lambda a: svc.set_card_special_role(
            author_id=str(a.get("author_id") or ""),
            role=str(a.get("role") or "auto"),
        ),
        "app_calibrate_hulus": lambda a: svc.calibrate_card_hulus(
            author_id=str(a.get("author_id") or ""),
            gold=int(a.get("gold") or 0),
            silver=int(a.get("silver") or 0),
            clear=bool(a.get("clear", False)),
        ),
    }
    web_fallback = LocalWebFallback(web_handlers)
    web_handlers["app_open_web"] = lambda a: web_fallback.open_in_browser(
        launch_browser=bool(a.get("launch_browser", True))
    )

    mcp = _BaseMCPServer(
        name=APP_NAME,
        title=APP_TITLE,
        instructions=SERVER_INSTRUCTIONS,
    )

    @mcp.resource(
        APP_URI,
        name="Rainbow Quant Pokedex",
        title=APP_TITLE,
        mime_type=APP_MIME_TYPE,
        meta={"ui": {"prefersBorder": False}},
    )
    def app_html() -> str:
        html_path = get_static_html_path()
        if not html_path.is_file():
            return "<!doctype html><html><body><p>UI bundle missing. Please rebuild static/app.html.</p></body></html>"
        return html_path.read_text(encoding="utf-8")

    # ---------------- Model + UI Entrypoint Tools ----------------

    @mcp.tool(
        name="open_quant_dex",
        title="打开彩虹小图鉴",
        description=f"打开「{APP_TITLE}」像素风实体图鉴机、3D 闪卡、草丛偶遇与大神社交攻略界面 —— {APP_SLOGAN}。",
        meta=PANE_META,
    )
    def open_quant_dex(
        active_tab: str = "dex",
        selected_author_id: str | None = None,
        element: str | None = None,
        query: str | None = None,
    ) -> mcp_types.CallToolResult:
        dash = svc.build_dashboard_state(
            active_tab=active_tab,
            selected_author_id=selected_author_id,
            element=element,
            query=query,
            slim_snapshot=True,
        )
        return _tool_result(_format_dex_summary(dash), dash)

    @mcp.tool(
        name="open_web_workbench",
        title="在浏览器打开图鉴机网页版",
        description="启动本机 127.0.0.1 彩虹宝可梦大神图鉴并在浏览器大屏打开（体验 3D 全息闪卡与拆卡包动画）。",
    )
    def open_web_workbench(launch_browser: bool = True) -> mcp_types.CallToolResult:
        svc.build_dashboard_state(active_tab="dex")
        info = web_fallback.open_in_browser(launch_browser=launch_browser)
        url = info["url"]
        text = (
            f"彩虹宝可梦大神图鉴网页版已启动：{url}\n"
            f"- 浏览器自动打开：{'成功' if info['browser_opened'] else '请点击上方链接打开'}\n"
            "- 仅监听 `127.0.0.1` 并做随机令牌校验，与 MCP 面板共用同一份本地图鉴卡册。"
        )
        return _tool_result(text, info)

    @mcp.tool(
        name="discover_forum_authors",
        title="扫描赛道卡包候选作者",
        description="从单页高籽热帖或指定主题搜索中合规发现候选作者并切到拆卡包页，不做全站遍历。",
        meta=INLINE_META,
    )
    def discover_forum_authors(
        topic: str = "",
        essence_only: bool = False,
        limit: int = 25,
    ) -> mcp_types.CallToolResult:
        res = svc.discover_authors(topic=topic, essence_only=essence_only, limit=limit)
        if not res.get("ok"):
            return _tool_result(f"扫描失败：{res.get('error')}", res, is_error=True)
        spotted = res.get("spotted") or []
        lines = [
            f"## 寻访结果（{res['topic']} · 扫描 {res['threads_checked']} 篇可见帖）",
            f"当前发现 **{len(spotted)}** 位作者线索：",
        ]
        for s in spotted[:10]:
            mark = "已收录" if s.get("unlocked") else "未收录"
            lines.append(
                f"- **[{s['preview_rarity']}] {s['dex_no']} {s['username']}**（{mark}）— 《{s['sample_title']}》（{s['sample_votes']} 籽 · {s['sample_hulus']} 葫芦）"
            )
        return _tool_result("\n".join(lines), res["dashboard"])

    @mcp.tool(
        name="quick_unlock_author",
        title="定向抽取并收录大神闪卡",
        description="输入作者昵称、用户链接或代表帖编号，直接按投籽数与葫芦数核定稀有度（UR/SSR/SR/R/N）并收录 3D 闪卡。",
        meta=INLINE_META,
    )
    def quick_unlock_author(author_query: str) -> mcp_types.CallToolResult:
        res = svc.quick_unlock_author(author_query)
        if not res.get("ok"):
            return _tool_result(f"收录失败：{res.get('error')}", res, is_error=True)
        c = res["card"]
        rar = c.get("rarity_detail") or {}
        text = (
            f"已收录 **[{c['tier']}] {c['dex_no']} {c['username']}** 闪卡！\n"
            f"- 稀有度核算：{rar.get('formula_text', '')} → **{c['tier']}（{(c.get('tier_meta') or {}).get('label', '')}）**\n"
            f"- 属性：{c['primary_type']}{' · ' + c['secondary_type'] if c.get('secondary_type') else ''}\n"
            f"- 生物钟：{c.get('chrono_label')}"
        )
        return _tool_result(text, res["dashboard"])

    @mcp.tool(
        name="collect_author_dossier",
        title="采集作者深度鉴定档案",
        description="拉取指定作者的可见主题帖时间线、投籽与葫芦分布、24h 发帖生物钟以及 1~3 篇代表作正文与去水评论区。",
    )
    def collect_author_dossier(author_query: str, max_threads: int = 3) -> mcp_types.CallToolResult:
        res = svc.collect_author_dossier(author_query, max_threads=max_threads)
        if not res.get("ok"):
            return _tool_result(f"采集档案失败：{res.get('error')}", res, is_error=True)

        base = res["auto_baseline"]
        st = base.get("sample_stats") or {}
        rar = base.get("rarity_detail") or {}
        lines = [
            f"## 大神档案原料：{base['dex_no']} {res['username']}（author_id={res['author_id']}）",
            f"- 投籽 × 葫芦稀有度核算：**{rar.get('formula_text', '')}** → **`{rar.get('code')}`**（{st.get('sample_threads_label')} 帖 / {st.get('essence_count')} 精华）",
            f"- 发帖生物钟：{base.get('chrono_label')}（活跃跨度 {base.get('active_span')}）",
            f"- 常驻版块：{'、'.join(base.get('habitat_boards') or [])} ｜ 属性基线：{base.get('primary_type')} / {base.get('secondary_type') or '无'}",
            "\n### 可见发帖时间线",
        ]
        for t in (res.get("all_threads_overview") or [])[:18]:
            ess = " [精华]" if t.get("is_essence") else ""
            lines.append(
                f"- `#{t['id']}` ({t['created_at']} · {t['category']}) **{t['title']}** — {t['votes']}籽/{t['hulus']}葫芦{ess}"
            )

        lines.append("\n### 代表作正文与评论区")
        for sample in res.get("deep_thread_samples") or []:
            if not sample.get("readable"):
                lines.append(f"\n#### 🔒 #{sample['thread_id']} {sample.get('title')}（无权查看，已跳过）")
                continue
            lines.append(
                f"\n#### 📄 #{sample['thread_id']} {sample.get('title')}（{sample.get('vote_count')} 籽 · {sample.get('hulu_count')} 葫芦）\n"
                f"{sample.get('body_excerpt')}\n"
            )
            for p in sample.get("peer_replies") or []:
                lines.append(f"- {p['author']} ({p['created_at']})：{p['excerpt']}")

        lines.append("\n下一步：基于以上真实作品证据调用 `upsert_god_profile` 写入完整大神闪卡。")
        compact = {
            "ok": True,
            "author_id": res["author_id"],
            "username": res["username"],
            "rarity": rar.get("code"),
            "sample_stats": st,
            "readable_samples": sum(1 for s in (res.get("deep_thread_samples") or []) if s.get("readable")),
        }
        return _tool_result("\n".join(lines), compact)

    @mcp.tool(
        name="upsert_god_profile",
        title="写入深度鉴定闪卡并刷新图鉴机",
        description="写入提炼好的大神称号、双属性、进化路线、成名招式、特性与金句（服务端按累计投籽与葫芦自动核定 UR/SSR/SR/R/N 稀有度）并刷新图鉴机。",
        meta=INLINE_META,
    )
    def upsert_god_profile(profile: GodProfileInput) -> mcp_types.CallToolResult:
        res = svc.upsert_god_profile(profile.model_dump())
        c = res["card"]
        text = (
            f"✨ 已收入图鉴卡册：**[{c['tier']}] {c['dex_no']} · {c['username']}「{c['title_epithet']}」**！\n\n"
            + res["share_markdown"]
        )
        return _tool_result(text, res["dashboard"])

    @mcp.tool(
        name="export_dex_cards",
        title="导出 3D 全息闪卡 HTML 与 Markdown",
        description="导出带 3D 鼠标倾角全息效果的独立 HTML 闪卡文件与本地 Markdown 图鉴目录。",
    )
    def export_dex_cards(
        author_ids: list[str] | None = None,
        fmt: Literal["both", "html", "markdown"] = "both",
        output_dir: str | None = None,
    ) -> mcp_types.CallToolResult:
        res = svc.export_cards(author_ids=author_ids, fmt=fmt, output_dir=output_dir)
        if not res.get("ok"):
            return _tool_result(f"导出失败：{res.get('error')}", res, is_error=True)
        text = (
            f"已导出 **{res['exported_count']}** 张彩虹宝可梦大神闪卡。\n"
            f"- 导出目录：`{res['output_dir']}`\n"
            f"- 索引文件：`{res['index_file']}`"
        )
        return _tool_result(text, res)

    @mcp.tool(
        name="maintain_card",
        title="卡片保养更新（刷新至最新论坛战绩）",
        description="重新拉取该量化宝贝的最新原创发帖（自动过滤作业贴），更新历史累计金银葫芦、葫芦籽、稀有度与精确流派，同时完整保留头像、捕获状态与深度攻略。",
        meta=INLINE_META,
    )
    def maintain_card(author_id: str) -> mcp_types.CallToolResult:
        res = svc.maintain_card(author_id=author_id, slim_snapshot=True)
        if not res.get("ok"):
            return _tool_result(str(res.get("error") or "保养更新失败"), res, is_error=True)
        summary = (res.get("maintenance_diff") or {}).get("summary", "保养完成")
        return _tool_result(summary, res["dashboard"])

    @mcp.tool(
        name="capture_or_release_author",
        title="捕获（关注）或放生（取关）大神",
        description="捕获指定大神加入本地关注列表（自动匹配大师球/高级球/超级球/精灵球），或放生取消关注（保留图鉴闪卡记录）。",
        meta=INLINE_META,
    )
    def capture_or_release_author(
        author_id: str,
        action: Literal["capture", "release"] = "capture",
        pokeball_type: str | None = None,
    ) -> mcp_types.CallToolResult:
        if action == "release":
            res = svc.release_author(author_id=author_id, slim_snapshot=True)
        else:
            res = svc.capture_author(author_id=author_id, pokeball_type=pokeball_type, slim_snapshot=True)
        if not res.get("ok"):
            return _tool_result(str(res.get("error") or "操作失败"), res, is_error=True)
        return _tool_result(str(res.get("message") or "操作成功"), res["dashboard"])

    @mcp.tool(
        name="confirm_vote_thread",
        title="给代表作帖子投籽（需确认）",
        description="给代表作招式对应的论坛帖子投 1/2/3 籽。默认 confirmed=False 仅返回确认预览，必须经用户明确同意后才传 confirmed=True。",
    )
    def confirm_vote_thread(
        thread_id: str,
        amount: int = 1,
        confirmed: bool = False,
    ) -> mcp_types.CallToolResult:
        res = svc.confirm_vote_thread(thread_id=thread_id, amount=amount, confirmed=confirmed)
        if res.get("status") == "confirmation_required":
            return _tool_result(res.get("message", "请先确认投籽数量。"), res)
        if not res.get("ok"):
            return _tool_result(
                f"投籽失败：{res.get('error')}（retryable={res.get('retryable')}, outcome={res.get('outcome')}）",
                res,
                is_error=True,
            )
        return _tool_result(f"已成功给代表作帖子 #{thread_id} 投出 {res.get('meaning')}！", res)

    @mcp.tool(
        name="sync_forum_roles",
        description="从官方公开帖 #82846 同步最新的 BigBro（十金传奇）与历届论坛版主名单，自动点亮对应尊享标识、稀有度保底、EX 奥义与羁绊加成。",
    )
    def sync_forum_roles() -> mcp_types.CallToolResult:
        res = svc.sync_forum_roles()
        return _tool_result(str(res.get("message") or res.get("error") or "ok"), res, is_error=not res.get("ok"))

    # ---------------- App-Only UI Tools ----------------

    @mcp.tool(name="app_get_dashboard", meta=APP_ONLY_META)
    def app_get_dashboard(
        active_tab: str = "dex",
        selected_author_id: str | None = None,
        element: str | None = None,
        tier: str | None = None,
        query: str | None = None,
        sort_by: str = "power_desc",
    ) -> mcp_types.CallToolResult:
        dash = svc.build_dashboard_state(
            active_tab=active_tab,
            selected_author_id=selected_author_id,
            element=element,
            tier=tier,
            query=query,
            sort_by=sort_by,
        )
        return _tool_result("ok", dash)

    @mcp.tool(name="app_open_pack", meta=APP_ONLY_META)
    def app_open_pack(pack_type: str = "hot", target_query: str = "") -> mcp_types.CallToolResult:
        res = svc.open_booster_pack(pack_type=pack_type, target_query=target_query)
        return _tool_result("ok" if res.get("ok") else str(res.get("error")), res, is_error=not res.get("ok"))

    @mcp.tool(name="app_set_avatar", meta=APP_ONLY_META)
    def app_set_avatar(author_id: str, avatar_data_url: str) -> mcp_types.CallToolResult:
        res = svc.set_profile_avatar(author_id=author_id, avatar_data_url=avatar_data_url)
        return _tool_result("ok" if res.get("ok") else str(res.get("error")), res, is_error=not res.get("ok"))

    @mcp.tool(name="app_set_avatar_from_url", meta=APP_ONLY_META)
    def app_set_avatar_from_url(author_id: str, image_url: str) -> mcp_types.CallToolResult:
        res = svc.set_profile_avatar_from_url(author_id=author_id, image_url=image_url)
        return _tool_result("ok" if res.get("ok") else str(res.get("error")), res, is_error=not res.get("ok"))

    @mcp.tool(name="app_capture_author", meta=APP_ONLY_META)
    def app_capture_author(author_id: str, pokeball_type: str | None = None) -> mcp_types.CallToolResult:
        res = svc.capture_author(author_id=author_id, pokeball_type=pokeball_type)
        return _tool_result("ok" if res.get("ok") else str(res.get("error")), res, is_error=not res.get("ok"))

    @mcp.tool(name="app_release_author", meta=APP_ONLY_META)
    def app_release_author(author_id: str) -> mcp_types.CallToolResult:
        res = svc.release_author(author_id=author_id)
        return _tool_result("ok" if res.get("ok") else str(res.get("error")), res, is_error=not res.get("ok"))

    @mcp.tool(name="app_check_captured_updates", meta=APP_ONLY_META)
    def app_check_captured_updates(limit_authors: int = 6) -> mcp_types.CallToolResult:
        res = svc.check_captured_updates(limit_authors=limit_authors)
        return _tool_result("ok" if res.get("ok") else str(res.get("error")), res, is_error=not res.get("ok"))

    @mcp.tool(name="app_rank_synergies", meta=APP_ONLY_META)
    def app_rank_synergies(author_id: str, partner_id: str | None = None) -> mcp_types.CallToolResult:
        res = svc.rank_synergies(author_id=author_id, partner_id=partner_id)
        return _tool_result("ok" if res.get("ok") else str(res.get("error")), res, is_error=not res.get("ok"))

    @mcp.tool(name="app_wild_encounter", meta=APP_ONLY_META)
    def app_wild_encounter(zone: str = "all", exclude_ids: list[str] | None = None) -> mcp_types.CallToolResult:
        res = svc.wild_grass_encounter(zone=zone, exclude_ids=exclude_ids)
        return _tool_result("ok" if res.get("ok") else str(res.get("error")), res, is_error=not res.get("ok"))

    @mcp.tool(name="app_grass_catch", meta=APP_ONLY_META)
    def app_grass_catch(author_id: str, capture: bool = True) -> mcp_types.CallToolResult:
        res = svc.catch_wild_encounter(author_id=author_id, capture=capture)
        return _tool_result("ok" if res.get("ok") else str(res.get("error")), res, is_error=not res.get("ok"))

    @mcp.tool(name="app_discover_authors", meta=APP_ONLY_META)
    def app_discover_authors(
        topic: str = "",
        order: str = "votes",
        essence_only: bool = False,
        limit: int = 25,
    ) -> mcp_types.CallToolResult:
        res = svc.discover_authors(topic=topic, order=order, essence_only=essence_only, limit=limit)
        return _tool_result("ok" if res.get("ok") else str(res.get("error")), res, is_error=not res.get("ok"))

    @mcp.tool(name="app_quick_unlock", meta=APP_ONLY_META)
    def app_quick_unlock(author_query: str) -> mcp_types.CallToolResult:
        res = svc.quick_unlock_author(author_query=author_query)
        return _tool_result("ok" if res.get("ok") else str(res.get("error")), res, is_error=not res.get("ok"))

    @mcp.tool(name="app_maintain_card", meta=APP_ONLY_META)
    def app_maintain_card(author_id: str) -> mcp_types.CallToolResult:
        res = svc.maintain_card(author_id=author_id)
        return _tool_result("ok" if res.get("ok") else str(res.get("error")), res, is_error=not res.get("ok"))

    @mcp.tool(name="app_maintain_captured", meta=APP_ONLY_META)
    def app_maintain_captured(limit: int = 5) -> mcp_types.CallToolResult:
        res = svc.maintain_captured_cards(limit=limit)
        return _tool_result("ok" if res.get("ok") else str(res.get("error")), res, is_error=not res.get("ok"))

    @mcp.tool(name="app_update_note", meta=APP_ONLY_META)
    def app_update_note(
        author_id: str,
        user_note: str | None = None,
        is_starred: bool | None = None,
    ) -> mcp_types.CallToolResult:
        res = svc.update_profile_note(author_id=author_id, user_note=user_note, is_starred=is_starred)
        return _tool_result("ok" if res.get("ok") else str(res.get("error")), res, is_error=not res.get("ok"))

    @mcp.tool(name="app_delete_profile", meta=APP_ONLY_META)
    def app_delete_profile(author_id: str) -> mcp_types.CallToolResult:
        res = svc.delete_profile(author_id)
        return _tool_result("ok", res)

    @mcp.tool(name="app_export_cards", meta=APP_ONLY_META)
    def app_export_cards(
        author_ids: list[str] | None = None,
        fmt: str = "both",
        output_dir: str | None = None,
    ) -> mcp_types.CallToolResult:
        res = svc.export_cards(author_ids=author_ids, fmt=fmt, output_dir=output_dir)
        return _tool_result("ok" if res.get("ok") else str(res.get("error")), res, is_error=not res.get("ok"))

    @mcp.tool(name="app_export_poster_png", meta=APP_ONLY_META)
    def app_export_poster_png(
        png_base64: str,
        filename: str = "quant_dex_poster.png",
        copy_to_clipboard: bool = True,
        save_to_disk: bool = True,
        output_dir: str | None = None,
    ) -> mcp_types.CallToolResult:
        res = svc.export_poster_png(
            png_base64=png_base64,
            filename=filename,
            copy_to_clipboard=copy_to_clipboard,
            save_to_disk=save_to_disk,
            output_dir=output_dir,
        )
        return _tool_result(str(res.get("message") or res.get("error") or "ok"), res, is_error=not res.get("ok"))

    @mcp.tool(name="app_share_markdown", meta=APP_ONLY_META)
    def app_share_markdown(author_id: str, copy_to_clipboard: bool = False) -> mcp_types.CallToolResult:
        res = svc.share_card_markdown(author_id=author_id, copy_to_clipboard=copy_to_clipboard)
        return _tool_result("ok" if res.get("ok") else str(res.get("error")), res, is_error=not res.get("ok"))

    @mcp.tool(name="app_copy_text", meta=APP_ONLY_META)
    def app_copy_text(text: str) -> mcp_types.CallToolResult:
        res = svc.copy_text(text=text)
        return _tool_result(str(res.get("message") or res.get("error") or "ok"), res, is_error=not res.get("ok"))

    @mcp.tool(name="app_open_web", meta=APP_ONLY_META)
    def app_open_web(launch_browser: bool = True) -> mcp_types.CallToolResult:
        info = web_fallback.open_in_browser(launch_browser=launch_browser)
        return _tool_result(info["url"], info)

    @mcp.tool(name="app_sync_forum_roles", meta=APP_ONLY_META)
    def app_sync_forum_roles() -> mcp_types.CallToolResult:
        res = svc.sync_forum_roles()
        return _tool_result(str(res.get("message") or res.get("error") or "ok"), res, is_error=not res.get("ok"))

    @mcp.tool(name="app_sync_vote_dna", meta=APP_ONLY_META)
    def app_sync_vote_dna(author_id: str) -> mcp_types.CallToolResult:
        res = svc.sync_vote_dna(author_id=author_id)
        return _tool_result(str(res.get("message") or res.get("error") or "ok"), res, is_error=not res.get("ok"))

    @mcp.tool(name="app_set_special_role", meta=APP_ONLY_META)
    def app_set_special_role(author_id: str, role: str) -> mcp_types.CallToolResult:
        res = svc.set_card_special_role(author_id=author_id, role=role)
        return _tool_result(str(res.get("message") or res.get("error") or "ok"), res, is_error=not res.get("ok"))

    @mcp.tool(name="app_calibrate_hulus", meta=APP_ONLY_META)
    def app_calibrate_hulus(
        author_id: str,
        gold: int = 0,
        silver: int = 0,
        clear: bool = False,
    ) -> mcp_types.CallToolResult:
        res = svc.calibrate_card_hulus(author_id=author_id, gold=gold, silver=silver, clear=clear)
        return _tool_result(str(res.get("message") or res.get("error") or "ok"), res, is_error=not res.get("ok"))

    return mcp, svc, web_fallback


def main() -> None:
    if "--web-only" in sys.argv:
        _, svc, web = create_server()
        svc.build_dashboard_state(active_tab="dex")
        info = web.open_in_browser(launch_browser=True)
        print(f"彩虹宝可梦大神图鉴运行于: {info['url']} (Ctrl+C 退出)")
        try:
            import time

            while True:
                time.sleep(3600)
        except KeyboardInterrupt:
            web.shutdown()
        return

    mcp, _, _ = create_server()
    mcp.run(transport="stdio")


if __name__ == "__main__":
    main()
