import { readFile } from 'node:fs/promises'
import type { Evidence, PermissionUse, SdkLevel } from '../types.js'
import { lineOf, snippetAt, toRel } from './files.js'

export interface ManifestInfo {
    permissions: PermissionUse[]
    cleartext: Evidence[]
    foregroundServiceTypes: { type: string; evidence: Evidence }[]
    accessibilityServices: Evidence[]
    packageId?: string
}

function attr(tag: string, name: string): string | undefined {
    const match = tag.match(new RegExp(`${name.replace(':', '\\:')}\\s*=\\s*"([^"]*)"`))
    return match?.[1]
}

/** Strips XML comments so commented-out permissions are not reported. */
function withoutComments(xml: string): string {
    return xml.replace(/<!--[\s\S]*?-->/g, match => match.replace(/[^\n]/g, ' '))
}

export async function readManifests(root: string, files: string[]): Promise<ManifestInfo> {
    const info: ManifestInfo = { permissions: [], cleartext: [], foregroundServiceTypes: [], accessibilityServices: [] }
    // Test and debug manifests do not ship in the release build.
    const shipped = files.filter(file => !/[\\/]src[\\/](test|androidTest|debug)[\\/]/.test(file))

    for (const file of shipped) {
        const raw = await readFile(file, 'utf8').catch(() => '')
        const xml = withoutComments(raw)
        const rel = toRel(root, file)
        const evidence = (index: number): Evidence => ({ file: rel, line: lineOf(xml, index), snippet: snippetAt(raw, index) })

        if (!info.packageId) info.packageId = attr(xml.match(/<manifest\b[^>]*>/)?.[0] ?? '', 'package')

        for (const match of xml.matchAll(/<uses-permission(?:-sdk-23)?\b[^>]*?\/?>/g)) {
            const tag = match[0]
            if (/tools:node\s*=\s*"remove"/.test(tag)) continue
            const name = attr(tag, 'android:name')
            if (!name) continue
            const max = attr(tag, 'android:maxSdkVersion')
            const flags = attr(tag, 'android:usesPermissionFlags')
            info.permissions.push({
                name,
                source: 'manifest',
                maxSdkVersion: max ? Number(max) : undefined,
                neverForLocation: flags?.includes('neverForLocation') || undefined,
                evidence: [evidence(match.index ?? 0)],
            })
        }

        for (const match of xml.matchAll(/android:usesCleartextTraffic\s*=\s*"true"/g)) info.cleartext.push(evidence(match.index ?? 0))

        for (const match of xml.matchAll(/<service\b[^>]*>/g)) {
            const tag = match[0]
            const types = attr(tag, 'android:foregroundServiceType')
            if (types) for (const type of types.split('|')) info.foregroundServiceTypes.push({ type: type.trim(), evidence: evidence(match.index ?? 0) })
            if (attr(tag, 'android:permission') === 'android.permission.BIND_ACCESSIBILITY_SERVICE') info.accessibilityServices.push(evidence(match.index ?? 0))
        }
    }
    return info
}

export interface GradleInfo {
    targetSdk?: SdkLevel
    minSdk?: SdkLevel
    applicationId?: string
    coordinates: { name: string; evidence: Evidence }[]
}

const SDK_PATTERNS = {
    target: /\btargetSdk(?:Version)?\s*(?:=|\s)\s*(\d{2})\b/g,
    min: /\bminSdk(?:Version)?\s*(?:=|\s)\s*(\d{2})\b/g,
}

export async function readGradle(root: string, files: string[]): Promise<GradleInfo> {
    const info: GradleInfo = { coordinates: [] }
    // App module first, so its values win over library modules.
    const ordered = [...files].sort((a, b) => score(b) - score(a))

    for (const file of ordered) {
        const text = await readFile(file, 'utf8').catch(() => '')
        const rel = toRel(root, file)
        const evidence = (index: number): Evidence => ({ file: rel, line: lineOf(text, index), snippet: snippetAt(text, index) })

        for (const match of text.matchAll(SDK_PATTERNS.target)) {
            if (!info.targetSdk) info.targetSdk = { value: Number(match[1]), evidence: evidence(match.index ?? 0) }
        }
        for (const match of text.matchAll(SDK_PATTERNS.min)) {
            if (!info.minSdk) info.minSdk = { value: Number(match[1]), evidence: evidence(match.index ?? 0) }
        }
        const appId = text.match(/applicationId\s*=?\s*["']([\w.]+)["']/)
        if (appId && !info.applicationId) info.applicationId = appId[1]

        // implementation("group:artifact:version"), implementation 'group:artifact:version', and version catalogs.
        for (const match of text.matchAll(/["']([a-zA-Z0-9_.-]+):([a-zA-Z0-9_.-]+)(?::[^"']*)?["']/g)) {
            const name = `${match[1]}:${match[2]}`
            if (!match[1].includes('.')) continue
            info.coordinates.push({ name, evidence: evidence(match.index ?? 0) })
        }
        for (const match of text.matchAll(/module\s*=\s*"([a-zA-Z0-9_.-]+):([a-zA-Z0-9_.-]+)"/g)) {
            info.coordinates.push({ name: `${match[1]}:${match[2]}`, evidence: evidence(match.index ?? 0) })
        }
    }
    return info
}

function score(file: string): number {
    if (/[\\/]app[\\/]build\.gradle/.test(file)) return 3
    if (file.endsWith('variables.gradle')) return 2
    return 0
}
