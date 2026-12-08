"""Deterministic quantitative profile analyzer, Seed × Hulu rarity calculator, and bio-clock extractor."""

from __future__ import annotations

import re
from collections import Counter
from datetime import datetime, timedelta, timezone
from typing import Any

from .config import (
    ELEMENT_TYPES,
    MARKET_DOMAINS,
    compute_rarity,
    format_dex_no,
    format_hulu_breakdown,
    normalize_element,
    normalize_market_domain,
)

CST = timezone(timedelta(hours=8))

DOMAIN_KEYWORDS: dict[str, tuple[str, ...]] = {
    "A股": (
        "大a", "a股", "选股", "股票", "北交所", "可转债", "etf", "沪深", "创业板", "科创板",
        "小市值", "ah价差", "涨停", "概念分域", "指数轮动", "打板", "主板", "公募", "龙虎榜",
        "风火轮动", "指数增强", "红利", "微盘", "千因子", "财务引擎", "财务因子",
    ),
    "B圈": (
        "b圈", "币圈", "选币", "永续", "合约", "btc", "eth", "币安", "binance", "okx",
        "资金费", "资费", "中性", "古法中性", "鸡尾酒", "保温杯", "浪淘沙", "沧浪亭", "都江堰",
        "马代", "freqtrade", "山寨", "纯空", "做空", "空头", "多空错配", "错期多空",
        "币本位", "u本位", "z1实盘", "逃顶",
    ),
    "科学家": (
        "科学家", "perpdex", "链上", "sol链", "defi", "dex", "高频", "orderbook", "微结构",
        "agent", "大模型", "机器学习", "深度学习", "强化学习", "ai量化", "彩虹mcp", "mcp每日",
    ),
}

HOMEWORK_TITLE_RE = re.compile(
    r"(【\s*任务\d*|-\s*任务\d|\b任务[0-9一二三四五]|作业[一二三四五0-9]|模拟实盘|实盘记录|复现.+策略|魔改.+策略)",
    re.IGNORECASE,
)


def is_homework_thread(thread: dict[str, Any]) -> bool:
    """Identify low-engagement fleet homework/task submissions so they don't pollute domain/profile stats."""
    if bool(thread.get("is_essence")):
        return False
    if int(thread.get("hulu_count") or 0) > 0:
        return False
    if int(thread.get("vote_count") or 0) >= 25:
        return False
    title = str(thread.get("title") or "").strip()
    return bool(HOMEWORK_TITLE_RE.search(title))

ELEMENT_KEYWORDS: dict[str, tuple[str, ...]] = {
    "工程系": (
        "查看器", "外挂", "加速", "polars", "duckdb", "工具", "脚本", "看板", "ui",
        "streamlit", "插件", "框架", "回测面板", "监控", "工程", "代码", "钩子", "hook",
    ),
    "AI原生系": (
        "mcp", "agent", "skill", "claude", "codex", "cursor", "gpt", "大模型", "ai", "提示词", "自动化",
    ),
    "空头系": (
        "空头", "做空", "纯空", "窜天猴", "中性", "对冲", "防轧空", "负资费", "多空错配", "错期多空",
    ),
    "多因子系": (
        "因子", "选币", "选股", "ic", "icir", "分箱", "截面", "动量", "偏度", "波动率",
        "市值", "流动性", "换手", "量价", "算子", "过拟合",
    ),
    "择时系": (
        "择时", "均线", "牛熊", "抄底", "逃顶", "仓位管理", "仓管", "风控", "回撤", "止盈", "止损", "cta",
    ),
    "轮动系": (
        "轮动", "etf", "风火轮", "大小盘", "风格切换", "浪淘沙轮动", "多策略组合",
    ),
    "实盘系": (
        "实盘", "滑点", "资金费", "资费", "手续费", "挂单", "拆单", "子账户", "服务器", "运维", "下架", "delist",
    ),
    "布道系": (
        "深入浅出", "长文", "小白", "教程", "入门", "指南", "方法论", "复盘", "总结", "心法", "科普", "攻略",
    ),
}

WATER_REPLY_RE = re.compile(
    r"^(感谢|谢谢|多谢|牛逼|牛啊|太强|厉害|学习了|支持|顶|666+|mark|收藏|必须投籽|老板大气|好帖|赞|前排)[\s!！~。，,老板大佬哥]*$",
    re.IGNORECASE,
)


def is_water_reply(text: str) -> bool:
    cleaned = re.sub(r"!\[[^\]]*\]\([^)]*\)|\[[^\]]*\]\([^)]*\)", "", (text or "")).strip()
    if len(cleaned) <= 8:
        return True
    if len(cleaned) <= 24 and WATER_REPLY_RE.match(cleaned):
        return True
    return False


def parse_cst_datetime(ts: str | None) -> datetime | None:
    if not ts:
        return None
    raw = str(ts).strip()
    if not raw:
        return None
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=CST)
        return dt.astimezone(CST)
    except ValueError:
        return None


