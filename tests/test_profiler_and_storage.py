"""Unit tests for profiler, 24h bio-clock, dual-card synergy, storage, and exporter."""

from __future__ import annotations

from pathlib import Path

from qc_quant_dex.config import compute_rarity, format_hulu_breakdown
from qc_quant_dex.exporter import export_dex_collection, render_forum_share_markdown
from qc_quant_dex.profiler import (
    build_auto_profile,
    compute_synergy,
    extract_bio_clock,
    infer_elements,
    infer_market_domain,
    is_water_reply,
)
from qc_quant_dex.public_profile import build_vote_dna, parse_public_user_payload
from qc_quant_dex.storage import QuantDexStorage


def test_bio_clock_detects_late_night_chronotype() -> None:
    threads = [
        {"id": "1", "created_at": "2026-01-07T01:26:34+08:00"},
        {"id": "2", "created_at": "2026-07-22T01:52:51+08:00"},
        {"id": "3", "created_at": "2025-07-21T02:44:51+08:00"},
        {"id": "4", "created_at": "2025-06-23T03:18:46+08:00"},
        {"id": "5", "created_at": "2025-08-17T19:35:15+08:00"},
    ]
    clock = extract_bio_clock(threads)
    assert clock["hour_hist"][1] == 2
    assert clock["hour_hist"][2] == 1
    assert clock["hour_hist"][3] == 1
    assert "深夜修仙" in clock["chrono_label"]
    assert clock["active_span"] == "2025.06 — 2026.07"


def test_infer_elements_and_water_reply_filter() -> None:
    threads = [
        {"id": "10", "title": "B圈选币回测框架-非侵入式polars加速外挂", "vote_count": 100, "is_essence": True},
        {"id": "11", "title": "【策略分享】窜天猴：低相关防守型空头策略", "vote_count": 30, "is_essence": False},
    ]
    p, s = infer_elements(threads)
    assert p == "工程系"
    assert s == "空头系"

    assert is_water_reply("666")
    assert is_water_reply("太强了，老板！")
    assert not is_water_reply("我在用这个方法实盘时发现给过滤因子也加上钩子，空头回撤能显著降低。")


def test_seed_hulu_five_tier_rarity_ladder() -> None:
    # Hulu-dominant rarity: PWR = hulus * 10 + round(votes * 0.2)
    assert compute_rarity(2060, 291)["code"] == "UR"
    assert compute_rarity(1427, 130)["code"] == "SSR"
    assert compute_rarity(1427, 130)["hulu_short"] == "1金30银"
    hb = format_hulu_breakdown(130)
    assert hb["gold"] == 1 and hb["silver"] == 30 and hb["total_silver"] == 130
    assert compute_rarity(300, 35)["code"] == "SR"
    assert compute_rarity(80, 10)["code"] == "R"
    assert compute_rarity(18, 0)["code"] == "N"

    # Market domain inference (A股 / B圈 / 科学家 / AB双修 / B科双修 / A科双修 / AB科三修) + homework exclusion!
    assert infer_market_domain([{"title": "A股小市值选股与北交所ETF轮动", "category_name": "选股"}])[0] == "A股"
    assert infer_market_domain([{"title": "B圈永续合约资金费率与选币空头", "category_name": "中性船队"}])[0] == "B圈"
    assert infer_market_domain([{"title": "科学家船队：大模型Agent自动化投研", "category_name": "科学家船队"}])[0] == "科学家"
    # Homework A-share post should NOT turn a pure B圈 author into AB双修!
    assert infer_market_domain([
        {"title": "B圈马代策略查看器升级", "vote_count": 373, "hulu_count": 18, "is_essence": True},
        {"title": "B圈选币Polars加速外挂", "vote_count": 100, "hulu_count": 22, "is_essence": True},
        {"title": "保温杯错期多空外挂", "vote_count": 239, "hulu_count": 22, "is_essence": True},
        {"title": "【测试同学-任务2】基于AH价差与小市值轮动策略", "vote_count": 5, "hulu_count": 0, "is_essence": False, "category_name": "风火轮动-1期"},
    ])[0] == "B圈"
    # Genuine AB双修 (2+ A股 & 2+ B圈 substantive posts)
    assert infer_market_domain([
        {"title": "古法中性选币动量策略", "vote_count": 900, "hulu_count": 40, "is_essence": True},
        {"title": "B圈中性鸡尾酒策略", "vote_count": 400, "hulu_count": 28, "is_essence": True},
        {"title": "大A量化最靓的仔——成交额因子", "vote_count": 350, "hulu_count": 28, "is_essence": True},
        {"title": "赚大A的钱——流动性择时", "vote_count": 250, "hulu_count": 25, "is_essence": True},
    ])[0] == "AB双修"


