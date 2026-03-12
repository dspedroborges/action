(function (global, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    global.action = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {

  // ─────────────────────────────────────────────────────────────────
  // RENDER  —  {{placeholder}} template engine
  // ─────────────────────────────────────────────────────────────────

  function render(tpl, data) {
    const resolve = (obj, path) =>
      path
        .replace(/\[(\w+)\]/g, ".$1")
        .split(".")
        .reduce((acc, key) => {
          if (acc == null || typeof acc !== "object") return "";
          return acc[key];
        }, obj);

    const fill = (template, obj) =>
      template.replace(/\{\{([^}]+)\}\}/g, (_, expr) => {
        const value = resolve(obj, expr.trim());
        return value == null || typeof value === "object" ? "" : value;
      });

    if (Array.isArray(data)) return data.map(item => fill(tpl, item)).join("");
    if (typeof data === "object" && data !== null) return fill(tpl, data);
    return tpl;
  }

  // ─────────────────────────────────────────────────────────────────
  // SWAP STRATEGIES
  // ─────────────────────────────────────────────────────────────────

  function applySwap(el, html, mode) {
    switch (mode) {
      case "append":  el.insertAdjacentHTML("beforeend",  html); break;
      case "prepend": el.insertAdjacentHTML("afterbegin", html); break;
      default:        el.innerHTML = html; // "replace" (default)
    }
  }

  // ─────────────────────────────────────────────────────────────────
  // RESOLVE PATH  —  drill into a JSON response
  // e.g. "data.items" → response.data.items
  // ─────────────────────────────────────────────────────────────────

  function resolvePath(obj, path) {
    if (!path) return obj;
    return path
      .replace(/\[(\w+)\]/g, ".$1")
      .split(".")
      .reduce((acc, key) => acc?.[key], obj);
  }

  // ─────────────────────────────────────────────────────────────────
  // RESOLVE URL VARS
  // :param tokens replaced from current page query string
  // e.g. /users/:id on ?id=42 → /users/42
  // ─────────────────────────────────────────────────────────────────

  function resolveUrl(rawUrl) {
    const params = new URLSearchParams(window.location.search);
    return rawUrl.replace(/:(\w+)/g, (match, key) => {
      const val = params.get(key);
      return val != null ? encodeURIComponent(val) : match;
    });
  }

  // ─────────────────────────────────────────────────────────────────
  // EXECUTE  —  core fetch + render pipeline
  // ─────────────────────────────────────────────────────────────────

  async function execute(config) {
    const {
      el,
      url,
      method     = "POST",
      targets    = [],
      templates  = [],
      keys       = [],
      swaps      = [],
      loading    = null,
      cache      = 0,
      auth       = null,
      onSuccess  = null,
      onError    = null,
    } = config;

    const loadingEl = loading ? document.querySelector(loading) : null;
    if (loadingEl) loadingEl.style.display = "";

    try {
      // collect form / input data
      const body = {};
      if (el && el.tagName === "FORM") {
        new FormData(el).forEach((v, k) => { body[k] = v; });
      } else if (el && el.name) {
        body[el.name] = el.value;
      }

      const isGet    = method.toUpperCase() === "GET";
      let   fetchUrl = resolveUrl(url);

      if (isGet && Object.keys(body).length) {
        const qs = new URLSearchParams(body).toString();
        fetchUrl += (fetchUrl.includes("?") ? "&" : "?") + qs;
      }

      // cache check
      const cacheKey = "ac:" + fetchUrl;
      if (cache) {
        try {
          const stored = localStorage.getItem(cacheKey);
          if (stored) {
            const parsed = JSON.parse(stored);
            if (Date.now() < parsed.expire) {
              applyTargets(parsed.data, targets, templates, keys, swaps);
              if (loadingEl) loadingEl.style.display = "none";
              if (onSuccess) evalCallback(onSuccess, parsed.data);
              return;
            }
            localStorage.removeItem(cacheKey);
          }
        } catch {}
      }

      // headers
      const headers = {};
      if (!isGet) headers["Content-Type"] = "application/json";
      if (auth) {
        const token = evalToken(auth);
        if (token) headers["Authorization"] = "Bearer " + token;
      }

      const res = await fetch(fetchUrl, {
        method:  method.toUpperCase(),
        headers,
        body:    !isGet ? JSON.stringify(body) : null,
      });

      if (!res.ok) throw new Error("HTTP " + res.status);

      const data = await res.json();

      if (cache) {
        try {
          localStorage.setItem(cacheKey, JSON.stringify({
            expire: Date.now() + cache,
            data,
          }));
        } catch {}
      }

      applyTargets(data, targets, templates, keys, swaps);
      if (loadingEl) loadingEl.style.display = "none";
      if (onSuccess) evalCallback(onSuccess, data);

    } catch (err) {
      if (loadingEl) loadingEl.style.display = "none";
      if (onError) evalCallback(onError, err);
    }
  }

  function applyTargets(data, targets, templates, keys, swaps) {
    targets.forEach((selector, i) => {
      const el = document.querySelector(selector);
      if (!el || !templates[i]) return;
      const content  = resolvePath(data, keys[i]);
      const html     = render(templates[i], content);
      const swapMode = swaps[i] || "replace";
      applySwap(el, html, swapMode);
    });
  }

  function evalToken(auth) {
    try { return eval(auth); } catch { return auth; }
  }

  function evalCallback(expr, arg) {
    try { eval(expr); } catch (e) { console.error("[action]", e); }
  }

  // ─────────────────────────────────────────────────────────────────
  // JS API  —  action(selector, config)
  // ─────────────────────────────────────────────────────────────────

  function action(selector, config = {}) {
    const el = typeof selector === "string"
      ? document.querySelector(selector)
      : selector;
    if (!el) return;

    const event = config.on || (el.tagName === "FORM" ? "submit" : "click");

    el.addEventListener(event, (e) => {
      if (event === "submit") e.preventDefault();
      execute({ el, ...config });
    });

    if (config.refetch > 0) setInterval(() => execute({ el, ...config }), config.refetch);
  }

  // ─────────────────────────────────────────────────────────────────
  // DECLARATIVE API  —  x_ attributes
  //
  // Attributes:
  //   x_url         required  fetch URL
  //   x_method      POST (default) | GET | PUT | PATCH | DELETE
  //   x_on          event name — default: submit for forms, click otherwise
  //   x_target      CSS selector(s) — comma-separated
  //   x_template    template string(s) — comma-separated
  //   x_key         dot-path(s) into response — comma-separated
  //   x_swap        replace (default) | append | prepend — per target, comma-sep
  //   x_loading     selector of loading indicator element
  //   x_cache       cache duration in ms
  //   x_auth        bearer token or JS expression
  //   x_refetch     auto re-fetch interval in ms
  //   x_success     JS expression — `data` is in scope
  //   x_error       JS expression — `err` is in scope
  // ─────────────────────────────────────────────────────────────────

  const wired = new WeakSet();

  function parseList(str) {
    if (!str) return [];
    return str.split(",").map(s => s.trim()).filter(Boolean);
  }

  function wireElement(el) {
    if (wired.has(el)) return;
    if (!el.hasAttribute("x_url")) return;
    wired.add(el);

    const targets   = parseList(el.getAttribute("x_target"));
    const templates = parseList(el.getAttribute("x_template"));
    const keys      = parseList(el.getAttribute("x_key"));
    const swaps     = parseList(el.getAttribute("x_swap") || "replace");

    const successExpr = el.getAttribute("x_success");
    const errorExpr   = el.getAttribute("x_error");

    const config = {
      url:       el.getAttribute("x_url"),
      method:    el.getAttribute("x_method")  || "POST",
      on:        el.getAttribute("x_on")      || (el.tagName === "FORM" ? "submit" : "click"),
      loading:   el.getAttribute("x_loading") || null,
      cache:     Number(el.getAttribute("x_cache"))   || 0,
      auth:      el.getAttribute("x_auth")    || null,
      refetch:   Number(el.getAttribute("x_refetch")) || 0,
      targets,
      templates,
      keys,
      swaps,
      onSuccess: successExpr || null,
      onError:   errorExpr   || null,
    };

    action(el, config);
  }

  function init(root) {
    const ctx = (root instanceof Element) ? root : document;
    ctx.querySelectorAll("[x_url]").forEach(wireElement);
  }

  // Auto-init on DOMContentLoaded
  if (typeof window !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => init());
    } else {
      init();
    }

    // Pick up elements added dynamically
    new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (!(node instanceof Element)) continue;
          wireElement(node);
          node.querySelectorAll("[x_url]").forEach(wireElement);
        }
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  }

  // ─────────────────────────────────────────────────────────────────
  // PUBLIC API
  // ─────────────────────────────────────────────────────────────────

  return { action, render, init };
});