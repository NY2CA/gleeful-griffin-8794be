# Wave 17.7 — Admin bulk soft-delete for users

**Shipped:** December 19, 2026
**Scope:** Bulk-delete UI on the admin members page to clean up the spam-bot signups (`Scan 4c5e88` / `blockaid-scan.invalid` entries) and any lapsed accounts. Soft delete, 30-day recovery window, typed "DELETE" confirmation, admin + self protection.

## Files

### Added
```
netlify/functions/admin-delete-users.ts       ← POST /api/admin/delete-users (bulk soft-delete)
netlify/functions/admin-restore-user.ts       ← POST /api/admin/restore-user (reverse soft-delete)
src/components/BulkDeleteBar.tsx              ← selection-bar + confirmation-modal + toast
```

### Edited (two small inserts to `src/pages/admin/members.tsx`)

See the "Members page patch" section below.

### User interface change (`_lib/store.ts`)

The `User` interface needs two optional fields added:

```ts
interface User {
  // … existing fields …
  /** ISO8601 timestamp when the user was soft-deleted. Undefined = not deleted. */
  deletedAt?: string;
  /** Email of the admin who performed the soft-delete. */
  deletedBy?: string;
}
```

TypeScript will be happy with the addition since both are optional. Nothing reads these yet except `admin-delete-users.ts` and `admin-restore-user.ts`.

## Behaviour

### Backend — `/api/admin/delete-users`
POST body: `{ emails: string[] }`. Returns `{ ok, deleted[], skipped[], notFound[] }`.

Protection applied server-side:
- **Self-protection:** the admin cannot delete their own account.
- **Admin protection:** any `isAdminEmail(email) === true` account is skipped.
- **Idempotent:** emails already carrying `deletedAt` are reported as a success-no-op so a repeat click doesn't error.

### Backend — `/api/admin/restore-user`
POST body: `{ email }`. Clears `deletedAt` + `deletedBy`. Returns 409 if the user isn't soft-deleted. Lets you walk back a mistake during the 30-day window.

### Frontend — `BulkDeleteBar`
When 1+ users are selected in the members table:
- A sticky navy bar appears above the table showing "N users selected" + Clear selection + Delete selected buttons.
- "Delete selected" opens a modal requiring the admin to type `DELETE` exactly (case-sensitive). The confirm button is disabled until the text matches.
- On success: toast appears bottom-right with counts of deleted / skipped / not-found. The member list is refreshed automatically.

## Admin list filtering (recommended follow-up, not blocking this wave)

The existing `admin-list-users.ts` returns ALL users. After this wave, soft-deleted users still appear in the list. To hide them by default (and surface them under a "Show deleted" toggle later), add this filter to `admin-list-users.ts`:

```ts
// Filter out soft-deleted unless ?includeDeleted=true
const url = new URL(req.url);
const includeDeleted = url.searchParams.get('includeDeleted') === 'true';
const users = allUsers.filter((u) => includeDeleted || !u.deletedAt);
```

Optional for now — the bulk delete still works whether or not deleted users are hidden. If you want a Wave 17.7.1 that adds the filter + a "View deleted" admin page with a Restore button, say the word.

## Members page patch

Two small inserts into `src/pages/admin/members.tsx`. Open the file in your editor:

### 1 · Add the import (near the top, with the other `@/components/...` imports):

```tsx
import BulkDeleteBar from '@/components/BulkDeleteBar';
```

### 2 · Add selection state (in the main component, near where other `useState` calls live):

```tsx
const [selected, setSelected] = useState<Set<string>>(new Set());

const toggleSelect = (email: string) => {
  setSelected((prev) => {
    const next = new Set(prev);
    if (next.has(email)) next.delete(email);
    else next.add(email);
    return next;
  });
};

const toggleSelectAll = (allEmails: string[]) => {
  setSelected((prev) => {
    const allSelected = allEmails.every((e) => prev.has(e));
    return allSelected ? new Set() : new Set(allEmails);
  });
};
```

### 3 · Add the checkbox column header (inside your `<thead>`):

```tsx
<th style={{ width: 40, padding: '8px 12px' }}>
  <input
    type="checkbox"
    onChange={() => toggleSelectAll(members.map((m) => m.email))}
    checked={members.length > 0 && members.every((m) => selected.has(m.email))}
    aria-label="Select all"
  />
</th>
```

(Replace `members` with whatever the variable name is in your map — if your rows are rendered from `users.map(...)` instead, use `users` in both places.)

### 4 · Add the checkbox cell per row (first `<td>` inside your row render):

```tsx
<td style={{ width: 40, padding: '8px 12px' }}>
  <input
    type="checkbox"
    checked={selected.has(member.email)}
    onChange={() => toggleSelect(member.email)}
    aria-label={`Select ${member.email}`}
  />
</td>
```

(Replace `member` with whatever your map callback parameter is named.)

### 5 · Mount the BulkDeleteBar (just above the `<table>`):

```tsx
<BulkDeleteBar
  selected={selected}
  onClear={() => setSelected(new Set())}
  onDeleted={() => {
    setSelected(new Set());
    refreshMembers(); // or whatever your reload function is called
  }}
  selfEmail={user?.email}
/>
```

Replace `refreshMembers()` with the name of whatever function you already call to reload the list after Grant/Revoke actions (likely something like `loadUsers()`, `fetchMembers()`, or a SWR `mutate()` call).

## Deploy

```bash
cd ~/Downloads
unzip -o multifamily-platform-wave-17.7.zip
cd ~/Documents/multifamily-platform
cp ~/Downloads/wave-17.7/netlify/functions/admin-delete-users.ts netlify/functions/
cp ~/Downloads/wave-17.7/netlify/functions/admin-restore-user.ts netlify/functions/
cp ~/Downloads/wave-17.7/src/components/BulkDeleteBar.tsx src/components/
cp ~/Downloads/wave-17.7/CHANGES-WAVE-17.7.md .
```

Then hand-edit `src/pages/admin/members.tsx` per the 5 small inserts above. Also add `deletedAt?: string; deletedBy?: string;` to the `User` interface in `netlify/functions/_lib/store.ts`.

```bash
git add netlify/functions/admin-delete-users.ts \
        netlify/functions/admin-restore-user.ts \
        src/components/BulkDeleteBar.tsx \
        src/pages/admin/members.tsx \
        netlify/functions/_lib/store.ts \
        CHANGES-WAVE-17.7.md
git commit -m 'Wave 17.7: admin bulk soft-delete users'
git push
```

## Test

1. Netlify builds (~90s). Open `/admin/members`.
2. Scroll to the spam-bot entries (`Scan 4c5e88` etc.). Check their boxes.
3. "Delete selected" bar appears at top. Click it.
4. Modal appears. Type `DELETE`. Click confirm.
5. Toast confirms deletion count. List refreshes. The bots are gone.
6. Verify admin-protection: try to select yourself (lou@resciaproperties.com). Even if the UI allows selection, the server will skip you — the toast shows "1 skipped (admin or self-protection)" and your account stays intact.

## Known follow-ups

- **Wave 17.7.1** — Admin-list filter + "View deleted" page + Restore button UI
- **Wave 17.7.2** — Scheduled `admin-purge-expired` function (hard-delete anything past 30 days)
- **Wave 17.6.18** — ZIP code / submarket search on Market Score (deferred per your call)
