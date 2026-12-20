# Wave 17.8 — Admin deleted-user filter + restore page + scheduled purge

**Shipped:** December 19, 2026
**Scope:** Finishes the admin bulk-delete workflow. Wave 17.7 shipped the soft-delete action; Wave 17.8 adds the complete recovery + purge lifecycle.

## What ships

### Added
```
netlify/functions/admin-list-deleted.ts      ← GET /api/admin/list-deleted (soft-deleted users + days remaining)
netlify/functions/scheduled-purge-deleted.ts ← daily @03 UTC hard-delete past 30d
src/pages/admin/deleted.tsx                  ← /admin/deleted page with Restore buttons
```

### Edited (one patch each)
```
netlify/functions/admin-list-users.ts        ← default-filter out deletedAt users
                                                (with ?includeDeleted=true override)
netlify/functions/_lib/store.ts              ← add listAllUsers() + deleteUserRecord() helpers
src/pages/admin/members.tsx                  ← add "View deleted" link next to filter chips
```

### Config
```
netlify.toml                                  ← register scheduled-purge-deleted function
```

## Lifecycle

```
┌──────────────┐    bulk delete     ┌───────────────┐
│ /admin/      │ ────────────────▶ │ /admin/        │
│ members      │  (Wave 17.7)       │ deleted        │
│              │ ◀──── restore ──── │ (Wave 17.8)    │
└──────────────┘                    └───────────────┘
                                            │
                                            │ 30 days later,
                                            │ scheduled purge
                                            ▼
                                       ┌────────┐
                                       │ hard   │
                                       │ delete │
                                       └────────┘
```

## Store.ts helpers needed

The scheduled purge + the list-deleted endpoint need two new helpers in `netlify/functions/_lib/store.ts`:

```ts
/** Returns every user record in the store. Used by the admin-list-deleted
 *  endpoint and the scheduled purge. */
export async function listAllUsers(): Promise<UserRecord[]> {
  // Implementation depends on your store backend. For a Netlify Blobs
  // key-value store keyed on email, this walks the list:
  const store = getStore('users'); // or whatever store name you use
  const { blobs } = await store.list();
  const out: UserRecord[] = [];
  for (const { key } of blobs) {
    const u = await store.get(key, { type: 'json' });
    if (u) out.push(u as UserRecord);
  }
  return out;
}

/** Hard-removes a user record from the store. Used by the scheduled
 *  purge after the 30-day recovery window. */
export async function deleteUserRecord(u: UserRecord): Promise<void> {
  const store = getStore('users');
  await store.delete(u.id); // or u.email, depending on your key scheme
}
```

Adjust the store backend wiring to match what you already have in `store.ts` (the pattern you use in `getUserByEmail` and `saveUser` is what to copy from).

## admin-list-users.ts filter

Add this near the top of the handler (after session + admin check):

```ts
const url = new URL(req.url);
const includeDeleted = url.searchParams.get('includeDeleted') === 'true';
// Then in your user listing logic:
const filteredUsers = users.filter((u) => includeDeleted || !u.deletedAt);
```

So the default `/admin/members` page sees only live users. Deleted users show up only on `/admin/deleted` which doesn't rely on this endpoint (it uses the new `admin-list-deleted` endpoint instead).

## members.tsx — add "View deleted" nav

Near the filter chips row on `/admin/members`, add:

```tsx
<Link
  href="/admin/deleted"
  style={{
    marginLeft: 'auto',
    color: 'var(--ink-dim)',
    fontSize: 13,
    textDecoration: 'none',
    padding: '6px 10px',
  }}
>
  View deleted →
</Link>
```

## netlify.toml — schedule registration

Add this block to your `netlify.toml`:

```toml
[[functions]]
  name = "scheduled-purge-deleted"
  schedule = "@daily"
```

The `@daily` cron syntax in Netlify fires the function once per 24-hour window. Netlify handles the invocation; no cron server to run.

## Deploy

```bash
cd ~/Downloads
unzip -o multifamily-platform-wave-17.8.zip
cd ~/Documents/multifamily-platform

# New files
cp ~/Downloads/wave-17.8/netlify/functions/admin-list-deleted.ts netlify/functions/
cp ~/Downloads/wave-17.8/netlify/functions/scheduled-purge-deleted.ts netlify/functions/
cp ~/Downloads/wave-17.8/src/pages/admin/deleted.tsx src/pages/admin/
cp ~/Downloads/wave-17.8/CHANGES-WAVE-17.8.md .
```

Then open `CHANGES-WAVE-17.8.md` for the 3 small hand-edits:
1. Add `listAllUsers()` + `deleteUserRecord()` helpers to `_lib/store.ts`
2. Add the `?includeDeleted=true` filter to `admin-list-users.ts`
3. Add `View deleted →` link to `members.tsx`
4. Register the scheduled function in `netlify.toml`

If any of these feel fiddly, paste the specific file section and I'll ship a sed/perl patch.

```bash
git add netlify/functions/admin-list-deleted.ts \
        netlify/functions/scheduled-purge-deleted.ts \
        netlify/functions/admin-list-users.ts \
        netlify/functions/_lib/store.ts \
        src/pages/admin/deleted.tsx \
        src/pages/admin/members.tsx \
        netlify.toml \
        CHANGES-WAVE-17.8.md
git commit -m 'Wave 17.8: admin deleted filter + restore page + scheduled purge'
git push
```

## Test

1. Netlify builds (~90s).
2. Go to `/admin/members` — the `Scan ...` bots (or anything you deleted in Wave 17.7) no longer appear here.
3. Click **View deleted →** in the top-right.
4. `/admin/deleted` opens with your soft-deleted users, showing days remaining and the purge date.
5. Pick one and click **Restore** → row disappears from deleted list, re-appears in `/admin/members`.
6. Scheduled purge runs daily at 03:00 UTC. To trigger manually in Netlify's dashboard, go to Functions → `scheduled-purge-deleted` → **Trigger function**. Or wait for midnight.

## Known follow-ups

- **Wave 17.6.18** — ZIP code / submarket search on Market Score (needs HUD ZIP→CBSA crosswalk bundled)
- **Future** — Email notification when admin triggers a bulk delete, so the deleted user knows and can request recovery before the 30 days are up (defensive/legal safety belt)
