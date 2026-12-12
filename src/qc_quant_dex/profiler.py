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


AUTO_GUIDE_TEMPLATE_VER = 3

PEER_EPITHET_MAP: dict[str, str] = {
    "工程系": "代码折腾派",
    "AI原生系": "AI 量化尝鲜派",
    "空头系": "空头研究派",
    "多因子系": "因子探索者",
    "择时系": "择时观察员",
    "轮动系": "轮动实验员",
    "实盘系": "实盘打磨派",
    "布道系": "笔记整理派",
}

VETERAN_EPITHET_MAP: dict[str, str] = {
    "工程系": "框架外挂匠人",
    "AI原生系": "AI 量化先锋",
    "空头系": "暗影空头猎手",
    "多因子系": "因子炼金师",
    "择时系": "周期风控舵手",
    "轮动系": "多维轮动捕手",
    "实盘系": "实盘铁血焊工",
    "布道系": "社区布道导师",
}

LEGACY_AUTO_EPITHETS: frozenset[str] = frozenset(
    list(PEER_EPITHET_MAP.values()) + list(VETERAN_EPITHET_MAP.values()) + ["策略共研伙伴", "实战派研究员"]
)

# 100+ 量化社区真实梗味称号池：按「研究主题 × 段位（peer/rising/legend）× 流派 × 生物钟」千人千面派生
TOPIC_EPITHET_POOLS: dict[str, dict[str, tuple[str, ...]]] = {
    "小市值": {
        "peer": ("小市值炼丹学徒", "微盘回测打卡王", "小盘股淘金新人"),
        "rising": ("微盘淘金炼丹师", "小市值扫雷专家", "微盘轮动掘金手"),
        "legend": ("微盘淘金大掌柜", "小市值回测狂魔", "壳资源防坑教头"),
    },
    "基本面": {
        "peer": ("财报因子研习生", "基本面扫雷学徒", "估值指标观察员"),
        "rising": ("财报透视挖掘机", "基本面排雷教头", "估值因子精算师"),
        "legend": ("财务引擎架构师", "财报排雷大宗师", "基本面掘金领航员"),
    },
    "量价/成交额": {
        "peer": ("量价规律探索者", "成交额缩波学徒", "波动率实验新人"),
        "rising": ("量价异动雷达官", "缩波因子炼金师", "波动率驯服专家"),
        "legend": ("量价截面雕刻家", "缩波因子大匠人", "流动性微观大师"),
    },
    "动量/反转因子": {
        "peer": ("因子挖矿见习生", "动量回测实操派", "截面因子观察员"),
        "rising": ("动量反转捕手", "截面因子锻造师", "阿尔法挖矿老手"),
        "legend": ("元因子炼丹宗师", "截面动量雕刻家", "防过拟合裁判长"),
    },
    "择时与过滤": {
        "peer": ("择时信号观察员", "止损纪律练习生", "大盘温度记录员"),
        "rising": ("牛熊逃顶雷达兵", "风控回撤守门员", "黑天鹅避险船长"),
        "legend": ("牛熊潮汐占星师", "铁血仓管大舵手", "回撤急救总指挥"),
    },
    "多空/中性选币": {
        "peer": ("中性对冲炼丹学徒", "空头防爆观察员", "资费套利见习生"),
        "rising": ("负资费狙击手", "防轧空特种兵", "古法中性操盘手"),
        "legend": ("永续空军大统领", "山寨币收割裁判", "多空错配魔术师"),
    },
    "ETF/轮动": {
        "peer": ("ETF轮动实验员", "风火轮见习舵手", "风格切换观察员"),
        "rising": ("风火轮动冲浪手", "ETF切仓魔术师", "跨资产风格捕手"),
        "legend": ("风火轮动总教头", "全天候轮动指挥官", "跨周期切仓大师"),
    },
    "日内/高频微结构": {
        "peer": ("微结构好奇宝宝", "链上数据探索者", "盘口规律记录员"),
        "rising": ("盘口纳秒捕手", "链上微结构猎人", "订单簿透视眼"),
        "legend": ("纳秒战争操盘手", "链上聪明钱猎王", "微结构阿尔法极客"),
    },
    "工程/回测框架": {
        "peer": ("代码魔改折腾怪", "回测脚本修补匠", "框架折腾见习生"),
        "rising": ("Polars涡轮改装匠", "非侵入外挂能手", "看板视觉炼金师"),
        "legend": ("非侵入外挂宗师", "回测框架改装厂长", "极速引擎锻造大师"),
    },
    "AI/MCP 投研": {
        "peer": ("AI量化整活新人", "提示词调教见习生", "Agent摸鱼试验员"),
        "rising": ("MCP赛博驯兽师", "Prompt魔改炼丹士", "AI投研流水线匠人"),
        "legend": ("AI一人公司厂长", "赛博投研总架构师", "MCP生态造物主"),
    },
}

