# action.js

A standalone fetch pipeline for the browser. Bind HTTP requests to any element declaratively via HTML attributes, or imperatively via JavaScript. JSON in, `{{template}}` rendered HTML out.

No dependencies. Works alongside domkit, router, or anything else — or completely alone.

```html
<form x_url="/api/search" x_method="GET"
      x_target="#results" x_template="<li>{{title}}</li>" x_key="items">
  <input name="q" />
  <button>Search</button>
</form>

<ul id="results"></ul>
<script src="action.js"></script>
```

That's it. No JavaScript needed for the common case.

---

## How it works

1. Any element with `x_url` is auto-wired on page load
2. When the trigger event fires, form/input data is collected
3. A `fetch()` is made to the URL
4. The JSON response is narrowed by `x_key` (dot-path)
5. The narrowed data is rendered into `x_template` using `{{placeholders}}`
6. The result is injected into `x_target` using the `x_swap` strategy

---

## Declarative API

### Attributes

| Attribute | Default | Description |
|---|---|---|
| `x_url` | — | **Required.** Fetch URL. Triggers auto-wiring. Supports `:param` placeholders. |
| `x_method` | `POST` | HTTP method |
| `x_on` | `submit` (form) `click` (others) | Trigger event |
| `x_target` | — | CSS selector(s) to update. Comma-separated for multiple. |
| `x_template` | — | `{{placeholder}}` template per target. Comma-separated. |
| `x_key` | — | Dot-path into the JSON response per target. Comma-separated. |
| `x_swap` | `replace` | Swap strategy per target: `replace` \| `append` \| `prepend`. Comma-separated. |
| `x_loading` | — | Selector of an element to show during the request |
| `x_cache` | `0` | Cache duration in ms. `0` = disabled. |
| `x_auth` | — | Bearer token string or JS expression that returns one |
| `x_refetch` | `0` | Auto re-fetch interval in ms. `0` = disabled. |
| `x_success` | — | JS expression fired on success. `data` is in scope. |
| `x_error` | — | JS expression fired on error. `err` is in scope. |

---

### Basic examples

**Button loads a list:**

```html
<button x_url="/api/posts" x_method="GET"
        x_target="#posts"
        x_template="<li>{{title}}</li>"
        x_key="posts">
  Load posts
</button>

<ul id="posts"></ul>
```

**Form submits and replaces content:**

```html
<form x_url="/api/login"
      x_success="location.href='/dashboard'"
      x_error="document.querySelector('#msg').textContent = err.message">
  <input name="email" type="email" />
  <input name="password" type="password" />
  <button>Sign in</button>
</form>
<p id="msg"></p>
```

**Search with GET — form fields go into query string:**

```html
<form x_url="/api/search" x_method="GET"
      x_target="#results"
      x_template="<div class='card'>{{title}} — {{author}}</div>"
      x_key="results"
      x_loading="#spinner">
  <input name="q" placeholder="Search…" />
  <button>Go</button>
</form>

<p id="spinner" style="display:none">Loading…</p>
<div id="results"></div>
```

---

### Multiple targets

`x_target`, `x_template`, `x_key`, and `x_swap` are all comma-separated lists. Each index lines up across all four attributes.

```html
<!-- Response: { meta: { total: 84 }, items: [{ name: "Alice" }, ...] } -->

<button x_url="/api/users" x_method="GET"
        x_target="#count,          #list"
        x_template="{{total}} users, <li>{{name}}</li>"
        x_key="meta,               items">
  Load users
</button>

<p id="count"></p>
<ul id="list"></ul>
```

---

### Swap strategies

Controls how the rendered HTML is inserted into each target.

| Value | Behavior |
|---|---|
| `replace` | Replaces the entire content of the target (default) |
| `append` | Inserts after the last child — adds to the end of a list |
| `prepend` | Inserts before the first child — adds to the top of a list |

```html
<!-- Infinite scroll — append new items to the list -->
<button x_url="/api/posts" x_method="GET"
        x_target="#posts"
        x_template="<li>{{title}}</li>"
        x_key="posts"
        x_swap="append">
  Load more
</button>
```

Per target when using multiple:

```html
x_target="#count, #list"
x_swap="replace, append"
```

---

### URL placeholders

`:param` tokens in `x_url` are replaced with matching values from the current page's query string.

```
Page URL:   /orders?userId=42&status=pending
x_url:      /api/users/:userId/orders?status=:status
Resolved:   /api/users/42/orders?status=pending
```

```html
<button x_url="/api/users/:userId/posts" x_method="GET"
        x_target="#posts"
        x_template="<li>{{title}}</li>"
        x_key="posts">
  Load my posts
</button>
```

Placeholders with no matching query param are left unchanged in the URL.

---

### Loading indicator

```html
<div id="spinner" style="display:none">Loading…</div>

<button x_url="/api/data" x_method="GET"
        x_target="#output"
        x_template="{{value}}"
        x_loading="#spinner">
  Fetch
</button>
```

The loading element is shown (`display: ""`) at fetch start and hidden (`display: "none"`) on completion — whether success or error.

---

### Caching

Responses are cached in `localStorage` by URL + query string. Subsequent requests within the cache window skip the network entirely.

```html
<button x_url="/api/config" x_method="GET"
        x_target="#config-panel"
        x_template="{{value}}"
        x_cache="60000">
  Load config
</button>
```

`x_cache="60000"` caches for 60 seconds.

---

### Auth