def extract_bio_clock(threads: list[dict[str, Any]]) -> dict[str, Any]:
    """Compute 24-hour posting histogram in Beijing Time (+08:00) and classify chronotype."""
    hist = [0] * 24
    dates: list[datetime] = []
    for t in threads:
        dt = parse_cst_datetime(t.get("created_at"))
        if dt is not None:
            hist[dt.hour] += 1
            dates.append(dt)

    total = sum(hist)
    if total == 0:
        return {
            "hour_hist": hist,
            "chrono_label": "出没时段未知",
            "peak_hours": "未知",
            "active_span": "未知",
        }

    best_start = 0
    best_sum = -1
    for h in range(24):
        w_sum = hist[h] + hist[(h + 1) % 24] + hist[(h + 2) % 24]
        if w_sum > best_sum:
            best_sum = w_sum
            best_start = h
    end_h = (best_start + 2) % 24
    peak_hours = f"{best_start:02d}:00 - {end_h:02d}:59"

    late_night = sum(hist[0:5]) + hist[23]
    morning = sum(hist[6:12])
    afternoon = sum(hist[12:18])
    evening = sum(hist[18:23])

    if late_night / total >= 0.42:
        chrono_label = f"深夜修仙 · {peak_hours}"
    elif morning >= max(afternoon, evening, late_night):
        chrono_label = f"早盘活跃 · {peak_hours}"
    elif afternoon >= max(evening, late_night):
        chrono_label = f"午后主力 · {peak_hours}"
    else:
        chrono_label = f"晚间高产 · {peak_hours}"

    dates.sort()
    active_span = (
        f"{dates[0].strftime('%Y.%m')} — {dates[-1].strftime('%Y.%m')}"
        if len(dates) >= 2
        else dates[0].strftime("%Y.%m")
    )
    return {
        "hour_hist": hist,
        "chrono_label": chrono_label,
        "peak_hours": peak_hours,
        "active_span": active_span,
    }


def infer_elements(threads: list[dict[str, Any]]) -> tuple[str, str]:
    """Infer primary and secondary element types from authored threads."""
    scores: Counter[str] = Counter()
    for t in threads:
        title = str(t.get("title") or "").lower()
        snippet = str(t.get("snippet") or "").lower()
        cat = str((t.get("category") or {}).get("name") if isinstance(t.get("category"), dict) else t.get("category_name") or "").lower()
        votes = int(t.get("vote_count") or 0)
        hulus = int(t.get("hulu_count") or 0)
        weight = 1.0 + min(2.5, (votes + hulus * 20) / 100.0) + (0.8 if t.get("is_essence") else 0.0)

        per_thread: list[tuple[str, float]] = []
        for elem, kws in ELEMENT_KEYWORDS.items():
            title_hits = sum(1 for kw in kws if kw in title)
            body_hits = sum(1 for kw in kws if kw in snippet or kw in cat)
            if title_hits or body_hits:
                capped_title = min(2.6, title_hits * 1.25)
                capped_body = min(1.2, body_hits * 0.6)
                per_thread.append((elem, capped_title + capped_body))
        per_thread.sort(key=lambda x: x[1], reverse=True)
        for rank_idx, (elem, raw_s) in enumerate(per_thread):
            attenuation = 1.0 if rank_idx == 0 else 0.35
            scores[elem] += weight * raw_s * attenuation

    if not scores:
        return ("多因子系", "实盘系")

    ranked = scores.most_common(2)
    primary = ranked[0][0]
    secondary = ""
    if len(ranked) > 1 and ranked[1][1] >= ranked[0][1] * 0.22:
        secondary = ranked[1][0]
    return (primary, secondary)


def infer_single_thread_element(thread: dict[str, Any], default_elem: str = "多因子系") -> str:
    p, _ = infer_elements([thread])
    return p if p in ELEMENT_TYPES else default_elem


def _classify_single_thread_domains(thread: dict[str, Any]) -> list[str]:
    """Classify a single thread into its genuine market domain(s) without letting B-circle tools inflate Scientist."""
    title = str(thread.get("title") or "").lower()
    snippet = str(thread.get("snippet") or "").lower()
    cat_raw = thread.get("category")
    cat = str(cat_raw.get("name") if isinstance(cat_raw, dict) else thread.get("category_name") or "").lower()

    s_a = 0.0
    s_b = 0.0
    s_k = 0.0

    if any(k in cat for k in ("大a", "选股", "a股", "风火轮动", "凌烟阁", "可转债", "etf")):
        s_a += 2.8
    if any(k in cat for k in ("选币", "中性", "浪淘沙", "沧浪亭", "都江堰", "币圈", "b圈")):
        s_b += 2.8
    if "科学家" in cat:
        s_k += 3.2

    for kw in DOMAIN_KEYWORDS["A股"]:
        if kw in title:
            s_a += 1.8
        elif kw in snippet:
            s_a += 0.5
    for kw in DOMAIN_KEYWORDS["B圈"]:
        if kw in title:
            s_b += 1.8
        elif kw in snippet:
            s_b += 0.5
    for kw in DOMAIN_KEYWORDS["科学家"]:
        if kw in title:
            s_k += 1.6
        elif kw in snippet:
            s_k += 0.4

    # B-circle engineering/monitoring tools (马代AI/币安MCP/B圈Polars) belong to B圈 unless explicitly chain/DeFi/Scientist board
    if s_b >= 1.8 and "科学家" not in cat and not any(k in title for k in ("perpdex", "sol链", "defi", "orderbook")):
        s_k *= 0.35

    scores = [("A股", s_a), ("B圈", s_b), ("科学家", s_k)]
    scores.sort(key=lambda x: x[1], reverse=True)
    if scores[0][1] < 1.2:
        return []
    matched = [scores[0][0]]
    if scores[1][1] >= 1.8 and scores[1][1] >= scores[0][1] * 0.72:
        matched.append(scores[1][0])
    return matched


