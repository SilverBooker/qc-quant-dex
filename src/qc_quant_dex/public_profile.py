"""Public unauthenticated QuantClass BBS profile & Vote-DNA reader (0 qc quota cost).

Reads strictly public read-only JSON endpoints exposed by bbs.quantclass.cn without
attaching any credentials, cookies, or private session tokens:
  - GET https://bbs.quantclass.cn/api/users/<author_id>
  - GET https://bbs.quantclass.cn/api/threads?...&filter[voteUserId]=<author_id>&filter[voteRecords]=1
"""

from __future__ import annotations

import json
import shutil
import ssl
import subprocess
import urllib.parse
import urllib.request
from collections import Counter
from datetime import datetime, timezone
from typing import Any

from .profiler import infer_elements, infer_market_domain

PUBLIC_USER_API = "https://bbs.quantclass.cn/api/users/{author_id}"
PUBLIC_VOTES_API = "https://bbs.quantclass.cn/api/threads"
TRUSTED_AVATAR_HOSTS = (
    "bbs.quantclass.cn",
    "bbs-quantclass-cn-1253788117.file.myqcloud.com",
)


def _ssl_context() -> ssl.SSLContext:
    try:
        import certifi  # type: ignore[import-not-found]

        return ssl.create_default_context(cafile=certifi.where())
    except Exception:
        return ssl.create_default_context()


def _http_get_json(url: str, *, timeout_sec: int = 7) -> dict[str, Any] | None:
    """Fetch a public unauthenticated JSON URL with macOS/proxy-friendly curl fallback."""
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (compatible; qc-quant-dex/3.2)",
            "Accept": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout_sec, context=_ssl_context()) as resp:
            raw = resp.read(2_500_000).decode("utf-8", errors="replace")
            data = json.loads(raw)
            return data if isinstance(data, dict) else None
    except Exception:
        pass

    curl_bin = shutil.which("curl")
    if not curl_bin:
        return None
    try:
        proc = subprocess.run(
            [curl_bin, "-sS", "-L", "--max-time", str(timeout_sec), "-H", "Accept: application/json", url],
            capture_output=True,
            text=True,
            timeout=timeout_sec + 2,
        )
        if proc.returncode != 0 or not proc.stdout.strip():
            return None
        data = json.loads(proc.stdout)
        return data if isinstance(data, dict) else None
    except Exception:
        return None


def parse_public_user_payload(payload: dict[str, Any]) -> dict[str, Any] | None:
    """Normalize public /api/users/<id> JSON payload into verified profile fields."""
    data = payload.get("data")
    if not isinstance(data, dict):
        return None
    attrs = data.get("attributes")
    if not isinstance(attrs, dict):
        return None

    uid = str(data.get("id") or "").strip()
    username = str(attrs.get("username") or "").strip()
    avatar_raw = str(attrs.get("avatarUrl") or "").strip()
    avatar_url = ""
    if avatar_raw.startswith("https://"):
        host = (urllib.parse.urlparse(avatar_raw).hostname or "").lower()
        if any(host == th or host.endswith("." + th) for th in TRUSTED_AVATAR_HOSTS):
            avatar_url = avatar_raw

    user_type = int(attrs.get("userType") or 0)
    honorary_title = str(attrs.get("honoraryTitle") or "").strip()
    vote_record_count = max(0, int(attrs.get("voteRecordCount") or 0))

    hulu_raw = attrs.get("hulu") if isinstance(attrs.get("hulu"), dict) else {}
    gold_now = max(0, int(hulu_raw.get("gold") or 0))
    gold_cum = max(0, int(hulu_raw.get("gold_cum") or 0))
    silver_now = max(0, int(hulu_raw.get("silver") or 0))
    silver_cum = max(0, int(hulu_raw.get("silver_cum") or 0))
    platinum = max(0, int(hulu_raw.get("platinum") or 0))
    total_silver_verified = max(silver_cum, gold_cum * 100 + silver_now, gold_now * 100 + silver_now)

    return {
        "author_id": uid,
        "username": username,
        "avatar_url": avatar_url,
        "user_type": user_type,
        "honorary_title": honorary_title,
        "vote_record_count": vote_record_count,
        "platinum_hulus": platinum,
        "gold_cum": gold_cum,
        "silver_cum": silver_cum,
        "total_silver_verified": total_silver_verified,
        "verified_gold": total_silver_verified // 100,
        "verified_silver": total_silver_verified % 100,
    }


