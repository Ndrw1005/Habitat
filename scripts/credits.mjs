import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
const lock = JSON.parse(readFileSync('package-lock.json'))
const sections = [
  'Habitat • Third-party notices',
  'The Habitat mark, parametric architecture, furniture, foliage and surface patterns are original work created for this project. Fonts and interface icons are provided under the terms below.',
]
for (const [dir, entry] of Object.entries(lock.packages)) {
  if (!dir || entry.dev || entry.optional) continue
  const file = readdirSync(dir).find((name) => /^licen[cs]e($|\.)/i.test(name))
  if (dir === 'node_modules/splaytree') {
    sections.push(
      'splaytree ' +
        entry.version +
        readFileSync(dir + '/Readme.md', 'utf8')
          .split('## License')
          .at(-1),
    )
    continue
  }
  if (!file) throw Error('License missing: ' + dir)
  sections.push(
    dir.replace('node_modules/', '') +
      ' ' +
      entry.version +
      ' • ' +
      entry.license +
      '\n\n' +
      readFileSync(dir + '/' + file, 'utf8'),
  )
}
writeFileSync('public/notices.txt', sections.join('\n\n' + '—'.repeat(60) + '\n\n'))
