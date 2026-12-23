# ErrorTracker

[View worker totals](https://satellaemilia.github.io/ErrorTracker/)

The GitHub Pages dashboard displays worker names, positions, today's error counts in Bangkok time and all-time totals. It refreshes every 30 seconds while visible. Search by name, position or worker number and sort the two totals without changing stored records.

Anyone with the link can read the roster and counts. Notes, individual error details, the change log and all edits require the editor password. Keep the password private. Anyone with the password or an unlocked browser can use the owner's permissions.

## Owner workflow

1. Select **Edit** on the dashboard or open the desktop shortcut. Enter the password and select **Unlock**.
2. Choose the day, then tap an empty box or **+** to add an error. Tap a check to remove the corresponding error. Use **Undo** to reverse the latest save.
3. Use **History** to view individual errors, add notes or remove an error. Select a worker to edit their details or archive them.
4. Use **Change log** to review when a worker or entry changed and compare the previous and current values. All edits are attributed to the owner. Each deletion, undo or restore adds a revision and preserves earlier revisions.
5. Use **Export** for reports or a JSON backup of the current workers and errors. Keep downloads private. Restoring a backup replaces the active records. It does not replace the server's change log.
6. Select the padlock in the header when finished. This revokes the current browser's access and returns to the public dashboard. Access expires after 30 minutes even if you leave the page open.

The original browser-only version is retired. Legacy JSON roster files and backups still import from Settings. Avoid importing old backups over newer changes. A browser's old local copy is not synchronized with this service.

## Architecture

- The public app reads `GET /api/totals` without credentials. The response includes the reporting date and each displayed worker's number, name, position and two counts. Internal IDs, individual entries, notes and revisions stay private. Current names and positions come from the server at runtime. The repository contains no production roster.
- The editor verifies the password on the server. The server allows up to five failed or pending checks in a rolling minute. Successful checks issue a random, temporary Secure, HttpOnly, SameSite=Lax cookie. The server checks its digest and expiration against the database for every private request. Record writes also require the application origin, JSON content type, a custom header and a matching revision number.
- The D1 revisions table stores one snapshot with the server-generated change details in each insert. Conflicting saves return HTTP 409. A single snapshot is limited to about 900 KB. Backups include the active records only. Deleted values remain in the private audit history.
- GitHub Pages and the server deploy separately. Configure `OWNER_PASSWORD_HASH` and `INITIAL_ROSTER` as server secrets in Sites. The latter is an ErrorTracker roster or backup used only until the first authorized initialization. Keep personal records and secrets outside version control.
- To rotate the password, generate a fresh random 16-byte salt and a 32-byte scrypt digest using the parameters in `server/password.ts`. Store the salt and digest in lowercase hex separated by a colon in `OWNER_PASSWORD_HASH`, then redeploy. Existing grants become invalid without changing the records.

## Development

Use Node.js 24, npm and Chrome. Run `npm ci`, `npm test`, `npm run build` and `npm run test:browser -- tests/viewer.spec.ts`. GitHub Pages serves the generated `docs/` directory on main.

The owner app runs in a separate Vinext Sites checkout with the DB binding. Run `node server/sync.mjs <checkout>` from this repo to copy the application code, assets and database schema there. The Sites checkout retains its own hosting manifest, generated Drizzle migrations, starter scripts and sign-in helper. Generate and apply schema migrations through the Sites build workflow. Publish the server together with any private UI changes.

The owner integration tests use only a disposable local preview at 127.0.0.1 port 5179. Configure a synthetic roster, a migrated local database, and the salted verifier of the test password from `tests/errortracker.spec.ts` in the local development settings. Set TEST_OWNER=1 to include the integration tests. They replace the disposable test records.