Adds an `Authorization: Bearer <token>` header. Pass a literal token string or a JS expression evaluated at request time.

```html
<!-- literal token -->
<button x_url="/api/data" x_auth="my-token" ...>Load</button>

<!-- read from localStorage at request time -->
<button x_url="/api/data" x_auth="localStorage.getItem('token')" ...>Load</button>

<!-- read from a global variable -->
<button x_url="/api/data" x_auth="window.APP.token" ...>Load</button>
```

---

### Auto re-fetch

```html
<div x_url="/api/live-stats" x_method="GET"
     x_on="none"
     x_target="#stats"
     x_template="{{users}} online"
     x_key="stats"
     x_refetch="5000">
</div>
```

> Note: to start a refetch-only element without a user interaction, set `x_on` to a custom event you never fire, and rely purely on `x_refetch`. Or trigger it once with JS — see `action.init()` below.

---

### Callbacks

`x_success` and `x_error` are JavaScript expressions. `data` (parsed JSON) and `err` (Error object) are available in scope respectively. Any function visible on `window` can be called.

```html
<form x_url="/api/register"
      x_success="showToast('Welcome, ' + data.name + '!')"
      x_error="showToast('Error: ' + err.message, 'error')">
  ...
</form>
```

```html
<!-- redirect on success, show inline error on failure -->
<form x_url="/api/login"
      x_success="location.href = '/dashboard'"
      x_error="document.querySelector('#err').textContent = err.message">
  ...
</form>
```

---

### Dynamic content

Elements added to the DOM after page load are picked up automatically. A `MutationObserver` watches for new `[x_url]` elements and wires them immediately — no extra call needed.

```js
// This button will be auto-wired
document.querySelector("#container").insertAdjacentHTML("beforeend", `
  <button x_url="/api/more" x_method="GET"
          x_target="#list" x_template="<li>{{name}}</li>"
          x_swap="append">
    Load more
  </button>
`)
```

---

## JavaScript API

### `action(selector, config)`

The imperative equivalent — useful when you need logic that attributes can't express.

```js
const { action } = window.action  // or require('./action.js')

action("#load-btn", {
  url:       "/api/posts",
  method:    "GET",
  targets:   ["#posts"],
  templates: ["<li>{{title}}</li>"],
  keys:      ["posts"],
  swaps:     ["append"],
  loading:   "#spinner",
  onSuccess: (data) => console.log("loaded", data.posts.length, "posts"),
  onError:   (err)  => console.error(err),
})
```

**Config options:**

| Option | Default | Description |
|---|---|---|
| `url` | — | Fetch URL |
| `method` | `POST` | HTTP method |
| `on` | `submit`/`click` | Trigger event |
| `targets` | `[]` | Array of CSS selectors |
| `templates` | `[]` | Array of template strings |
| `keys` | `[]` | Array of dot-paths into the response |
| `swaps` | `[]` | Array of swap modes (`replace`/`append`/`prepend`) |
| `loading` | `null` | Selector of loading element |
| `cache` | `0` | Cache duration in ms |
| `auth` | `null` | Token string or JS expression |
| `refetch` | `0` | Auto re-fetch interval in ms |
| `onSuccess` | `null` | `(data) => {}` callback |
| `onError` | `null` | `(err) => {}` callback |

---

### `render(template, data)`

The template engine, exposed for use in your own code.

```js
const { render } = window.action

render("<li>{{name}}</li>", [{ name: "Alice" }, { name: "Bob" }])
// "<li>Alice</li><li>Bob</li>"

render("{{user.name}} ({{user.city}})", { user: { name: "Alice", city: "Oslo" } })
// "Alice (Oslo)"
```

`{{path}}` supports dot notation and bracket notation for nested access. Missing values render as empty string.

---

### `action.init(root?)`

Manually re-scans for unwired `[x_url]` elements. Useful after replacing large sections of the DOM directly (which bypasses the MutationObserver).

```js
document.querySelector("#app").innerHTML = newHtml
action.init(document.querySelector("#app"))
```

Safe to call multiple times — already-wired elements are skipped.

---

## Template reference

`{{key}}` — plain value

```
{{ name }}        → data.name
{{ user.name }}   → data.user.name
{{ items[0].id }} → data.items[0].id
```

Arrays — one copy of the template per item, joined:

```js
render("<li>{{name}}</li>", [{ name: "A" }, { name: "B" }])
// "<li>A</li><li>B</li>"
```

Missing or `null` values → empty string. Object values → empty string.

---

## Full example

A page with search, infinite scroll, and a delete action:

```html
<!DOCTYPE html>
<html>
<head><title>Posts</title></head>
<body>

<!-- Search -->
<form x_url="/api/posts/search" x_method="GET"
      x_target="#results"
      x_template="<li id='post-{{id}}'>{{title}} <button x_url='/api/posts/{{id}}' x_method='DELETE' x_on='click' x_success='document.querySelector(\"#post-{{id}}\").remove()'>×</button></li>"
      x_key="posts"
      x_loading="#spinner">
  <input name="q" placeholder="Search posts…" />
  <button>Search</button>
</form>

<p id="spinner" style="display:none">Searching…</p>
<ul id="results"></ul>

<!-- Load more -->
<button x_url="/api/posts" x_method="GET"
        x_target="#results"
        x_template="<li>{{title}}</li>"
        x_key="posts"
        x_swap="append">
  Load more
</button>

<script src="action.js"></script>
</body>
</html>
```