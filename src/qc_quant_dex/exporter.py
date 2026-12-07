"""Exporter for interactive 3D Physical Foil HTML Collector Cards, Markdown archives, and forum share cards."""

from __future__ import annotations

import base64
import html
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any

from .config import APP_SLOGAN, APP_TITLE, ELEMENT_TYPES, RARITY_TIERS, get_default_export_dir

PNG_MAGIC = b"\x89PNG\r\n\x1a\n"
MAX_POSTER_PNG_BYTES = 8 * 1024 * 1024


def _safe_filename(text: str, max_len: int = 40) -> str:
    cleaned = re.sub(r'[\\/:*?"<>|\s]+', "_", text).strip("_")
    return (cleaned or "trainer")[:max_len]


def copy_image_file_to_clipboard(png_path: Path) -> tuple[bool, str]:
    """Copy a local PNG image file to the OS system clipboard (macOS / Windows / Linux)."""
    abs_path = str(png_path.expanduser().resolve())
    try:
        if sys.platform == "darwin":
            proc = subprocess.run(
                [
                    "osascript",
                    "-e",
                    "on run argv",
                    "-e",
                    "set the clipboard to (read (POSIX file (item 1 of argv)) as «class PNGf»)",
                    "-e",
                    "end run",
                    "--",
                    abs_path,
                ],
                capture_output=True,
                text=True,
                timeout=8,
            )
            if proc.returncode == 0:
                return True, ""
            return False, (proc.stderr or proc.stdout or f"osascript exit {proc.returncode}").strip()

        if sys.platform == "win32":
            env = dict(os.environ)
            env["QC_POSTER_PNG"] = abs_path
            ps = (
                "Add-Type -AssemblyName System.Windows.Forms; "
                "Add-Type -AssemblyName System.Drawing; "
                "$img = [System.Drawing.Image]::FromFile($env:QC_POSTER_PNG); "
                "try { [System.Windows.Forms.Clipboard]::SetImage($img) } finally { $img.Dispose() }"
            )
            proc = subprocess.run(
                ["powershell", "-NoProfile", "-STA", "-Command", ps],
                capture_output=True,
                text=True,
                env=env,
                timeout=10,
            )
            if proc.returncode == 0:
                return True, ""
            return False, (proc.stderr or proc.stdout or f"powershell exit {proc.returncode}").strip()

        # Linux / BSD (Wayland wl-copy or X11 xclip)
        if shutil.which("wl-copy"):
            proc = subprocess.run(
                ["wl-copy", "--type", "image/png"],
                input=png_path.read_bytes(),
                capture_output=True,
                timeout=8,
            )
            if proc.returncode == 0:
                return True, ""
            return False, proc.stderr.decode("utf-8", errors="replace").strip()
        if shutil.which("xclip"):
            proc = subprocess.run(
                ["xclip", "-selection", "clipboard", "-t", "image/png", "-i", abs_path],
                capture_output=True,
                text=True,
                timeout=8,
            )
            if proc.returncode == 0:
                return True, ""
            return False, (proc.stderr or proc.stdout or f"xclip exit {proc.returncode}").strip()
        return False, "当前系统未找到可用的剪贴板工具（wl-copy / xclip）"
    except Exception as exc:  # noqa: BLE001
        return False, str(exc)


def copy_text_to_clipboard(text: str) -> tuple[bool, str]:
    """Copy UTF-8 text to the OS system clipboard."""
    try:
        if sys.platform == "darwin":
            env = dict(os.environ)
            env.setdefault("LANG", "en_US.UTF-8")
            env.setdefault("LC_ALL", "en_US.UTF-8")
            proc = subprocess.run(
                ["pbcopy"],
                input=text.encode("utf-8"),
                capture_output=True,
                env=env,
                timeout=5,
            )
            if proc.returncode == 0:
                return True, ""
            return False, proc.stderr.decode("utf-8", errors="replace").strip()
        if sys.platform == "win32":
            proc = subprocess.run(
                ["powershell", "-NoProfile", "-STA", "-Command", "Set-Clipboard -Value ([Console]::In.ReadToEnd())"],
                input=text.encode("utf-8"),
                capture_output=True,
                timeout=8,
            )
            if proc.returncode == 0:
                return True, ""
            return False, proc.stderr.decode("utf-8", errors="replace").strip()
        if shutil.which("wl-copy"):
            proc = subprocess.run(["wl-copy"], input=text.encode("utf-8"), capture_output=True, timeout=5)
            return (proc.returncode == 0), proc.stderr.decode("utf-8", errors="replace").strip()
        if shutil.which("xclip"):
            proc = subprocess.run(
                ["xclip", "-selection", "clipboard"],
                input=text.encode("utf-8"),
                capture_output=True,
                timeout=5,
            )
            return (proc.returncode == 0), proc.stderr.decode("utf-8", errors="replace").strip()
        return False, "当前系统未找到文本剪贴板命令"
    except Exception as exc:  # noqa: BLE001
        return False, str(exc)


