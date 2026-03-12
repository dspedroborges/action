# action.js

A tiny, declarative fetch library for the browser. Wire up HTTP requests directly in HTML using `x_` attributes — no build step, no framework, no dependencies.

---

## Installation

```html
<script src="action.js" defer></script>
```

action.js auto-initializes on `DOMContentLoaded` and picks up dynamically added elements via `MutationObserver`.

---

## Core Concept

Add `x_url` to any element and it becomes interactive. Buttons fire on `click`, forms fire on `submit`. The response is rendered into a target element using a template.

```html
<button
  x_url="/api/greet"
  x_method="GET"
  x_target="#output"
  x_template="<p>Hello, {{name}}!</p>">
  Say hello
</button>

<div id="output"></div>
```

---

## All Attributes

| Attribute | Default | Description |
|---|---|---|
| `x_url` | — | **Required.** Fetch URL. Supports `:param` tokens (see URL Variables). |
| `x_method` | `POST` | HTTP method: `GET`, `POST`, `PUT`, `PATCH`, `DELETE` |
| `x_on` | `click` / `submit` | Event that triggers the request. Use `load` to fire on page init. |
| `x_target` | — | CSS selector(s) to update. Comma-separated for multiple. |
| `x_template` | — | HTML template string, or `id` of a `<template>` element. Comma-separated. |
| `x_key` | — | Dot-path into the response JSON (e.g. `data.users`). Comma-separated. |
| `x_swap` | `replace` | How to insert HTML: `replace`, `append`, or `prepend`. Comma-separated. |
| `x_bearer` | — | Bearer token. Accepts a literal string or any JS expression. |
| `x_body` | — | Static JSON body string. Sent as-is without needing a form. |
| `x_confirm` | — | Shows a `confirm()` dialog with this message before firing. |
| `x_reset` | — | Resets the form after a successful submit (no value needed). |
| `x_replace_url` | — | Updates the browser URL via `history.replaceState` on success. |
| `x_error_target` | — | CSS selector to render error messages into on failure. |
| `x_loading` | — | CSS selector of a loading indicator element (shown during fetch). |
| `x_loading_class` | — | Class added to the trigger element while the request is in flight. |
| `x_debounce` | `0` | Debounce the trigger by N milliseconds. |
| `x_cache` | `0` | Cache response in `localStorage` for this many milliseconds. |
| `x_refetch` | `0` | Auto re-fetch on this interval (ms). |
| `x_success` | — | JS expression evaluated on success. `data` holds the response. |
| `x_error` | — | JS expression evaluated on error. `err` holds the error. |

---

## Templates

### Inline string

```html
<button
  x_url="/api/users/1"
  x_method="GET"
  x_target="#profile"
  x_template="<p>{{name}} — {{email}}</p>">
  Load
</button>
```

### `<template>` element by id

Pass the `id` of a `<template>` element as `x_template`. If the response key resolves to an array, the template is rendered once per item.

```html
<template id="user-row">
  <tr>
    <td>{{id}}</td>
    <td>{{name}}</td>
    <td>{{email}}</td>
  </tr>
</template>

<div
  x_url="/api/users"
  x_method="GET"
  x_on="load"
  x_target="#user-tbody"
  x_template="user-row"
  x_key="users">
</div>
```

---

## URL Variables

`:param` tokens in `x_url` are resolved in this order:

1. **Query string** — `?id=42` on the current page resolves `:id` to `42`
2. **Hidden inputs** — `<input type="hidden" name="id" value="42">` inside the same form
3. **Unresolved** — the token is left as-is if neither source has the key

```html
<!-- :id resolved from hidden input — no JS needed -->
<form x_url="/api/users/:id" x_method="PUT" x_reset>
  <input type="hidden" name="id" id="user-id">
  <input name="name" required>
  <button type="submit">Save</button>
</form>
```

Query params always take priority over hidden inputs with the same name.

---

## `x_on="load"`

Fires the request immediately when the element is wired — on `DOMContentLoaded` or when added to the DOM dynamically.

```html
<div
  x_url="/api/stats"
  x_method="GET"
  x_on="load"
  x_target="#stats"
  x_template="<span>{{count}} users</span>">
</div>
```

Pairs naturally with `x_refetch` for polling:

```html
<div
  x_url="/api/status"
  x_method="GET"
  x_on="load"
  x_refetch="5000"
  x_target="#status"
  x_template="<span>{{message}}</span>">
</div>
```