MULTIDOMAIN_EPITHET_POOLS: dict[str, dict[str, tuple[str, ...]]] = {
    "AB科三修": {
        "rising": ("三栖量化探索者", "股币科三修极客"),
        "legend": ("AB科三修全能宗师", "跨界量化六边形战士", "三栖阿尔法收割机"),
    },
    "AB双修": {
        "rising": ("股币双栖实战手", "AB双修策略匠"),
        "legend": ("AB跨界双修剑客", "股币双栖套利客", "双市场穿梭猎手"),
    },
    "B科双修": {
        "rising": ("币圈赛博研究员", "B科双修极客派"),
        "legend": ("B科双修赛博极客", "链上AI量化先驱", "币圈科研硬核宗师"),
    },
    "A科双修": {
        "rising": ("大A赛博研究员", "A科双修极客派"),
        "legend": ("A科双修算法学者", "大A赛博炼丹宗师", "股市极客领航员"),
    },
}

CHRONO_EPITHET_POOLS: dict[str, dict[str, tuple[str, ...]]] = {
    "深夜修仙": {
        "peer": ("半夜跑回测夜猫子", "凌晨调参修仙党"),
        "rising": ("凌晨三点回测仙人", "不眠K线守夜人"),
        "legend": ("午夜K线炼丹仙人", "凌晨三点爆肝传说"),
    },
    "早盘活跃": {
        "peer": ("早盘竞价打卡党", "晨间回测早起鸟"),
        "rising": ("集合竞价狙击手", "早盘竞价闹钟王"),
        "legend": ("开盘钟声领跑者", "早盘风向总指挥"),
    },
}

ELEMENT_EPITHET_POOLS: dict[str, dict[str, tuple[str, ...]]] = {
    "工程系": {
        "peer": ("代码折腾派", "脚本改装学徒", "回测提速尝鲜派", "外挂折腾新人"),
        "rising": ("框架外挂匠人", "看板可视化能手", "自动化脚本工匠", "回测加速工程师"),
        "legend": ("开源外挂炼金术士", "极速框架改装厂长", "工具链神匠", "非侵入改造大师"),
    },
    "AI原生系": {
        "peer": ("AI量化尝鲜派", "提示词炼丹新人", "Agent摸鱼学徒", "MCP整活选手"),
        "rising": ("AI量化先锋", "赛博投研驯兽师", "Agent流水线匠人", "MCP实战玩家"),
        "legend": ("赛博投研造物主", "AI一人公司带头人", "智能体架构宗师", "MCP生态领航员"),
    },
    "空头系": {
        "peer": ("空头研究见习生", "防轧空观察员", "熊市防御实验员", "空军预备队员"),
        "rising": ("暗影空头猎手", "脉冲诱多狙击手", "负资费防线尖兵", "空军战术教官"),
        "legend": ("永续空军大统领", "防轧空绝对领域", "熊市印钞魔术师", "暗夜做空宗师"),
    },
    "多因子系": {
        "peer": ("因子探索者", "截面回测学徒", "算子挖矿见习生", "调参防坑观察员"),
        "rising": ("因子炼金师", "截面分箱挖掘机", "IC衰减巡检官", "量价算子工匠"),
        "legend": ("元因子大炼金师", "千因子阵列架构师", "阿尔法圣杯猎手", "多因子宗师"),
    },
    "择时系": {
        "peer": ("择时观察员", "大盘温度记录员", "仓管纪律练习生", "均线信号学徒"),
        "rising": ("周期风控舵手", "牛熊雷达哨兵", "回撤护盾工匠", "动态仓管专家"),
        "legend": ("逃顶抄底占星师", "铁血风控总舵手", "牛熊潮汐掌控者", "周期律动宗师"),
    },
    "轮动系": {
        "peer": ("轮动实验员", "风格切换观察员", "组合拼装学徒", "ETF轮动见习生"),
        "rising": ("多维轮动捕手", "风格切仓魔术师", "风火轮冲浪手", "策略组合调酒师"),
        "legend": ("风火轮动总教头", "多资产太极宗师", "全天候轮动舵主", "风格切换大魔导"),
    },
    "实盘系": {
        "peer": ("实盘打磨派", "滑点踩坑记录员", "挂单细节观察员", "实盘纪律打卡王"),
        "rising": ("实盘铁血焊工", "滑点摩擦精算师", "子账户运维老将", "资费套利船长"),
        "legend": ("实盘焊死不手贱", "零情绪执行铁人", "实盘风控大总管", "实盘运维定海神针"),
    },
    "布道系": {
        "peer": ("笔记整理派", "复盘记录打卡王", "避坑清单整理员", "量化学习课代表"),
        "rising": ("社区布道导师", "万字拆骨复盘官", "小白防坑指路人", "硬核教程撰稿人"),
        "legend": ("万字长文布道宗师", "论坛新手村大村长", "防过拟合传道士", "量化心法大掌门"),
    },
}