def test_auto_profile_truncation_label_and_storage_export(tmp_path: Path) -> None:
    store = QuantDexStorage(tmp_path / "dex.db")
    # Default starter preset NO.005091 邢不行 is auto-seeded as UR Founder
    seeded = store.list_profiles()
    assert len(seeded) == 1
    assert seeded[0]["author_id"] == "5091"
    assert seeded[0]["dex_no"] == "NO.005091"
    assert seeded[0]["tier"] == "UR"
    assert seeded[0]["special_role"] == "founder"
    assert seeded[0]["market_domain"] == "AB双修"
    assert len((seeded[0].get("social_guide") or {}).get("overview", "")) > 120

    # Avatar persistence and slim-snapshot stripping
    updated_av = store.update_avatar("5091", "data:image/png;base64,iVBORw0KGgo=")
    assert updated_av is not None and updated_av["avatar_data_url"].startswith("data:image/png")
    slim = store.list_profiles(include_avatar=False)
    assert slim[0]["has_avatar"] is True
    assert slim[0]["avatar_data_url"] == ""

    sample_threads = [
        {
            "id": "39527",
            "title": "【4w字长文】深入浅出-保温杯：选币因子挖掘方法论",
            "created_at": "2024-04-10T10:20:00+08:00",
            "vote_count": 820,
            "hulu_count": 35,
            "is_essence": True,
            "category": {"id": 1, "name": "策略分享会"},
            "snippet": "系统梳理选币因子构造、算子组合与防过拟合框架。",
        },
        {
            "id": "41200",
            "title": "截面动量因子分箱与IC衰减复盘",
            "created_at": "2025-02-14T11:05:00+08:00",
            "vote_count": 210,
            "hulu_count": 12,
            "is_essence": True,
            "category": {"id": 1, "name": "策略分享会"},
            "snippet": "探讨不同持仓周期下的RankIC衰减。",
        },
    ]
    auto_card = build_auto_profile(
        author_id="10086",
        username="测试因子大佬",
        threads=sample_threads,
        has_more_sample=True,
    )
    assert auto_card["sample_stats"]["sample_threads_label"] == "2+"
    # 47 hulus * 10 + 1030 * 0.2 = 676 -> SR
    assert auto_card["tier"] == "SR"
    store.upsert_profile(auto_card)

    # AI deep upgrade preserves factual sample_stats & hour_hist & authoritative rarity
    upgraded = store.upsert_profile({
        "author_id": "10086",
        "username": "测试因子大佬",
        "title_epithet": "元因子布道师",
        "tier": "SR",
        "primary_type": "多因子系",
        "secondary_type": "布道系",
        "analysis_depth": "ai_deep",
        "one_liner": "擅长用四万字长文把因子底层逻辑讲透的方法论导师。",
        "ability_name": "元因子拆解",
        "ability_desc": "从算子本质审视量价特征。",
    })
    assert upgraded["sample_stats"]["total_votes"] == 1030
    assert upgraded["tier"] == "SR"
    assert sum(upgraded["hour_hist"]) == 2

    synergy = compute_synergy(seeded[0], upgraded)
    assert len(synergy["roadmap"]) >= 3

    exp = export_dex_collection([seeded[0], upgraded], fmt="both", output_dir=str(tmp_path / "out"))
    assert exp["ok"] is True
    assert exp["exported_count"] == 2
    assert any(f.endswith(".html") for f in exp["files"])
    assert any(f.endswith(".md") for f in exp["files"])
    share_md = render_forum_share_markdown(upgraded)
    assert "NO.010086" in share_md
    assert "彩虹小图鉴" in share_md

    # AI-authored reading_order with non-standard keys ({order, reason, thread_id}) auto-normalizes from signature_moves!
    ai_card = store.upsert_profile({
        "author_id": "56674",
        "username": "vchanren",
        "title_epithet": "热搜反指打脸验证官",
        "primary_type": "择时系",
        "analysis_depth": "ai_deep",
        "one_liner": "专注事件回测与日内择时的实战派。",
        "ability_name": "反指验证",
        "ability_desc": "用数据检验市场情绪假设。",
        "signature_moves": [
            {
                "slot": 1,
                "move_name": "微博热搜事件回测",
                "element": "择时系",
                "power_label": "432 籽 · 23 葫芦",
                "votes": 432,
                "hulus": 23,
                "is_essence": True,
                "thread_id": "75793",
                "thread_title": "大A上微博热搜，是不是该跑路了【上榜生策略】",
                "url": "https://bbs.quantclass.cn/thread/75793",
                "effect": "事件驱动回测验证。",
            }
        ],
        "social_guide": {
            "overview": "长文介绍",
            "icebreakers": ["聊聊热搜反指实测"],
            "ask_tips": "带数据提问",
            "collab_style": "适合择时互补",
            "reading_order": [
                {"order": 1, "reason": "最代表性的一篇，看假设被打脸的完整研究过程", "thread_id": "75793"},
            ],
        },
    })
    rd0 = ai_card["social_guide"]["reading_order"][0]
    assert rd0["step"] == 1
    assert rd0["label"] == "入门破冰"
    assert rd0["title"] == "大A上微博热搜，是不是该跑路了【上榜生策略】"
    assert rd0["url"] == "https://bbs.quantclass.cn/thread/75793"
    assert rd0["power_label"] == "432 籽 · 23 葫芦"
    assert "打脸" in rd0["reason"]

    # Grounded peer copywriting for 0-seed/0-hulu N-tier trainers (zero cringe praise!)
    peer_card = build_auto_profile(
        author_id="41911",
        username="茶里芒果",
        threads=[
            {
                "id": "81001",
                "title": "【茶里芒果】小市值成长基本面优化_49.62%_-51.01%_0.97",
                "category": {"id": 50, "name": "选股策略小组-1期-2024"},
                "created_at": "2024-12-10T15:30:00+08:00",
                "vote_count": 0,
                "hulu_count": 0,
                "is_essence": False,
                "snippet": "策略在2019年后的表现还是比单一小市值稳健",
            },
            {
                "id": "81002",
                "title": "【查理芒果】基于成交额缩波、市值和Ret因子构建的选股策略_71.11%_-45.18%_1.64",
                "category": {"id": 51, "name": "2号选股策略小组-1期-2025"},
                "created_at": "2025-03-10T16:20:00+08:00",
                "vote_count": 0,
                "hulu_count": 0,
                "is_essence": False,
                "snippet": "过滤科创板及4月季节性",
            },
        ],
    )
    assert peer_card["tier"] == "N"
    assert peer_card["title_epithet"]
    assert not any(w in peer_card["title_epithet"] for w in ("宗师", "大佬", "神", "统领", "掌门"))
    assert peer_card["ability_name"] and not peer_card["ability_name"].endswith("专精")
    assert peer_card["quirk_name"] != "出没节律"
    ov = peer_card["social_guide"]["overview"]
    assert "0 篇精华帖" not in ov
    assert "广受好评" not in ov
    assert "（0 籽）" not in ov
    assert "同路战友" in ov
    assert "小市值" in ov
    assert peer_card["signature_moves"][0]["power_label"] == "实验记录"

    # Rich v3 epithet engine produces diverse, quant-native titles instead of colliding on one string
    diverse_titles = {
        build_auto_profile(
            author_id=str(70000 + i),
            username=f"选手{i}",
            threads=[
                {
                    "id": str(90000 + i),
                    "title": title,
                    "created_at": ts,
                    "vote_count": 120,
                    "hulu_count": 12,
                    "is_essence": True,
                }
            ],
        )["title_epithet"]
        for i, (title, ts) in enumerate([
            ("B圈永续空头防轧空与负资费防守策略", "2026-08-01T20:00:00+08:00"),
            ("A股小市值选股与微盘过滤实验", "2026-08-02T14:00:00+08:00"),
            ("彩虹MCP智能体与Agent自动化投研插件", "2026-08-03T02:15:00+08:00"),
            ("Polars非侵入式回测加速外挂框架", "2026-08-04T21:30:00+08:00"),
            ("风火轮ETF轮动风格切换实战", "2026-08-05T09:25:00+08:00"),
        ])
    }
    assert len(diverse_titles) >= 4


