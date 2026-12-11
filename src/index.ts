import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { analyze } from './analyze.js'
import { PLUGIN_PERMISSIONS } from './knowledge/plugins.js'
import { normalizePermission } from './knowledge/permissions.js'
import { readGradle, readManifests } from './scan/android.js'
import { walk, toRel } from './scan/files.js'
import { findMergedManifest, readConfigs } from './scan/project.js'
import { detectSdks } from './scan/sdks.js'
import { collectSignals, hasPrivacyLink } from './scan/signals.js'
import type { Dependency, PermissionUse, Platform, ProjectInfo, ScanOptions, ScanResult } from './types.js'

export * from './types.js'
export { renderReport } from './render/report.js'
export { renderDataSafety } from './render/data-safety.js'
export { renderPrivacyPolicy, renderDeleteAccount, type PolicyOptions } from './render/policies.js'
export { renderDeclarations } from './render/declarations.js'
export { POLICIES, REQUIRED_TARGET_SDK } from './knowledge/policies.js'

export const VERSION: string = (() => {
    try {
        const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string }
        return pkg.version
    } catch {
        return '0.0.0'
    }
})()

/** Scans a project folder and returns findings, permissions, SDKs and a Data safety draft. */
export async function scan(dir: string, options: ScanOptions = {}): Promise<ScanResult> {
    const root = resolve(dir)
    const files = await walk(root, options.ignore, options.maxFileBytes)

    const merged = await findMergedManifest(root)
    const manifestFiles = merged ? [merged] : files.manifests
    const manifest = await readManifests(root, manifestFiles)
    const gradle = await readGradle(root, files.gradle)
    const config = await readConfigs(root, files)

    const dependencies: Dependency[] = [
        ...config.dependencies,
        ...gradle.coordinates.map(item => ({ name: item.name, ecosystem: 'gradle' as const, evidence: item.evidence })),
    ]

    const hasAndroidSources = manifestFiles.length > 0
    const permissions = mergePermissions(manifest.permissions, config.expoPermissions, hasAndroidSources ? [] : inferFromPlugins(dependencies))

    const platforms = [...config.platforms] as Platform[]
    if (!platforms.length && hasAndroidSources) platforms.push('android-native')

    const project: ProjectInfo = {
        root,
        name: config.name,
        packageId: config.packageId ?? gradle.applicationId ?? manifest.packageId,
        platforms,
        targetSdk: gradle.targetSdk,
        minSdk: gradle.minSdk,
        manifests: manifestFiles.map(file => toRel(root, file)),
        hasAndroidSources,
    }

    const sdks = detectSdks(dependencies, files.code)
    const signals = collectSignals(files.code)
    const { dataSafety, findings } = analyze({
        project,
        permissions,
        manifest,
        sdks,
        signals,
        privacyLink: hasPrivacyLink(files.code),
        configCleartext: config.cleartext,
        usedMergedManifest: Boolean(merged),
    })

    return {
        tool: { name: 'play-compliance-kit', version: VERSION },
        scannedAt: new Date().toISOString(),
        project,
        permissions,
        dependencies,
        sdks,
        signals,
        dataSafety,
        findings,
        stats: { filesScanned: files.code.length, filesSkipped: files.skipped },
    }
}

function inferFromPlugins(dependencies: Dependency[]): PermissionUse[] {
    const result: PermissionUse[] = []
    for (const dep of dependencies) {
        for (const plugin of PLUGIN_PERMISSIONS) {
            if (plugin.ecosystem !== dep.ecosystem || !plugin.names.includes(dep.name)) continue
            for (const name of plugin.permissions) {
                result.push({ name, source: 'plugin', via: dep.name, evidence: [dep.evidence] })
            }
        }
    }
    return result
}

function mergePermissions(...groups: PermissionUse[][]): PermissionUse[] {
    const byName = new Map<string, PermissionUse>()
    for (const group of groups) {
        for (const permission of group) {
            const key = normalizePermission(permission.name)
            const existing = byName.get(key)
            if (!existing) {
                byName.set(key, { ...permission, evidence: [...permission.evidence] })
                continue
            }
            for (const item of permission.evidence) if (existing.evidence.length < 6) existing.evidence.push(item)
        }
    }
    return [...byName.values()].sort((a, b) => normalizePermission(a.name).localeCompare(normalizePermission(b.name)))
}