ELEMENT_ABILITY_POOLS: dict[str, dict[str, tuple[str, ...]]] = {
    "工程系": {
        "peer": ("脚本魔改手", "代码折腾流", "工具组装术"),
        "rising": ("非侵入魔改", "极速回测引擎", "看板炼金术"),
        "legend": ("非侵入外挂炉", "Polars光速核心", "一键造轮子"),
    },
    "AI原生系": {
        "peer": ("AI摸鱼实验", "Prompt试炼", "Agent初体验"),
        "rising": ("AI投研流水线", "提示词炼丹术", "MCP效率外挂"),
        "legend": ("规格驱动AI工厂", "多Agent圆桌阵", "赛博一人公司"),
    },
    "空头系": {
        "peer": ("空头防爆观察", "负资费记录", "做空样本检验"),
        "rising": ("防轧空力场", "脉冲诱多狙击", "负资费雷达"),
        "legend": ("绝对防轧空盾", "熊市印钞引擎", "多空错配领域"),
    },
    "多因子系": {
        "peer": ("因子挖矿笔记", "分箱对照实验", "过拟合避坑"),
        "rising": ("截面分箱透视", "元因子组合术", "IC衰减雷达"),
        "legend": ("元因子炼丹炉", "千因子正交矩阵", "防过拟合结界"),
    },
    "择时系": {
        "peer": ("周期温度记录", "均线风控试炼", "仓位纪律练习"),
        "rising": ("逃顶避雷针", "回撤安全气囊", "仓位动态护盾"),
        "legend": ("牛熊潮汐感应", "黑天鹅护体阵", "铁血仓管天平"),
    },
    "轮动系": {
        "peer": ("风格轮动打卡", "ETF切仓练习", "组合相关性测试"),
        "rising": ("风火轮切仓术", "风格顺风车", "多资产轮盘"),
        "legend": ("全天候太极阵", "风火轮无双流", "跨市场共振引擎"),
    },
    "实盘系": {
        "peer": ("实盘踩坑手账", "摩擦成本核算", "纪律打卡守则"),
        "rising": ("滑点防漏装甲", "资费套利雷达", "多子账户监护"),
        "legend": ("实盘焊死不手贱", "零情绪铁血执行", "全天候实盘堡垒"),
    },
    "布道系": {
        "peer": ("复盘手账整理", "避坑经验汇总", "同路共研笔记"),
        "rising": ("拆骨复盘心法", "小白避坑指南", "硬核教程精讲"),
        "legend": ("万字长文传道", "破除定式讲堂", "量化哲学灯塔"),
    },
}

CHRONO_QUIRK_POOLS: dict[str, tuple[str, ...]] = {
    "深夜修仙": ("凌晨K线守夜人", "午夜爆肝修仙党", "熬夜跑回测冠军"),
    "早盘活跃": ("集合竞价闹钟", "早盘开市领跑员", "清晨咖啡调参党"),
    "午后主力": ("午盘摸鱼调参党", "下午茶回测达人", "午后灵感爆发期"),
    "晚间高产": ("盘后复盘永动机", "晚间黄金档写手", "下班量化炼丹师"),
}


def _stable_author_hash(author_id: str = "", username: str = "", salt: str = "") -> int:
    raw = f"{author_id}:{username}:{salt}"
    h = 2166136261
    for ch in raw:
        h = ((h ^ ord(ch)) * 16777619) & 0xFFFFFFFF
    return h