def build_vote_dna(
    *,
    author_id: str,
    username: str,
    own_domain: str,
    own_element: str,
    vote_record_count: int,
    votes_payload: dict[str, Any] | None,
) -> dict[str, Any]:
    """Build structured Vote-DNA taste profile from public vote records."""
    raw_items = (votes_payload or {}).get("data") if isinstance(votes_payload, dict) else []
    included = (votes_payload or {}).get("included") if isinstance(votes_payload, dict) else []

    inc_users: dict[str, str] = {}
    inc_cats: dict[str, str] = {}
    for inc in included or []:
        if not isinstance(inc, dict):
            continue
        itype = inc.get("type")
        iid = str(inc.get("id") or "")
        iattrs = inc.get("attributes") or {}
        if itype == "users" and iid:
            inc_users[iid] = str(iattrs.get("username") or "").strip()
        elif itype == "categories" and iid:
            inc_cats[iid] = str(iattrs.get("name") or "").strip()

    normalized_threads: list[dict[str, Any]] = []
    author_counter: Counter[tuple[str, str]] = Counter()
    recent_voted: list[dict[str, Any]] = []

    for item in raw_items or []:
        if not isinstance(item, dict):
            continue
        tid = str(item.get("id") or "").strip()
        attrs = item.get("attributes") or {}
        rels = item.get("relationships") or {}
        title = str(attrs.get("title") or "").strip()
        if not tid or not title:
            continue
        uid = str(((rels.get("user") or {}).get("data") or {}).get("id") or "").strip()
        cid = str(((rels.get("category") or {}).get("data") or {}).get("id") or "").strip()
        uname = inc_users.get(uid) or ""
        cname = inc_cats.get(cid) or "量化小论坛"
        votes = int(attrs.get("voteCount") or attrs.get("votedCount") or 0)
        is_ess = bool(attrs.get("isEssence"))
        created = str(attrs.get("createdAt") or "")

        normalized_threads.append({
            "id": tid,
            "title": title,
            "category_name": cname,
            "vote_count": votes,
            "hulu_count": 0,
            "is_essence": is_ess,
            "created_at": created,
            "snippet": "",
        })
        if uid and uname and uid != str(author_id):
            author_counter[(uid, uname)] += 1

        if len(recent_voted) < 5:
            recent_voted.append({
                "thread_id": tid,
                "title": title,
                "author_id": uid,
                "author": uname or f"坛友#{uid}",
                "category": cname,
                "votes": votes,
                "is_essence": is_ess,
                "created_at": created[:10],
                "url": f"https://bbs.quantclass.cn/thread/{tid}",
            })

    sample_n = len(normalized_threads)
    if sample_n > 0:
        pref_dom, _ = infer_market_domain(normalized_threads)
        pref_elem, pref_sec = infer_elements(normalized_threads)
        essence_ratio = round(sum(1 for t in normalized_threads if t.get("is_essence")) / sample_n, 2)
    else:
        pref_dom, pref_elem, pref_sec, essence_ratio = "", "", "", 0.0

    top_authors = [
        {"author_id": uid, "username": uname, "count": cnt}
        for (uid, uname), cnt in author_counter.most_common(4)
    ]

    # Grounded contrast / taste insight (never says "投了N颗籽", only "投籽次数")
    fav_str = "、".join(a["username"] for a in top_authors[:2])
    if sample_n == 0 and vote_record_count == 0:
        insight = f"{username} 目前在公开区尚未留下投籽记录，属于更偏低调潜水或线下交流的神秘派。"
    elif sample_n == 0:
        insight = f"{username} 累计送出 {vote_record_count} 次投籽认可（近期投籽多位于受限或内部版块）。"
    elif pref_elem and own_element and pref_elem != own_element:
        fav_tail = f"，近期最常给 {fav_str} 投籽" if fav_str else ""
        insight = (
            f"发帖主攻「{own_element}」，但公开投籽 DNA 更偏爱「{pref_dom} · {pref_elem}」"
            f"（累计送出 {vote_record_count} 次投籽{fav_tail}），典型「跨视角汲取养分」型选手！"
        )
    else:
        fav_tail = f"，最常赏识 {fav_str} 等作者的分享" if fav_str else ""
        insight = (
            f"知行合一型品味：累计送出 {vote_record_count} 次投籽，在公开样本中高度青睐「{pref_dom} · {pref_elem}」"
            f"（精华占比 {int(essence_ratio * 100)}%{fav_tail}），聊这些实战话题秒破冰！"
        )

    return {
        "vote_record_count": vote_record_count,
        "sample_voted_count": sample_n,
        "preferred_domain": pref_dom,
        "preferred_element": pref_elem,
        "preferred_secondary": pref_sec,
        "essence_ratio": essence_ratio,
        "top_voted_authors": top_authors,
        "recent_voted": recent_voted,
        "contrast_insight": insight,
        "synced_at": datetime.now(timezone.utc).isoformat(),
    }


def fetch_public_profile_and_vote_dna(
    author_id: str,
    *,
    own_domain: str = "B圈",
    own_element: str = "多因子系",
    fallback_username: str = "",
    vote_limit: int = 20,
    timeout_sec: int = 7,
) -> dict[str, Any] | None:
    """Fetch public profile + recent voted threads for numeric `author_id` (0 qc quota)."""
    aid = str(author_id or "").strip()
    if not aid.isdigit():
        return None

    user_payload = _http_get_json(PUBLIC_USER_API.format(author_id=aid), timeout_sec=timeout_sec)
    if not user_payload:
        return None
    profile_info = parse_public_user_payload(user_payload)
    if not profile_info:
        return None

    params = urllib.parse.urlencode({
        "filter[isDeleted]": "no",
        "filter[isDisplay]": "yes",
        "filter[type]": "0,1,2,3,4,6",
        "sort": "-createdAt",
        "page[number]": "1",
        "page[limit]": str(max(1, min(30, int(vote_limit)))),
        "filter[isApproved]": "1",
        "filter[voteUserId]": aid,
        "filter[voteRecords]": "1",
    })
    votes_payload = _http_get_json(f"{PUBLIC_VOTES_API}?{params}", timeout_sec=timeout_sec)
    vote_dna = build_vote_dna(
        author_id=aid,
        username=profile_info["username"] or fallback_username or f"坛友#{aid}",
        own_domain=own_domain,
        own_element=own_element,
        vote_record_count=profile_info["vote_record_count"],
        votes_payload=votes_payload,
    )
    profile_info["vote_dna"] = vote_dna
    return profile_info