def _combine_domain_label(active_domains: list[str]) -> str:
    s = set(active_domains)
    if {"A股", "B圈", "科学家"}.issubset(s):
        return "AB科三修"
    if {"A股", "B圈"}.issubset(s):
        return "AB双修"
    if {"B圈", "科学家"}.issubset(s):
        return "B科双修"
    if {"A股", "科学家"}.issubset(s):
        return "A科双修"
    for d in ("A股", "B圈", "科学家"):
        if d in s:
            return d
    return "B圈"


def infer_market_domain(threads: list[dict[str, Any]]) -> tuple[str, list[str]]:
    """Infer exact market camp (`A股` / `B圈` / `科学家` / `AB双修` / `B科双修` / `A科双修` / `AB科三修`).

    Excludes homework posts whenever substantive original posts exist.
    """
    substantive = [t for t in threads if not is_homework_thread(t)]
    pool = substantive if substantive else threads
    if not pool:
        return ("B圈", ["B圈"])

    post_counts: Counter[str] = Counter()
    impact_scores: Counter[str] = Counter()
    for t in pool:
        doms = _classify_single_thread_domains(t)
        w = 1.0 + min(2.0, int(t.get("hulu_count") or 0) / 15.0 + int(t.get("vote_count") or 0) / 300.0)
        for d in doms:
            post_counts[d] += 1
            impact_scores[d] += w

    if not post_counts:
        return ("B圈", ["B圈"])

    total_classified = sum(post_counts.values())
    ranked = sorted(post_counts.keys(), key=lambda d: (post_counts[d], impact_scores[d]), reverse=True)
    primary = ranked[0]
    active = [primary]

    min_sec_posts = 1 if len(pool) <= 3 else 2
    for d in ranked[1:]:
        if post_counts[d] >= min_sec_posts and (post_counts[d] / max(1, total_classified)) >= 0.22:
            active.append(d)

    label = _combine_domain_label(active)
    ordered_tags = [d for d in ("A股", "B圈", "科学家") if d in active]
    return (label, ordered_tags or [primary])


def build_auto_social_guide(
    *,
    username: str,
    primary_type: str,
    secondary_type: str,
    market_domain: str,
    domain_tags: list[str],
    habitat_boards: list[str],
    chrono_label: str,
    active_span: str,
    total_votes: int,
    total_hulus: int,
    sample_threads_label: str,
    essence_count: int,
    signature_moves: list[dict[str, Any]],
) -> dict[str, Any]:
    """Build a substantive, zero-hallucination multi-paragraph social guide for forum networking."""
    hb = format_hulu_breakdown(total_hulus)
    boards_str = "、".join(habitat_boards[:3]) if habitat_boards else "量化小论坛"
    domain_desc = (
        f"「{market_domain}」（实发覆盖 {' + '.join(domain_tags)}）"
        if len(domain_tags) >= 2
        else f"「{market_domain}派」"
    )
    style_pair = f"{primary_type} + {secondary_type}" if secondary_type else primary_type
    top_move = signature_moves[0] if signature_moves else None
    second_move = signature_moves[1] if len(signature_moves) > 1 else None

    p1 = (
        f"{username} 是常驻 {boards_str} 的{domain_desc}实战派作者，擅长 {style_pair} 路线。"
        f"在当前可见的 {sample_threads_label} 篇主题帖样本（活跃跨度 {active_span}）中，"
        f"可见帖单帖统计收获 {total_votes} 投籽与 {hb['display']}，并产出 {essence_count} 篇精华帖，属于论坛里有扎实作品背书的代表性量化宝贝。"
    )
    if top_move:
        p2 = (
            f"从作品轨迹看，他最具代表性的突破是《{top_move.get('thread_title') or top_move.get('move_name')}》"
            f"（{top_move.get('power_label')}）"
            + (
                f"，此外《{second_move.get('thread_title') or second_move.get('move_name')}》（{second_move.get('power_label')}）也广受好评。"
                if second_move
                else "。"
            )
            + f"发帖作息集中在「{chrono_label}」，整体风格偏向把实操经验与可复现思路摊开聊透。"
        )
    else:
        p2 = f"发帖作息集中在「{chrono_label}」，属于长期在社区一线做实验、交作业并持续复盘的稳健派。"

    p3 = (
        f"如果你想在量化小论坛里和 {username} 熟络起来，建议先挑他的一篇代表帖完整跑一遍复现，"
        f"带着自己的回测曲线、参数观察或遇到的具体边界问题去评论区留言交流；"
        f"围绕 {market_domain} 市场细节与 {primary_type} 的实战改进点展开讨论，最容易触发深度互动。"
    )

    reading_order = [
        {
            "step": idx,
            "label": "入门破冰" if idx == 1 else ("核心精读" if idx == 2 else "进阶延伸"),
            "title": mv.get("thread_title") or mv.get("move_name"),
            "thread_id": mv.get("thread_id", ""),
            "url": mv.get("url", ""),
            "power_label": mv.get("power_label", ""),
        }
        for idx, mv in enumerate(signature_moves[:3], start=1)
    ]

    icebreakers = [
        f"从他最拿手的「{primary_type}」切入，聊聊你复现《{(top_move or {}).get('move_name', '代表作')}》时的实测体感与改动思路",
        f"探讨 {market_domain} 赛道的近期行情结构变化，分享你观察到的因子衰减或实盘摩擦细节",
        f"在他常出没的「{chrono_label}」时段前后去原帖楼层认真反馈测试数据，更容易撞见本人在线回复",
    ]

    return {
        "overview": f"{p1}\n\n{p2}\n\n{p3}",
        "icebreakers": icebreakers,
        "ask_tips": "提问前先附上自己的参数口径、数据区间与已排查步骤，避免空手伸手要源码；指出真实细节问题往往最受这类实战作者欢迎。",
        "collab_style": f"适合与互补属性的坛友组队打船队任务——例如由 {username} 主导 {primary_type} 方向，搭档补强{'工程落地' if primary_type != '工程系' else '多因子/择时策略研究'}。",
        "reading_order": reading_order,
    }


