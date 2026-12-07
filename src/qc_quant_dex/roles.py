"""Verified QuantClass Forum Special Sovereign Roles (Founder, BigBro, Official Staff, Moderators).

Sourced from public QuantClass forum rule threads:
- #82846 《版主有谁，谁能成为版主》
- #52591 《Big Brother介绍》
- #46214 《论坛版主、帖子加精、及葫芦奖励规则》
- #42288 《邢不行课程助教使用指南》

Also supports live syncing newly added BigBros & Moderators from #82846 via official `qc`,
plus manual badge verification for anonymous moderators (`匿名版主`).
"""

from __future__ import annotations

import copy
import re
from typing import Any

from .config import RARITY_ORDER, RARITY_TIERS, compute_rarity

ROLE_PRIORITY: dict[str, int] = {
    "founder": 4,
    "bigbro": 3,
    "official": 2,
    "moderator": 1,
}

SPECIAL_ROLES: dict[str, dict[str, Any]] = {
    "founder": {
        "code": "founder",
        "label": "创始人 · 彩虹教主",
        "short_label": "👑 创始人",
        "banner": "QUANTCLASS FOUNDER",
        "exclusive_foil": "genesis-crown",
        "exclusive_foil_label": "创世黑金圣光",
        "exclusive_foil_en": "GENESIS CROWN",
        "color": "#fbbf24",
        "accent": "#ef4444",
        "glow": "#f59e0b",
        "bg": "#451a03",
        "tier_floor": "UR",
        "power_bonus": 5000,
        "hp_floor": 380,
        "synergy_bonus": 8,
        "radar_bonus": {"strategy": 10, "engineering": 10, "influence": 10, "stamina": 10, "rigor": 10, "charm": 10},
        "emotion_blessing": "量化小讲堂创世掌门人 · 为全坛派发金银葫芦的领路人，直享 UR 创世虹彩保底、+5000 声望光环与创世黑金圣光专享特效！",
    },
    "bigbro": {
        "code": "bigbro",
        "label": "BIGBRO · 十金传奇",
        "short_label": "🔱 BIGBRO",
        "banner": "TEN-GOLD BIG BROTHER",
        "exclusive_foil": "bigbro-sovereign",
        "exclusive_foil_label": "紫金星穹神冕",
        "exclusive_foil_en": "BIGBRO SOVEREIGN",
        "color": "#f0abfc",
        "accent": "#fbbf24",
        "glow": "#c026d3",
        "bg": "#4a044e",
        "tier_floor": "UR",
        "power_bonus": 2500,
        "hp_floor": 320,
        "synergy_bonus": 7,
        "radar_bonus": {"strategy": 8, "engineering": 6, "influence": 8, "stamina": 8, "rigor": 8, "charm": 10},
        "emotion_blessing": "消耗 10 枚金葫芦铸就的永久牛马船队传奇 Big Brother · 直享 UR 虹彩保底、+2500 十金殿堂加成与紫金星穹神冕专享特效！",
    },
    "official": {
        "code": "official",
        "label": "彩虹官方 · 官方天团",
        "short_label": "🌈 官方",
        "banner": "OFFICIAL QUANTCLASS",
        "exclusive_foil": "rainbow-prism",
        "exclusive_foil_label": "彩虹极光棱镜",
        "exclusive_foil_en": "RAINBOW PRISM",
        "color": "#38bdf8",
        "accent": "#f472b6",
        "glow": "#06b6d4",
        "bg": "#082f49",
        "tier_floor": "SSR",
        "power_bonus": 1000,
        "hp_floor": 260,
        "synergy_bonus": 5,
        "radar_bonus": {"strategy": 5, "engineering": 8, "influence": 8, "stamina": 10, "rigor": 8, "charm": 12},
        "emotion_blessing": "量化小讲堂官方核心与全职助教天团 · 默默答疑运维的论坛基石，直享 SSR 灿金保底、+1000 官方守护加成与彩虹极光棱镜专享特效！",
    },
    "moderator": {
        "code": "moderator",
        "label": "论坛版主 · 镇坛护法",
        "short_label": "🛡️ 版主",
        "banner": "FORUM GUARDIAN",
        "exclusive_foil": "guardian-aegis",
        "exclusive_foil_label": "紫晶圣盾雷闪",
        "exclusive_foil_en": "GUARDIAN AEGIS",
        "color": "#c084fc",
        "accent": "#fbbf24",
        "glow": "#9333ea",
        "bg": "#2e1065",
        "tier_floor": "SSR",
        "power_bonus": 600,
        "hp_floor": 260,
        "synergy_bonus": 5,
        "radar_bonus": {"strategy": 5, "engineering": 4, "influence": 6, "stamina": 5, "rigor": 8, "charm": 9},
        "emotion_blessing": "手握帖子加精与推荐葫芦大权的论坛护法（最重要的是，是个好人）· 直享 SSR 灿金保底、+600 护法声望加成与紫晶圣盾雷闪特效！",
    },
}

