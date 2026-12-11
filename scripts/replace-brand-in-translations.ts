import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url))
const localesDirectory = path.join(scriptDirectory, '..', 'apps', 'frontend', 'src', 'locales')

function replaceInValues(source: string): { content: string; replacements: number } {
	JSON.parse(source)

	let replacements = 0
	const content = source.replace(/"(?:\\.|[^"\\])*"/g, (token, offset: number) => {
		if (/^\s*:/.test(source.slice(offset + token.length))) {
			return token
		}

		const value: unknown = JSON.parse(token)
		if (typeof value !== 'string') return token

		const matches = value.match(/Modrinth/g)?.length ?? 0
		if (matches === 0) return token

		replacements += matches
		return JSON.stringify(value.replaceAll('Modrinth', 'Moningm'))
	})

	JSON.parse(content)
	return { content, replacements }
}

const localeDirectories = await readdir(localesDirectory, { withFileTypes: true })
let changedFiles = 0
let replacements = 0

for (const localeDirectory of localeDirectories) {
	if (!localeDirectory.isDirectory()) continue

	const localeFile = path.join(localesDirectory, localeDirectory.name, 'index.json')
	const source = await readFile(localeFile, 'utf8')
	const { content, replacements: fileReplacements } = replaceInValues(source)

	if (fileReplacements === 0) continue

	await writeFile(localeFile, content, 'utf8')
	changedFiles += 1
	replacements += fileReplacements
}

console.log(`Replaced ${replacements} occurrences in ${changedFiles} translation files.`)