def normalize_social_guide(
    social_guide: dict[str, Any] | None,
    signature_moves: list[dict[str, Any]] | None = None,
) -> dict[str, Any] | None:
    """Normalize AI-authored or legacy `social_guide` payloads (especially `reading_order`).

    Handles arbitrary AI field variants such as `{order, reason, thread_id}` or plain strings,
    enriching missing title/url/power_label from `signature_moves`, and auto-falling back to
    real `signature_moves` if `reading_order` is empty so the Reading Path is never blank.
    """
    if not isinstance(social_guide, dict):
        return social_guide

    guide = dict(social_guide)
    moves = [m for m in (signature_moves or []) if isinstance(m, dict)]
    real_moves = [m for m in moves if not m.get("is_sovereign_move")]
    move_by_tid: dict[str, dict[str, Any]] = {}
    for mv in moves:
        tid = str(mv.get("thread_id") or "").lstrip("#").strip()
        if tid and tid not in move_by_tid:
            move_by_tid[tid] = mv

    # Normalize icebreakers (accept string or list)
    raw_ice = guide.get("icebreakers")
    if isinstance(raw_ice, str):
        guide["icebreakers"] = [s.strip() for s in raw_ice.splitlines() if s.strip()]
    elif isinstance(raw_ice, list):
        guide["icebreakers"] = [str(x).strip() for x in raw_ice if str(x or "").strip()]
    else:
        guide["icebreakers"] = []

    default_labels = ("入门破冰", "核心精读", "进阶延伸", "深度拓展")
    raw_order = guide.get("reading_order")
    normalized_steps: list[dict[str, Any]] = []
    if isinstance(raw_order, list):
        for idx, item in enumerate(raw_order, start=1):
            fallback_label = default_labels[min(idx - 1, len(default_labels) - 1)]
            if isinstance(item, str):
                s = item.strip()
                if not s:
                    continue
                m_tid = re.search(r"(?:thread/|#|^|\b)(\d{3,8})(?:\b|$)", s)
                tid = m_tid.group(1) if m_tid else ""
                mv = move_by_tid.get(tid)
                clean_s = re.sub(r"^#?\d{3,8}\s*[-:：·]?\s*", "", s).strip()
                title = clean_s or (mv.get("thread_title") or mv.get("move_name") if mv else "") or (
                    f"论坛主题帖 #{tid}" if tid else s
                )
                normalized_steps.append({
                    "step": idx,
                    "label": fallback_label,
                    "title": str(title),
                    "thread_id": tid,
                    "url": str((mv or {}).get("url") or (f"https://bbs.quantclass.cn/thread/{tid}" if tid else "")),
                    "power_label": str((mv or {}).get("power_label") or ""),
                    "reason": "",
                })
                continue

            if not isinstance(item, dict):
                continue

            raw_step = item.get("step") or item.get("order") or item.get("index") or item.get("rank") or idx
            try:
                step_num = max(1, int(raw_step))
            except (TypeError, ValueError):
                step_num = idx

            tid = str(item.get("thread_id") or item.get("id") or item.get("post_id") or "").lstrip("#").strip()
            raw_url = str(item.get("url") or item.get("link") or "").strip()
            if not tid and raw_url:
                m_u = re.search(r"thread/(\d{3,8})", raw_url)
                if m_u:
                    tid = m_u.group(1)

            mv = move_by_tid.get(tid)
            label = str(
                item.get("label")
                or item.get("stage")
                or item.get("tag")
                or item.get("phase")
                or fallback_label
            ).strip() or fallback_label

            explicit_title = str(
                item.get("title")
                or item.get("thread_title")
                or item.get("name")
                or item.get("move_name")
                or item.get("topic")
                or ""
            ).strip()
            reason = str(
                item.get("reason")
                or item.get("why")
                or item.get("note")
                or item.get("desc")
                or item.get("description")
                or ""
            ).strip()
            mv_title = str((mv or {}).get("thread_title") or (mv or {}).get("move_name") or "").strip()

            title = explicit_title or mv_title or (f"论坛主题帖 #{tid}" if tid else reason or f"推荐必读 {step_num}")
            if reason == title:
                reason = ""

            url = raw_url or str((mv or {}).get("url") or "") or (f"https://bbs.quantclass.cn/thread/{tid}" if tid else "")
            power_label = str(item.get("power_label") or (mv or {}).get("power_label") or "").strip()

            normalized_steps.append({
                "step": step_num,
                "label": label,
                "title": title,
                "thread_id": tid,
                "url": url,
                "power_label": power_label,
                "reason": reason,
            })

    if not normalized_steps and real_moves:
        normalized_steps = [
            {
                "step": idx,
                "label": default_labels[min(idx - 1, len(default_labels) - 1)],
                "title": str(mv.get("thread_title") or mv.get("move_name") or f"代表作 #{mv.get('thread_id', '')}"),
                "thread_id": str(mv.get("thread_id") or ""),
                "url": str(mv.get("url") or ""),
                "power_label": str(mv.get("power_label") or ""),
                "reason": "",
            }
            for idx, mv in enumerate(real_moves[:3], start=1)
        ]

    guide["reading_order"] = normalized_steps
    return guide


