"""Configuration, 5-tier Seed × Hulu TCG Rarity System, and guardrail constants for qc-quant-dex."""

from __future__ import annotations

import os
import shutil
from pathlib import Path
from typing import Any

APP_NAME = "qc-quant-dex"
APP_TITLE = "彩虹小图鉴"
APP_SLOGAN = "去成为量化社交大师吧！捕获论坛里的每一位量化宝贝"
APP_URI = "ui://quant-dex/app.html"
APP_MIME_TYPE = "text/html;profile=mcp-app"

# 1 金葫芦 = 100 银葫芦；稀有度以历史累计金银葫芦为主，葫芦籽降权辅助：
# 声望 PWR = 历史累计银葫芦 × 10 + 葫芦籽 × 0.2（即 1 银葫芦 = 50 颗葫芦籽，1 金葫芦 = 1000 声望）
GOLD_TO_SILVER_HULU = 100
HULU_WEIGHT = 10
SEED_WEIGHT = 0.2

MARKET_DOMAINS: dict[str, dict[str, str]] = {
    "A股": {
        "code": "A股",
        "en": "A-SHARE",
        "color": "#ef4444",
        "bg": "#7f1d1d",
        "desc": "深耕A股选股、择时、ETF/可转债与本土市场实战",
    },
    "B圈": {
        "code": "B圈",
        "en": "CRYPTO",
        "color": "#f59e0b",
        "bg": "#78350f",
        "desc": "主战数字货币选币、永续合约、资金费率与中性对冲",
    },
    "科学家": {
        "code": "科学家",
        "en": "SCIENTIST",
        "color": "#06b6d4",
        "bg": "#164e63",
        "desc": "科学家船队、链上DEX/DeFi、AI/Agent与前沿量化研究",
    },
    "AB双修": {
        "code": "AB双修",
        "en": "A+B DUAL",
        "color": "#f97316",
        "bg": "#7c2d12",
        "desc": "A股与B圈双向实盘均有扎实原创代表作的双修高手",
    },
    "B科双修": {
        "code": "B科双修",
        "en": "B+SCI DUAL",
        "color": "#38bdf8",
        "bg": "#1e3a8a",
        "desc": "B圈策略与科学家链上/AI前沿并驾齐驱的双修高手",
    },
    "A科双修": {
        "code": "A科双修",
        "en": "A+SCI DUAL",
        "color": "#ec4899",
        "bg": "#831843",
        "desc": "A股体系与科学家前沿研究深度结合的双修高手",
    },
    "AB科三修": {
        "code": "AB科三修",
        "en": "TRI-PATH",
        "color": "#c084fc",
        "bg": "#581c87",
        "desc": "A股、B圈、科学家三大阵地全面开花的稀缺全能选手",
    },
}

ELEMENT_TYPES: dict[str, dict[str, str]] = {
    "工程系": {
        "code": "工程系",
        "en": "STEEL",
        "color": "#38bdf8",
        "accent": "#2563eb",
        "desc": "外挂钩子、可视化看板、回测提速与研发工具链",
    },
    "多因子系": {
        "code": "多因子系",
        "en": "PSYCHIC",
        "color": "#a855f7",
        "accent": "#7c3aed",
        "desc": "截面选币/选股因子、IC归因、算子挖掘与防过拟合",
    },
    "空头系": {
        "code": "空头系",
        "en": "SHADOW",
        "color": "#818cf8",
        "accent": "#4338ca",
        "desc": "做空微观结构、负资费防守与脉冲防轧空",
    },
    "择时系": {
        "code": "择时系",
        "en": "ELECTRIC",
        "color": "#f59e0b",
        "accent": "#d97706",
        "desc": "牛熊温度计、均线择时、动态仓位管理与宏观风控",
    },
    "轮动系": {
        "code": "轮动系",
        "en": "WIND",
        "color": "#10b981",
        "accent": "#059669",
        "desc": "ETF轮动、多策略组合轮动与风格切换",
    },
    "实盘系": {
        "code": "实盘系",
        "en": "FLAME",
        "color": "#f43f5e",
        "accent": "#dc2626",
        "desc": "实盘运维、滑点拆单、多子账户监控与资金费率",
    },
    "布道系": {
        "code": "布道系",
        "en": "LIGHT",
        "color": "#eab308",
        "accent": "#ca8a04",
        "desc": "万字方法论长文、小白启蒙教程与体系化复盘",
    },
    "AI原生系": {
        "code": "AI原生系",
        "en": "CYBER",
        "color": "#06b6d4",
        "accent": "#0891b2",
        "desc": "MCP应用、Agent Skill与自动化投研流水线",
    },
}

