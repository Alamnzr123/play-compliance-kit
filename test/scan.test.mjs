import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { scan, renderReport, renderDataSafety, renderPrivacyPolicy, renderDeleteAccount, renderDeclarations } from '../dist/index.js'

const fixture = name => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url))
const ids = result => result.findings.map(finding => finding.id)
const perms = result => result.permissions.map(permission => permission.name.replace('android.permission.', ''))

test('native Android project: manifest, gradle and restricted permissions', async () => {
    const result = await scan(fixture('native-android'))
    assert.deepEqual(result.project.platforms, ['android-native'])
    assert.equal(result.project.packageId, 'com.example.shop')
    assert.equal(result.project.targetSdk?.value, 34)
    assert.equal(result.project.minSdk?.value, 24)

    const names = perms(result)
    assert.ok(names.includes('ACCESS_FINE_LOCATION'))
    assert.ok(!names.includes('CAMERA'), 'commented-out permissions are ignored')
    assert.ok(!names.includes('QUERY_ALL_PACKAGES'), 'tools:node="remove" permissions are ignored')
    assert.ok(!names.includes('SYSTEM_ALERT_WINDOW'), 'debug manifests do not ship')

    const found = ids(result)
    for (const id of ['target-sdk-low', 'sms-permissions', 'location-precise', 'bluetooth-legacy', 'bluetooth-scan-location', 'storage-legacy', 'foreground-service', 'advertising-id', 'ads-declarations', 'account-deletion-missing', 'cleartext-traffic', 'play-billing-setup']) {
        assert.ok(found.includes(id), `expected finding ${id}`)
    }
    assert.equal(result.findings[0].severity, 'blocker', 'findings are sorted by severity')

    const bluetooth = result.findings.find(finding => finding.id === 'bluetooth-legacy')
    assert.equal(bluetooth.evidence.length, 1, 'BLUETOOTH_ADMIN with maxSdkVersion 30 is fine')

    const rows = result.dataSafety.rows.map(row => row.type)
    assert.ok(rows.includes('Precise location'))
    assert.ok(rows.includes('Crash logs'))
    const ids_ = result.dataSafety.rows.find(row => row.type === 'Device or other IDs')
    assert.equal(ids_.shared, 'likely')
    assert.equal(result.dataSafety.encryptedInTransit, 'review')
})

test('merged release manifest wins over the source manifest', async () => {
    const result = await scan(fixture('merged'))
    assert.ok(perms(result).includes('QUERY_ALL_PACKAGES'))
    assert.ok(result.project.manifests[0].includes('merged_manifest'))
    assert.ok(ids(result).includes('query-all-packages'))
})

test('Capacitor project: plugins, Firebase, AI and payments', async () => {
    const result = await scan(fixture('capacitor-app'))
    assert.ok(result.project.platforms.includes('capacitor'))
    assert.equal(result.project.packageId, 'id.example.notes')
    assert.equal(result.project.name, 'Example Notes')
    assert.equal(result.project.hasAndroidSources, false)

    const location = result.permissions.find(permission => permission.name === 'ACCESS_FINE_LOCATION')
    assert.equal(location.source, 'plugin')
    assert.equal(location.via, '@capacitor/geolocation')

    const sdkIds = result.sdks.map(sdk => sdk.id)
    for (const id of ['firebase-auth', 'firebase-database', 'google-sign-in', 'fcm', 'generative-ai']) assert.ok(sdkIds.includes(id), `expected SDK ${id}`)

    const found = ids(result)
    assert.ok(found.includes('account-deletion-found'))
    assert.ok(!found.includes('account-deletion-missing'))
    assert.ok(found.includes('ai-content-reporting-found'))
    assert.ok(found.includes('external-payment-links'))
    assert.ok(found.includes('privacy-policy-found'))
    assert.ok(found.includes('no-android-project'))
    assert.ok(!found.includes('cleartext-traffic'), 'FHIR code systems are identifiers, not traffic')
    assert.equal(result.dataSafety.accountCreation, 'oauth')
    assert.equal(result.dataSafety.accountDeletionInApp, 'yes')
})

test('Flutter project: pubspec dependencies and plugin permissions', async () => {
    const result = await scan(fixture('flutter-app'))
    assert.ok(result.project.platforms.includes('flutter'))
    assert.equal(result.project.name, 'flutter_shop')
    assert.equal(result.project.targetSdk?.value, 36)
    assert.ok(!ids(result).includes('target-sdk-low'))
    assert.ok(!result.dependencies.some(dep => dep.name === 'flutter_test'), 'dev_dependencies are not shipped')

    const sdkIds = result.sdks.map(sdk => sdk.id)
    assert.ok(sdkIds.includes('firebase-auth'))
    assert.ok(sdkIds.includes('google-mobile-ads'))
    assert.ok(perms(result).includes('ACCESS_COARSE_LOCATION'))
    assert.ok(perms(result).includes('com.google.android.gms.permission.AD_ID'))
})

test('Expo project: app.json permissions and health wording', async () => {
    const result = await scan(fixture('expo-app'))
    assert.ok(result.project.platforms.includes('expo'))
    assert.equal(result.project.packageId, 'id.example.klinik')
    assert.deepEqual(perms(result).sort(), ['CAMERA', 'READ_CONTACTS'])
    assert.ok(result.permissions.every(permission => permission.source === 'expo-config'))
    const found = ids(result)
    assert.ok(found.includes('health-declaration'))
    assert.ok(found.includes('health-organization-account'))
})

test('a small clean project has no blockers', async () => {
    const result = await scan(fixture('clean-app'))
    assert.equal(result.findings.filter(finding => finding.severity === 'blocker').length, 0)
    assert.ok(ids(result).includes('privacy-policy-found'))
    assert.equal(result.dataSafety.accountCreation, 'none')
})

test('renderers produce the expected documents', async () => {
    const result = await scan(fixture('native-android'))
    const report = renderReport(result)
    assert.match(report, /^# Google Play compliance report/)
    assert.match(report, /\[BLOCKER\]/)
    assert.match(report, /support\.google\.com\/googleplay\/android-developer\/answer\/10208820/)

    const safety = renderDataSafety(result)
    assert.match(safety, /\| Location \| Precise location \|/)
    assert.match(safety, /Is all of the user data collected by your app encrypted in transit\? \| Check/)

    const policyEn = renderPrivacyPolicy(result, { developer: 'Example Ltd', email: 'privacy@example.com', website: 'https://example.com' })
    assert.match(policyEn, /Example Ltd/)
    assert.match(policyEn, /https:\/\/example\.com\/delete-account/)
    assert.doesNotMatch(policyEn, /\[DEVELOPER OR COMPANY NAME\]/)

    const policyId = renderPrivacyPolicy(result, { lang: 'id' })
    assert.match(policyId, /^# Kebijakan Privasi/)
    assert.match(policyId, /Lokasi akurat/)

    assert.match(renderDeleteAccount(result, { lang: 'id', deletionDays: 14 }), /paling lambat 14 hari/)
    assert.match(renderDeclarations(result), /## Permissions declaration \(SMS\)/)
})