def compute_base_radar(threads: list[dict[str, Any]], primary_type: str, secondary_type: str) -> dict[str, int]:
    """Compute objective 6-axis base stats (50..98) from visible thread sample."""
    n = len(threads)
    if n == 0:
        return {"strategy": 65, "engineering": 65, "influence": 60, "stamina": 60, "rigor": 65, "charm": 65}

    total_votes = sum(int(t.get("vote_count") or 0) for t in threads)
    total_hulus = sum(int(t.get("hulu_count") or 0) for t in threads)
    essence_cnt = sum(1 for t in threads if t.get("is_essence"))
    max_votes = max((int(t.get("vote_count") or 0) for t in threads), default=0)

    eng_posts = sum(
        1 for t in threads
        if any(k in str(t.get("title") or "").lower() for k in ELEMENT_KEYWORDS["工程系"] + ELEMENT_KEYWORDS["AI原生系"])
    )
    strat_posts = sum(
        1 for t in threads
        if any(
            k in str(t.get("title") or "").lower()
            for k in ELEMENT_KEYWORDS["多因子系"] + ELEMENT_KEYWORDS["空头系"] + ELEMENT_KEYWORDS["择时系"] + ELEMENT_KEYWORDS["轮动系"]
        )
    )
    guide_posts = sum(
        1 for t in threads
        if any(k in str(t.get("title") or "").lower() for k in ELEMENT_KEYWORDS["布道系"])
        or int(t.get("post_count") or 0) >= 15
    )

    clamp = lambda v: max(52, min(98, int(round(v))))
    strategy = clamp(58 + strat_posts * 5.5 + essence_cnt * 2.2 + (8 if primary_type in ("多因子系", "空头系", "择时系", "轮动系") else 0))
    engineering = clamp(54 + eng_posts * 7.5 + (12 if primary_type in ("工程系", "AI原生系") or secondary_type in ("工程系", "AI原生系") else 0))
    influence = clamp(52 + min(26, total_votes / 30.0) + min(10, max_votes / 45.0) + min(12, total_hulus / 7.0))
    stamina = clamp(55 + min(28, n * 1.6) + min(12, essence_cnt * 2.0))
    rigor = clamp(60 + essence_cnt * 3.5 + min(16, total_hulus / 6.0) + (6 if strat_posts >= 2 else 0))
    charm = clamp(58 + guide_posts * 4.5 + min(18, sum(int(t.get("post_count") or 0) for t in threads) / 8.0))

    return {
        "strategy": strategy,
        "engineering": engineering,
        "influence": influence,
        "stamina": stamina,
        "rigor": rigor,
        "charm": charm,
    }


def determine_tier(total_votes: int, essence_count: int = 0, max_single_votes: int = 0, total_hulus: int = 0) -> str:
    """Return 5-tier TCG rarity code (`UR` / `SSR` / `SR` / `R` / `N`) from Seeds × Hulus."""
    return compute_rarity(total_votes, total_hulus, max_single_votes)["code"]


