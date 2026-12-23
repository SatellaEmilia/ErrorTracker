# ErrorTracker

[View worker totals](https://satellaemilia.github.io/ErrorTracker/)

The GitHub Pages dashboard displays worker names, positions, today's error counts in Bangkok time and all-time totals. It refreshes every 30 seconds while visible. Search by name or worker number, filter by position or today's status, and select a name to see the dates and public reasons for that worker's errors, newest first.

Anyone with the link can read the roster, counts and published reasons. Keep personal details out of public reasons. Existing notes, new private notes, backups, previous versions and editing require the editor password. Keep the password private. Anyone with the password or an unlocked browser can use the owner's permissions.

## Monthly and yearly reports

Open the [monthly report](https://satellaemilia.github.io/ErrorTracker/#monthly) or [yearly report](https://satellaemilia.github.io/ErrorTracker/#yearly). Choose a month and year or use the arrows. Select a month in the yearly chart to drill down, then select a worker for dated reasons in that period. The Thai display uses Buddhist calendar years. A link such as `#2026-02` opens a specific month.

Reports count the selected work date, including backdated records. They show active workers with zero counts and include archived workers who had entries in the period. Names and roles reflect the current roster. Records with no public reason still count. The report service accepts `GET /api/report?period=YYYY-MM` or `YYYY` and only returns dates through today in Bangkok.

## Owner workflow

1. Select **Edit** on the dashboard, tap the pencil next to one worker, or open the desktop shortcut. Enter the password and select **Unlock**.
2. Choose the day, then tap an empty box or **+**. Enter a public reason of up to 500 characters. Add a private note if needed. Select **Save** to count the error. Cancel leaves the totals unchanged.
3. Select a name for that person's history. Tap a check or a history entry to review it, update the reason, add a private note or delete it. Use **Undo** to reverse the latest save. The three-dot button opens worker details and archive options.
4. Use **Change log** to review when a worker or entry changed and compare the previous and current values. All edits are attributed to the owner. Each deletion, undo or restore adds a revision and preserves earlier revisions.
5. Use **Export** for reports or a JSON backup of the current workers and errors. Keep downloads private. Restoring a backup replaces the active records. It does not replace the server's change log.
6. Select the padlock in the header when finished. This revokes the current browser's access and returns to the public dashboard. Access expires after 30 minutes even if you leave the page open.

Legacy JSON rosters still import from Settings. When restoring a backup, each new or changed error must have a public reason. Older notes are never used to fill that field. Avoid importing old backups over newer changes. A browser's old local copy is not synchronized with this service.

## Architecture

- The public app reads `GET /api/totals` without credentials. The response includes the reporting date and each displayed worker's number, name, position and two counts. Selecting a name requests `GET /api/history?worker=1` with the corresponding number. This returns the public name and number with only the date and public reason for each published entry. Internal IDs, private notes, timestamps and revisions stay private. The repository contains no production roster.
- The editor verifies the password on the server. The server allows up to five failed or pending checks in a rolling minute. Successful checks issue a random, temporary Secure, HttpOnly, SameSite=Lax cookie. The server checks its digest and expiration against the database for every private request. Record writes also require the application origin, JSON content type, a custom header and a matching revision number.
- The D1 revisions table stores one snapshot with the server-generated change details in each insert. Conflicting saves return HTTP 409. A single snapshot is limited to about 900 KB. Backups include the active records only. Deleted values remain in the private audit history.
- GitHub Pages and the server deploy separately. Configure `OWNER_PASSWORD_HASH` and `INITIAL_ROSTER` as server secrets in Sites. The latter is an ErrorTracker roster or backup used only until the first authorized initialization. Keep personal records and secrets outside version control.
- To rotate the password, generate a fresh random 16-byte salt and a 32-byte scrypt digest using the parameters in `server/password.ts`. Store the salt and digest in lowercase hex separated by a colon in `OWNER_PASSWORD_HASH`, then redeploy. Existing grants become invalid without changing the records.

## Development

Use Node.js 24, npm and Chrome. Run `npm ci`, `npm test`, `npm run build` and `npm run test:browser -- tests/viewer.spec.ts`. GitHub Pages serves the generated `docs/` directory on main.

The owner app runs in a separate Vinext Sites checkout with the DB binding. Run `node server/sync.mjs <checkout>` from this repo to copy the application code, assets and database schema there. The Sites checkout retains its own hosting manifest, generated Drizzle migrations, starter scripts and sign-in helper. Generate and apply schema migrations through the Sites build workflow. Publish the server together with any private UI changes.

The owner integration tests use only a disposable local preview at 127.0.0.1 port 5179. Configure a synthetic roster, a migrated local database, and the salted verifier of the test password from `tests/errortracker.spec.ts` in the local development settings. Set TEST_OWNER=1 to include the integration tests. They replace the disposable test records.
