import type { Dependency, DetectedSdk, Evidence } from '../types.js'
import { SDK_RULES } from '../knowledge/sdks.js'
import { lineOf, snippetAt, type SourceFile } from './files.js'

const TEST_FILE = /(?:^|\/)(?:__tests__|test|tests|spec|e2e|fixtures)\/|\.(?:test|spec)\.[a-z]+$/i

export function detectSdks(dependencies: Dependency[], files: SourceFile[]): DetectedSdk[] {
    const found = new Map<string, DetectedSdk>()

    const add = (id: string, via: string, evidence: Evidence) => {
        const rule = SDK_RULES.find(item => item.id === id)
        if (!rule) return
        const sdk = found.get(id) ?? { id, name: rule.name, kind: rule.kind, via: [], evidence: [] }
        if (!sdk.via.includes(via)) sdk.via.push(via)
        if (sdk.evidence.length < 4) sdk.evidence.push(evidence)
        found.set(id, sdk)
    }

    for (const dep of dependencies) {
        for (const rule of SDK_RULES) {
            const hit =
                (dep.ecosystem === 'npm' && (rule.npm?.includes(dep.name) || rule.npmPrefix?.some(prefix => dep.name.startsWith(prefix)))) ||
                (dep.ecosystem === 'pub' && rule.pub?.includes(dep.name)) ||
                (dep.ecosystem === 'gradle' && rule.gradle?.some(coord => dep.name === coord || (coord.endsWith(':') && dep.name.startsWith(coord))))
            if (hit) add(rule.id, `${dep.ecosystem}: ${dep.name}`, dep.evidence)
        }
    }

    for (const file of files) {
        if (TEST_FILE.test(file.rel)) continue
        for (const rule of SDK_RULES) {
            for (const pattern of rule.code ?? []) {
                const index = file.text.search(pattern)
                if (index < 0) continue
                add(rule.id, 'code', { file: file.rel, line: lineOf(file.text, index), snippet: snippetAt(file.text, index) })
                break
            }
        }
    }

    return [...found.values()]
}