# 5-Tier Pokémon TCG Rarity Ladder driven primarily by Historical Gold/Silver Hulus (Seeds lowered to 0.2x)
RARITY_TIERS: dict[str, dict[str, Any]] = {
    "UR": {
        "code": "UR",
        "label": "虹彩神卡",
        "badge": "ULTRA RARE",
        "stars": 5,
        "min_power": 2500,
        "color": "#f59e0b",
        "finish": "彩虹全息镭射 · 金丝浮雕",
        "rule": "声望 ≥ 2500（银葫芦×10 + 葫芦籽×0.2），或累计 ≥ 2 金葫芦",
    },
    "SSR": {
        "code": "SSR",
        "label": "灿金传说",
        "badge": "SECRET RARE",
        "stars": 4,
        "min_power": 1000,
        "color": "#fbbf24",
        "finish": "鎏金全息闪卡 · 金属高光",
        "rule": "声望 ≥ 1000，或累计 ≥ 1 金葫芦（100 银葫芦）",
    },
    "SR": {
        "code": "SR",
        "label": "星辉典藏",
        "badge": "SUPER RARE",
        "stars": 3,
        "min_power": 300,
        "color": "#a855f7",
        "finish": "星云全息折射 · 紫青冷光",
        "rule": "声望 ≥ 300，或累计 ≥ 30 银葫芦",
    },
    "R": {
        "code": "R",
        "label": "银闪精锐",
        "badge": "RARE HOLO",
        "stars": 2,
        "min_power": 60,
        "color": "#38bdf8",
        "finish": "缎面镜银斜纹 · 清透微闪",
        "rule": "声望 ≥ 60，或累计 ≥ 6 银葫芦",
    },
    "N": {
        "code": "N",
        "label": "初心闪卡",
        "badge": "TRAINER",
        "stars": 1,
        "min_power": 0,
        "color": "#94a3b8",
        "finish": "典雅珠光卡纸 · 柔和光泽",
        "rule": "已留下实战发帖印记的论坛训练家",
    },
}

# Keep alias for backwards compatibility in tests/imports
CARD_TIERS = RARITY_TIERS

RARITY_ORDER = ["N", "R", "SR", "SSR", "UR"]

RADAR_AXES: list[dict[str, str]] = [
    {"key": "strategy", "label": "策略"},
    {"key": "engineering", "label": "工程"},
    {"key": "influence", "label": "人气"},
    {"key": "stamina", "label": "肝度"},
    {"key": "rigor", "label": "严谨"},
    {"key": "charm", "label": "口碑"},
]

VOTE_MEANINGS: dict[int, str] = {
    1: "1 籽（很有帮助）",
    2: "2 籽（受益匪浅）",
    3: "3 籽（醍醐灌顶）",
}

POKEBALL_TYPES: dict[str, dict[str, str]] = {
    "master": {"code": "master", "label": "大师球", "color": "#a855f7", "accent": "#f472b6"},
    "ultra": {"code": "ultra", "label": "高级球", "color": "#f59e0b", "accent": "#fef08a"},
    "great": {"code": "great", "label": "超级球", "color": "#38bdf8", "accent": "#ef4444"},
    "poke": {"code": "poke", "label": "精灵球", "color": "#ef4444", "accent": "#f8fafc"},
}


def default_pokeball_for_tier(tier: str | None) -> str:
    code = (tier or "").strip().upper()
    if code == "UR":
        return "master"
    if code == "SSR":
        return "ultra"
    if code == "SR":
        return "great"
    return "poke"

