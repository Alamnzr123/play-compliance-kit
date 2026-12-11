import type { ScanResult } from '../types.js'
import { normalizePermission, ruleFor } from '../knowledge/permissions.js'

const PROMPTS = [
    'Core feature that needs it: [Describe the feature in one or two sentences, in the words of the store listing.]',
    'Why an alternative is not enough: [Name the alternative API you considered and why it cannot do the job.]',
    'When it is used: [What the user does right before the app uses it.]',
    'Video: [Link to a short unlisted video that shows the feature and the in-app disclosure.]',
]

export function renderDeclarations(result: ScanResult): string {
    const out: string[] = []
    const name = result.project.name ?? result.project.packageId ?? 'your app'
    out.push(`# Play Console declarations: ${name}`)
    out.push('')
    out.push('Draft text for the declarations Play Console asks for, based on what the scan found. Replace every bracket with facts about your app. Reviewers reject vague or copied answers.')
    out.push('')

    let sections = 0
    const seen = new Set<string>()
    for (const permission of result.permissions) {
        const rule = ruleFor(permission.name)
        if (!rule?.declaration || seen.has(rule.declaration)) continue
        seen.add(rule.declaration)
        const names = result.permissions.filter(item => ruleFor(item.name) === rule).map(item => normalizePermission(item.name))
        out.push(`## ${rule.declaration}`)
        out.push('')
        out.push(`Permissions: ${names.join(', ')}`)
        if (rule.finding?.policy) out.push(`Policy: [${rule.finding.policy.title}](${rule.finding.policy.url})`)
        out.push('')
        for (const prompt of PROMPTS) out.push(`- ${prompt}`)
        out.push('')
        sections++
    }

    const ids = new Set(result.findings.map(finding => finding.id))
    const extra: [string, string, string[]][] = [
        ['foreground-service', 'Foreground service permissions', ['For each type: the user-visible task it runs, and what the user sees while it runs.', 'Impact if the system deferred or stopped it: [What breaks for the user.]', 'Video: [Link that shows the task starting and the notification.]']],
        ['ads-declarations', 'Ads and Advertising ID', ['Contains ads: Yes.', 'Advertising ID: Yes, used for [advertising / analytics / fraud prevention].']],
        ['health-declaration', 'Health apps', ['Features: [For example: patient records, appointment scheduling, medication reminders.]', 'Who uses the app: [Patients, clinicians, hospital staff.]']],
        ['ai-content-reporting', 'Generative AI', ['Where AI output is shown: [Screens.]', 'How users report offensive output: [The in-app control and what happens to the report.]']],
        ['financial-features', 'Financial features', ['Features: [Loans, pay later, payments, investment, other.]', 'License: [Regulator and license number in each country you serve.]']],
    ]
    for (const [id, title, lines] of extra) {
        if (!ids.has(id)) continue
        out.push(`## ${title}`)
        out.push('')
        for (const line of lines) out.push(`- ${line}`)
        out.push('')
        sections++
    }

    if (!sections) {
        out.push('No permission or feature declarations were triggered by this scan. App content still asks every app about ads, target audience, content rating, Data safety, and government or financial features.')
        out.push('')
    }
    return out.join('\n')
}
