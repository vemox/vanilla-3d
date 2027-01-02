const SCRIPT = "https://cdn.paddle.com/paddle/v2/paddle.js";

export function readConfig(doc = globalThis.document) {
  try {
    return JSON.parse(doc?.getElementById("dk-paddle")?.textContent || "{}");
  } catch {
    return {};
  }
}

export function loadPaddle({ doc = document, win = window, wait = 15000 } = {}) {
  if (win.Paddle) return Promise.resolve(win.Paddle);
  return new Promise((done, fail) => {
    const script = doc.createElement("script");
    const stop = () => {
      clearTimeout(timer);
      script.remove();
      fail(new Error("Paddle.js did not load"));
    };
    const timer = setTimeout(stop, wait);
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => {
      if (!win.Paddle) return stop();
      clearTimeout(timer);
      done(win.Paddle);
    };
    script.onerror = stop;
    doc.head.append(script);
  });
}

export function createCheckout(config, { load, scheme = () => "light", completed = () => {}, wait = 30000 }) {
  let library = null;
  let paddle = null;
  let session = null;
  let receipt = null;

  const settings = () => ({ displayMode: "overlay", theme: scheme() });

  const finish = (status) => {
    const ending = session;
    if (!ending) return;
    session = null;
    clearTimeout(ending.timer);
    ending.on(status);
  };

  const give = () => {
    finish("error");
    try {
      paddle.Checkout.close();
    } catch {
      return;
    }
  };

  function hear(event) {
    if (event?.name === "checkout.completed") {
      const item = event.data?.items?.[0];
      const tier = Object.keys(config.prices).find((one) => config.prices[one] === item?.price_id) ?? "";
      receipt = { transaction: event.data?.transaction_id ?? "", product: item?.product?.name ?? "", tier };
      if (session) session.done = true;
      completed(receipt);
      return;
    }
    if (!session) return;
    if (event?.name === "checkout.loaded") {
      session.loaded = true;
      clearTimeout(session.timer);
      session.on("opened");
    } else if (event?.name === "checkout.payment.failed" || event?.name === "checkout.payment.error") session.declined = true;
    else if (event?.name === "checkout.closed") finish(session.done ? "completed" : session.declined ? "declined" : "canceled");
    else if (event?.name === "checkout.error" && !session.loaded) give();
  }

  const start = () => library ??= load().then((loaded) => {
    paddle = loaded;
    if (config.environment === "sandbox") loaded.Environment.set("sandbox");
    loaded.Initialize({ token: config.token, checkout: { settings: settings() }, eventCallback: hear });
    return loaded;
  }).catch((error) => {
    library = null;
    throw error;
  });

  async function run(on, show) {
    if (session) return;
    const mine = { on };
    session = mine;
    on("loading");
    try {
      await start();
    } catch {
      if (session === mine) finish("unavailable");
      return;
    }
    if (session !== mine) return;
    if (!mine.loaded) mine.timer = setTimeout(give, wait);
    try {
      show?.();
    } catch {
      give();
    }
  }

  const offers = (tier) => Boolean(config.token && config.prices?.[tier]);

  return {
    get ready() { return Boolean(config.token); },
    get portal() { return config.portal ?? ""; },
    get receipt() { return receipt; },
    offers,
    buy(tier, on) {
      if (!offers(tier)) return null;
      return run(on, () => paddle.Checkout.open({ settings: settings(), items: [{ priceId: config.prices[tier], quantity: 1 }] }));
    },
    pay(transactionId, on) {
      return config.token ? run(on, () => paddle.Checkout.open({ settings: settings(), transactionId })) : null;
    },
    follow(on) {
      return config.token && !library ? run(on) : null;
    },
    release() {
      if (session && !session.loaded) finish("idle");
    },
  };
}