MAX_PAGE_LIMIT = 30
MAX_DOSSIER_THREADS = 3
MAX_AVATAR_DATA_CHARS = 380_000  # ~280 KB base64 cap
QC_SUBPROCESS_TIMEOUT_SEC = 25


def format_hulu_breakdown(total_silver_hulus: int) -> dict[str, Any]:
    """Break down historical cumulative silver hulus into Gold (100 silver) + Silver display."""
    total = max(0, int(total_silver_hulus or 0))
    gold = total // GOLD_TO_SILVER_HULU
    silver = total % GOLD_TO_SILVER_HULU
    if gold > 0 and silver > 0:
        short = f"{gold}金{silver}银"
        display = f"{gold} 金 {silver} 银（共 {total} 银葫芦）"
    elif gold > 0:
        short = f"{gold}金"
        display = f"{gold} 金葫芦（共 {total} 银葫芦）"
    else:
        short = f"{silver}银"
        display = f"{silver} 银葫芦"
    return {
        "total_silver": total,
        "gold": gold,
        "silver": silver,
        "short": short,
        "display": display,
    }


def normalize_market_domain(value: str | None, fallback: str = "B圈") -> str:
    raw = (value or "").strip()
    if raw in MARKET_DOMAINS:
        return raw
    low = raw.lower()
    if "ab科" in low or "三修" in low:
        return "AB科三修"
    if "ab" in low:
        return "AB双修"
    if "b科" in low:
        return "B科双修"
    if "a科" in low:
        return "A科双修"
    if any(k in low for k in ("a股", "大a", "选股", "a-share")):
        return "A股"
    if any(k in low for k in ("科学", "scientist")):
        return "科学家"
    if any(k in low for k in ("b圈", "币", "crypto")):
        return "B圈"
    return fallback if fallback in MARKET_DOMAINS else "B圈"


def compute_rarity(
    total_votes: int,
    total_hulus: int,
    max_single_votes: int = 0,
    *,
    visible_thread_hulus: int | None = None,
    is_calibrated: bool = False,
) -> dict[str, Any]:
    """Compute transparent 5-tier TCG rarity driven primarily by Gold/Silver Hulus (Seeds 0.2x)."""
    votes = max(0, int(total_votes or 0))
    hulus = max(0, int(total_hulus or 0))
    vis_h = hulus if visible_thread_hulus is None else max(0, int(visible_thread_hulus or 0))
    hb = format_hulu_breakdown(hulus)
    vis_hb = format_hulu_breakdown(vis_h)
    seed_pts = int(round(votes * SEED_WEIGHT))
    hulu_pts = hulus * HULU_WEIGHT
    power = hulu_pts + seed_pts

    if power >= 2500 or hulus >= 200:
        code = "UR"
    elif power >= 1000 or hulus >= 100:
        code = "SSR"
    elif power >= 300 or hulus >= 30:
        code = "SR"
    elif power >= 60 or hulus >= 6:
        code = "R"
    else:
        code = "N"

    idx = RARITY_ORDER.index(code)
    next_code = RARITY_ORDER[idx + 1] if idx + 1 < len(RARITY_ORDER) else None
    cur_min = int(RARITY_TIERS[code]["min_power"])
    next_min = int(RARITY_TIERS[next_code]["min_power"]) if next_code else cur_min
    if next_code and next_min > cur_min:
        progress_pct = max(6, min(99, int(round((power - cur_min) / (next_min - cur_min) * 100))))
    else:
        progress_pct = 100

    # Card HP display (classic Pokémon TCG style rounded to nearest 10, bounded 60..340)
    hp = max(60, min(340, int(round((60 + (power ** 0.5) * 4.5) / 10.0)) * 10))

    hulu_expr = f"{hb['short']}({hulus}银)" if hb["gold"] > 0 else f"{hulus}银"
    source_label = "主页核验" if is_calibrated else "可见帖统计"
    scope_note = (
        f"已按论坛主页核验累计葫芦校准（当前 qc 可见帖单帖合计 {vis_hb['short']}）"
        if is_calibrated
        else "仅统计官方 qc 当前可见公开帖的单帖葫芦（不含 2024 年前老帖、船长/讲师/年度颁奖及未授权专享区葫芦；可下方手动校准主页真实总数）"
    )
    prefix = "[主页核验] " if is_calibrated else ""

    return {
        "code": code,
        "meta": RARITY_TIERS[code],
        "power_score": power,
        "hp": hp,
        "votes": votes,
        "hulus": hulus,
        "gold_hulus": hb["gold"],
        "silver_hulus": hb["silver"],
        "hulu_short": hb["short"],
        "hulu_display": hb["display"],
        "visible_thread_hulus": vis_h,
        "visible_hulu_short": vis_hb["short"],
        "is_calibrated": bool(is_calibrated),
        "hulu_source_label": source_label,
        "hulu_scope_note": scope_note,
        "hulu_weight": HULU_WEIGHT,
        "seed_weight": SEED_WEIGHT,
        "formula_text": f"{prefix}{hulu_expr}×{HULU_WEIGHT} + {votes}籽×{SEED_WEIGHT} = {power}",
        "next_code": next_code,
        "next_threshold": next_min if next_code else None,
        "progress_pct": progress_pct,
    }