_TOPIC_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("小市值", re.compile(r"小市值|微盘|市值", re.I)),
    ("基本面", re.compile(r"基本面|财报|营收|ROE|成长|价值|估值|PE|PB", re.I)),
    ("量价/成交额", re.compile(r"成交额|缩波|换手|量价|波动率|振幅", re.I)),
    ("动量/反转因子", re.compile(r"\bret\b|动量|反转|涨跌幅|bias|cci|rsi|cmo", re.I)),
    ("择时与过滤", re.compile(r"择时|过滤|季节性|科创板|大盘|均线|风控|止盈|止损", re.I)),
    ("多空/中性选币", re.compile(r"中性|多空|保温杯|空头|选币|资金费率|资费", re.I)),
    ("ETF/轮动", re.compile(r"etf|轮动|行业|概念|风火轮", re.I)),
    ("日内/高频微结构", re.compile(r"日内|分钟|微结构|挂单|滑点|盘口|链上|套利", re.I)),
    ("工程/回测框架", re.compile(r"框架|polars|回测|遍历|实盘|看板|插件|脚本|工具", re.I)),
    ("AI/MCP 投研", re.compile(r"\bai\b|mcp|agent|llm|大模型|skill", re.I)),
]


def extract_focus_topics(signature_moves: list[dict[str, Any]], max_topics: int = 4) -> list[str]:
    """Extract concrete, zero-hallucination research focus labels directly from actual post titles/snippets."""
    blob = " ".join(
        f"{m.get('thread_title') or m.get('move_name') or ''} {m.get('effect') or ''}"
        for m in (signature_moves or [])
        if isinstance(m, dict) and not m.get("is_sovereign_move")
    )
    found: list[str] = []
    for label, pat in _TOPIC_PATTERNS:
        if pat.search(blob):
            found.append(label)
            if len(found) >= max_topics:
                break
    return found


def _clean_post_title(raw: str, max_len: int = 34) -> str:
    s = re.sub(r"\s+", " ", (raw or "").strip())
    return (s[:max_len] + "…") if len(s) > max_len else s


def _format_nonzero_move_stat(mv: dict[str, Any] | None) -> str:
    if not isinstance(mv, dict):
        return ""
    v = int(mv.get("votes") or 0)
    h = int(mv.get("hulus") or 0)
    ess = bool(mv.get("is_essence"))
    parts: list[str] = []
    if v > 0:
        parts.append(f"{v} 籽")
    if h > 0:
        parts.append(f"{h} 葫芦")
    elif ess:
        parts.append("精华帖")
    return f"（{' · '.join(parts)}）" if parts else ""


def resolve_auto_persona_archetype(
    *,
    tier: str,
    total_votes: int,
    total_hulus: int,
    essence_count: int,
    has_sovereign_role: bool = False,
) -> str:
    """Classify an auto-profiled user honestly into `peer` / `rising` / `legend`."""
    t = (tier or "N").upper()
    if has_sovereign_role or t in ("UR", "SSR") or total_hulus >= 100 or total_votes >= 1000:
        return "legend"
    if t == "N" or (total_votes < 30 and total_hulus == 0 and essence_count == 0):
        return "peer"
    return "rising"


def build_auto_epithet(
    primary_type: str,
    archetype: str,
    *,
    market_domain: str = "",
    focus_topics: list[str] | None = None,
    chrono_label: str = "",
    author_id: str = "",
    username: str = "",
) -> str:
    """Generate a rich, quant-forum-native, collision-resistant epithet grounded in real signals."""
    arch = archetype if archetype in ("peer", "rising", "legend") else "rising"
    seed = _stable_author_hash(author_id, username, f"{primary_type}:{market_domain}:{arch}")

    # 1. Rare bio-clock flavor easter egg (~20% of late-night / early-bird authors)
    for ck, cpools in CHRONO_EPITHET_POOLS.items():
        if ck in (chrono_label or "") and (seed % 5 == 0):
            pool = cpools.get(arch) or cpools.get("rising") or ()
            if pool:
                return pool[(seed >> 3) % len(pool)]

    # 2. Multi-domain cross-training title for dual/tri-path rising & legend authors (~45% chance)
    if arch in ("rising", "legend") and market_domain in MULTIDOMAIN_EPITHET_POOLS and (seed % 7 < 3):
        mpool = MULTIDOMAIN_EPITHET_POOLS[market_domain].get(arch) or ()
        if mpool:
            return mpool[(seed >> 2) % len(mpool)]

    # 3. Topic-specialized witty quant title (highest relevance when real research topics exist!)
    topics = [t for t in (focus_topics or []) if t in TOPIC_EPITHET_POOLS]
    if topics:
        chosen_topic = topics[seed % len(topics)]
        tpool = TOPIC_EPITHET_POOLS[chosen_topic].get(arch) or ()
        if tpool:
            return tpool[(seed >> 4) % len(tpool)]

    # 4. Rich per-element pool (4 variants per element × archetype, never colliding!)
    epool = (ELEMENT_EPITHET_POOLS.get(primary_type) or {}).get(arch)
    if epool:
        return epool[seed % len(epool)]

    if arch == "peer":
        return PEER_EPITHET_MAP.get(primary_type, "策略共研伙伴")
    return VETERAN_EPITHET_MAP.get(primary_type, "实战派研究员")


