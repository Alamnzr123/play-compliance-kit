import { readdir, readFile, stat } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'

export const DEFAULT_IGNORE = [
    'node_modules', '.git', '.hg', '.svn', 'dist', 'build', 'out', '.next', '.nuxt', '.output', '.expo',
    '.gradle', '.idea', '.vscode', '.dart_tool', '.pub-cache', 'Pods', 'ios', 'coverage', 'vendor',
    'dev-dist', 'www', '.turbo', '.cache', '.svelte-kit', 'tmp', '.angular', 'play-compliance',
]

const CODE_EXTENSIONS = new Set([
    '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.vue', '.svelte', '.html', '.dart', '.kt', '.kts', '.java',
])

const LOCKFILES = new Set(['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lock', 'bun.lockb', 'pubspec.lock'])

export interface SourceFile {
    path: string
    rel: string
    text: string
}

export interface WalkResult {
    code: SourceFile[]
    manifests: string[]
    gradle: string[]
    packageJsons: string[]
    pubspecs: string[]
    capacitorConfigs: string[]
    expoConfigs: string[]
    skipped: number
}

function extension(name: string): string {
    const index = name.lastIndexOf('.')
    return index === -1 ? '' : name.slice(index).toLowerCase()
}

/** Minified or generated bundles produce noise, not evidence. */
function looksGenerated(name: string, text: string): boolean {
    if (/\.min\.(js|mjs|cjs)$/.test(name) || /\.(bundle|chunk)\.js$/.test(name)) return true
    const lines = text.split('\n', 50)
    const long = lines.filter(line => line.length > 1000).length
    return long > 0 && long >= lines.length / 4
}

export async function walk(root: string, ignore: string[] = [], maxFileBytes = 512 * 1024): Promise<WalkResult> {
    const skip = new Set([...DEFAULT_IGNORE, ...ignore])
    const result: WalkResult = { code: [], manifests: [], gradle: [], packageJsons: [], pubspecs: [], capacitorConfigs: [], expoConfigs: [], skipped: 0 }

    async function visit(dir: string, depth: number): Promise<void> {
        if (depth > 12) return
        let entries
        try {
            entries = await readdir(dir, { withFileTypes: true })
        } catch {
            return
        }
        for (const entry of entries) {
            const full = join(dir, entry.name)
            if (entry.isDirectory()) {
                if (skip.has(entry.name)) continue
                // Capacitor copies the web build into the native project; it is a duplicate of the sources.
                if (entry.name === 'public' && full.split(sep).includes('assets')) continue
                await visit(full, depth + 1)
                continue
            }
            if (!entry.isFile() || skip.has(entry.name) || LOCKFILES.has(entry.name)) continue
            const name = entry.name
            if (name === 'AndroidManifest.xml') result.manifests.push(full)
            else if (name === 'build.gradle' || name === 'build.gradle.kts' || name === 'variables.gradle' || name === 'libs.versions.toml') result.gradle.push(full)
            else if (name === 'package.json') result.packageJsons.push(full)
            else if (name === 'pubspec.yaml') result.pubspecs.push(full)
            else if (/^capacitor\.config\.(ts|js|json)$/.test(name)) result.capacitorConfigs.push(full)
            else if (name === 'app.json' || /^app\.config\.(ts|js)$/.test(name)) result.expoConfigs.push(full)

            if (!CODE_EXTENSIONS.has(extension(name))) continue
            try {
                const info = await stat(full)
                if (info.size > maxFileBytes) {
                    result.skipped++
                    continue
                }
                const text = await readFile(full, 'utf8')
                if (looksGenerated(name, text)) {
                    result.skipped++
                    continue
                }
                result.code.push({ path: full, rel: toRel(root, full), text })
            } catch {
                result.skipped++
            }
        }
    }

    await visit(root, 0)
    return result
}

export function toRel(root: string, file: string): string {
    return relative(root, file).split(sep).join('/')
}

export function lineOf(text: string, index: number): number {
    let line = 1
    for (let i = 0; i < index && i < text.length; i++) if (text.charCodeAt(i) === 10) line++
    return line
}

export function snippetAt(text: string, index: number): string {
    const start = text.lastIndexOf('\n', index) + 1
    const endIndex = text.indexOf('\n', index)
    const line = text.slice(start, endIndex === -1 ? text.length : endIndex).trim()
    return line.length > 140 ? `${line.slice(0, 137)}...` : line
}