---

## `x_confirm`

Shows a native `confirm()` dialog before firing. If the user cancels, the request is not made.

```html
<button
  x_url="/api/users/{{id}}"
  x_method="DELETE"
  x_confirm="Delete this user? This cannot be undone.">
  Delete
</button>
```

---

## `x_body`

Send a static JSON body without a form.

```html
<button
  x_url="/api/posts/{{id}}/publish"
  x_method="POST"
  x_body='{"status":"published"}'>
  Publish
</button>
```

---

## `x_reset`

Resets the form after a successful submit. No value needed — just add the attribute.

```html
<!-- instead of x_success="this.reset()" -->
<form x_url="/api/users" x_method="POST" x_reset>
  <input name="name" required>
  <button type="submit">Create</button>
</form>
```

---

## `x_replace_url`

Updates the browser URL via `history.replaceState` after a successful request. Useful for pagination and search filters.

```html
<button
  x_url="/api/users?page=2"
  x_method="GET"
  x_target="#list"
  x_template="user-row"
  x_replace_url="/users?page=2">
  Page 2
</button>
```

---

## `x_error_target`

Renders the error message into a target element on failure, instead of handling it with `x_error` every time.

```html
<form
  x_url="/api/login"
  x_method="POST"
  x_error_target="#login-error">
  <input name="email" required>
  <input name="password" type="password" required>
  <button type="submit">Login</button>
</form>

<div id="login-error"></div>
```

---

## `x_loading_class`

Adds a CSS class to the triggering element while the request is in flight.

```css
.loading { opacity: 0.5; pointer-events: none; }
```

```html
<button
  x_url="/api/data"
  x_method="GET"
  x_loading_class="loading">
  Load
</button>
```

---

## `x_debounce`

Debounces the trigger by N milliseconds. Essential for search inputs so you're not firing on every keystroke.

```html
<input
  name="q"
  placeholder="Search…"
  x_url="/api/users"
  x_method="GET"
  x_on="input"
  x_debounce="350"
  x_target="#results"
  x_template="user-row"
  x_key="users">
```

---

## Bearer Authentication

`x_bearer` sets `Authorization: Bearer <token>`. Accepts a literal string or any JS expression evaluated at request time.

```html
<!-- literal -->
<button x_url="/api/data" x_bearer="my-token">Load</button>

<!-- JS expression — re-evaluated on each request -->
<button x_url="/api/data" x_bearer="localStorage.getItem('token')">Load</button>
<button x_url="/api/data" x_bearer="window.AUTH_TOKEN">Load</button>
```

If the expression throws or returns empty, the header is omitted.

---

## Multiple Targets

Comma-separate `x_target`, `x_template`, `x_key`, and `x_swap` to update multiple elements from a single response.

```html
<button
  x_url="/api/dashboard"
  x_method="GET"
  x_target="#stats, #recent-list"
  x_template="stat-card, activity-row"
  x_key="stats, recentActivity"
  x_swap="replace, append">
  Refresh
</button>
```

---

## Swap Modes

| Mode | Behaviour |
|---|---|
| `replace` | Replaces the target's `innerHTML` (default) |
| `append` | Inserts rendered HTML at the end of the target |
| `prepend` | Inserts rendered HTML at the start of the target |

---

## Caching

Cache the response in `localStorage` for a given number of milliseconds.

```html
<div
  x_url="/api/config"
  x_method="GET"
  x_on="load"
  x_cache="300000"
  x_target="#config"
  x_template="<span>{{value}}</span>">
</div>
```

---

## JS API

### `action.action(selector, config)`

Wire an element programmatically.

```js
action.action('#search', {
  url: '/api/users',
  method: 'GET',
  on: 'input',
  debounce: 350,
  bearer: "localStorage.getItem('token')",
  targets: ['#results'],
  templates: ['user-row'],
  keys: ['users'],
});
```

### `action.render(template, data)`

Render a template string against data directly.

```js
const html = action.render('<li>{{name}}</li>', [
  { name: 'Alice' },
  { name: 'Bob' },
]);
```

### `action.init(root?)`

Re-scan for `x_url` elements under `root` (defaults to `document`).

```js
action.init(document.getElementById('dynamic-section'));
```

---

## CRUD Example

