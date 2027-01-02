const ENVIRONMENTS = { sandbox: { prefix: "PADDLE_SANDBOX_", token: "test_" }, production: { prefix: "PADDLE_LIVE_", token: "live_" } };
export const ONLINE = ["individual", "team"];

const text = (value) => String(value ?? "").trim();

function portalUrl(value, environment) {
  try {
    const url = new URL(value);
    const foreign = environment === "production" && url.hostname.startsWith("sandbox-");
    const open = url.protocol === "https:" && url.hostname.endsWith(".paddle.com") && !url.username && !url.password && !url.searchParams.has("token");
    return open && !foreign ? url.href : null;
  } catch {
    return null;
  }
}

export function resolve(env) {
  const asked = text(env.PADDLE_ENABLED).toLowerCase() === "true";
  const environment = text(env.PADDLE_ENVIRONMENT).toLowerCase();
  const config = {};
  const notes = [];
  const portal = text(env.PADDLE_CUSTOMER_PORTAL_URL);
  if (portal) {
    const url = portalUrl(portal, environment);
    if (url) config.portal = url;
    else notes.push("PADDLE_CUSTOMER_PORTAL_URL is not a public Paddle portal link for this environment and was left out");
  }
  if (!asked) notes.push('checkout is off: PADDLE_ENABLED is not "true"');
  else if (!Object.hasOwn(ENVIRONMENTS, environment)) notes.push("checkout is off: PADDLE_ENVIRONMENT must be sandbox or production");
  else {
    const { prefix, token } = ENVIRONMENTS[environment];
    const key = `${prefix}CLIENT_TOKEN`;
    if (!new RegExp(`^${token}[A-Za-z0-9]+$`).test(text(env[key]))) notes.push(`checkout is off: ${key} is missing or does not start with ${token}`);
    else {
      const prices = {};
      for (const tier of ONLINE) {
        const name = `${prefix}PRICE_${tier.toUpperCase()}`;
        if (/^pri_[A-Za-z0-9]+$/.test(text(env[name]))) prices[tier] = text(env[name]);
        else notes.push(`${tier} keeps the license request: ${name} is missing or is not a price id`);
      }
      if (prices.individual && prices.individual === prices.team) notes.push("both plans use the same price id");
      Object.assign(config, { environment, token: text(env[key]), prices });
    }
  }
  return { config, notes };
}

export function describe({ config, notes }) {
  const state = config.token ? `${config.environment}, checkout for ${Object.keys(config.prices).join(" and ") || "no plan"}` : "no checkout";
  return [`Paddle: ${state}; customer portal ${config.portal ? "linked" : "not linked"}`, ...notes.map((note) => `  ${note}`)].join("\n");
}

export function paddleTag(html, env, log) {
  const result = resolve(env);
  log?.(describe(result));
  if (!Object.keys(result.config).length) return html;
  const json = JSON.stringify(result.config).replace(/</g, "\\u003c");
  return html.replace("</head>", () => `<script type="application/json" id="dk-paddle">${json}</script>\n  </head>`);
}

export function paddleEnv(file = ".env") {
  const node = globalThis.process;
  if (!node.env.CI) {
    try {
      node.loadEnvFile(file);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  return node.env;
}
