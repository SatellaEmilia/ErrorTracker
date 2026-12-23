// Copy only application sources into the separate Sites checkout. No data or credentials.
import { copyFile, readFile, writeFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
const site = resolve(process.argv[2] || 'private/owner-site')
await readFile(resolve(site, '.openai/hosting.json'))
const copy = (from, to) => copyFile(from, resolve(site, to))
await mkdir(resolve(site, 'app/tracker'), { recursive: true })
for (const filename of [
  'Owner.tsx',
  'Art.tsx',
  'Controls.tsx',
  'model.ts',
  'journal.ts',
  'storage.ts',
  'Dialogs.tsx',
  'ChangeLog.tsx',
]) {
  await copy('src/' + filename, 'app/tracker/' + filename)
}
for (const filename of ['layout.tsx', 'page.tsx', 'records.ts', 'password.ts', 'Unlock.tsx'])
  await copy('server/' + filename, 'app/' + filename)
await copy('server/schema.ts', 'db/schema.ts')
for (const [route, handler] of [
  ['book', 'readBook as GET,saveBook as POST'],
  ['changes', 'readChanges as GET'],
  ['totals', 'readTotals as GET'],
  ['report', 'readReport as GET'],
  ['history', 'readHistory as GET'],
  ['open', 'openOwner as POST'],
  ['lock', 'lockOwner as POST'],
]) {
  await mkdir(resolve(site, 'app/api', route), { recursive: true })
  await writeFile(
    resolve(site, 'app/api', route, 'route.ts'),
    "export const dynamic='force-dynamic'\nexport {" +
      handler +
      "} from '../../" +
      (['open', 'lock'].includes(route) ? 'password' : 'records') +
      "'\n",
  )
}
for (const asset of ['errortracker.svg', 'worksite.svg', 'paper.svg'])
  await copy('public/' + asset, 'public/' + asset)
await copy('public/errortracker.svg', 'public/favicon.svg')
await copy(
  'node_modules/@fontsource-variable/noto-sans-thai/files/noto-sans-thai-thai-wght-normal.woff2',
  'public/thai.woff2',
)
await copy(
  'node_modules/@fontsource-variable/epilogue/files/epilogue-latin-wght-normal.woff2',
  'public/epilogue.woff2',
)
for (const name of ['FONT', 'ICON', 'REACT', 'EPILOGUE'])
  await copy('public/' + name + '-LICENSE.txt', 'public/' + name + '-LICENSE.txt')
const font =
  "@font-face{font-family:'Epilogue Variable';font-weight:100 900;font-display:swap;src:url('/epilogue.woff2') format('woff2');unicode-range:U+0000-00FF}\n" +
  "@font-face{font-family:'Noto Sans Thai Variable';font-weight:100 900;font-display:swap;src:url('/thai.woff2') format('woff2');unicode-range:U+0E01-0E5B}\n"
await writeFile(
  resolve(site, 'app/globals.css'),
  font +
    (await readFile('src/style.css', 'utf8')).replaceAll("url('./", "url('/") +
    (await readFile('server/editor.css', 'utf8')),
)