def normalize_element(value: str | None, fallback: str = "多因子系") -> str:
    raw = (value or "").strip()
    if raw in ELEMENT_TYPES:
        return raw
    mapping = {
        "工具系": "工程系",
        "基建系": "工程系",
        "因子系": "多因子系",
        "选币系": "多因子系",
        "选股系": "多因子系",
        "防守系": "空头系",
        "仓管系": "择时系",
        "ETF系": "轮动系",
        "方法论": "布道系",
        "教程系": "布道系",
        "AI系": "AI原生系",
    }
    return mapping.get(raw, fallback if fallback in ELEMENT_TYPES else "多因子系")


def normalize_tier(value: str | None) -> str:
    raw = (value or "").strip().upper()
    if raw in RARITY_TIERS:
        return raw
    legacy = {
        "LEGENDARY": "UR",
        "MYTHIC": "UR",
        "EPIC": "SR",
        "SPOTLIGHT": "R",
        "COMMON": "N",
        "虹彩神卡": "UR",
        "灿金传说": "SSR",
        "星辉典藏": "SR",
        "银闪精锐": "R",
        "初心闪卡": "N",
    }
    return legacy.get(raw, "R")


def format_dex_no(author_id: str | int) -> str:
    s = str(author_id).strip()
    return f"NO.{int(s):06d}" if s.isdigit() else f"NO.{s[:8].upper()}"


def get_data_dir() -> Path:
    env_dir = os.environ.get("QC_QUANT_DEX_DATA_DIR")
    if env_dir:
        path = Path(env_dir).expanduser().resolve()
    else:
        path = Path.home() / ".quantclass_mcp" / "quant_dex"
    path.mkdir(parents=True, exist_ok=True)
    return path


def get_db_path() -> Path:
    return get_data_dir() / "quant_dex.db"


def get_default_export_dir() -> Path:
    path = get_data_dir() / "exports"
    path.mkdir(parents=True, exist_ok=True)
    return path


def get_static_html_path() -> Path:
    override = os.environ.get("QC_QUANT_DEX_APP_HTML")
    if override:
        return Path(override).expanduser().resolve()
    return Path(__file__).resolve().parent / "static" / "app.html"


def get_qc_executable() -> str:
    env_qc = os.environ.get("QC_BIN")
    if env_qc:
        return env_qc
    which_qc = shutil.which("qc")
    if which_qc:
        return which_qc
    local_app_data = os.environ.get("LOCALAPPDATA", "")
    candidates = [
        Path.home() / ".local" / "bin" / "qc",
        Path.home() / ".local" / "bin" / "qc.exe",
        Path.home() / ".quantclass" / "bin" / "qc",
        Path.home() / ".quantclass" / "bin" / "qc.exe",
        Path("/opt/homebrew/bin/qc"),
        Path("/usr/local/bin/qc"),
    ]
    if local_app_data:
        candidates.extend([
            Path(local_app_data) / "Programs" / "quantclass" / "qc.exe",
            Path(local_app_data) / "quantclass" / "bin" / "qc.exe",
        ])
    for candidate in candidates:
        if candidate.is_file():
            return str(candidate)
    return "qc"
