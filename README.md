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

Pick a method attribute, set the URL as its value, and the element becomes interactive. Buttons fire on `click`, forms fire on `submit`.

```html
<button
  x_get="/api/greet"
  x_target="output"
  x_template="<p>Hello, {{name}}!</p>">
  Say hello
</button>

<div id="output"></div>
```

---

## Method Attributes

The method and URL are combined into a single attribute:

| Attribute | Method |
|---|---|
| `x_get="url"` | GET |
| `x_post="url"` | POST |
| `x_put="url"` | PUT |
| `x_patch="url"` | PATCH |
| `x_delete="url"` | DELETE |

```html
<button x_get="/api/users">Load</button>
<form x_post="/api/users">...</form>
<form x_put="/api/users/:id">...</form>
<button x_delete="/api/users/{{id}}">Delete</button>
```

---

## All Other Attributes

| Attribute | Default | Description |
|---|---|---|
| `x_on` | `click` / `submit` | Event that triggers the request. Use `load` to fire on page init. |
| `x_target` | — | Element id(s) to update. Comma-separated. `#` prefix optional. |
| `x_template` | — | HTML template string, or `id` of a `<template>` element. Comma-separated. |
| `x_key` | — | Dot-path into the response JSON (e.g. `data.users`). Comma-separated. |
| `x_swap` | `replace` | How to insert HTML: `replace`, `append`, or `prepend`. Comma-separated. |
| `x_bearer` | — | `localStorage` key to read the token from, or a literal token string. |
| `x_body` | — | Static JSON body string. Sent as-is without needing a form. |
| `x_confirm` | — | Shows a `confirm()` dialog with this message before firing. |
| `x_replace_url` | — | Updates the browser URL via `history.replaceState` on success. |
| `x_loading` | — | CSS selector of a loading indicator element (shown during fetch). |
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
  x_get="/api/users/1"
  x_target="profile"
  x_template="<p>{{name}} — {{email}}</p>">
  Load
</button>

<div id="profile"></div>
```

### `<template>` element by id

Pass the `id` of a `<template>` element as `x_template`. If the response key resolves to an array, the template is rendered once per item and concatenated.

```html
<template id="user-row">
  <tr>
    <td>{{id}}</td>
    <td>{{name}}</td>
    <td>{{email}}</td>
  </tr>
</template>

<div
  x_get="/api/users"
  x_on="load"
  x_target="user-tbody"
  x_template="user-row"
  x_key="users">
</div>
```

---

## URL Variables

`:param` tokens in the URL are resolved in this order:

1. **Query string** — `?id=42` on the current page resolves `:id` to `42`
2. **Hidden inputs** — `<input type="hidden" name="id" value="42">` inside the same form
3. **Unresolved** — the token is left as-is if neither source has the key

```html
<!-- :id resolved from hidden input — no JS needed -->
<form x_put="/api/users/:id">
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
  x_get="/api/stats"
  x_on="load"
  x_target="stats"
  x_template="<span>{{count}} users</span>">
</div>
```

Pairs naturally with `x_refetch` for polling:

```html
<div
  x_get="/api/status"
  x_on="load"
  x_refetch="5000"
  x_target="status"
  x_template="<span>{{message}}</span>">
</div>
```

---

## `x_bearer`

Sets `Authorization: Bearer <token>`. Pass the `localStorage` key that holds the token — action.js reads it at request time. Falls back to a literal string if the key isn't found in `localStorage`.

```html
<!-- reads localStorage.getItem('access_token') -->
<button x_get="/api/data" x_bearer="access_token">Load</button>

<!-- used as a literal if not found in localStorage -->
<button x_get="/api/data" x_bearer="my-hardcoded-token">Load</button>
```

---

## `x_confirm`

Shows a native `confirm()` dialog before firing. If the user cancels, the request is not made.

```html
<button
  x_delete="/api/users/{{id}}"
  x_confirm="Delete this user? This cannot be undone.">
  Delete
</button>
```

---

## `x_body`

Send a static JSON body without a form.

```html
<button
  x_post="/api/posts/{{id}}/publish"
  x_body='{"status":"published"}'>
  Publish
</button>
```

---

## `x_replace_url`

Updates the browser URL via `history.replaceState` after a successful request. Useful for pagination and search filters.

```html
<button
  x_get="/api/users?page=2"
  x_target="list"
  x_template="user-row"
  x_replace_url="/users?page=2">
  Page 2
</button>
```

---

## `x_debounce`

Debounces the trigger by N milliseconds. Essential for search inputs.

```html
<input
  name="q"
  placeholder="Search…"
  x_get="/api/users"
  x_on="input"
  x_debounce="350"
  x_target="results"
  x_template="user-row"
  x_key="users">
```

---

## `x_loading`

Shows a loading indicator while the request is in flight.

```html
<p id="spinner" style="display:none">Loading…</p>

<div
  x_get="/api/users"
  x_on="load"
  x_loading="#spinner"
  x_target="user-list"
  x_template="user-row">
</div>
```

---

## Multiple Targets

Comma-separate `x_target`, `x_template`, `x_key`, and `x_swap` to update multiple elements from a single response.

```html
<button
  x_get="/api/dashboard"
  x_target="stats, recent-list"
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
  x_get="/api/config"
  x_on="load"
  x_cache="300000"
  x_target="config"
  x_template="<span>{{value}}</span>">
</div>
```

---

## Callbacks

`x_success` and `x_error` are JS expressions. `data` and `err` are in scope respectively.

```html
<form
  x_post="/api/login"
  x_success="localStorage.setItem('token', data.token); window.location = '/app'"
  x_error="alert('Login failed: ' + err.message)">
  ...
</form>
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
  bearer: 'access_token',
  targets: ['results'],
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

Re-scan for action.js elements under `root` (defaults to `document`).

```js
action.init(document.getElementById('dynamic-section'));
```

---

## CRUD Example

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
          x_get="https://jsonplaceholder.typicode.com/posts/{{id}}"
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
          x_delete="https://jsonplaceholder.typicode.com/posts/{{id}}"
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

  <div
    x_get="https://jsonplaceholder.typicode.com/posts"
    x_on="load"
    x_target="post-tbody"
    x_template="post-row">
  </div>

  <button id="reload" style="display:none"
    x_get="https://jsonplaceholder.typicode.com/posts"
    x_target="post-tbody"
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
    x_get="https://jsonplaceholder.typicode.com/posts"
    x_on="input"
    x_debounce="400"
    x_target="search-results"
    x_template="post-row">
  <table border="1">
    <tbody id="search-results"></tbody>
  </table>

  <!-- ── CREATE ── -->

  <div id="create-section" style="display:none">
    <h2>New Post</h2>
    <form
      x_post="https://jsonplaceholder.typicode.com/posts"
      x_success="
        this.reset();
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
  </div>

  <!-- ── EDIT ── -->

  <div id="edit-section" style="display:none">
    <h2>Edit Post</h2>
    <form
      x_put="https://jsonplaceholder.typicode.com/posts/:id"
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
  </div>

  <script src="action.js" defer></script>

</body>
</html>
```

---

## License

MIT