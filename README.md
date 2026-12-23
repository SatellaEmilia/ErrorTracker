# ErrorTracker

[Open ErrorTracker on GitHub Pages](https://satellaemilia.github.io/ErrorTracker/)

A Thai and English daily error log. Each worker has a row of checkboxes and a running count. The initial roster contains 13 numbered rows with zero entries.

## Use

1. Choose a day. Today is selected automatically.
2. Tap an empty box or **+** to record one error. After five checks, continue with **+**. The five most recent checks stay visible.
3. Tap a checked box to remove that entry. **Undo** reverses the last change while the notification is visible.
4. Select a worker's total to open their history. Open an entry to add a note or remove the entry.
5. Use the worker name or **…** to edit or archive a worker. Restore archived workers in Settings. A worker with entries on the selected day still appears for that day.

The cards summarize the whole selected day. Search and position filters narrow the list. In History, the worker and date filters also apply to exports.

## Data and privacy

Records stay in local storage in the current browser profile. Anyone using that profile can see the records. There is no sign-in or automatic cross-device sync. Pages on the same web origin share browser storage. Use a trusted device and keep exports private.

Use **Export → Back up data (JSON)** before clearing browser data or switching devices. Use **Settings → Import roster or restore backup** to restore the backup on another device. Restoring a backup replaces the local book after confirmation. The CSV exports are for reporting.

**Import roster** accepts a local JSON file in this format.

```json
{
  "type": "errortracker-roster-v1",
  "workers": [
    { "id": "01", "name": "Example worker", "role": "Example position" }
  ]
}
```

IDs 01 through 13 match the original row order. Matching IDs update the name and position while retaining counts. New IDs add workers. Keep personal data out of source control and the published site.

## Development

Use Node.js 24 or newer and npm. Browser tests use an installed Chrome browser.

```sh
npm ci
npm run dev
npm test
npm run build
npm run test:browser
```

The production build is generated in `docs/`. GitHub Pages serves that folder from `main`. Rebuild before committing a change. Font, React and icon license files are included in `public/`.