FOUNDER_IDS: dict[str, str] = {
    "5091": "量化小讲堂创始人 · 邢不行",
}

BIGBRO_IDS: dict[str, str] = {
    "18837": "十金传奇 BigBro · 尊享版主",   # 周涨停
    "9223": "十金传奇 BigBro · 尊享版主",    # Jacky~
    "26555": "十金传奇 BigBro · 尊享版主",   # Eeeeric
    "50526": "十金传奇 BigBro · 尊享版主",   # frank xue
    "51182": "十金传奇 BigBro · 尊享版主",   # 李鴻飛
    "72961": "十金传奇 BigBro · 尊享版主",   # 冷山
    "25391": "十金传奇 BigBro · 尊享版主",   # 皮蛋瘦肉粥
    "9091": "十金传奇 BigBro · 尊享版主",    # 观宇
    "3566": "十金传奇 BigBro · 尊享版主",    # kusooo
    "54399": "十金传奇 BigBro · 尊享版主",   # dddd
}

OFFICIAL_IDS: dict[str, str] = {
    "95394": "官方核心运营 · 马歇尔",
    "5132": "官方全职助教",
    "2292": "官方全职助教",
    "773": "官方全职助教",
    "6089": "官方助理团队",
    "43772": "官方船队船长",
}

OFFICIAL_USERNAME_RE = re.compile(
    r"^(助教|助理|官方|量化小讲堂|彩虹官方|小助手|船长)[-_\s·:：]?",
    re.IGNORECASE,
)

MODERATOR_IDS: dict[str, str] = {
    "19212": "初代版主",
    "42823": "初代版主",   # 吴一帆
    "5180": "初代版主",
    "52646": "初代版主",
    "45523": "初代版主",
    "18786": "初代版主",
    "43149": "初代版主",   # 学废菌
    "50": "初代版主",
    "3166": "初代版主",
    "1938": "初代版主",
    "39637": "初代版主",
    "7468": "初代版主",
    "52760": "2024.10 届版主",
    "42774": "2024.11 届版主",
    "11575": "2024.12 届版主",
    "39074": "2024.12 届版主",
    "15319": "2024.12 届版主",
    "597": "2024.12 届版主",
    "37137": "2025.02 届版主",
    "2262": "2025.02 届版主",
    "42286": "2025.02 届版主",
    "1442": "2025.02 届版主",
    "49243": "2025.03 届版主",
    "15799": "2025.03 届版主",
    "37761": "2025.03 届版主",
    "4081": "2025.07 届版主",
    "20756": "2025.07 届版主",
    "36879": "2025.07 届版主",
    "39129": "2025.10 届版主",
    "50689": "2025.10 届版主",
    "56759": "2025.10 届版主",
    "334": "2025.10 届版主",
    "34226": "2026.01 届版主",
    "21674": "2026.01 届版主",
    "67316": "2026.01 届版主",
    "7688": "2026.01 届版主",
    "50671": "2026.04 届版主",
    "31675": "2026.04 届版主",
    "51906": "2026.06 届版主",
    "70796": "2026.06 届版主",
    "18483": "2026.06 届版主",
    "58401": "2026.06 届版主",
    "74527": "2026.06 届版主",
    "76475": "2026.06 届版主",
    "2440": "2026.08 届版主",
    "81756": "2026.08 届版主",
    "52084": "2026.08 届版主",
    "72944": "2026.11 届版主",
    "92506": "2026.11 届版主",
    "58838": "2026.12 届版主",
    "85166": "2026.12 届版主",
}

USER_LINK_RE = re.compile(r"\[@?([^\]]+)\]\(https?://bbs\.quantclass\.cn/user/(\d+)\)")
COHORT_HEADER_RE = re.compile(r"(Bigbro|初代版主|20\d{2}年\d{1,2}月[^：:]*版主)", re.IGNORECASE)


