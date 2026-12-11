import type { ScanResult } from '../types.js'
import { SEVERITY_ORDER } from '../types.js'
import { normalizePermission, ruleFor } from '../knowledge/permissions.js'
import { cell, evidenceList, SEVERITY_LABEL, where } from './util.js'

export function renderReport(result: ScanResult): string {
    const { project, findings } = result
    const name = project.name ?? project.packageId ?? 'your app'
    const count = (severity: string) => findings.filter(finding => finding.severity === severity).length
    const out: string[] = []

    out.push(`# Google Play compliance report: ${name}`)
    out.push('')
    const target = project.targetSdk ? `${project.targetSdk.value} (\`${where(project.targetSdk.evidence)}\`)` : 'not found'
    out.push(`Scanned ${result.scannedAt.slice(0, 10)} with ${result.tool.name} ${result.tool.version}.`)
    out.push('')
    out.push(`- Package: ${project.packageId ? `\`${project.packageId}\`` : 'not found'}`)
    out.push(`- Platforms: ${project.platforms.join(', ') || 'not detected'}`)
    out.push(`- Target SDK: ${target}`)
    out.push(`- Manifest: ${project.manifests.length ? project.manifests.map(file => `\`${file}\``).join(', ') : 'none in the repository, permissions inferred from plugins'}`)
    out.push(`- Files scanned: ${result.stats.filesScanned}`)
    out.push('')
    out.push('| Blockers | Actions | Warnings | Info |')
    out.push('| --- | --- | --- | --- |')
    out.push(`| ${count('blocker')} | ${count('action')} | ${count('warning')} | ${count('info')} |`)
    out.push('')
    out.push('Blockers will most likely get the release rejected. Actions are forms or declarations Play Console asks for. Warnings are risks a reviewer may flag.')
    out.push('')

    out.push('## Findings')
    out.push('')
    let index = 1
    for (const severity of SEVERITY_ORDER) {
        for (const finding of findings.filter(item => item.severity === severity)) {
            out.push(`### ${index}. [${SEVERITY_LABEL[finding.severity]}] ${finding.title}`)
            out.push('')
            out.push(finding.detail)
            out.push('')
            out.push(`**Fix:** ${finding.fix}`)
            out.push('')
            if (finding.policy) {
                out.push(`**Policy:** [${finding.policy.title}](${finding.policy.url})`)
                out.push('')
            }
            if (finding.evidence.length) {
                out.push(`**Evidence** (rule \`${finding.id}\`):`)
                out.push('')
                out.push(evidenceList(finding.evidence))
                out.push('')
            } else {
                out.push(`Rule: \`${finding.id}\``)
                out.push('')
            }
            index++
        }
    }

    out.push('## Permissions')
    out.push('')
    if (result.permissions.length) {
        out.push('| Permission | Source | Declaration in Play Console | Where |')
        out.push('| --- | --- | --- | --- |')
        for (const permission of result.permissions) {
            const rule = ruleFor(permission.name)
            const source = permission.source === 'plugin' ? `plugin ${permission.via}` : permission.source
            const flags = [permission.maxSdkVersion ? `maxSdkVersion=${permission.maxSdkVersion}` : '', permission.neverForLocation ? 'neverForLocation' : ''].filter(Boolean).join(', ')
            out.push(`| ${cell(normalizePermission(permission.name))}${flags ? ` (${flags})` : ''} | ${cell(source)} | ${rule?.declaration ? cell(rule.declaration) : '-'} | ${permission.evidence[0] ? `\`${where(permission.evidence[0])}\`` : '-'} |`)
        }
    } else {
        out.push('No permissions found.')
    }
    out.push('')

    out.push('## SDKs and services')
    out.push('')
    if (result.sdks.length) {
        out.push('| SDK or service | Kind | Found via |')
        out.push('| --- | --- | --- |')
        for (const sdk of result.sdks) out.push(`| ${cell(sdk.name)} | ${sdk.kind} | ${cell(sdk.via.join(', '))} |`)
    } else {
        out.push('No known SDKs found.')
    }
    out.push('')

    out.push('## Generated files')
    out.push('')
    out.push('- `data-safety.md`: draft answers for Play Console > App content > Data safety.')
    out.push('- `privacy-policy.md`: privacy policy draft built from the data types found.')
    out.push('- `delete-account.md`: web page for account and data deletion requests.')
    out.push('- `declarations.md`: draft text for the permission and feature declarations.')
    out.push('- `result.json`: everything above as JSON, for CI or other tools.')
    out.push('')
    out.push('## Limits')
    out.push('')
    out.push('This is a static scan of the repository. It cannot see what your server does with data, what a library does at runtime, or how reviewers will read your store listing. Treat every answer as a draft for a person who knows the app to confirm. It is not legal advice.')
    out.push('')
    return out.join('\n')
}
