#!/usr/bin/env node
import { mkdir, writeFile } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import { renderDataSafety, renderDeclarations, renderDeleteAccount, renderPrivacyPolicy, renderReport, scan, VERSION } from './index.js'
import type { PolicyOptions } from './render/policies.js'
import { SEVERITY_ORDER, type Severity } from './types.js'
import { where } from './render/util.js'

const HELP = `play-compliance ${VERSION}

Scan an Android, Capacitor, Expo, React Native or Flutter project for Google Play policy issues,
and write a report, a Data safety draft, a privacy policy and an account deletion page.

Usage
  play-compliance [scan] [dir] [options]

Options
  -o, --out <dir>          Output folder (default: <dir>/play-compliance)
      --json               Print the full result as JSON and write no files
      --no-files           Print the summary only
      --lang <en|id>       Language of the privacy policy and deletion page (default: en)
      --app-name <name>    App name used in the generated pages
      --developer <name>   Developer or company name shown on the store listing
      --email <address>    Contact email for privacy and deletion requests
      --website <url>      Website where the pages will be published
      --deletion-days <n>  Days to complete a deletion request (default: 30)
      --fail-on <level>    Exit 1 if a finding is at or above: blocker, action, warning, never (default: blocker)
      --ignore-rule <id>   Skip a rule by id, can be repeated
      --ignore <name>      Skip a folder or file name, can be repeated
  -h, --help               Show this help
  -v, --version            Show the version

Examples
  npx play-compliance-kit .
  npx play-compliance-kit ./my-app --lang id --developer "PT Contoh" --email privacy@contoh.id
  npx play-compliance-kit . --json --fail-on action > play.json
`

interface Args {
    dir: string
    out?: string
    json: boolean
    files: boolean
    failOn: Severity | 'never'
    ignoreRules: string[]
    ignore: string[]
    policy: PolicyOptions
}

function parse(argv: string[]): Args | 'help' | 'version' {
    const args: Args = { dir: '.', json: false, files: true, failOn: 'blocker', ignoreRules: [], ignore: [], policy: {} }
    const positional: string[] = []
    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i]
        const value = () => {
            const next = argv[++i]
            if (next === undefined) throw new Error(`Missing value for ${arg}`)
            return next
        }
        switch (arg) {
            case '-h':
            case '--help':
                return 'help'
            case '-v':
            case '--version':
                return 'version'
            case '-o':
            case '--out':
                args.out = value()
                break
            case '--json':
                args.json = true
                break
            case '--no-files':
                args.files = false
                break
            case '--lang': {
                const lang = value()
                if (lang !== 'en' && lang !== 'id') throw new Error('--lang must be en or id')
                args.policy.lang = lang
                break
            }
            case '--app-name':
                args.policy.appName = value()
                break
            case '--developer':
                args.policy.developer = value()
                break
            case '--email':
                args.policy.email = value()
                break
            case '--website':
                args.policy.website = value().replace(/\/$/, '')
                break
            case '--deletion-days':
                args.policy.deletionDays = Number(value())
                break
            case '--fail-on': {
                const level = value()
                if (level !== 'never' && !SEVERITY_ORDER.includes(level as Severity)) throw new Error('--fail-on must be blocker, action, warning, info or never')
                args.failOn = level as Severity | 'never'
                break
            }
            case '--ignore-rule':
                args.ignoreRules.push(value())
                break
            case '--ignore':
                args.ignore.push(value())
                break
            default:
                if (arg.startsWith('-')) throw new Error(`Unknown option ${arg}. Run play-compliance --help.`)
                positional.push(arg)
        }
    }
    if (positional[0] === 'scan') positional.shift()
    if (positional[0]) args.dir = positional[0]
    return args
}

const color = process.stdout.isTTY && !process.env.NO_COLOR
const paint = (code: string, text: string) => (color ? `\u001b[${code}m${text}\u001b[0m` : text)
const STYLE: Record<Severity, (text: string) => string> = {
    blocker: text => paint('1;31', text),
    action: text => paint('1;33', text),
    warning: text => paint('35', text),
    info: text => paint('2', text),
}

async function main(): Promise<number> {
    let args: ReturnType<typeof parse>
    try {
        args = parse(process.argv.slice(2))
    } catch (error) {
        console.error((error as Error).message)
        return 2
    }
    if (args === 'help') {
        console.log(HELP)
        return 0
    }
    if (args === 'version') {
        console.log(VERSION)
        return 0
    }

    const result = await scan(args.dir, { ignore: args.ignore })
    if (args.ignoreRules.length) result.findings = result.findings.filter(finding => !args.ignoreRules.includes(finding.id))

    const failing = args.failOn === 'never' ? [] : result.findings.filter(finding => SEVERITY_ORDER.indexOf(finding.severity) <= SEVERITY_ORDER.indexOf(args.failOn as Severity))

    if (args.json) {
        process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
        return failing.length ? 1 : 0
    }

    const name = result.project.name ?? result.project.packageId ?? relative(process.cwd(), result.project.root) ?? '.'
    console.log(`\n${paint('1', `play-compliance ${VERSION}`)}  ${name}  ${paint('2', result.project.platforms.join(', ') || 'no platform detected')}\n`)
    for (const severity of SEVERITY_ORDER) {
        for (const finding of result.findings.filter(item => item.severity === severity)) {
            const first = finding.evidence[0] ? paint('2', `  ${where(finding.evidence[0])}`) : ''
            console.log(`  ${STYLE[severity](severity.toUpperCase().padEnd(7))}  ${finding.title}${first}`)
        }
    }
    const count = (severity: Severity) => result.findings.filter(finding => finding.severity === severity).length
    console.log(`\n  ${count('blocker')} blocker, ${count('action')} action, ${count('warning')} warning, ${count('info')} info. ${result.dataSafety.rows.length} Data safety data types drafted.\n`)

    if (args.files) {
        const out = resolve(args.out ?? join(result.project.root, 'play-compliance'))
        await mkdir(out, { recursive: true })
        await Promise.all([
            writeFile(join(out, 'report.md'), renderReport(result)),
            writeFile(join(out, 'data-safety.md'), renderDataSafety(result)),
            writeFile(join(out, 'privacy-policy.md'), renderPrivacyPolicy(result, args.policy)),
            writeFile(join(out, 'delete-account.md'), renderDeleteAccount(result, args.policy)),
            writeFile(join(out, 'declarations.md'), renderDeclarations(result)),
            writeFile(join(out, 'result.json'), `${JSON.stringify(result, null, 2)}\n`),
        ])
        console.log(`  Wrote report.md, data-safety.md, privacy-policy.md, delete-account.md, declarations.md and result.json to ${relative(process.cwd(), out) || '.'}\n`)
    }
    return failing.length ? 1 : 0
}

main().then(
    code => process.exit(code),
    error => {
        console.error(error)
        process.exit(2)
    },
)