def parse_role_roster_from_thread_82846(markdown: str) -> dict[str, dict[str, str]]:
    """Parse live BigBro and Moderator IDs + cohorts directly from official public thread #82846."""
    bigbros: dict[str, str] = {}
    moderators: dict[str, str] = {}
    current_section = "moderator"
    current_cohort = "认证版主"

    for raw_line in (markdown or "").splitlines():
        line = raw_line.strip()
        if not line:
            continue
        if line.startswith("## 谁能成为版主"):
            break
        m_sec = COHORT_HEADER_RE.search(line)
        if m_sec:
            hdr = m_sec.group(1)
            if "bigbro" in hdr.lower():
                current_section = "bigbro"
                current_cohort = "十金传奇 BigBro · 尊享版主"
            elif "初代" in hdr:
                current_section = "moderator"
                current_cohort = "初代版主"
            else:
                current_section = "moderator"
                ym = re.search(r"(20\d{2})年(\d{1,2})月", hdr)
                current_cohort = f"{ym.group(1)}.{int(ym.group(2)):02d} 届版主" if ym else "认证版主"

        for _uname, uid in USER_LINK_RE.findall(line):
            uid = str(uid).strip()
            if not uid:
                continue
            if current_section == "bigbro":
                bigbros[uid] = current_cohort
            else:
                moderators[uid] = current_cohort

    return {"bigbro": bigbros, "moderator": moderators}


def normalize_special_role(value: str | None) -> str:
    raw = (value or "").strip().lower()
    if raw in SPECIAL_ROLES:
        return raw
    aliases = {
        "教主": "founder",
        "创始人": "founder",
        "邢不行": "founder",
        "big brother": "bigbro",
        "bigbrother": "bigbro",
        "big_bro": "bigbro",
        "十金": "bigbro",
        "官方": "official",
        "助教": "official",
        "staff": "official",
        "版主": "moderator",
        "匿名版主": "moderator",
        "mod": "moderator",
    }
    return aliases.get(raw, "")


def resolve_special_role(
    author_id: str | int,
    username: str = "",
    *,
    manual_role: str | None = None,
    dynamic_roster: dict[str, dict[str, str]] | None = None,
) -> dict[str, Any] | None:
    """Determine if an author holds a verified or manually claimed Sovereign Forum Role."""
    aid = str(author_id or "").strip()
    uname = (username or "").strip()

    m_raw = (manual_role or "").strip().lower()
    if m_raw == "none":
        return None
    m_norm = normalize_special_role(m_raw)
    if m_norm:
        meta = dict(SPECIAL_ROLES[m_norm])
        meta["cohort"] = "手动认证 · 匿名/荣誉勋章" if m_norm == "moderator" else meta["label"]
        meta["source"] = "manual"
        return meta

    if aid in FOUNDER_IDS or uname == "邢不行":
        meta = dict(SPECIAL_ROLES["founder"])
        meta["cohort"] = FOUNDER_IDS.get(aid, "量化小讲堂创始人")
        meta["source"] = "official_roster"
        return meta

    dyn_bigbro = (dynamic_roster or {}).get("bigbro") or {}
    if aid in BIGBRO_IDS or aid in dyn_bigbro:
        meta = dict(SPECIAL_ROLES["bigbro"])
        meta["cohort"] = dyn_bigbro.get(aid) or BIGBRO_IDS.get(aid) or "十金传奇 BigBro · 尊享版主"
        meta["source"] = "thread_82846"
        return meta

    if aid in OFFICIAL_IDS or (uname and OFFICIAL_USERNAME_RE.match(uname)):
        meta = dict(SPECIAL_ROLES["official"])
        meta["cohort"] = OFFICIAL_IDS.get(aid, "官方团队 / 全职助教")
        meta["source"] = "official_roster"
        return meta

    dyn_mod = (dynamic_roster or {}).get("moderator") or {}
    if aid in MODERATOR_IDS or aid in dyn_mod:
        meta = dict(SPECIAL_ROLES["moderator"])
        meta["cohort"] = dyn_mod.get(aid) or MODERATOR_IDS.get(aid) or "认证版主"
        meta["source"] = "thread_82846"
        return meta

    return None


