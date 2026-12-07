import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';
import type { DexDashboardState } from './types';

declare global {
  interface Window {
    __QC_WEB_BRIDGE__?: {
      mode: 'web';
      token: string;
    };
  }
}

export type RuntimeMode = 'mcp-app' | 'web';
export type SurfaceMode = 'mcp-app-chat' | 'mcp-app-global' | 'web';

export interface HostAdapter {
  mode: RuntimeMode;
  surface: SurfaceMode;
  canMessageHost: boolean;
  canUpdateContext: boolean;
  callTool: (name: string, args?: Record<string, unknown>) => Promise<Record<string, unknown>>;
  openLink: (url: string) => Promise<void>;
  openWebWorkbench: () => Promise<{ ok: boolean; url?: string; browserOpened?: boolean }>;
  copyText: (text: string) => Promise<boolean>;
  sendToChat: (text: string) => Promise<{ sent: boolean; copied?: boolean; fallbackText?: string }>;
  attachContext: (text: string) => Promise<boolean>;
}

function execCommandCopyText(text: string): boolean {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', 'true');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return Boolean(ok);
  } catch {
    return false;
  }
}

async function copyTextReliably(
  text: string,
  mode: RuntimeMode,
  callTool: (name: string, args?: Record<string, unknown>) => Promise<Record<string, unknown>>
): Promise<boolean> {
  if (!text) return false;
  // In sandboxed MCP App iframes, try native local backend clipboard FIRST (immune to iframe sandbox)
  if (mode === 'mcp-app') {
    try {
      const res = await callTool('app_copy_text', { text });
      if (res?.copied) return true;
    } catch {
      // Fall through to browser clipboard
    }
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy execCommand / backend clipboard
  }
  if (execCommandCopyText(text)) return true;
  if (mode !== 'mcp-app') {
    try {
      const res = await callTool('app_copy_text', { text });
      if (res?.copied) return true;
    } catch {
      // Ignore
    }
  }
  return false;
}

function extractStructured(result: unknown): Record<string, unknown> {
  if (!result || typeof result !== 'object') return {};
  const r = result as Record<string, unknown>;
  if (r.structuredContent && typeof r.structuredContent === 'object') {
    return r.structuredContent as Record<string, unknown>;
  }
  return r;
}

