import { readdir, readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import type { Dependency, Evidence, PermissionUse, Platform } from '../types.js'
import { lineOf, snippetAt, toRel } from './files.js'

export interface ConfigInfo {
    name?: string
    packageId?: string
    platforms: Set<Platform>
    dependencies: Dependency[]
    expoPermissions: PermissionUse[]
    cleartext: Evidence[]
}

function find(text: string, needle: string | RegExp): number {
    if (typeof needle === 'string') return Math.max(0, text.indexOf(needle))
    return Math.max(0, text.search(needle))
}

export async function readConfigs(root: string, files: {
    packageJsons: string[]
    pubspecs: string[]
    capacitorConfigs: string[]
    expoConfigs: string[]
    manifests: string[]
}): Promise<ConfigInfo> {
    const info: ConfigInfo = { platforms: new Set(), dependencies: [], expoPermissions: [], cleartext: [] }

    for (const file of files.packageJsons) {
        const text = await readFile(file, 'utf8').catch(() => '')
        let json: Record<string, unknown>
        try {
            json = JSON.parse(text)
        } catch {
            continue
        }
        const rel = toRel(root, file)
        if (!info.name && typeof json.name === 'string' && rel === 'package.json') info.name = json.name
        const groups = ['dependencies', 'devDependencies', 'optionalDependencies'] as const
        for (const group of groups) {
            const deps = json[group]
            if (!deps || typeof deps !== 'object') continue
            for (const [name, version] of Object.entries(deps as Record<string, string>)) {
                // Dev dependencies do not ship, except native plugins that some setups list there.
                if (group === 'devDependencies' && !/capacitor|cordova|expo|react-native/.test(name)) continue
                const index = find(text, `"${name}"`)
                info.dependencies.push({ name, ecosystem: 'npm', version, evidence: { file: rel, line: lineOf(text, index), snippet: snippetAt(text, index) } })
            }
        }
    }

    const npm = new Set(info.dependencies.map(dep => dep.name))
    if (npm.has('@capacitor/core') || npm.has('@capacitor/android') || files.capacitorConfigs.length) info.platforms.add('capacitor')
    if (npm.has('cordova-android')) info.platforms.add('cordova')
    if (npm.has('expo')) info.platforms.add('expo')
    if (npm.has('react-native') && !npm.has('expo')) info.platforms.add('react-native')

    for (const file of files.pubspecs) {
        const text = await readFile(file, 'utf8').catch(() => '')
        const rel = toRel(root, file)
        info.platforms.add('flutter')
        const nameMatch = text.match(/^name:\s*([\w-]+)/m)
        if (nameMatch && !info.name) info.name = nameMatch[1]
        // Top-level dependencies: block, two-space indented package names.
        const block = text.match(/^dependencies:\s*\n((?:[ \t]+.*\n?|\s*\n)*)/m)
        if (!block) continue
        const start = block.index ?? 0
        for (const match of block[1].matchAll(/^ {2}([a-z0-9_]+):/gm)) {
            if (match[1] === 'flutter') continue
            const index = start + block[0].indexOf(match[0])
            info.dependencies.push({ name: match[1], ecosystem: 'pub', evidence: { file: rel, line: lineOf(text, index), snippet: snippetAt(text, index) } })
        }
    }

    for (const file of files.capacitorConfigs) {
        const text = await readFile(file, 'utf8').catch(() => '')
        const rel = toRel(root, file)
        const appId = text.match(/["']?appId["']?\s*:\s*["']([\w.]+)["']/)
        if (appId && !info.packageId) info.packageId = appId[1]
        const appName = text.match(/["']?appName["']?\s*:\s*["']([^"']+)["']/)
        if (appName) info.name = appName[1]
        for (const pattern of [/["']?cleartext["']?\s*:\s*true/, /["']?androidScheme["']?\s*:\s*["']http["']/]) {
            const index = text.search(pattern)
            if (index >= 0) info.cleartext.push({ file: rel, line: lineOf(text, index), snippet: snippetAt(text, index) })
        }
    }

    for (const file of files.expoConfigs) {
        const text = await readFile(file, 'utf8').catch(() => '')
        const rel = toRel(root, file)
        if (basename(file) === 'app.json') {
            let json: { expo?: { name?: string; android?: { package?: string; permissions?: string[] } } }
            try {
                json = JSON.parse(text)
            } catch {
                continue
            }
            if (!json.expo) continue
            info.platforms.add('expo')
            if (json.expo.name) info.name = json.expo.name
            if (json.expo.android?.package) info.packageId = json.expo.android.package
            for (const permission of json.expo.android?.permissions ?? []) {
                const index = find(text, `"${permission}"`)
                info.expoPermissions.push({ name: permission, source: 'expo-config', evidence: [{ file: rel, line: lineOf(text, index), snippet: snippetAt(text, index) }] })
            }
        } else {
            const pkg = text.match(/package\s*:\s*["']([\w.]+)["']/)
            if (pkg && !info.packageId) info.packageId = pkg[1]
        }
    }

    if (files.manifests.length && !info.platforms.size) info.platforms.add('android-native')
    return info
}

/**
 * After a release build, the merged manifest holds every permission that ships, including the ones
 * libraries add. It lives under build/, which the walker skips, so it is looked up on purpose.
 */
export async function findMergedManifest(root: string): Promise<string | undefined> {
    const base = join(root, 'android', 'app', 'build', 'intermediates')
    const candidates: string[] = []

    async function visit(dir: string, depth: number): Promise<void> {
        if (depth > 5) return
        let entries
        try {
            entries = await readdir(dir, { withFileTypes: true })
        } catch {
            return
        }
        for (const entry of entries) {
            const full = join(dir, entry.name)
            if (entry.isDirectory()) await visit(full, depth + 1)
            else if (entry.name === 'AndroidManifest.xml' && /merged_manifests?/.test(full) && /release/i.test(full)) candidates.push(full)
        }
    }

    await visit(base, 0)
    return candidates.sort((a, b) => a.length - b.length)[0]
}