def build_auto_ability_name(primary_type: str, archetype: str, author_id: str = "", username: str = "") -> str:
    arch = archetype if archetype in ("peer", "rising", "legend") else "rising"
    seed = _stable_author_hash(author_id, username, f"ability:{primary_type}")
    pool = (ELEMENT_ABILITY_POOLS.get(primary_type) or {}).get(arch)
    if pool:
        return pool[seed % len(pool)]
    return f"{primary_type}探索" if arch == "peer" else f"{primary_type}专精"


def build_auto_quirk_name(chrono_label: str, author_id: str = "", username: str = "") -> str:
    seed = _stable_author_hash(author_id, username, f"quirk:{chrono_label}")
    for ck, pool in CHRONO_QUIRK_POOLS.items():
        if ck in (chrono_label or ""):
            return pool[seed % len(pool)]
    return "出没节律"


def build_auto_one_liner(
    *,
    habitat_boards: list[str],
    market_domain: str,
    primary_type: str,
    top_title: str,
    archetype: str,
    homework_skipped: int = 0,
) -> str:
    boards_short = "、".join((habitat_boards or ["量化小论坛"])[:2])
    clean_t = _clean_post_title(top_title, 24)
    if archetype == "peer":
        hw_hint = f"，累计交过 {homework_skipped} 篇小组作业并分享了《{clean_t}》等回测实验。" if homework_skipped >= 3 else f"，分享过《{clean_t}》等策略实验记录。"
        return f"活跃于 {boards_short} 的 {market_domain} · {primary_type} 同路战友{hw_hint}"
    if archetype == "rising":
        return f"活跃于 {boards_short} 的 {market_domain} · {primary_type} 成长实战派，代表分享《{clean_t}》。"
    return f"常驻 {boards_short} 的 {market_domain} · {primary_type} 资深实战派，代表作《{clean_t}》。"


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
    tier: str = "",
    homework_skipped: int = 0,
    has_sovereign_role: bool = False,
) -> dict[str, Any]:
    """Build a grounded, tier-aware social guide (zero cringe praise on 0-seed/0-hulu records)."""
    hb = format_hulu_breakdown(total_hulus)
    boards_str = "、".join(habitat_boards[:3]) if habitat_boards else "量化小论坛"
    domain_desc = (
        f"「{market_domain}」（覆盖 {' + '.join(domain_tags)}）"
        if len(domain_tags) >= 2
        else f"「{market_domain}」"
    )
    style_pair = f"{primary_type} + {secondary_type}" if secondary_type else primary_type
    real_moves = [m for m in (signature_moves or []) if isinstance(m, dict) and not m.get("is_sovereign_move")]
    top_move = real_moves[0] if real_moves else None
    second_move = real_moves[1] if len(real_moves) > 1 else None
    focus_topics = extract_focus_topics(real_moves)
    topics_phrase = "、".join(focus_topics)

    eff_tier = tier or compute_rarity(total_votes, total_hulus)["code"]
    archetype = resolve_auto_persona_archetype(
        tier=eff_tier,
        total_votes=total_votes,
        total_hulus=total_hulus,
        essence_count=essence_count,
        has_sovereign_role=has_sovereign_role,
    )

    # ---------- ARCHETYPE 1: PEER / STUDY-GROUP BUILDER (N tier or 0-traction) ----------
    if archetype == "peer":
        study_note = (
            f"（当前可见 {sample_threads_label} 篇策略分享与 {homework_skipped} 篇小组作业记录，活跃跨度 {active_span}）"
            if homework_skipped > 0
            else f"（当前可见 {sample_threads_label} 篇公开主题记录，活跃跨度 {active_span}）"
        )
        focus_sentence = (
            f"从已发帖内容看，他目前正扎扎实实围绕「{topics_phrase}」做具体策略与回测参数的打磨。"
            if topics_phrase
            else f"从已发帖内容看，他正持续在 {market_domain} · {primary_type} 方向做实盘向的回测验证与迭代。"
        )
        p1 = (
            f"{username} 是活跃在 {boards_str} 的{domain_desc} {style_pair} 同路战友{study_note}。"
            f"{focus_sentence}"
        )

        if top_move:
            t1 = _clean_post_title(str(top_move.get("thread_title") or top_move.get("move_name") or ""))
            s1 = _format_nonzero_move_stat(top_move)
            if second_move:
                t2 = _clean_post_title(str(second_move.get("thread_title") or second_move.get("move_name") or ""))
                s2 = _format_nonzero_move_stat(second_move)
                posts_clause = f"目前已留下的可见实验帖包括《{t1}》{s1}和《{t2}》{s2}"
            else:
                posts_clause = f"目前可见的一篇主要实验记录是《{t1}》{s1}"
            p2 = (
                f"{posts_clause}，发帖时段集中在「{chrono_label}」。"
                f"当前公开区互动数不多（也可能是低调只在小组内打卡，或主力讨论集中在未公开船队）；"
                f"如果想更立体地看清他的策略细节，可以直接点下方「AI 扩写攻略」让 AI 精读原帖正文生成专属画像。"
            )
        else:
            p2 = (
                f"发帖时段集中在「{chrono_label}」，当前公开区样本较少，可能是偏向低调潜水或专注小组内实操打卡的同路同学。"
            )

        topic_hook = f"「{focus_topics[0]}」或「{focus_topics[1]}」" if len(focus_topics) >= 2 else (
            f"「{focus_topics[0]}」" if focus_topics else f"{market_domain} · {primary_type}"
        )
        p3 = (
            f"和这类正在一线跑回测的同路坛友破冰其实最轻松——完全不用端着“请教大佬”的架子，当成同班研友直接聊就好！"
            f"围绕你们都关心的 {topic_hook}，交换一下彼此在参数口径、过滤条件或不同年份表现上的实测体感，很容易一拍即合结成互相校验回测的长期研友。"
        )

        reading_order = [
            {
                "step": idx,
                "label": f"实验记录 {idx}",
                "title": str(mv.get("thread_title") or mv.get("move_name") or ""),
                "thread_id": str(mv.get("thread_id") or ""),
                "url": str(mv.get("url") or ""),
                "power_label": str(mv.get("power_label") or ""),
                "reason": "",
            }
            for idx, mv in enumerate(real_moves[:3], start=1)
        ]

        top_short = _clean_post_title(str((top_move or {}).get("move_name") or "实验帖"), 18)
        icebreakers = [
            f"看到你在《{top_short}》里试的思路很有共鸣，聊聊我跑同方向 {market_domain} 策略时的参数差异与踩坑",
            f"都是钻研 {topic_hook} 的同路人，互相交换一下最近遇到的因子失效或过滤条件观察",
            f"在他常活跃的「{chrono_label}」时段去帖子楼层留条真诚的复现反馈，这类踏实做实验的同学通常回复很热情",
        ]
        ask_tips = (
            "同路研友交流最舒服的方式是「双向对账」：先大方分享你自己的回测参数或改动结果，再一起对比他的过滤条件与样本表现，氛围轻松也最容易交到长期共研搭子。"
        )
        collab_style = (
            f"很适合结成「同赛道互相复现 & 防过拟合校验」搭子——彼此交叉验证 {market_domain} · {primary_type} 想法，顺手互相补齐工程或风控盲区。"
        )
        return {
            "_template_ver": AUTO_GUIDE_TEMPLATE_VER,
            "persona_archetype": "peer",
            "overview": f"{p1}\n\n{p2}\n\n{p3}",
            "icebreakers": icebreakers,
            "ask_tips": ask_tips,
            "collab_style": collab_style,
            "reading_order": reading_order,
        }

    # ---------- ARCHETYPE 2 & 3: RISING BUILDER (R/SR) & LEGEND VETERAN (SSR/UR) ----------
    # Build ONLY truthful, non-zero metric phrases!
    stat_bits: list[str] = []
    if total_votes > 0:
        stat_bits.append(f"{total_votes} 投籽")
    if total_hulus > 0:
        stat_bits.append(hb["display"])
    if essence_count > 0:
        stat_bits.append(f"{essence_count} 篇精华帖")
    stat_summary = "、".join(stat_bits) if stat_bits else f"{sample_threads_label} 篇公开分享"

    role_phrase = "资深实战派作者" if archetype == "legend" else "成长实战派作者"
    backing_phrase = (
        "属于论坛里有扎实代表作背书的硬核量化宝贝。"
        if archetype == "legend"
        else (
            f"主攻方向聚焦在「{topics_phrase}」，属于持续输出实战干货的活跃建设者。"
            if topics_phrase
            else "属于持续输出可复现干货的活跃建设者。"
        )
    )
    p1 = (
        f"{username} 是常驻 {boards_str} 的{domain_desc} {role_phrase}，擅长 {style_pair} 路线。"
        f"在当前可见的 {sample_threads_label} 篇主题帖样本（活跃跨度 {active_span}）中，"
        f"可见帖单帖统计收获 {stat_summary}，{backing_phrase}"
    )

    if top_move:
        t1 = _clean_post_title(str(top_move.get("thread_title") or top_move.get("move_name") or ""))
        s1 = _format_nonzero_move_stat(top_move)
        lead_verb = "最具代表性的核心作品是" if archetype == "legend" else "较受关注的代表分享是"
        second_clause = "。"
        if second_move:
            t2 = _clean_post_title(str(second_move.get("thread_title") or second_move.get("move_name") or ""))
            s2 = _format_nonzero_move_stat(second_move)
            if int(second_move.get("votes") or 0) >= 30 or int(second_move.get("hulus") or 0) > 0:
                second_clause = f"，此外《{t2}》{s2}也颇受坛友认可。"
            else:
                second_clause = f"，此外还分享过《{t2}》{s2}等实践探索。"
        p2 = (
            f"从作品轨迹看，他{lead_verb}《{t1}》{s1}{second_clause}"
            f"发帖作息集中在「{chrono_label}」，整体风格偏向把实操经验与可复现思路摊开聊透。"
        )
    else:
        p2 = f"发帖作息集中在「{chrono_label}」，属于长期在社区一线做实验并持续复盘的稳健派。"

    p3 = (
        f"如果你想在量化小论坛里和 {username} 熟络起来，建议先挑他的一篇代表帖跑一遍复现，"
        f"带着自己的回测曲线、参数观察或遇到的具体边界问题去评论区留言交流；"
        f"围绕 {topics_phrase or f'{market_domain} · {primary_type}'} 的实战改进点展开讨论，最容易触发深度互动。"
    )

    reading_order = [
        {
            "step": idx,
            "label": "入门破冰" if idx == 1 else ("核心精读" if idx == 2 else "进阶延伸"),
            "title": str(mv.get("thread_title") or mv.get("move_name") or ""),
            "thread_id": str(mv.get("thread_id") or ""),
            "url": str(mv.get("url") or ""),
            "power_label": str(mv.get("power_label") or ""),
            "reason": "",
        }
        for idx, mv in enumerate(real_moves[:3], start=1)
    ]

    top_short = _clean_post_title(str((top_move or {}).get("move_name") or "代表作"), 18)
    icebreakers = [
        f"从他拿手的「{primary_type}」切入，聊聊你复现《{top_short}》时的实测体感与改动思路",
        f"探讨 {topics_phrase or market_domain} 赛道的近期表现，分享你观察到的因子衰减或实盘摩擦细节",
        f"在他常出没的「{chrono_label}」时段前后去原帖楼层认真反馈测试数据，更容易撞见本人在线回复",
    ]
    ask_tips = (
        "提问前先附上自己的参数口径、数据区间与已排查步骤，避免空手伸手要源码；指出真实细节问题往往最受这类资深实战作者欢迎。"
        if archetype == "legend"
        else "交流时带好自己的回测区间、参数设置和观察到的差异点，先分享自己的尝试再探讨细节，很容易聊得很深入。"
    )
    collab_style = (
        f"适合与互补属性的坛友组队打船队任务——例如由 {username} 主导 {primary_type} 方向，搭档补强{'工程落地' if primary_type != '工程系' else '多因子/择时策略研究'}。"
    )
    return {
        "_template_ver": AUTO_GUIDE_TEMPLATE_VER,
        "persona_archetype": archetype,
        "overview": f"{p1}\n\n{p2}\n\n{p3}",
        "icebreakers": icebreakers,
        "ask_tips": ask_tips,
        "collab_style": collab_style,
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
        parts: list[str] = []
        if v > 0:
            parts.append(f"{v} 籽")
        if h > 0:
            parts.append(f"{h} 葫芦")
        if ess and h == 0:
            parts.append("精华")
        if not parts:
            parts.append("小组实验" if is_homework_thread(t) else "实验记录")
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
        tv = int(t.get("vote_count") or 0)
        th = int(t.get("hulu_count") or 0)
        stat_tail = (
            f"（{tv} 籽 · {th} 葫芦）"
            if (tv > 0 and th > 0)
            else (f"（{tv} 籽）" if tv > 0 else (f"（{th} 葫芦）" if th > 0 else ""))
        )
        evo.append({
            "stage": stage_labels[i],
            "era": era,
            "form_name": f"{elem}初现" if i == 0 else (f"{elem}进阶" if i == 1 else f"{elem}近期形态"),
            "highlight": f"发布《{raw_t[:30]}》{stat_tail}。",
            "thread_id": str(t["id"]),
            "thread_title": raw_t,
        })

    archetype = resolve_auto_persona_archetype(
        tier=rarity_info["code"],
        total_votes=total_votes,
        total_hulus=total_hulus,
        essence_count=essence_count,
    )
    count_label = f"{len(analysis_pool)}+" if has_more_sample else str(len(analysis_pool))
    top_title = str(by_impact[0].get("title") or "").strip() if by_impact else "多篇实战帖"
    norm_dom = normalize_market_domain(market_domain)
    norm_elem = normalize_element(primary_type)
    focus_topics = extract_focus_topics(moves)
    epithet = build_auto_epithet(
        norm_elem,
        archetype,
        market_domain=norm_dom,
        focus_topics=focus_topics,
        chrono_label=clock["chrono_label"],
        author_id=str(author_id),
        username=username,
    )
    ability_name = build_auto_ability_name(norm_elem, archetype, author_id=str(author_id), username=username)
    quirk_name = build_auto_quirk_name(clock["chrono_label"], author_id=str(author_id), username=username)
    social_guide = build_auto_social_guide(
        username=username,
        primary_type=norm_elem,
        secondary_type=normalize_element(secondary_type, "") if secondary_type else "",
        market_domain=norm_dom,
        domain_tags=domain_tags,
        habitat_boards=habitat_boards,
        chrono_label=clock["chrono_label"],
        active_span=clock["active_span"],
        total_votes=total_votes,
        total_hulus=total_hulus,
        sample_threads_label=count_label,
        essence_count=essence_count,
        signature_moves=moves,
        tier=rarity_info["code"],
        homework_skipped=homework_skipped,
    )
    one_liner = build_auto_one_liner(
        habitat_boards=habitat_boards,
        market_domain=norm_dom,
        primary_type=norm_elem,
        top_title=top_title,
        archetype=archetype,
        homework_skipped=homework_skipped,
    )

    return {
        "author_id": str(author_id),
        "dex_no": format_dex_no(author_id),
        "username": username,
        "title_epithet": epithet,
        "tier": rarity_info["code"],
        "rarity_detail": rarity_info,
        "market_domain": norm_dom,
        "market_domain_meta": MARKET_DOMAINS[norm_dom],
        "domain_tags": domain_tags,
        "primary_type": norm_elem,
        "secondary_type": normalize_element(secondary_type, "") if secondary_type else "",
        "analysis_depth": "auto_fast",
        "one_liner": one_liner,
        "ability_name": ability_name,
        "ability_desc": ELEMENT_TYPES.get(norm_elem, {}).get("desc", "专注于量化实战策略与经验分享。"),
        "quirk_name": quirk_name,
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
            f"修炼流派：{norm_dom}（{' / '.join(domain_tags)}） ｜ 常驻版块：{' · '.join(habitat_boards)}",
            (
                f"代表作最高单帖：{max_single_votes} 籽（《{top_title}》）"
                if (by_impact and max_single_votes > 0)
                else f"当前收录 {count_label} 篇公开实验记录，点「AI 扩写攻略」可精读正文提炼专属画像"
            ),
        ],
        "tags": [t for t in [norm_dom, norm_elem, secondary_type, habitat_boards[0] if habitat_boards else ""] if t],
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