export async function initTransport(handlers: {
  onDashboard: (data: DexDashboardState, fromToolResult?: boolean) => void;
  onTheme?: (theme: 'light' | 'dark') => void;
  onToolLoading?: (loading: boolean, label?: string) => void;
}): Promise<HostAdapter> {
  const webBridge = window.__QC_WEB_BRIDGE__;

  if (webBridge?.mode === 'web') {
    let savedTheme: 'light' | 'dark' | null = null;
    try {
      const raw = window.localStorage.getItem('qc_quant_dex_theme');
      if (raw === 'light' || raw === 'dark') savedTheme = raw;
    } catch {
      // Ignore storage access errors
    }
    const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    const initialTheme: 'light' | 'dark' = savedTheme || (prefersDark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', initialTheme);
    handlers.onTheme?.(initialTheme);

    const callTool = async (name: string, args: Record<string, unknown> = {}) => {
      const resp = await fetch(`/api/tool/${encodeURIComponent(name)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Workbench-Token': webBridge.token,
        },
        body: JSON.stringify(args),
      });
      const json = await resp.json();
      return extractStructured(json);
    };

    const initial = await callTool('app_get_dashboard', { active_tab: 'dex' });
    if (initial.app === 'qc-quant-dex') {
      handlers.onDashboard(initial as unknown as DexDashboardState, false);
    }

    let lastFocusSync = Date.now();
    const syncOnFocus = async () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastFocusSync < 2500) return;
      lastFocusSync = now;
      try {
        const fresh = await callTool('app_get_dashboard', {});
        if (fresh.app === 'qc-quant-dex') {
          handlers.onDashboard(fresh as unknown as DexDashboardState, false);
        }
      } catch {
        // Ignore background refresh error
      }
    };
    window.addEventListener('focus', syncOnFocus);
    document.addEventListener('visibilitychange', syncOnFocus);

    return {
      mode: 'web',
      surface: 'web',
      canMessageHost: false,
      canUpdateContext: false,
      callTool,
      openLink: async (url: string) => {
        window.open(url, '_blank', 'noopener,noreferrer');
      },
      openWebWorkbench: async () => ({ ok: true, url: window.location.href, browserOpened: true }),
      copyText: async (text: string) => copyTextReliably(text, 'web', callTool),
      sendToChat: async (text: string) => {
        const copied = await copyTextReliably(text, 'web', callTool);
        return { sent: false, copied, fallbackText: text };
      },
      attachContext: async () => false,
    };
  }

  const app = new App({ name: 'qc-quant-dex', version: '0.1.0' }, {});
  let received = false;

  app.ontoolinput = () => {
    handlers.onToolLoading?.(true, '正在同步封神图鉴数据...');
  };

  app.ontoolcancelled = () => {
    handlers.onToolLoading?.(false);
  };

  app.ontoolresult = (result: unknown) => {
    handlers.onToolLoading?.(false);
    const structured = extractStructured(result);
    if (structured.app === 'qc-quant-dex') {
      received = true;
      handlers.onDashboard(structured as unknown as DexDashboardState, true);
    } else if (structured.dashboard && typeof structured.dashboard === 'object') {
      received = true;
      handlers.onDashboard(structured.dashboard as DexDashboardState, true);
    }
  };

  app.onhostcontextchanged = (ctx) => {
    if (ctx.theme) {
      applyDocumentTheme(ctx.theme);
      document.documentElement.setAttribute('data-theme', ctx.theme);
      handlers.onTheme?.(ctx.theme);
    }
    if (ctx.styles?.variables) {
      applyHostStyleVariables(ctx.styles.variables);
    }
  };

  await app.connect();

  const ctx = app.getHostContext();
  const theme: 'light' | 'dark' = ctx?.theme === 'dark' ? 'dark' : 'light';
  applyDocumentTheme(theme);
  document.documentElement.setAttribute('data-theme', theme);
  handlers.onTheme?.(theme);
  if (ctx?.styles?.variables) {
    applyHostStyleVariables(ctx.styles.variables);
  }

  const caps = (app.getHostCapabilities?.() || {}) as Record<string, unknown>;
  const canMessageHost = Boolean(caps.message);
  const canUpdateContext = Boolean(caps.updateModelContext);
  const canOpenLinks = Boolean(caps.openLinks);
  const surface: SurfaceMode = canMessageHost || canUpdateContext ? 'mcp-app-chat' : 'mcp-app-global';

  const callTool = async (name: string, args: Record<string, unknown> = {}) => {
    const res = await app.callServerTool({ name, arguments: args });
    return extractStructured(res);
  };

  setTimeout(async () => {
    if (received) return;
    try {
      const dash = await callTool('app_get_dashboard', { active_tab: 'dex' });
      if (!received && dash.app === 'qc-quant-dex') {
        handlers.onDashboard(dash as unknown as DexDashboardState, false);
      }
    } catch {
      // Ignore transient init race
    }
  }, 650);

  return {
    mode: 'mcp-app',
    surface,
    canMessageHost,
    canUpdateContext,
    callTool,
    openLink: async (url: string) => {
      if (canOpenLinks && typeof app.openLink === 'function') {
        await app.openLink({ url });
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    },
    openWebWorkbench: async () => {
      try {
        const res = await callTool('app_open_web', { launch_browser: true });
        const url = typeof res.url === 'string' ? res.url : undefined;
        const browserOpened = Boolean(res.browser_opened);
        if (!browserOpened && url) {
          if (canOpenLinks && typeof app.openLink === 'function') {
            await app.openLink({ url });
          } else {
            window.open(url, '_blank', 'noopener,noreferrer');
          }
        }
        return { ok: Boolean(res.ok), url, browserOpened };
      } catch {
        return { ok: false };
      }
    },
    copyText: async (text: string) => copyTextReliably(text, 'mcp-app', callTool),
    sendToChat: async (text: string) => {
      if (canMessageHost && typeof app.sendMessage === 'function') {
        try {
          await app.sendMessage({
            role: 'user',
            content: [{ type: 'text', text }],
          });
          return { sent: true };
        } catch {
          // Fall through to clipboard fallback
        }
      }
      const copied = await copyTextReliably(text, 'mcp-app', callTool);
      return { sent: false, copied, fallbackText: text };
    },
    attachContext: async (text: string) => {
      if (!canUpdateContext || typeof app.updateModelContext !== 'function') return false;
      try {
        await app.updateModelContext({
          content: text ? [{ type: 'text', text }] : [],
        });
        return true;
      } catch {
        return false;
      }
    },
  };
}