def build_auto_profile(
    *,
    author_id: str,
    username: str,
    threads: list[dict[str, Any]],
    has_more_sample: bool = False,
) -> dict[str, Any]:
    """Build a complete, zero-hallucination Pokédex card purely from factual thread metadata."""
    dedup: dict[str, dict[str, Any]] = {}
    for t in threads:
        tid = str(t.get("id") or "").strip()
        if tid:
            dedup[tid] = t
    clean_threads = list(dedup.values())
    substantive_threads = [t for t in clean_threads if not is_homework_thread(t)]
    homework_skipped = len(clean_threads) - len(substantive_threads)
    analysis_pool = substantive_threads if substantive_threads else clean_threads

    by_impact = sorted(
        analysis_pool,
        key=lambda x: (
            int(x.get("hulu_count") or 0) * 10
            + int(x.get("vote_count") or 0) * 0.2
            + (25 if x.get("is_essence") else 0),
            int(x.get("view_count") or 0),
        ),
        reverse=True,
    )
    by_time = sorted(analysis_pool, key=lambda x: str(x.get("created_at") or ""))

    total_votes = sum(int(t.get("vote_count") or 0) for t in analysis_pool)
    total_hulus = sum(int(t.get("hulu_count") or 0) for t in clean_threads)
    essence_count = sum(1 for t in analysis_pool if t.get("is_essence"))
    max_single_votes = max((int(t.get("vote_count") or 0) for t in analysis_pool), default=0)

    primary_type, secondary_type = infer_elements(analysis_pool)
    market_domain, domain_tags = infer_market_domain(analysis_pool)
    rarity_info = compute_rarity(total_votes, total_hulus, max_single_votes)
    clock = extract_bio_clock(analysis_pool)
    radar = compute_base_radar(analysis_pool, primary_type, secondary_type)

    board_counts: Counter[str] = Counter()
    for t in analysis_pool:
        cat = t.get("category")
        cname = cat.get("name") if isinstance(cat, dict) else t.get("category_name")
        if cname:
            board_counts[str(cname)] += 1
    habitat_boards = [b for b, _ in board_counts.most_common(3)] or ["量化小论坛"]

    moves: list[dict[str, Any]] = []
    for idx, t in enumerate(by_impact[:4], start=1):
        v = int(t.get("vote_count") or 0)
        h = int(t.get("hulu_count") or 0)
        ess = bool(t.get("is_essence"))
        parts = [f"{v} 籽"]
        if h > 0:
            parts.append(f"{h} 葫芦")
        if ess and h == 0:
            parts.append("精华")
        elem = infer_single_thread_element(t, primary_type)
        snippet = re.sub(r"\s+", " ", str(t.get("snippet") or "")).strip()
        raw_title = str(t.get("title") or "").strip() or f"主题帖 #{t['id']}"
        moves.append({
            "slot": idx,
            "move_name": raw_title[:20],
            "element": elem,
            "power_label": " · ".join(parts),
            "votes": v,
            "hulus": h,
            "is_essence": ess,
            "thread_id": str(t["id"]),
            "thread_title": raw_title,
            "url": str(t.get("url") or f"https://bbs.quantclass.cn/thread/{t['id']}"),
            "effect": (snippet[:64] + "…") if len(snippet) > 64 else (snippet or "点进原帖查看完整思路与讨论。"),
        })

    evo: list[dict[str, Any]] = []
    non_hw = [t for t in by_time if not str(t.get("title") or "").startswith(("【任务", "任务"))] or by_time
    picks: list[dict[str, Any]] = []
    if len(non_hw) == 1:
        picks = [non_hw[0]]
    elif len(non_hw) == 2:
        picks = [non_hw[0], non_hw[-1]]
    elif len(non_hw) >= 3:
        first_t = non_hw[0]
        last_t = non_hw[-1]
        mid_candidates = [t for t in by_impact if t["id"] not in (first_t["id"], last_t["id"])]
        mid_t = mid_candidates[0] if mid_candidates else non_hw[len(non_hw) // 2]
        picks = sorted([first_t, mid_t, last_t], key=lambda x: str(x.get("created_at") or ""))

    stage_labels = ["STAGE 1", "STAGE 2", "STAGE 3"]
    for i, t in enumerate(picks[:3]):
        dt = parse_cst_datetime(t.get("created_at"))
        era = dt.strftime("%Y.%m") if dt else "论坛足迹"
        elem = infer_single_thread_element(t, primary_type)
        raw_t = str(t.get("title") or "").strip() or f"主题帖 #{t['id']}"
        evo.append({
            "stage": stage_labels[i],
            "era": era,
            "form_name": f"{elem}初现" if i == 0 else (f"{elem}爆发" if i == 1 else f"{elem}近期形态"),
            "highlight": f"发布《{raw_t[:30]}》（{int(t.get('vote_count') or 0)} 籽 · {int(t.get('hulu_count') or 0)} 葫芦）。",
            "thread_id": str(t["id"]),
            "thread_title": raw_t,
        })

    epithet_map = {
        "工程系": "框架外挂匠人",
        "AI原生系": "AI 量化先锋",
        "空头系": "暗影空头猎手",
        "多因子系": "因子炼金师",
        "择时系": "周期风控舵手",
        "轮动系": "多维轮动捕手",
        "实盘系": "实盘铁血焊工",
        "布道系": "社区布道导师",
    }
    epithet = epithet_map.get(primary_type, "实战派研究员")
    count_label = f"{len(analysis_pool)}+" if has_more_sample else str(len(analysis_pool))
    top_title = str(by_impact[0].get("title") or "").strip() if by_impact else "多篇实战帖"
    social_guide = build_auto_social_guide(
        username=username,
        primary_type=normalize_element(primary_type),
        secondary_type=normalize_element(secondary_type, "") if secondary_type else "",
        market_domain=normalize_market_domain(market_domain),
        domain_tags=domain_tags,
        habitat_boards=habitat_boards,
        chrono_label=clock["chrono_label"],
        active_span=clock["active_span"],
        total_votes=total_votes,
        total_hulus=total_hulus,
        sample_threads_label=count_label,
        essence_count=essence_count,
        signature_moves=moves,
    )

    return {
        "author_id": str(author_id),
        "dex_no": format_dex_no(author_id),
        "username": username,
        "title_epithet": epithet,
        "tier": rarity_info["code"],
        "rarity_detail": rarity_info,
        "market_domain": normalize_market_domain(market_domain),
        "market_domain_meta": MARKET_DOMAINS[normalize_market_domain(market_domain)],
        "domain_tags": domain_tags,
        "primary_type": normalize_element(primary_type),
        "secondary_type": normalize_element(secondary_type, "") if secondary_type else "",
        "analysis_depth": "auto_fast",
        "one_liner": f"常驻{'、'.join(habitat_boards[:2])}的{market_domain}·{primary_type}实战派，代表作《{top_title[:24]}》。",
        "ability_name": f"{primary_type}专精",
        "ability_desc": ELEMENT_TYPES.get(primary_type, {}).get("desc", "专注于量化实战策略与经验分享。"),
        "quirk_name": "出没节律",
        "quirk_desc": f"发帖时间戳集中在 {clock['chrono_label']}，可见样本内留下 {count_label} 篇主题帖。",
        "signature_quote": str(by_impact[0].get("snippet") or "")[:90] if by_impact and by_impact[0].get("snippet") else "",
        "quote_source": f"摘自 #{by_impact[0]['id']}" if by_impact and by_impact[0].get("snippet") else "",
        "habitat_boards": habitat_boards,
        "active_span": clock["active_span"],
        "chrono_label": clock["chrono_label"],
        "peak_hours": clock["peak_hours"],
        "hour_hist": clock["hour_hist"],
        "sample_stats": {
            "sample_threads": len(analysis_pool),
            "sample_threads_label": count_label,
            "homework_skipped": homework_skipped,
            "has_more_sample": bool(has_more_sample),
            "essence_count": essence_count,
            "total_votes": total_votes,
            "total_hulus": total_hulus,
            "gold_hulus": rarity_info["gold_hulus"],
            "silver_hulus": rarity_info["silver_hulus"],
            "max_single_votes": max_single_votes,
            "scope_note": (
                f"可见帖单帖统计（1金=100银；不含2024前老帖/非发帖颁奖）· 已统计 {count_label} 篇原创分享帖"
                + (f"（已过滤 {homework_skipped} 篇作业贴）" if homework_skipped > 0 else "")
            ),
        },
        "radar": radar,
        "evolution_chain": evo,
        "signature_moves": moves,
        "social_guide": social_guide,
        "lore_notes": [
            f"修炼流派：{market_domain}（{' / '.join(domain_tags)}） ｜ 常驻版块：{' · '.join(habitat_boards)}",
            f"代表作最高单帖：{max_single_votes} 籽（《{top_title}》）" if by_impact else "",
        ],
        "tags": [t for t in [market_domain, primary_type, secondary_type, habitat_boards[0] if habitat_boards else ""] if t],
    }


def compute_synergy(card_a: dict[str, Any], card_b: dict[str, Any]) -> dict[str, Any]:
    """Compute dual-card complementarity & 4-post joint reading roadmap."""
    ra = card_a.get("radar") or {}
    rb = card_b.get("radar") or {}
    axis_names = {
        "strategy": "策略",
        "engineering": "工程",
        "influence": "人气",
        "stamina": "肝度",
        "rigor": "严谨",
        "charm": "口碑",
    }

    combined_radar = {k: max(int(ra.get(k, 60)), int(rb.get(k, 60))) for k in axis_names}
    a_lead = max(axis_names.keys(), key=lambda k: int(ra.get(k, 0)) - int(rb.get(k, 0)))
    b_lead = max(axis_names.keys(), key=lambda k: int(rb.get(k, 0)) - int(ra.get(k, 0)))

    types_a = [t for t in (card_a.get("primary_type"), card_a.get("secondary_type")) if t]
    types_b = [t for t in (card_b.get("primary_type"), card_b.get("secondary_type")) if t]
    unique_types = list(dict.fromkeys([*types_a, *types_b]))

    dom_a = card_a.get("market_domain") or "B圈"
    dom_b = card_b.get("market_domain") or "B圈"
    same_night = ("深夜" in str(card_a.get("chrono_label") or "")) and ("深夜" in str(card_b.get("chrono_label") or ""))

    role_a = str(card_a.get("special_role") or "")
    role_b = str(card_b.get("special_role") or "")
    roles_pair = [r for r in (role_a, role_b) if r]
    role_bonus_map = {"founder": 8, "bigbro": 7, "official": 5, "moderator": 5}
    sovereign_bonus = sum(role_bonus_map.get(r, 0) for r in roles_pair)
    if len(roles_pair) == 2:
        sovereign_bonus = min(12, sovereign_bonus)
    sovereign_synergy_note = ""

    if "founder" in roles_pair:
        bond_title = "👑 创世领航 · 彩虹师徒传道阵"
        sovereign_synergy_note = "触发「创始人创世光环」羁绊：契合度 +8，联合包络全轴 +3，直通量化体系顶层视角！"
    elif roles_pair.count("bigbro") >= 2 or ("bigbro" in roles_pair and "moderator" in roles_pair):
        bond_title = "👑 殿堂神兽 · 全明星联手"
        sovereign_synergy_note = f"触发「双尊享殿堂共鸣」羁绊：契合度 +{sovereign_bonus}，双核全明星顶级实战压制！"
    elif "bigbro" in roles_pair:
        bond_title = "🔱 十金殿堂 · 顶级实战双巨头"
        sovereign_synergy_note = "触发「BigBro 十金传奇」羁绊：契合度 +7，十金牛马船队视野 × 实战攻防双拉满！"
    elif "official" in roles_pair:
        bond_title = "🌈 官方护航 · 零报错极速进化阵"
        sovereign_synergy_note = "触发「彩虹官方天团」羁绊：契合度 +5，官方底层护航 × 实战策略极速落地！"
    elif "moderator" in roles_pair:
        bond_title = "🛡️ 护法加持 · 精华冲榜黄金搭档"
        sovereign_synergy_note = "触发「论坛版主护法」羁绊：契合度 +5，版主加精审帖视角 × 策略深度互补！"
    elif "工程系" in unique_types and any(t in unique_types for t in ("多因子系", "布道系", "择时系")):
        bond_title = "理论 × 外挂双核搭档"
    elif "空头系" in unique_types and any(t in unique_types for t in ("多因子系", "轮动系", "择时系")):
        bond_title = "多空攻守平衡组合"
    elif dom_a != dom_b:
        bond_title = f"{dom_a} × {dom_b}跨界双修同盟"
    else:
        bond_title = f"{card_a.get('primary_type', '实战')} × {card_b.get('primary_type', '投研')}共振搭档"

    if sovereign_bonus > 0:
        env_boost = 3 if ("founder" in roles_pair or "bigbro" in roles_pair) else 2
        combined_radar = {k: min(99, v + env_boost) for k, v in combined_radar.items()}

    # Compute Friendship / Synergy Compatibility Score (62..99, with Sovereign Role Bonus!)
    diff_bonus = min(14, len(unique_types) * 4)
    domain_bonus = 7 if (dom_a != dom_b or "多修" in (dom_a, dom_b)) else 4
    avg_team_score = round(sum(combined_radar.values()) / max(1, len(combined_radar)), 1)
    synergy_score = max(
        62,
        min(99, int(round(avg_team_score * 0.78 + diff_bonus + domain_bonus + sovereign_bonus + (3 if same_night else 1)))),
    )

    moves_a = [m for m in (card_a.get("signature_moves") or []) if not m.get("is_sovereign_move")][:2] or list(card_a.get("signature_moves") or [])[:2]
    moves_b = [m for m in (card_b.get("signature_moves") or []) if not m.get("is_sovereign_move")][:2] or list(card_b.get("signature_moves") or [])[:2]
    roadmap: list[dict[str, Any]] = []
    step_num = 1
    for i in range(max(len(moves_a), len(moves_b))):
        if i < len(moves_a):
            m = moves_a[i]
            roadmap.append({
                "step": step_num,
                "author": card_a.get("username"),
                "element": m.get("element"),
                "move_name": m.get("move_name"),
                "thread_title": m.get("thread_title"),
                "thread_id": m.get("thread_id"),
                "url": m.get("url"),
                "power_label": m.get("power_label"),
            })
            step_num += 1
        if i < len(moves_b):
            m = moves_b[i]
            roadmap.append({
                "step": step_num,
                "author": card_b.get("username"),
                "element": m.get("element"),
                "move_name": m.get("move_name"),
                "thread_title": m.get("thread_title"),
                "thread_id": m.get("thread_id"),
                "url": m.get("url"),
                "power_label": m.get("power_label"),
            })
            step_num += 1

    chrono_note = (
        "双双属于深夜修仙生物钟，凌晨发版与讨论同频共振"
        if same_night
        else f"作息互补（{card_a.get('chrono_label', '活跃')} × {card_b.get('chrono_label', '活跃')}），全天候接力研究"
    )
    complements = [
        f"流派搭配：{dom_a} × {dom_b} ｜ 属性覆盖 {' + '.join(unique_types)}（联合包络均分 {avg_team_score}）",
        f"{card_a.get('username')} 强在「{axis_names[a_lead]} {ra.get(a_lead, 0)}」，{card_b.get('username')} 补强「{axis_names[b_lead]} {rb.get(b_lead, 0)}」",
        chrono_note,
    ]
    if sovereign_synergy_note:
        complements.insert(0, sovereign_synergy_note)
    return {
        "bond_title": bond_title,
        "synergy_score": synergy_score,
        "sovereign_bonus": sovereign_bonus,
        "sovereign_synergy_note": sovereign_synergy_note,
        "team_types": unique_types,
        "team_domains": [dom_a, dom_b],
        "combined_radar": combined_radar,
        "team_envelope_avg": avg_team_score,
        "complements": complements,
        "roadmap": roadmap[:4],
    }
