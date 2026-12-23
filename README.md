# ErrorTracker

[View worker totals](https://satellaemilia.github.io/ErrorTracker/)

ErrorTracker has two views. The GitHub Pages dashboard displays numbered workers, today's error counts in Bangkok time and all-time totals. It refreshes every 30 seconds while visible. Search and sort controls only change which rows you see.

The public dashboard opens directly. The owner has a separate private shortcut that grants access to names, positions, notes, individual errors, the change log and editing. Anyone who has the shortcut or access to an unlocked browser can act as the owner. Keep the file private.

## Owner workflow

1. Double-click the private shortcut on the owner's computer. The editor opens automatically.
2. Choose the day, then tap an empty box or **+** to add an error. Tap a check to remove the corresponding error. Use **Undo** to reverse the latest save.
3. Use **History** to view individual errors, add notes or remove an error. Select a worker to edit their details or archive them.
4. Use **Change log** to review when a worker or entry changed and compare the previous and current values. All edits are attributed to the owner. Each deletion, undo or restore adds a revision and preserves earlier revisions.
5. Use **Export** for reports or a JSON backup of the current workers and errors. Keep downloads private. Restoring a backup replaces the active records. It does not replace the server's change log.
6. Select the padlock in the header when finished. This clears the browser's editor access and returns to the public dashboard.

The original browser-only version is retired. Legacy JSON roster files and backups still import from Settings. Avoid importing old backups over newer changes. A browser's old local copy is not synchronized with this service.

## Architecture

- The public app only reads `GET /api/totals` without credentials. The server projects each worker to a sequential number and two counts. It does not send worker IDs or positions.
- The Sites app checks a randomly generated owner key on every private request. The shortcut submits the key in a form over HTTPS. The browser receives a Secure, HttpOnly, SameSite=Lax cookie. Record writes also require the application origin, JSON content type, a custom header and a matching revision number.
- The D1 revisions table stores one snapshot with the server-generated change details in each insert. Conflicting saves return HTTP 409. A single snapshot is limited to about 900 KB. Backups include the active records only. Deleted values remain in the private audit history.
- GitHub Pages and the server deploy separately. Configure `OWNER_KEY_HASH` and `INITIAL_ROSTER` as server secrets in Sites. The latter is an ErrorTracker roster or backup used only until the first authorized initialization. Keep personal records and all copies of the shortcut outside version control.
- To revoke a lost shortcut, generate a new random 32-byte key encoded in lowercase hex, set the server hash to the SHA-256 hex digest of that text and redeploy. Replace the key in the private shortcut. This revokes the previous key and cookies without changing the records.

## Development

Use Node.js 24, npm and Chrome. Run `npm ci`, `npm test`, `npm run build` and `npm run test:browser -- tests/viewer.spec.ts`. GitHub Pages serves the generated `docs/` directory on main.

The owner app runs in a separate Vinext Sites checkout with the DB binding. Run `node server/sync.mjs <checkout>` from this repo to copy the application code, assets and database schema there. The Sites checkout retains its own hosting manifest, generated Drizzle migrations, starter scripts and sign-in helper. Generate and apply schema migrations through the Sites build workflow. Publish the server together with any private UI changes.

The owner integration tests use only a disposable local preview at 127.0.0.1 port 5179. Configure a synthetic roster, a migrated local database, and the digest of the test key from `tests/errortracker.spec.ts` in the local development settings. Set TEST_OWNER=1 to include the integration tests. They replace the disposable test records.