def export_poster_png(
    *,
    png_base64: str,
    filename: str = "quant_dex_poster.png",
    copy_to_clipboard: bool = True,
    save_to_disk: bool = True,
    output_dir: str | None = None,
) -> dict[str, Any]:
    """Validate a base64-encoded PNG poster, save to exports/, and optionally write to system clipboard."""
    raw_b64 = (png_base64 or "").strip()
    if raw_b64.startswith("data:"):
        _, _, raw_b64 = raw_b64.partition(",")
    if not raw_b64:
        return {"ok": False, "error": "图片数据为空，请等待海报渲染完成后重试。"}
    try:
        png_bytes = base64.b64decode(raw_b64, validate=False)
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": f"PNG 编码解析失败：{exc}"}
    if not png_bytes.startswith(PNG_MAGIC):
        return {"ok": False, "error": "收到的不是有效的 PNG 图片数据。"}
    if len(png_bytes) > MAX_POSTER_PNG_BYTES:
        return {"ok": False, "error": "图片体积超过 8 MB 上限，请取消部分模块后重试。"}

    stem = re.sub(r"\.png$", "", (filename or "quant_dex_poster").strip(), flags=re.IGNORECASE)
    clean_name = f"{_safe_filename(stem, max_len=64)}.png"

    saved_path: str | None = None
    temp_path: Path | None = None
    try:
        if save_to_disk:
            target_dir = Path(output_dir).expanduser().resolve() if output_dir else get_default_export_dir()
            target_dir.mkdir(parents=True, exist_ok=True)
            out_path = target_dir / clean_name
            tmp_out = target_dir / f".{clean_name}.tmp"
            tmp_out.write_bytes(png_bytes)
            tmp_out.replace(out_path)
            saved_path = str(out_path)
            clip_target = out_path
        else:
            fd, tmp_name = tempfile.mkstemp(prefix="qc_dex_", suffix=".png")
            os.close(fd)
            temp_path = Path(tmp_name)
            temp_path.write_bytes(png_bytes)
            clip_target = temp_path

        copied = False
        clip_err = ""
        if copy_to_clipboard:
            copied, clip_err = copy_image_file_to_clipboard(clip_target)
    finally:
        if temp_path is not None:
            try:
                temp_path.unlink(missing_ok=True)
            except OSError:
                pass

    if copy_to_clipboard and copied:
        msg = (
            f"✅ 高清晒卡图已复制到系统剪贴板（去微信/论坛直接 Cmd+V）！已同步备份至 {saved_path}"
            if saved_path
            else "✅ 高清晒卡图已复制到系统剪贴板！去微信或论坛直接 Cmd+V 粘贴即可"
        )
    elif copy_to_clipboard and saved_path:
        msg = f"系统剪贴板写入未就绪（{clip_err or '权限受限'}），已为你保存高清 PNG 至：{saved_path}"
    elif saved_path:
        msg = f"✅ 已保存高清 PNG 海报至：{saved_path}"
    else:
        return {"ok": False, "error": f"图片未能写入剪贴板：{clip_err or '未知错误'}"}

    return {
        "ok": True,
        "copied": copied,
        "saved_path": saved_path,
        "filename": clean_name,
        "size_bytes": len(png_bytes),
        "clipboard_error": clip_err or None,
        "message": msg,
    }