def build_sovereign_ex_move(role_meta: dict[str, Any], primary_type: str = "布道系") -> dict[str, Any]:
    """Build the exclusive Sovereign EX Ultimate Move displayed on top of a VIP's moveset."""
    code = str(role_meta.get("code") or "")
    cohort = str(role_meta.get("cohort") or role_meta.get("label") or "")
    if code == "founder":
        return {
            "slot": 0,
            "is_sovereign_move": True,
            "sovereign_badge": "👑 创世 EX 奥义",
            "move_name": "派发金银葫芦 · 创世领航",
            "element": "布道系",
            "power_label": "👑 教主光环 · 终审大权",
            "votes": 0,
            "hulus": 0,
            "is_essence": True,
            "thread_id": "46214",
            "thread_title": "论坛版主、帖子加精、及葫芦奖励规则",
            "url": "https://bbs.quantclass.cn/thread/46214",
            "effect": "量化小讲堂总舵主专属神技：执掌选股/选币/巴菲特体系与全坛金银葫芦终审大权，一句话点亮无数人的量化之路。",
        }
    if code == "bigbro":
        return {
            "slot": 0,
            "is_sovereign_move": True,
            "sovereign_badge": "🔱 十金 EX 奥义",
            "move_name": "十金葫芦铸冕 · 永久船队提名",
            "element": primary_type or "多因子系",
            "power_label": "🔱 10金传奇 · 永久殿堂",
            "votes": 0,
            "hulus": 0,
            "is_essence": True,
            "thread_id": "52591",
            "thread_title": "Big Brother介绍（消耗10个金葫芦永久加入牛马船队）",
            "url": "https://bbs.quantclass.cn/thread/52591",
            "effect": "消耗 10 枚金葫芦解锁的论坛传奇奥义：畅游全部牛马船队、自带版主加精席位与牛马评奖提名权。",
        }
    if code == "official":
        return {
            "slot": 0,
            "is_sovereign_move": True,
            "sovereign_badge": "🌈 官方 EX 奥义",
            "move_name": "全天候远程救火 · 彩虹护航",
            "element": "工程系",
            "power_label": "🌈 官方天团 · 全坛守护",
            "votes": 0,
            "hulus": 0,
            "is_essence": True,
            "thread_id": "42288",
            "thread_title": "邢不行课程助教使用指南",
            "url": "https://bbs.quantclass.cn/thread/42288",
            "effect": "全职助教与官方核心专属神技：10 分钟远程排错、代码调优与日常生态运维，稳稳托底每一位同学的实战成长。",
        }
    return {
        "slot": 0,
        "is_sovereign_move": True,
        "sovereign_badge": "🛡️ 版主 EX 奥义",
        "move_name": "慧眼加精拾遗 · 推荐金银葫芦",
        "element": primary_type or "多因子系",
        "power_label": f"🛡️ {cohort} · 加精护法",
        "votes": 0,
        "hulus": 0,
        "is_essence": True,
        "thread_id": "82846",
        "thread_title": "版主有谁，谁能成为版主",
        "url": "https://bbs.quantclass.cn/thread/82846",
        "effect": f"镇坛护法（{cohort}）专属神技：手握帖子加精与推荐金银葫芦大权，慧眼发掘被埋没的高质量实战好帖，守护论坛纯粹氛围。",
    }


