import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url))
const fixture = name => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url))
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' } })

test('--json prints the result and --fail-on never exits 0', () => {
    const out = run(fixture('native-android'), '--json', '--fail-on', 'never')
    assert.equal(out.status, 0, out.stderr)
    const json = JSON.parse(out.stdout)
    assert.equal(json.tool.name, 'play-compliance-kit')
    assert.ok(json.findings.length > 0)
})

test('blockers make the default run exit 1', () => {
    const out = run(fixture('native-android'), '--no-files')
    assert.equal(out.status, 1)
    assert.match(out.stdout, /BLOCKER/)
})

test('--ignore-rule removes a finding from the gate', () => {
    const out = run(fixture('capacitor-app'), '--json', '--fail-on', 'action', '--ignore-rule', 'account-deletion-web', '--ignore-rule', 'location-precise')
    const json = JSON.parse(out.stdout)
    assert.ok(!json.findings.some(finding => finding.id === 'account-deletion-web'))
})

test('writes all generated files to --out', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pck-'))
    try {
        const out = run(fixture('capacitor-app'), '--out', dir, '--lang', 'id', '--developer', 'PT Contoh')
        assert.equal(out.status, 0, out.stderr)
        assert.deepEqual(readdirSync(dir).sort(), ['data-safety.md', 'declarations.md', 'delete-account.md', 'privacy-policy.md', 'report.md', 'result.json'])
    } finally {
        rmSync(dir, { recursive: true, force: true })
    }
})

test('unknown options exit 2 with a message', () => {
    const out = run('--nope')
    assert.equal(out.status, 2)
    assert.match(out.stderr, /Unknown option --nope/)
})