A complete Create / Read / Update / Delete example using JSONPlaceholder, showcasing all features.

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Posts CRUD</title>
</head>
<body>

  <!-- ── TEMPLATES ── -->

  <template id="post-row">
    <tr>
      <td>{{id}}</td>
      <td>{{title}}</td>
      <td>
        <button
          x_url="https://jsonplaceholder.typicode.com/posts/{{id}}"
          x_method="GET"
          x_on="click"
          x_success="
            document.getElementById('edit-id').value    = data.id;
            document.getElementById('edit-title').value = data.title;
            document.getElementById('edit-body').value  = data.body;
            document.getElementById('edit-section').style.display = '';
          ">
          Edit
        </button>
        <button
          x_url="https://jsonplaceholder.typicode.com/posts/{{id}}"
          x_method="DELETE"
          x_confirm="Delete post #{{id}}?"
          x_success="document.getElementById('reload').click()">
          Delete
        </button>
      </td>
    </tr>
  </template>

  <!-- ── LIST ── -->

  <h1>Posts</h1>

  <button onclick="document.getElementById('create-section').style.display=''">
    + New Post
  </button>

  <!-- auto-loads on page init -->
  <div
    x_url="https://jsonplaceholder.typicode.com/posts"
    x_method="GET"
    x_on="load"
    x_target="#post-tbody"
    x_template="post-row">
  </div>

  <!-- hidden reload trigger -->
  <button id="reload" style="display:none"
    x_url="https://jsonplaceholder.typicode.com/posts"
    x_method="GET"
    x_target="#post-tbody"
    x_template="post-row">
  </button>

  <table border="1">
    <thead><tr><th>ID</th><th>Title</th><th>Actions</th></tr></thead>
    <tbody id="post-tbody"></tbody>
  </table>

  <!-- ── SEARCH ── -->

  <h2>Search by User</h2>
  <input
    name="userId"
    type="number"
    placeholder="User ID"
    x_url="https://jsonplaceholder.typicode.com/posts"
    x_method="GET"
    x_on="input"
    x_debounce="400"
    x_target="#search-results"
    x_template="post-row">
  <table border="1">
    <tbody id="search-results"></tbody>
  </table>

  <!-- ── CREATE ── -->

  <div id="create-section" style="display:none">
    <h2>New Post</h2>
    <form
      x_url="https://jsonplaceholder.typicode.com/posts"
      x_method="POST"
      x_reset
      x_error_target="#create-error"
      x_success="
        document.getElementById('create-section').style.display = 'none';
        document.getElementById('reload').click();
      ">
      <input name="title" placeholder="Title" required><br><br>
      <textarea name="body" placeholder="Body" required></textarea><br><br>
      <input type="hidden" name="userId" value="1">
      <button type="submit">Create</button>
      <button type="button"
        onclick="document.getElementById('create-section').style.display='none'">
        Cancel
      </button>
    </form>
    <div id="create-error" style="color:red"></div>
  </div>

  <!-- ── EDIT ── -->

  <div id="edit-section" style="display:none">
    <h2>Edit Post</h2>
    <!-- :id resolved from hidden input — no JS query string sync needed -->
    <form
      x_url="https://jsonplaceholder.typicode.com/posts/:id"
      x_method="PUT"
      x_reset
      x_error_target="#edit-error"
      x_success="
        document.getElementById('edit-section').style.display = 'none';
        document.getElementById('reload').click();
      ">
      <input type="hidden" name="id" id="edit-id">
      <input id="edit-title" name="title" placeholder="Title" required><br><br>
      <textarea id="edit-body" name="body" placeholder="Body" required></textarea><br><br>
      <input type="hidden" name="userId" value="1">
      <button type="submit">Save</button>
      <button type="button"
        onclick="document.getElementById('edit-section').style.display='none'">
        Cancel
      </button>
    </form>
    <div id="edit-error" style="color:red"></div>
  </div>

  <script src="action.js" defer></script>

</body>
</html>
```

### What each feature does in this example

| Feature | Where |
|---|---|
| `x_on="load"` | Auto-loads the post list on page init |
| `x_confirm` | Asks "Delete post #N?" before firing DELETE |
| `x_debounce` | Waits 400ms after typing before searching |
| `x_reset` | Resets create/edit forms after success |
| `x_error_target` | Shows error messages under each form |
| Hidden input `:id` | Edit form resolves `PUT /posts/:id` with no JS |

---

## License

MIT