def build_sovereign_guide_spotlight(role_meta: dict[str, Any], username: str) -> dict[str, Any]:
    """Build role-specific VIP social guide spotlight (how to connect & interact with this legend)."""
    code = str(role_meta.get("code") or "")
    cohort = str(role_meta.get("cohort") or role_meta.get("label") or "")
    if code == "founder":
        return {
            "badge": "👑 创世领航专属攻略",
            "title": f"如何与量化小讲堂掌门人「{username}」高效同频",
            "summary": (
                f"{username} 作为量化小讲堂创始人，亲自把关课程体系、论坛版主与全坛金银葫芦终审（自己发葫芦但不给自己算葫芦，因此基础帖面葫芦数远低于真实殿堂影响力！）。"
                f"除了实战框架外，他的《逐年读巴菲特》系列与社区建设帖极具长期主义洞察。"
            ),
            "perks": [
                "想被教主亲自翻牌：在策略分享会写出逻辑扎实、有样本外验证或真诚踩坑复盘的硬核帖，最容易拿到加精与金银葫芦！",
                "聊长期复利与巴菲特年表、分享实盘心路，或私信反馈课程体验/给靠谱助教加鸡腿，都是最直接的破冰通道。",
                "提问讲究简洁直奔本质——先说清自己已验证的假设和卡点，能收获一针见血的体系级点拨。",
            ],
        }
    if code == "bigbro":
        return {
            "badge": "🔱 十金传奇专属攻略",
            "title": f"如何向十金葫芦 BigBro「{username}」深度切磋",
            "summary": (
                f"{username} 是实打实消耗过 10 枚金葫芦（折合 1000 银葫芦！）加冕的永久牛马船队传奇 Big Brother，"
                f"自动拥有论坛版主权限与牛马研究评奖提名权——属于量化小论坛最稀缺的顶层实战派殿堂人物。"
            ),
            "perks": [
                "切磋优先带硬货：把你的因子 ICIR、实盘滑点对账或极端行情风控对比表摆出来请教，十金大佬一眼就能指出关键盲区。",
                "在牛马船队课题或策略分享会评论区跟进 TA 的核心思路做增量实验，是最容易和 BigBro 建立长期战友关系的路径。",
                "写高含金量原创长帖时，不妨诚恳 @ 请教思路，收获 BigBro 的点评与推荐几乎等于拿到精华通行证！",
            ],
        }
    if code == "official":
        return {
            "badge": "🌈 官方天团专属攻略",
            "title": f"高效对接彩虹官方天团「{username}」的正确姿势",
            "summary": (
                f"{username} 属于量化小讲堂官方核心/全职助教天团（{cohort}），平时把大量时间投入在远程排错、日常答疑、规则维护与社区基建上，"
                f"是让整个论坛丝滑运转的幕后王牌。"
            ),
            "perks": [
                "黄金响应时段（参照 #42288）：上午 09:30–12:00、下午 13:30–18:30、晚间 20:30–22:00 集中答疑效率最高。",
                "遇到环境/框架报错直接贴全报错栈、Python 版本与 config 片段，复杂实操问题可直接约语音或 10 分钟远程救火。",
                "如果被帮到省下大把时间，别忘了点个赞或去给教主反馈加鸡腿，情绪价值拉满！",
            ],
        }
    return {
        "badge": "🛡️ 镇坛护法专属攻略",
        "title": f"认识论坛守护者「{username}」（{cohort}）与冲精秘籍",
        "summary": (
            f"{username} 是经邢不行亲自邀请的论坛{cohort}（正如 #46214 所说：入选版主最重要的标准是『是个好人』），"
            f"手握帖子加精与推荐金银葫芦大权，长期在一线发掘被埋没的优质实战贴。"
        ),
        "perks": [
            "了解版主审帖口味：逻辑闭环、实盘/样本外不报喜不报忧、代码附件干净可复现的帖子最受版主青睐，极易触发加精与高额葫芦推荐。",
            "多在 TA 的代表作楼层里交流复现细节或补充边缘场景测试，既能学到硬核功底又能结识论坛核心护法。",
            "年底「葫芦直播」还会专门表彰拾遗和首评贡献突出的版主——遇到好版主的精准点评记得顺手致谢！",
        ],
    }


