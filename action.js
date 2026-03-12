(function () {
  "use strict";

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
  // RESOLVE TEMPLATE  —  inline string or <template id="...">
  // ─────────────────────────────────────────────────────────────────

  function resolveTemplate(tpl) {
    if (!tpl) return "";
    const trimmed = tpl.trim();
    if (/^[\w-]+$/.test(trimmed)) {
      const el = document.getElementById(trimmed);
      if (el instanceof HTMLTemplateElement) return el.innerHTML;
    }
    return trimmed;
  }

  // ─────────────────────────────────────────────────────────────────
  // SWAP STRATEGIES
  // ─────────────────────────────────────────────────────────────────

  function applySwap(el, html, mode) {
    switch (mode) {
      case "append":  el.insertAdjacentHTML("beforeend",  html); break;
      case "prepend": el.insertAdjacentHTML("afterbegin", html); break;
      default:        el.innerHTML = html;
    }
  }

  // ─────────────────────────────────────────────────────────────────
  // RESOLVE PATH  —  drill into a JSON response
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
  // Priority: query param > hidden input with same name
  // ─────────────────────────────────────────────────────────────────

  function resolveUrl(rawUrl, el) {
    const params = new URLSearchParams(window.location.search);

    const hiddenInputs = {};
    const form = el
      ? (el.tagName === "FORM" ? el : el.closest("form"))
      : null;
    if (form) {
      form.querySelectorAll('input[type="hidden"]').forEach(input => {
        if (input.name) hiddenInputs[input.name] = input.value;
      });
    }

    return rawUrl.replace(/:(\w+)/g, (match, key) => {
      if (params.has(key)) return encodeURIComponent(params.get(key));
      if (key in hiddenInputs) return encodeURIComponent(hiddenInputs[key]);
      return match;
    });
  }

  // ─────────────────────────────────────────────────────────────────
  // RESOLVE BEARER TOKEN
  // ─────────────────────────────────────────────────────────────────

  function resolveBearer(bearer) {
    if (!bearer) return null;
    const stored = localStorage.getItem(bearer);
    if (stored != null && stored !== "") return stored;
    return bearer;
  }

  // ─────────────────────────────────────────────────────────────────
  // EXECUTE  —  core fetch + render pipeline
  // ─────────────────────────────────────────────────────────────────

  async function execute(config) {
    const {
      el,
      url,
      method       = "POST",
      targets      = [],
      templates    = [],
      keys         = [],
      swaps        = [],
      loading      = null,
      loadingClass = null,
      cache        = 0,
      bearer       = null,
      staticBody   = null,
      errorTarget  = null,
      replaceUrl   = null,
      reset        = false,
      onSuccess    = null,
      onError      = null,
    } = config;

    const loadingEl = loading ? document.querySelector(loading) : null;
    if (loadingEl) loadingEl.style.display = "";
    if (loadingClass && el) el.classList.add(loadingClass);

    // clear previous error
    if (errorTarget) {
      const errEl = document.querySelector(errorTarget);
      if (errEl) errEl.innerHTML = "";
    }

    try {
      // collect body from form / input / static
      const body = {};
      if (staticBody) {
        Object.assign(body, typeof staticBody === "string" ? JSON.parse(staticBody) : staticBody);
      } else if (el && el.tagName === "FORM") {
        new FormData(el).forEach((v, k) => { body[k] = v; });
      } else if (el && el.name) {
        body[el.name] = el.value;
      }

      const isGet    = method.toUpperCase() === "GET";
      let   fetchUrl = resolveUrl(url, el);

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
              if (loadingClass && el) el.classList.remove(loadingClass);
              if (onSuccess) evalCallback(onSuccess, parsed.data);
              return;
            }
            localStorage.removeItem(cacheKey);
          }
        } catch {}
      }

      const headers = {};
      if (!isGet) headers["Content-Type"] = "application/json";
      const token = resolveBearer(bearer);
      if (token) headers["Authorization"] = "Bearer " + token;

      const res = await fetch(fetchUrl, {
        method:  method.toUpperCase(),
        headers,
        body:    !isGet ? JSON.stringify(body) : null,
      });

      if (!res.ok) throw new Error("HTTP " + res.status);

      const data = await res.json();

      if (cache) {
        try {
          localStorage.setItem(cacheKey, JSON.stringify({ expire: Date.now() + cache, data }));
        } catch {}
      }

      applyTargets(data, targets, templates, keys, swaps);

      // x_replace_url
      if (replaceUrl) {
        window.history.replaceState({}, "", replaceUrl);
      }

      // x_reset
      if (reset && el && el.tagName === "FORM") el.reset();

      if (loadingEl) loadingEl.style.display = "none";
      if (loadingClass && el) el.classList.remove(loadingClass);
      if (onSuccess) evalCallback(onSuccess, data);

    } catch (err) {
      if (loadingEl) loadingEl.style.display = "none";
      if (loadingClass && el) el.classList.remove(loadingClass);

      // x_error_target
      if (errorTarget) {
        const errEl = document.querySelector(errorTarget);
        if (errEl) errEl.innerHTML = err.message || "An error occurred";
      }

      if (onError) evalCallback(onError, err);
    }
  }

  function applyTargets(data, targets, templates, keys, swaps) {
    targets.forEach((selector, i) => {
      const id = selector.startsWith('#') ? selector.slice(1) : selector;
      const el = document.getElementById(id);
      if (!el || !templates[i]) return;
      const content  = resolvePath(data, keys[i]);
      const tpl      = resolveTemplate(templates[i]);
      const html     = render(tpl, content);
      const swapMode = swaps[i] || "replace";
      applySwap(el, html, swapMode);
    });
  }

  function evalCallback(expr, arg) {
    if (!expr) return;
    try {
      const fn = new Function('data', 'err', expr);
      fn(arg, null);
    } catch (e) { console.error("[action]", e); }
  }

  // ─────────────────────────────────────────────────────────────────
  // DEBOUNCE
  // ─────────────────────────────────────────────────────────────────

  const debounceTimers = new WeakMap();

  function debounce(el, fn, wait) {
    return function (...args) {
      clearTimeout(debounceTimers.get(el));
      debounceTimers.set(el, setTimeout(() => fn.apply(this, args), wait));
    };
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

    if (config.on === "load") {
      execute({ el, ...config });
      if (config.refetch > 0) setInterval(() => execute({ el, ...config }), config.refetch);
      return;
    }

    let handler = (e) => {
      if (event === "submit") e.preventDefault();

      // x_confirm
      if (config.confirm) {
        const message = render(config.confirm, el.dataset || {});
        if (!window.confirm(message)) return;
      }

      execute({ el, ...config });
    };

    if (config.debounce > 0) {
      handler = debounce(el, handler, config.debounce);
    }

    el.addEventListener(event, handler);

    if (config.refetch > 0) setInterval(() => execute({ el, ...config }), config.refetch);
  }

  // ─────────────────────────────────────────────────────────────────
  // DECLARATIVE API  —  x_ attributes
  //
  // New attributes:
  //   x_confirm        confirmation dialog message before firing
  //   x_body           static JSON body string
  //   x_replace_url    update browser URL on success
  //   x_error_target   CSS selector to render error messages into
  //   x_loading_class  class added to the trigger element while loading
  //   x_debounce       debounce delay in ms
  //   x_reset          reset form after success (no value needed)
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

    const config = {
      url:          el.getAttribute("x_url"),
      method:       el.getAttribute("x_method")        || "POST",
      on:           el.getAttribute("x_on")            || (el.tagName === "FORM" ? "submit" : "click"),
      loading:      el.getAttribute("x_loading")       || null,
      loadingClass: el.getAttribute("x_loading_class") || null,
      cache:        Number(el.getAttribute("x_cache"))        || 0,
      bearer:       el.getAttribute("x_bearer")        || null,
      refetch:      Number(el.getAttribute("x_refetch"))      || 0,
      debounce:     Number(el.getAttribute("x_debounce"))     || 0,
      confirm:      el.getAttribute("x_confirm")       || null,
      staticBody:   el.getAttribute("x_body")          || null,
      replaceUrl:   el.getAttribute("x_replace_url")   || null,
      errorTarget:  el.getAttribute("x_error_target")  || null,
      reset:        el.hasAttribute("x_reset"),
      targets:      parseList(el.getAttribute("x_target")),
      templates:    parseList(el.getAttribute("x_template")),
      keys:         parseList(el.getAttribute("x_key")),
      swaps:        parseList(el.getAttribute("x_swap") || "replace"),
      onSuccess:    el.getAttribute("x_success")       || null,
      onError:      el.getAttribute("x_error")         || null,
    };

    action(el, config);
  }

  function init(root) {
    const ctx = (root instanceof Element) ? root : document;
    ctx.querySelectorAll("[x_url]").forEach(wireElement);
  }

  // ─────────────────────────────────────────────────────────────────
  // AUTO-INIT
  // ─────────────────────────────────────────────────────────────────

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => init());
  } else {
    init();
  }

  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (!(node instanceof Element)) continue;
        wireElement(node);
        node.querySelectorAll("[x_url]").forEach(wireElement);
      }
    }
  }).observe(document.documentElement, { childList: true, subtree: true });

  // ─────────────────────────────────────────────────────────────────
  // PUBLIC API
  // ─────────────────────────────────────────────────────────────────

  window.action = { action, render, init };

})();