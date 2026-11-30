/**
 * Agent Vault client: talks to the LOCAL MCP server (API-key auth, works headless in CI).
 * Server: npx -y --allow-remote=all https://app.agentvault.io/mcp/agentvault-mcp.tgz
 * Env: SELF_AGENT_PAY_API_KEY, SELF_AGENT_PAY_PROXY_URL, SELF_AGENT_PAY_API_URL
 *
 * The agent never sees raw passwords — only vault tokens like av_login_*.
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const MCP_TARBALL = "https://app.agentvault.io/mcp/agentvault-mcp.tgz";

/**
 * Spawn the local MCP server and return a connected client.
 * Caller must call close() when done.
 */
export async function connectVault({ apiKey = process.env.AGENTVAULT_API_KEY } = {}) {
  if (!apiKey) throw new Error("AGENTVAULT_API_KEY is required (dashboard -> API keys)");
  const transport = new StdioClientTransport({
    command: "npx",
    args: ["-y", "--allow-remote=all", MCP_TARBALL],
    env: {
      ...process.env,
      SELF_AGENT_PAY_API_KEY: apiKey,
      SELF_AGENT_PAY_PROXY_URL: process.env.SELF_AGENT_PAY_PROXY_URL ?? "wss://proxy.agentvault.io/v1",
      SELF_AGENT_PAY_API_URL: process.env.SELF_AGENT_PAY_API_URL ?? "https://api.agentvault.io",
    },
  });
  const client = new Client({ name: "jev-used-agent", version: "0.1.0" });
  await client.connect(transport);
  return client;
}

/** Call a tool and return { text, structured, isError }. */
export async function callTool(client, name, args = {}) {
  const res = await client.callTool({ name, arguments: args });
  const text = (res.content ?? [])
    .filter((c) => c.type === "text")
    .map((c) => c.text)
    .join("\n");
  return { text, structured: res.structuredContent, isError: !!res.isError };
}

/**
 * Sign in to `siteUrl` using a saved login from the vault catalog.
 * Flow: get_token_catalog -> open_page -> fill_login -> observe_page.
 * @returns {Promise<{ok: boolean, detail: string, tokens: string[]}>}
 */
export async function signIn(client, siteUrl) {
  const catalog = await callTool(client, "get_token_catalog", {});
  const logins = findLogins(catalog, siteUrl);
  if (logins.length === 0) {
    return { ok: false, detail: `No saved login for ${siteUrl} in the vault catalog`, tokens: [] };
  }
  const login = logins[0];
  const tokens = login.tokens ?? {};
  const usernameToken = tokens.email ?? tokens.username;
  const passwordToken = tokens.password;
  if (!passwordToken) {
    return { ok: false, detail: `Login ${login.label ?? login.id ?? "?"} has no password token`, tokens: [] };
  }

  await callTool(client, "open_page", { url: login.url ?? siteUrl });
  const fill = await callTool(client, "fill_login", {
    ...(usernameToken
      ? { usernameSelector: login.usernameSelector ?? "input[type='email'], input[name='username'], input[name='email']", usernameToken }
      : {}),
    passwordSelector: login.passwordSelector ?? "input[type='password']",
    passwordToken,
    ...(tokens.confirmPassword
      ? { confirmPasswordSelector: "input[name='confirmPassword']", confirmPasswordSelector: "input[name='confirmPassword']" }
      : {}),
  });
  if (fill.isError) return { ok: false, detail: `fill_login failed: ${fill.text}`, tokens: [] };

  // Submit if the page requires it (Enter on the password field is the common case).
  await callTool(client, "press", { selector: "input[type='password']", key: "Enter" }).catch(() => {});
  await new Promise((r) => setTimeout(r, 2500));

  const obs = await callTool(client, "observe_page", {});
  const signedIn = looksSignedIn(obs.structured ?? parseObserve(obs.text));
  return {
    ok: signedIn,
    detail: signedIn ? `Signed in to ${new URL(siteUrl).host}` : `Sign-in unconfirmed: ${obs.text.slice(0, 300)}`,
    tokens: [usernameToken, passwordToken].filter(Boolean),
  };
}

/** Parse the first JSON object out of a tool text reply (fallback when no structuredContent). */
function parseObserve(text) {
  const start = text.indexOf("{");
  if (start < 0) return {};
  try {
    return JSON.parse(text.slice(start));
  } catch {
    return {};
  }
}

function looksSignedIn(ob) {
  if (ob && typeof ob === "object") {
    if (ob.accountControl === true && ob.signInPrompt === false) return true;
    if (ob.accountControl === true) return true;
  }
  return false;
}

/** Extract login entries from the catalog text/JSON for a given site. */
function findLogins(catalog, siteUrl) {
  const host = new URL(siteUrl).host.replace(/^www\./, "");
  let data = catalog.structured;
  if (!data && catalog.text) {
    const i = catalog.text.indexOf("{");
    if (i >= 0) {
      try {
        data = JSON.parse(catalog.text.slice(i));
      } catch {
        data = null;
      }
    }
  }
  if (!data) return [];
  const list = data.logins ?? data.tokens ?? data.catalog?.logins ?? [];
  return list.filter((l) => {
    const u = l.url ?? l.site ?? l.origin ?? "";
    try {
      return new URL(u).host.replace(/^www\./, "") === host;
    } catch {
      return String(u).includes(host);
    }
  });
}

export async function closeVault(client) {
  try {
    await client.close();
  } catch {
    /* server may already be gone */
  }
}
