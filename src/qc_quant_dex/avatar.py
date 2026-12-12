"""SSRF-safe helper to convert a user-pasted HTTPS image URL into a local base64 data URL."""

from __future__ import annotations

import base64
import io
import ipaddress
import shutil
import socket
import ssl
import subprocess
import urllib.error
import urllib.parse
import urllib.request

from .config import MAX_AVATAR_DATA_CHARS

MAX_DOWNLOAD_BYTES = 2_500_000
ALLOWED_MIME_PREFIXES = ("image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif")


def _validate_public_https_url(raw_url: str) -> str:
    url = (raw_url or "").strip()
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme.lower() != "https" or not parsed.hostname:
        raise ValueError("仅支持粘贴以 https:// 开头的公开图片链接，或直接右键『复制图片』后按 Cmd+V 粘贴。")

    host = parsed.hostname.strip().lower()
    if host in ("localhost", "127.0.0.1", "::1") or host.endswith(".local"):
        raise ValueError("不允许读取本地或内网图片地址。")

    try:
        infos = socket.getaddrinfo(host, parsed.port or 443, type=socket.SOCK_STREAM)
    except OSError as exc:
        raise ValueError(f"无法解析图片域名 {host}：{exc}") from exc

    for info in infos:
        ip_str = info[4][0]
        ip_obj = ipaddress.ip_address(ip_str)
        if not ip_obj.is_global:
            raise ValueError("不允许访问内网或保留地址的图片链接。")

    return url


def _build_ssl_context() -> ssl.SSLContext:
    try:
        import certifi  # type: ignore[import-not-found]

        return ssl.create_default_context(cafile=certifi.where())
    except Exception:
        return ssl.create_default_context()


def _maybe_resize_image(raw_bytes: bytes, content_type: str) -> tuple[bytes, str]:
    try:
        from PIL import Image  # type: ignore[import-not-found]

        with Image.open(io.BytesIO(raw_bytes)) as img:
            img = img.convert("RGB")
            w, h = img.size
            side = min(w, h)
            left = (w - side) // 2
            top = (h - side) // 2
            cropped = img.crop((left, top, left + side, top + side)).resize((320, 320))
            buf = io.BytesIO()
            cropped.save(buf, format="JPEG", quality=86, optimize=True)
            return buf.getvalue(), "image/jpeg"
    except Exception:
        return raw_bytes, content_type


def fetch_pasted_image_url(raw_url: str, *, timeout_sec: int = 8) -> str:
    """Download a user-provided public HTTPS image URL and return a local data:image/... URI.

    Never attaches credentials/cookies and never probes authenticated endpoints.
    """
    url = _validate_public_https_url(raw_url)
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (compatible; qc-quant-dex/3.0)",
            "Accept": "image/avif,image/webp,image/png,image/jpeg,*/*;q=0.8",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout_sec, context=_build_ssl_context()) as resp:
            ctype = (resp.headers.get("Content-Type") or "").split(";")[0].strip().lower()
            if not any(ctype.startswith(p) for p in ALLOWED_MIME_PREFIXES):
                raise ValueError(
                    "该链接返回的不是可直接读取的公开图片（可能受防盗链或登录态限制）。"
                    "请在浏览器右键头像选择『复制图片』，切回图鉴机按 Cmd+V 即可秒贴！"
                )
            data = resp.read(MAX_DOWNLOAD_BYTES + 1)
            if len(data) > MAX_DOWNLOAD_BYTES:
                raise ValueError("图片体积超过 2.5MB，请直接右键『复制图片』后按 Cmd+V 粘贴（前端会自动压缩）。")
            if not data:
                raise ValueError("未读取到图片内容。")
    except urllib.error.HTTPError as exc:
        raise ValueError(
            f"图片地址返回 HTTP {exc.code}（可能受防盗链或登录限制）。"
            "建议在浏览器右键头像『复制图片』，回来按 Cmd+V 直接粘贴。"
        ) from exc
    except urllib.error.URLError as exc:
        # Fallback to system curl (handles macOS Keychain / local proxy certificates cleanly)
        curl_bin = shutil.which("curl")
        if not curl_bin:
            raise ValueError(
                f"无法下载该图片地址（{exc.reason}）。建议直接右键头像『复制图片』后按 Cmd+V 粘贴。"
            ) from exc
        proc = subprocess.run(
            [curl_bin, "-sSL", "--max-time", str(timeout_sec), "--max-filesize", str(MAX_DOWNLOAD_BYTES), url],
            capture_output=True,
            timeout=timeout_sec + 3,
        )
        if proc.returncode != 0 or not proc.stdout:
            raise ValueError(
                f"无法下载该图片地址（{exc.reason}）。建议直接右键头像『复制图片』后按 Cmd+V 粘贴。"
            ) from exc
        data = proc.stdout
        if data.startswith(b"\x89PNG"):
            ctype = "image/png"
        elif data.startswith(b"\xff\xd8\xff"):
            ctype = "image/jpeg"
        elif data.startswith(b"RIFF") and b"WEBP" in data[:16]:
            ctype = "image/webp"
        elif data.startswith((b"GIF87a", b"GIF89a")):
            ctype = "image/gif"
        else:
            raise ValueError("该链接返回的不是可直接读取的公开图片，建议右键『复制图片』后 Cmd+V 粘贴。") from exc

    final_bytes, final_mime = _maybe_resize_image(data, ctype)
    b64 = base64.b64encode(final_bytes).decode("ascii")
    data_url = f"data:{final_mime};base64,{b64}"
    if len(data_url) > MAX_AVATAR_DATA_CHARS:
        raise ValueError("图片压缩后仍过大，请右键『复制图片』后按 Cmd+V 粘贴（图鉴机端自动缩放到 320×320）。")
    return data_url