def test_public_profile_and_vote_dna_parser() -> None:
    user_payload = {
        "data": {
            "id": "50",
            "attributes": {
                "username": "gcouple.J",
                "userType": 4,
                "honoraryTitle": None,
                "voteRecordCount": 61,
                "avatarUrl": "https://bbs.quantclass.cn/storage/avatars/000/00/00/50.png",
                "hulu": {"gold": 20, "gold_cum": 20, "silver": 14, "silver_cum": 1023, "platinum": 1},
            },
        }
    }
    parsed = parse_public_user_payload(user_payload)
    assert parsed is not None
    assert parsed["platinum_hulus"] == 1
    assert parsed["total_silver_verified"] == 2014
    assert parsed["verified_gold"] == 20 and parsed["verified_silver"] == 14
    assert parsed["avatar_url"].startswith("https://bbs.quantclass.cn/")

    votes_payload = {
        "data": [
            {
                "id": "89489",
                "attributes": {"title": "谁说仅合约域没有好的空头策略？", "voteCount": 356, "isEssence": True, "createdAt": "2026-09-19T12:00:00+08:00"},
                "relationships": {"user": {"data": {"id": "92506"}}, "category": {"data": {"id": "1"}}},
            },
            {
                "id": "96197",
                "attributes": {"title": "【开源分享】AI量化研报自动抓取流水线", "voteCount": 155, "isEssence": False, "createdAt": "2026-12-05T12:00:00+08:00"},
                "relationships": {"user": {"data": {"id": "39637"}}, "category": {"data": {"id": "1"}}},
            },
        ],
        "included": [
            {"type": "users", "id": "92506", "attributes": {"username": "杯莫停"}},
            {"type": "users", "id": "39637", "attributes": {"username": "我要吃汉堡啊"}},
            {"type": "categories", "id": "1", "attributes": {"name": "策略分享会"}},
        ],
    }
    dna = build_vote_dna(
        author_id="42467",
        username="李和邪",
        own_domain="B圈",
        own_element="工程系",
        vote_record_count=322,
        votes_payload=votes_payload,
    )
    assert dna["vote_record_count"] == 322
    assert dna["sample_voted_count"] == 2
    assert dna["top_voted_authors"][0]["username"] in ("杯莫停", "我要吃汉堡啊")
    assert "322 次投籽" in dna["contrast_insight"]