def render_forum_share_markdown(card: dict[str, Any]) -> str:
    """Compact Markdown showcase card for pasting into QuantClass forum replies."""
    stats = card.get("sample_stats") or {}
    rar = card.get("rarity_detail") or {}
    tier_code = card.get("tier", "R")
    tier_meta = RARITY_TIERS.get(tier_code, RARITY_TIERS["R"])
    stars = "★" * int(tier_meta.get("stars", 2))
    t1 = card.get("primary_type", "多因子系")
    t2 = card.get("secondary_type", "")
    dom = card.get("market_domain", "B圈")
    types_str = f"`{dom}` · `{t1}`" + (f" · `{t2}`" if t2 else "")
    h_disp = rar.get("hulu_display") or f"{stats.get('total_hulus', 0)} 银葫芦"

    lines = [
        f"### 🎴 【{APP_TITLE}】`{tier_code}` {stars} {card.get('dex_no', '')} · {card.get('username', '')}「{card.get('title_epithet', '')}」",
        f"> *{APP_SLOGAN}*",
        f"- **稀有度核算**：`{tier_code} {tier_meta['label']}` ｜ 声望 **{rar.get('power_score', 0)}**（{stats.get('total_votes', 0)} 投籽 · {rar.get('hulu_source_label', '可见帖统计')} {h_disp}）",
        f"- **流派与属性 / 生物钟**：{types_str} ｜ {card.get('chrono_label', '')} ｜ 常驻：{' / '.join(card.get('habitat_boards') or [])}",
        f"- **特性【{card.get('ability_name', '')}】**：{card.get('ability_desc', '')}",
    ]
    moves = card.get("signature_moves") or []
    if moves:
        lines.append("- **招牌代表作**：")
        for m in moves[:4]:
            lines.append(f"  - [{m.get('element', '')}] **[{m.get('move_name')}]({m.get('url')})**（{m.get('power_label')}）— {m.get('effect', '')}")
    if card.get("signature_quote"):
        lines.append(f"> 💬 *“{card['signature_quote']}”* —— {card.get('quote_source', '')}")
    return "\n".join(lines)


def render_card_markdown(card: dict[str, Any]) -> str:
    base = render_forum_share_markdown(card)
    lines = [base, ""]
    evo = card.get("evolution_chain") or []
    if evo:
        lines.append("## 进化路线")
        for st in evo:
            lines.append(f"- **{st.get('stage')}（{st.get('era')}）· {st.get('form_name')}**：{st.get('highlight')}")
        lines.append("")
    lore = card.get("lore_notes") or []
    if lore:
        lines.append("## 社区印记")
        for note in lore:
            if note:
                lines.append(f"- {note}")
        lines.append("")
    return "\n".join(lines)


def render_standalone_card_html(card: dict[str, Any]) -> str:
    """Render an interactive 3D-tiltable Physical Holographic Collector Card HTML page."""
    tier = card.get("tier", "R")
    tier_meta = RARITY_TIERS.get(tier, RARITY_TIERS["R"])
    p_type = card.get("primary_type", "多因子系")
    p_color = ELEMENT_TYPES.get(p_type, {}).get("color", "#38bdf8")
    s_type = card.get("secondary_type", "")
    s_color = ELEMENT_TYPES.get(s_type, {}).get("color", p_color) if s_type else p_color
    stats = card.get("sample_stats") or {}
    rar = card.get("rarity_detail") or {}
    hp = rar.get("hp", 180)
    stars = "★" * int(tier_meta.get("stars", 2))
    avatar_url = card.get("avatar_data_url") or ""

    if avatar_url:
        art_inner = f'<img src="{html.escape(avatar_url)}" alt="{html.escape(str(card.get("username", "")))}" class="art-img"/>'
    else:
        art_inner = (
            '<svg viewBox="0 0 120 96" shape-rendering="crispEdges" style="width:100%;height:100%">'
            f'<rect width="120" height="96" fill="#0b1324"/>'
            f'<rect x="0" y="72" width="120" height="2" fill="{p_color}" opacity="0.65"/>'
            f'<rect x="44" y="20" width="32" height="32" fill="{p_color}" opacity="0.9"/>'
            f'<rect x="50" y="28" width="6" height="6" fill="#fff"/>'
            f'<rect x="64" y="28" width="6" height="6" fill="#fff"/>'
            f'<rect x="54" y="42" width="12" height="4" fill="#fbbf24"/>'
            '</svg>'
        )

    moves_html = []
    for m in (card.get("signature_moves") or [])[:2]:
        mc = ELEMENT_TYPES.get(m.get("element", ""), {}).get("color", p_color)
        moves_html.append(
            f'<div class="mv"><div class="mv-row"><span class="dot" style="background:{mc}"></span>'
            f'<span class="mv-name">{html.escape(str(m.get("move_name", "")))}</span>'
            f'<span class="mv-dmg">{int(m.get("votes", 0))}籽</span></div>'
            f'<div class="mv-eff">{html.escape(str(m.get("effect", "")))}</div></div>'
        )

    border_grad = {
        "UR": "linear-gradient(135deg,#ff5f6d,#ffc371,#47e495,#38bdf8,#c084fc,#ff5f6d)",
        "SSR": "linear-gradient(135deg,#fde68a,#f59e0b,#b45309,#fef08a)",
        "SR": "linear-gradient(135deg,#c084fc,#6366f1,#38bdf8,#e879f9)",
        "R": "linear-gradient(135deg,#e2e8f0,#38bdf8,#94a3b8,#bae6fd)",
        "N": "linear-gradient(135deg,#cbd5e1,#94a3b8,#64748b)",
    }.get(tier, "linear-gradient(135deg,#cbd5e1,#64748b)")

    return f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"/>