def apply_sovereign_bonuses(card: dict[str, Any], role_meta: dict[str, Any] | None) -> dict[str, Any]:
    """Idempotently apply (or cleanly revert) 4-dimension Sovereign VIP bonuses:
    1) Rarity floor + transparent power & HP boost (Founder/BigBro -> UR, Official/Mod -> >= SSR);
    2) 6D Radar elevation (stored from immutable `_base_radar` so repeated calls never stack);
    3) Exclusive EX Sovereign Ultimate Move at Slot 0;
    4) Sovereign Social Guide Spotlight inside `social_guide`.
    """
    st = card.get("sample_stats") or {}
    votes = int(st.get("total_votes") or 0)
    vis_hulus = int(st.get("total_hulus") or 0)
    cal = card.get("manual_hulu_override")
    is_cal = isinstance(cal, dict) and bool(cal.get("active", True))
    if is_cal:
        hulus = max(0, int(cal.get("gold") or 0) * 100 + int(cal.get("silver") or 0))
    else:
        hulus = vis_hulus
    max_v = int(st.get("max_single_votes") or 0)
    base_rar = compute_rarity(
        votes,
        hulus,
        max_v,
        visible_thread_hulus=vis_hulus,
        is_calibrated=is_cal,
    )

    # Preserve immutable base radar so toggling/hydrating never stacks infinitely
    if not isinstance(card.get("_base_radar"), dict) or not card["_base_radar"]:
        card["_base_radar"] = copy.deepcopy(card.get("radar") or {
            "strategy": 70, "engineering": 70, "influence": 70, "stamina": 70, "rigor": 70, "charm": 70,
        })
    base_radar = dict(card["_base_radar"])

    # Clean out any old sovereign EX move before re-attaching
    real_moves = [m for m in (card.get("signature_moves") or []) if not m.get("is_sovereign_move")]

    if not role_meta:
        card["special_role"] = ""
        card["special_role_meta"] = None
        card["tier"] = base_rar["code"]
        card["tier_meta"] = base_rar["meta"]
        card["rarity_detail"] = base_rar
        card["radar"] = base_radar
        card["signature_moves"] = real_moves
        sg = card.get("social_guide")
        if isinstance(sg, dict):
            sg.pop("sovereign_spotlight", None)
        return card

    code = str(role_meta.get("code") or "")
    power_bonus = int(role_meta.get("power_bonus") or 0)
    hp_floor = int(role_meta.get("hp_floor") or 260)
    tier_floor = str(role_meta.get("tier_floor") or "SSR")
    radar_bonus = role_meta.get("radar_bonus") or {}

    # 1. Rarity & Power & HP Boost (keep factual votes/hulus untouched, show transparent VIP bonus!)
    boosted_power = int(base_rar["power_score"]) + power_bonus
    # Re-evaluate tier from boosted power AND enforce tier_floor
    if boosted_power >= 2500 or hulus >= 200:
        eff_code = "UR"
    elif boosted_power >= 1000 or hulus >= 100:
        eff_code = "SSR"
    elif boosted_power >= 300 or hulus >= 30:
        eff_code = "SR"
    elif boosted_power >= 60 or hulus >= 6:
        eff_code = "R"
    else:
        eff_code = "N"

    if RARITY_ORDER.index(eff_code) < RARITY_ORDER.index(tier_floor):
        eff_code = tier_floor

    idx = RARITY_ORDER.index(eff_code)
    next_code = RARITY_ORDER[idx + 1] if idx + 1 < len(RARITY_ORDER) else None
    cur_min = int(RARITY_TIERS[eff_code]["min_power"])
    next_min = int(RARITY_TIERS[next_code]["min_power"]) if next_code else cur_min
    progress_pct = (
        max(12, min(99, int(round((boosted_power - cur_min) / (next_min - cur_min) * 100))))
        if (next_code and next_min > cur_min)
        else 100
    )

    hp_cap = 380 if code == "founder" else 360
    raw_boosted_hp = int(round((60 + (boosted_power ** 0.5) * 4.5) / 10.0)) * 10
    boosted_hp = max(hp_floor, min(hp_cap, raw_boosted_hp))

    rar = dict(base_rar)
    rar["code"] = eff_code
    rar["meta"] = RARITY_TIERS[eff_code]
    rar["base_power_score"] = base_rar["power_score"]
    rar["power_score"] = boosted_power
    rar["hp"] = boosted_hp
    rar["next_code"] = next_code
    rar["next_threshold"] = next_min if next_code else None
    rar["progress_pct"] = progress_pct
    rar["role_bonus"] = {
        "role": code,
        "label": role_meta.get("short_label", ""),
        "power_bonus": power_bonus,
        "tier_floor": tier_floor,
    }
    rar["formula_text"] = (
        f"{base_rar['formula_text'].split(' = ')[0]} + {role_meta.get('short_label', '尊享')}(+{power_bonus}) = {boosted_power}"
    )

    card["special_role"] = code
    card["special_role_meta"] = role_meta
    card["tier"] = eff_code
    card["tier_meta"] = RARITY_TIERS[eff_code]
    card["rarity_detail"] = rar

    # 2. 6D Radar Sovereign Elevation
    cap_max = 99 if code in ("founder", "bigbro") else 98
    card["radar"] = {
        k: max(60, min(cap_max, int(base_radar.get(k, 70)) + int(radar_bonus.get(k, 0))))
        for k in ("strategy", "engineering", "influence", "stamina", "rigor", "charm")
    }

    # 3. Exclusive EX Sovereign Move prepended at Slot 0 (preserve real top 4 moves underneath)
    ex_move = build_sovereign_ex_move(role_meta, str(card.get("primary_type") or "布道系"))
    card["signature_moves"] = [ex_move, *real_moves[:4]]

    # 4. Social Guide Sovereign Spotlight
    sg = card.get("social_guide")
    if isinstance(sg, dict):
        sg["sovereign_spotlight"] = build_sovereign_guide_spotlight(role_meta, str(card.get("username") or ""))

    return card