<title>[{html.escape(tier)}] {html.escape(str(card.get("username", "")))} · {APP_TITLE}</title>
<style>
  body {{ margin:0; min-height:100vh; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:18px;
         background:radial-gradient(circle at 50% 35%, #1e293b, #070b14 70%);
         font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif; color:#f8fafc; }}
  .scene {{ perspective:1100px; }}
  .tcg {{ width:340px; aspect-ratio:63/88; border-radius:20px; padding:10px; background:{border_grad};
          box-shadow:0 30px 70px rgba(0,0,0,0.65); position:relative; transform-style:preserve-3d;
          transition:transform 120ms ease-out; cursor:grab; overflow:hidden; }}
  .foil {{ position:absolute; inset:0; pointer-events:none; mix-blend-mode:color-dodge; opacity:0.6;
           background:repeating-linear-gradient(115deg,#ff0080 0%,#ff8c00 14%,#ffe600 28%,#00ff88 42%,#00d4ff 57%,#8a2be2 72%,#ff0080 86%);
           background-size:260% 260%; background-position:var(--bx,50%) var(--by,50%); }}
  .glare {{ position:absolute; inset:0; pointer-events:none; mix-blend-mode:overlay;
            background:radial-gradient(circle at var(--mx,50%) var(--my,30%), rgba(255,255,255,0.85), rgba(255,255,255,0.2) 32%, transparent 72%); }}
  .face {{ position:relative; z-index:2; height:100%; border-radius:13px; background:linear-gradient(160deg,#111827,#0b1120);
           padding:12px 13px; display:flex; flex-direction:column; gap:8px; box-sizing:border-box; }}
  .top {{ display:flex; align-items:center; justify-content:space-between; gap:6px; }}
  .rarity {{ font-size:11px; font-weight:900; padding:2px 7px; border-radius:6px; background:{border_grad}; color:#090d16; }}
  .uname {{ font-size:17px; font-weight:900; letter-spacing:0.01em; }}
  .hp {{ font-size:13px; font-weight:900; color:#fbbf24; font-family:ui-monospace,monospace; }}
  .art {{ flex:1; min-height:152px; border-radius:8px; border:2px solid {p_color}88; overflow:hidden; position:relative;
          background:radial-gradient(circle at 30% 25%,{p_color}55,transparent 55%),radial-gradient(circle at 75% 75%,{s_color}55,transparent 55%),#0f172a;
          display:flex; align-items:center; justify-content:center; }}
  .art-img {{ width:100%; height:100%; object-fit:cover; }}
  .plate {{ font-size:10.5px; padding:4px 8px; border-radius:4px; background:rgba(15,23,42,0.92); color:#e2e8f0; border:1px solid rgba(148,163,184,0.28);
            display:flex; align-items:center; justify-content:space-between; gap:6px; }}
  .plate-nums {{ font-family:ui-monospace,monospace; font-weight:900; color:#fbbf24; white-space:nowrap; flex-shrink:0; }}
  .mv {{ padding:5px 0; border-top:1px solid rgba(148,163,184,0.18); }}
  .mv-row {{ display:flex; align-items:center; gap:6px; font-size:12px; font-weight:800; }}
  .mv-name {{ overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }}
  .dot {{ width:8px; height:8px; flex-shrink:0; }}
  .mv-dmg {{ margin-left:auto; font-family:ui-monospace,monospace; color:#fbbf24; font-size:11.5px; white-space:nowrap; }}
  .mv-eff {{ font-size:10px; color:#94a3b8; margin-top:2px; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }}
  .foot {{ margin-top:auto; display:flex; justify-content:space-between; font-size:10px; color:#94a3b8; border-top:1px solid rgba(148,163,184,0.18); padding-top:6px; }}
  .hint {{ font-size:12px; color:#94a3b8; }}
</style>
</head>
<body>
<div class="scene">
  <div class="tcg" id="card">
    <div class="face">
      <div class="top">
        <div style="display:flex;align-items:center;gap:6px"><span class="rarity">{html.escape(tier)}</span><span class="uname">{html.escape(str(card.get("username", "")))}</span></div>
        <div class="hp">HP {hp}</div>
      </div>
      <div class="art">{art_inner}</div>
      <div class="plate"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">[{html.escape(str(card.get("market_domain", "B圈")))}] {html.escape(str(card.get("title_epithet", "")))}</span><span class="plate-nums">🌱{int(stats.get("total_votes", 0))} · 🏺{html.escape(str(rar.get("hulu_short", str(stats.get("total_hulus", 0)) + "银")))}</span></div>
      <div>{"".join(moves_html)}</div>
      <div class="foot"><span>{html.escape(p_type)}{f' / {html.escape(s_type)}' if s_type else ''}</span><span>{APP_TITLE} {stars}</span></div>
    </div>
    <div class="foil"></div>
    <div class="glare"></div>
  </div>
</div>
<div class="hint">移动鼠标体验 3D 实体全息闪卡折射 · {html.escape(str(rar.get("formula_text", "")))}</div>
<script>
const c = document.getElementById('card');
c.addEventListener('pointermove', e => {{
  const r = c.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width;
  const y = (e.clientY - r.top) / r.height;
  const rx = (0.5 - y) * 26;
  const ry = (x - 0.5) * 28;
  c.style.transform = `rotateX(${{rx.toFixed(1)}}deg) rotateY(${{ry.toFixed(1)}}deg) scale3d(1.03,1.03,1.03)`;
  c.style.setProperty('--mx', `${{(x*100).toFixed(1)}}%`);
  c.style.setProperty('--my', `${{(y*100).toFixed(1)}}%`);
  c.style.setProperty('--bx', `${{(100 - x*100).toFixed(1)}}%`);
  c.style.setProperty('--by', `${{(100 - y*100).toFixed(1)}}%`);
}});
c.addEventListener('pointerleave', () => {{ c.style.transform = 'rotateX(0deg) rotateY(0deg) scale3d(1,1,1)'; }});
</script>
</body>
</html>
"""


def export_dex_collection(
    cards: list[dict[str, Any]],
    *,
    fmt: str = "both",
    output_dir: str | None = None,
) -> dict[str, Any]:
    if not cards:
        return {"ok": False, "error": "当前还没有可导出的大神闪卡。"}

    target_dir = Path(output_dir).expanduser().resolve() if output_dir else get_default_export_dir()
    target_dir.mkdir(parents=True, exist_ok=True)

    written_files: list[str] = []
    index_lines = [
        f"# {APP_TITLE}卡册",
        f"> {APP_SLOGAN}",
        "",
        "| 稀有度 | 流派 | 图鉴编号 | 大神 | 称号 | 属性 | 投籽 / 葫芦战绩 | 声望分 |",
        "| :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: |",
    ]

    for card in cards:
        base_name = f"dex_{card['author_id']}_{_safe_filename(card['username'])}"
        md_rel = f"{base_name}.md"
        if fmt in ("both", "markdown"):
            md_path = target_dir / md_rel
            md_path.write_text(render_card_markdown(card), encoding="utf-8")
            written_files.append(str(md_path))
        if fmt in ("both", "html"):
            html_path = target_dir / f"{base_name}.html"
            html_path.write_text(render_standalone_card_html(card), encoding="utf-8")
            written_files.append(str(html_path))

        stats = card.get("sample_stats") or {}
        rar = card.get("rarity_detail") or {}
        types_str = f"{card.get('primary_type', '')}" + (f"/{card['secondary_type']}" if card.get("secondary_type") else "")
        index_lines.append(
            f"| `{card.get('tier', 'R')}` | `{card.get('market_domain', 'B圈')}` | `{card.get('dex_no')}` | [{card.get('username')}](./{md_rel}) | "
            f"{card.get('title_epithet', '')} | {types_str} | "
            f"{stats.get('total_votes', 0)}籽 / {rar.get('hulu_short', str(stats.get('total_hulus', 0)) + '银')} | {rar.get('power_score', 0)} |"
        )

    index_path = target_dir / "README_INDEX.md"
    index_path.write_text("\n".join(index_lines) + "\n", encoding="utf-8")

    return {
        "ok": True,
        "exported_count": len(cards),
        "format": fmt,
        "output_dir": str(target_dir),
        "index_file": str(index_path),
        "files": written_files,
        "share_markdown_preview": render_forum_share_markdown(cards[0]),
    }
