import type {
    DataSafetyDraft,
    DataTypeRow,
    DetectedSdk,
    Evidence,
    Finding,
    PermissionUse,
    ProjectInfo,
    Purpose,
    Signals,
} from './types.js'
import { SEVERITY_ORDER } from './types.js'
import { CATEGORY_ORDER, DATA_TYPES, type DataTypeKey } from './knowledge/datatypes.js'
import { HEALTH_CONNECT_PREFIX, normalizePermission, ruleFor } from './knowledge/permissions.js'
import { POLICIES, REQUIRED_TARGET_SDK, REQUIRED_TARGET_SDK_SINCE } from './knowledge/policies.js'
import { SDK_RULES } from './knowledge/sdks.js'
import type { ManifestInfo } from './scan/android.js'

export interface AnalyzeInput {
    project: ProjectInfo
    permissions: PermissionUse[]
    manifest: ManifestInfo
    sdks: DetectedSdk[]
    signals: Signals
    privacyLink?: Evidence
    configCleartext: Evidence[]
    usedMergedManifest: boolean
}

const SHARED_RANK = { no: 0, review: 1, likely: 2 } as const

class DataRows {
    private rows = new Map<DataTypeKey, DataTypeRow>()

    add(key: DataTypeKey, purposes: Purpose[], reason: string, evidence: Evidence[], opts: { review?: boolean; shared?: 'no' | 'likely' | 'review' } = {}): void {
        const [category, type] = DATA_TYPES[key]
        const row = this.rows.get(key) ?? { category, type, collected: 'review', shared: 'no', optional: 'review', purposes: [], reasons: [], evidence: [] }
        if (!opts.review) row.collected = 'yes'
        const shared = opts.shared ?? 'no'
        if (SHARED_RANK[shared] > SHARED_RANK[row.shared]) row.shared = shared
        for (const purpose of purposes) if (!row.purposes.includes(purpose)) row.purposes.push(purpose)
        if (!row.reasons.includes(reason)) row.reasons.push(reason)
        for (const item of evidence) if (row.evidence.length < 4) row.evidence.push(item)
        this.rows.set(key, row)
    }

    list(): DataTypeRow[] {
        const keys = Object.keys(DATA_TYPES) as DataTypeKey[]
        return [...this.rows.entries()]
            .sort(([a], [b]) => {
                const ca = CATEGORY_ORDER.indexOf(DATA_TYPES[a][0])
                const cb = CATEGORY_ORDER.indexOf(DATA_TYPES[b][0])
                return ca - cb || keys.indexOf(a) - keys.indexOf(b)
            })
            .map(([, row]) => row)
    }
}

export function analyze(input: AnalyzeInput): { dataSafety: DataSafetyDraft; findings: Finding[] } {
    const { project, permissions, manifest, sdks, signals } = input
    const findings: Finding[] = []
    const rows = new DataRows()
    const has = (name: string) => permissions.find(permission => normalizePermission(permission.name) === name)
    const evidenceOf = (list: PermissionUse[]) => list.flatMap(permission => permission.evidence).slice(0, 6)

    // Target API level.
    if (project.targetSdk) {
        if (project.targetSdk.value < REQUIRED_TARGET_SDK) {
            findings.push({
                id: 'target-sdk-low',
                severity: 'blocker',
                title: `Target SDK ${project.targetSdk.value} is below the required API level ${REQUIRED_TARGET_SDK}`,
                detail: `Since ${REQUIRED_TARGET_SDK_SINCE}, new apps and app updates must target Android 16 (API level ${REQUIRED_TARGET_SDK}) or higher. Play Console refuses the upload otherwise.`,
                fix: `Set targetSdk (or targetSdkVersion) to ${REQUIRED_TARGET_SDK} and test the Android 16 behavior changes before you upload.`,
                policy: POLICIES.targetApi,
                evidence: [project.targetSdk.evidence],
            })
        }
    } else if (project.platforms.length) {
        findings.push({
            id: 'target-sdk-unknown',
            severity: 'info',
            title: 'Target SDK not found in the repository',
            detail: `No targetSdk value was found. Google Play requires API level ${REQUIRED_TARGET_SDK} or higher for new apps and updates since ${REQUIRED_TARGET_SDK_SINCE}.`,
            fix: 'Check the value your build tool sets (android/variables.gradle for Capacitor, app.json or expo-build-properties for Expo, android/app/build.gradle for Flutter and React Native).',
            policy: POLICIES.targetApi,
            evidence: [],
        })
    }

    if (!project.hasAndroidSources && project.platforms.some(platform => platform !== 'android-native')) {
        findings.push({
            id: 'no-android-project',
            severity: 'info',
            title: 'Permissions were inferred from plugins',
            detail: 'The repository has no generated Android project, so permissions come from the plugins in your dependencies. Libraries can add more permissions at build time.',
            fix: 'Run a release build (for example npx cap sync android, then a release build) and scan again. The scanner reads android/app/build/intermediates/**/release/**/AndroidManifest.xml when it exists.',
            evidence: [],
        })
    }

    // Permission rules.
    const grouped = new Map<string, PermissionUse[]>()
    for (const permission of permissions) {
        const rule = ruleFor(permission.name)
        const via = permission.via ? ` (via ${permission.via})` : ''
        for (const data of rule?.data ?? []) {
            rows.add(data.key, data.purposes, `Permission ${normalizePermission(permission.name)}${via}`, permission.evidence, { review: data.review })
        }
        if (rule?.finding) {
            const list = grouped.get(rule.finding.id) ?? []
            list.push(permission)
            grouped.set(rule.finding.id, list)
        }
        if (permission.name.startsWith(HEALTH_CONNECT_PREFIX)) {
            rows.add('healthInfo', ['App functionality'], `Health Connect permission ${permission.name}`, permission.evidence, { review: true })
            const list = grouped.get('health-connect') ?? []
            list.push(permission)
            grouped.set('health-connect', list)
        }
    }
    for (const [id, list] of grouped) {
        if (id === 'health-connect') {
            findings.push({
                id,
                severity: 'action',
                title: 'Health Connect permissions',
                detail: `The app requests ${list.map(item => item.name).join(', ')}. Health Connect access needs the Health apps declaration and approval in Play Console.`,
                fix: 'Complete the Health apps declaration, request only the data types a feature uses, and declare Health and fitness data in Data safety.',
                policy: POLICIES.healthApps,
                evidence: evidenceOf(list),
            })
            continue
        }
        const rule = ruleFor(list[0].name)
        if (!rule?.finding) continue
        const names = [...new Set(list.map(item => normalizePermission(item.name)))]
        findings.push({
            ...rule.finding,
            detail: `${rule.finding.detail} Found: ${names.join(', ')}.`,
            evidence: evidenceOf(list),
        })
    }

    const legacyBluetooth = permissions.filter(permission => ['BLUETOOTH', 'BLUETOOTH_ADMIN'].includes(normalizePermission(permission.name)) && !(permission.maxSdkVersion && permission.maxSdkVersion <= 30))
    if (legacyBluetooth.length) {
        findings.push({
            id: 'bluetooth-legacy',
            severity: 'warning',
            title: 'Legacy Bluetooth permissions without maxSdkVersion',
            detail: 'BLUETOOTH and BLUETOOTH_ADMIN only apply up to Android 11. Shipped without a limit, they keep the app looking like it needs location on every Android version.',
            fix: 'Add android:maxSdkVersion="30" to BLUETOOTH, BLUETOOTH_ADMIN and to any location permission you hold only for Bluetooth scanning, and use BLUETOOTH_SCAN and BLUETOOTH_CONNECT for Android 12 and later.',
            policy: POLICIES.sensitivePermissions,
            evidence: evidenceOf(legacyBluetooth),
        })
    }
    const scan = has('BLUETOOTH_SCAN')
    if (scan && scan.source === 'manifest' && !scan.neverForLocation) {
        findings.push({
            id: 'bluetooth-scan-location',
            severity: 'warning',
            title: 'BLUETOOTH_SCAN without neverForLocation',
            detail: 'Without android:usesPermissionFlags="neverForLocation", Android treats Bluetooth scan results as a location source, and you must hold and declare location.',
            fix: 'If the app never derives location from scans (printers, scanners, scales), add android:usesPermissionFlags="neverForLocation" to BLUETOOTH_SCAN.',
            policy: POLICIES.sensitivePermissions,
            evidence: scan.evidence,
        })
    }
    const legacyStorage = permissions.filter(permission => ['READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE'].includes(normalizePermission(permission.name)) && permission.source === 'manifest' && !permission.maxSdkVersion)
    if (legacyStorage.length) {
        findings.push({
            id: 'storage-legacy',
            severity: 'warning',
            title: 'Storage permissions without maxSdkVersion',
            detail: 'READ_EXTERNAL_STORAGE and WRITE_EXTERNAL_STORAGE have no effect for apps that target Android 13 or later, but still appear on the install page.',
            fix: 'Add android:maxSdkVersion="32" to READ_EXTERNAL_STORAGE and android:maxSdkVersion="28" to WRITE_EXTERNAL_STORAGE, or remove them.',
            policy: POLICIES.sensitivePermissions,
            evidence: evidenceOf(legacyStorage),
        })
    }

    const fgsPermissions = permissions.filter(permission => normalizePermission(permission.name).startsWith('FOREGROUND_SERVICE_'))
    if (fgsPermissions.length || manifest.foregroundServiceTypes.length) {
        const types = [...new Set([...manifest.foregroundServiceTypes.map(item => item.type), ...fgsPermissions.map(item => normalizePermission(item.name).replace('FOREGROUND_SERVICE_', '').toLowerCase())])]
        findings.push({
            id: 'foreground-service',
            severity: 'action',
            title: 'Foreground services need a declaration',
            detail: `Apps that target Android 14 or later must declare each foreground service type in App content, with a description and a video. Types found: ${types.join(', ')}.`,
            fix: 'Fill the Foreground service permissions declaration. Use WorkManager or a user-initiated data transfer job when the work does not need to be visible to the user.',
            policy: POLICIES.foregroundService,
            evidence: [...evidenceOf(fgsPermissions), ...manifest.foregroundServiceTypes.map(item => item.evidence)].slice(0, 6),
        })
    }
    if (manifest.accessibilityServices.length && !grouped.has('accessibility-service')) {
        const rule = ruleFor('BIND_ACCESSIBILITY_SERVICE')
        if (rule?.finding) findings.push({ ...rule.finding, evidence: manifest.accessibilityServices.slice(0, 6) })
    }

    // SDKs.
    for (const sdk of sdks) {
        const rule = SDK_RULES.find(item => item.id === sdk.id)
        for (const data of rule?.data ?? []) {
            rows.add(data.key, data.purposes, sdk.name, sdk.evidence, { review: data.review, shared: data.shared })
        }
    }
    const ads = sdks.filter(sdk => sdk.kind === 'ads' || sdk.kind === 'attribution')
    if (ads.length) {
        findings.push({
            id: 'ads-declarations',
            severity: 'action',
            title: 'Ads or attribution SDK found',
            detail: `${ads.map(sdk => sdk.name).join(', ')} found. These SDKs usually read the Advertising ID and share data with the ad network.`,
            fix: 'In App content answer "Contains ads", complete the Advertising ID declaration, and mark the shared data types in Data safety. Check each SDK\'s own Data safety guidance in the Google Play SDK Index.',
            policy: POLICIES.userData,
            evidence: ads.flatMap(sdk => sdk.evidence).slice(0, 6),
        })
    }
    const googleApis = sdks.filter(sdk => sdk.kind === 'google-api')
    if (googleApis.length) {
        findings.push({
            id: 'google-api-user-data',
            severity: 'info',
            title: 'Google user data from Google APIs',
            detail: `${googleApis.map(sdk => sdk.name).join(', ')} found. Data from Google APIs falls under the Google API Services User Data Policy, including the Limited Use rules, in addition to Play policy.`,
            fix: 'Request the narrowest OAuth scopes, state the Limited Use commitment in the privacy policy, and complete OAuth verification for sensitive or restricted scopes.',
            evidence: googleApis.flatMap(sdk => sdk.evidence).slice(0, 6),
        })
    }

    // Accounts.
    const authSdk = sdks.find(sdk => sdk.kind === 'auth')
    const createsAccounts = Boolean(signals.accountCreation || signals.socialSignIn || authSdk)
    if (createsAccounts) {
        const evidence = [...(signals.accountCreation?.evidence ?? []), ...(signals.socialSignIn?.evidence ?? []), ...(authSdk?.evidence ?? [])].slice(0, 6)
        rows.add('userIds', ['App functionality', 'Account management'], 'Account sign-up or sign-in', evidence)
        if (!signals.accountDeletion) {
            findings.push({
                id: 'account-deletion-missing',
                severity: 'blocker',
                title: 'Accounts can be created, but no in-app account deletion was found',
                detail: `${signals.accountCreation ? 'The app has a sign-up flow.' : 'The app signs users in with a provider such as Google. Through Firebase Authentication, Supabase or your own backend, the first sign-in creates a user record in your project, which Play treats as an account.'} Apps that let users create an account must offer a path inside the app to delete the account and its data, and a web page where users can request deletion without reinstalling the app.`,
                fix: 'Add a "Delete account" action in the account or settings screen that deletes the account and its data on the server, then publish the generated delete-account page and enter its URL in the Data safety form.',
                policy: POLICIES.accountDeletion,
                evidence,
            })
        } else {
            findings.push({
                id: 'account-deletion-found',
                severity: 'info',
                title: 'In-app account deletion found',
                detail: 'An account deletion path was found in the code. Check that it deletes server-side data, not only the local session.',
                fix: 'Confirm the deletion removes the account and associated data, and that data you must keep (for example for tax law) is listed in the privacy policy with its retention period.',
                policy: POLICIES.accountDeletion,
                evidence: signals.accountDeletion.evidence,
            })
        }
        findings.push({
            id: 'account-deletion-web',
            severity: 'action',
            title: 'Publish a web page for account deletion requests',
            detail: signals.deletionUrls.length
                ? `The Data safety form asks for a URL where users can request deletion. Candidate URLs found in the code: ${signals.deletionUrls.join(', ')}.`
                : 'The Data safety form asks for a URL where users can request account and data deletion without the app installed. No such URL was found in the code.',
            fix: 'Publish delete-account.md (generated next to this report) on your website, name the app and developer as on the store listing, and paste the URL into Data safety > Data deletion.',
            policy: POLICIES.accountDeletion,
            evidence: [],
        })
    }

    // Privacy policy.
    if (!signals.privacyPolicyUrls.length && !input.privacyLink) {
        findings.push({
            id: 'privacy-policy-link',
            severity: 'action',
            title: 'No privacy policy link found in the app',
            detail: 'Apps on Google Play need a privacy policy URL in Play Console and a link to it inside the app. The policy must name the app or the developer shown on the store listing.',
            fix: 'Publish privacy-policy.md (generated next to this report) on a public, non-PDF web page, link it from the app\'s settings or about screen, and enter the URL in App content > Privacy policy.',
            policy: POLICIES.userData,
            evidence: [],
        })
    } else {
        const shown = signals.privacyPolicyUrls.length ? signals.privacyPolicyUrls.join(', ') : 'an in-app route'
        findings.push({
            id: 'privacy-policy-found',
            severity: 'info',
            title: 'Privacy policy link found',
            detail: `Found ${shown}. Make sure the page lists every data type in the Data safety draft.`,
            fix: 'Compare the published policy with data-safety.md and update whichever is behind.',
            policy: POLICIES.userData,
            evidence: input.privacyLink ? [input.privacyLink] : [],
        })
    }

    // Payments.
    if (signals.externalDigitalPaymentLinks) {
        findings.push({
            id: 'external-payment-links',
            severity: 'warning',
            title: 'Links to external payment or donation pages',
            detail: 'Links to Patreon, Ko-fi, itch.io, Gumroad and similar pages count as steering users to pay outside Google Play when they unlock digital content, features or tiers.',
            fix: 'Hide these links in the Play build (for example behind a build flag) or sell the same items through Google Play Billing. Pure donations that unlock nothing are treated differently, but reviewers often still flag them.',
            policy: POLICIES.payments,
            evidence: signals.externalDigitalPaymentLinks.evidence,
        })
    }
    const paymentSdks = sdks.filter(sdk => sdk.kind === 'payments')
    const billing = sdks.find(sdk => sdk.kind === 'billing') || signals.playBilling
    if ((paymentSdks.length || signals.paymentGateways) && signals.subscriptionWording && !billing) {
        findings.push({
            id: 'gateway-digital-goods',
            severity: 'warning',
            title: 'Subscriptions sold through a third-party gateway',
            detail: `The app mentions subscriptions or premium plans and uses ${paymentSdks.map(sdk => sdk.name).join(', ') || 'a payment gateway'}, but no Google Play Billing was found. Digital features and subscriptions used in the app must be sold through Google Play Billing.`,
            fix: 'Use Google Play Billing for in-app subscriptions and digital features. Gateways remain fine for physical goods, real-world services, and payments the app only displays (for example a POS charging a customer).',
            policy: POLICIES.payments,
            evidence: [...(signals.subscriptionWording.evidence ?? []), ...paymentSdks.flatMap(sdk => sdk.evidence)].slice(0, 6),
        })
    }
    if (billing) {
        findings.push({
            id: 'play-billing-setup',
            severity: 'info',
            title: 'Google Play Billing found',
            detail: 'Play Console only lets you create in-app products and subscriptions after you upload an app bundle that includes the com.android.vending.BILLING permission (the billing library adds it).',
            fix: 'Upload the bundle to a testing track first, then create the products with the same IDs the code uses, and add license testers.',
            policy: POLICIES.paymentsFaq,
            evidence: 'evidence' in billing ? billing.evidence.slice(0, 4) : [],
        })
    }

    // Health.
    if (signals.health) {
        rows.add('healthInfo', ['App functionality'], 'Health or medical wording in the app', signals.health.evidence, { review: true })
        findings.push({
            id: 'health-declaration',
            severity: 'action',
            title: 'Health or medical features',
            detail: 'The code mentions patients, diagnoses, medical records or similar. Apps with health or medical features must complete the Health apps declaration.',
            fix: 'Complete the Health apps declaration in App content and declare Health info in Data safety if it leaves the device.',
            policy: POLICIES.healthApps,
            evidence: signals.health.evidence,
        })
        findings.push({
            id: 'health-organization-account',
            severity: 'warning',
            title: 'Medical apps need an organization developer account',
            detail: 'Google Play requires certain categories, including medical apps, to be published from an organization account. Apps in these categories submitted from a personal account are rejected.',
            fix: 'Publish from an organization account (a D-U-N-S number is needed), or transfer the app to one before you submit.',
            policy: POLICIES.accountRequirements,
            evidence: signals.health.evidence.slice(0, 2),
        })
    }
    if (signals.lending) {
        rows.add('otherFinancial', ['App functionality'], 'Lending wording in the app', signals.lending.evidence, { review: true })
        findings.push({
            id: 'financial-features',
            severity: 'warning',
            title: 'Lending or credit features',
            detail: 'The code mentions loans or pay-later credit. Personal loan apps face extra requirements and country-specific licensing rules on Google Play.',
            fix: 'Answer the Financial features declaration in App content and check the Financial Services policy for your countries before you submit.',
            evidence: signals.lending.evidence,
        })
    }

    // Generative AI.
    const aiSdk = sdks.find(sdk => sdk.kind === 'ai')
    if (aiSdk || signals.aiGeneration) {
        const evidence = [...(signals.aiGeneration?.evidence ?? []), ...(aiSdk?.evidence ?? [])].slice(0, 6)
        findings.push(
            signals.aiReporting
                ? {
                      id: 'ai-content-reporting-found',
                      severity: 'info',
                      title: 'Generative AI with an in-app report option',
                      detail: 'A way to report AI output was found. Check that users can reach it without leaving the app.',
                      fix: 'Review reports regularly and use them to improve your content filters.',
                      policy: POLICIES.aiContent,
                      evidence: signals.aiReporting.evidence,
                  }
                : {
                      id: 'ai-content-reporting',
                      severity: 'action',
                      title: 'Generative AI needs an in-app way to report offensive output',
                      detail: 'Apps that generate content with AI must let users report or flag offensive content to the developer without leaving the app. No report or flag control was found. This applies when generated content is shown to users; AI used only behind the scenes is lower risk.',
                      fix: 'Add a "Report" action next to AI answers or generated images that sends the content to you, and filter prompts and outputs for restricted content.',
                      policy: POLICIES.aiContent,
                      evidence,
                  },
        )
    }

    // Transport security.
    const cleartext = [...manifest.cleartext, ...input.configCleartext, ...(signals.cleartext?.evidence ?? [])]
    if (cleartext.length) {
        findings.push({
            id: 'cleartext-traffic',
            severity: 'warning',
            title: 'Unencrypted HTTP traffic',
            detail: 'The app allows or uses plain HTTP. The Data safety form asks whether all user data is encrypted in transit, and plain HTTP makes the answer No.',
            fix: 'Use HTTPS for every remote host, remove usesCleartextTraffic="true" and Capacitor server.cleartext, or limit cleartext to local development hosts with a network security config.',
            policy: POLICIES.dataSafety,
            evidence: cleartext.slice(0, 6),
        })
    }

    // WebView features that need native permissions.
    if (signals.webGeolocation && !has('ACCESS_FINE_LOCATION') && !has('ACCESS_COARSE_LOCATION') && project.platforms.some(platform => platform === 'capacitor' || platform === 'cordova')) {
        findings.push({
            id: 'webview-location-permission',
            severity: 'warning',
            title: 'Web geolocation without a location permission',
            detail: 'The web code reads the device location, but no location permission was found. In a Capacitor or Cordova WebView, location fails silently without one, and with one you must declare location data.',
            fix: 'Add ACCESS_COARSE_LOCATION (and ACCESS_FINE_LOCATION only if needed) through @capacitor/geolocation or the manifest, and declare Location in Data safety. Remove the call if the feature is not used on Android.',
            policy: POLICIES.sensitivePermissions,
            evidence: signals.webGeolocation.evidence,
        })
    }

    // Data from forms and web APIs.
    const purposesFor = (key: 'email' | 'phone' | 'name'): Purpose[] => (createsAccounts && key !== 'phone' ? ['App functionality', 'Account management'] : ['App functionality'])
    if (signals.emailField) rows.add('email', purposesFor('email'), 'Email input field', signals.emailField.evidence, { review: true })
    if (signals.phoneField) rows.add('phone', purposesFor('phone'), 'Phone number input field', signals.phoneField.evidence, { review: true })
    if (signals.nameField) rows.add('name', purposesFor('name'), 'Name input field', signals.nameField.evidence, { review: true })
    if (signals.addressField) rows.add('address', ['App functionality'], 'Address input field', signals.addressField.evidence, { review: true })
    if (signals.webGeolocation) rows.add('preciseLocation', ['App functionality'], 'Geolocation API in app code', signals.webGeolocation.evidence, { review: true })
    if (signals.webCamera) rows.add('photos', ['App functionality'], 'Camera or scanner in app code (not collected if processed only on the device)', signals.webCamera.evidence, { review: true })
    if (signals.webMicrophone) rows.add('voice', ['App functionality'], 'Microphone in app code', signals.webMicrophone.evidence, { review: true })
    if (signals.fileUpload) rows.add('files', ['App functionality'], 'File picker or upload in app code', signals.fileUpload.evidence, { review: true })
    if (signals.chat) rows.add('inAppMessages', ['App functionality'], 'Messaging in app code', signals.chat.evidence, { review: true })
    if (signals.paymentGateways) rows.add('purchaseHistory', ['App functionality'], 'Payment gateway in app code', signals.paymentGateways.evidence, { review: true })

    const dataRows = rows.list()
    const encrypted = cleartext.length ? 'review' : 'yes'
    const social = Boolean(signals.socialSignIn || sdks.some(sdk => sdk.id === 'google-sign-in'))
    const password = Boolean(signals.accountCreation)
    const dataSafety: DataSafetyDraft = {
        collectsOrShares: dataRows.length ? (dataRows.some(row => row.collected === 'yes') ? 'yes' : 'review') : 'review',
        encryptedInTransit: encrypted,
        accountCreation: !createsAccounts ? 'none' : social && password ? 'username-password-and-oauth' : social ? 'oauth' : password ? 'username-password' : 'review',
        accountDeletionInApp: !createsAccounts ? 'no' : signals.accountDeletion ? 'yes' : 'no',
        deletionUrl: signals.deletionUrls[0],
        rows: dataRows,
    }

    findings.push({
        id: 'data-safety-draft',
        severity: 'info',
        title: `Data safety draft: ${dataRows.length} data type${dataRows.length === 1 ? '' : 's'}`,
        detail: `${dataRows.filter(row => row.collected === 'yes').length} confirmed by SDKs or permissions, ${dataRows.filter(row => row.collected === 'review').length} to confirm from how the app uses them. Server-side processing cannot be seen by a scanner.`,
        fix: 'Walk through data-safety.md with whoever knows the backend, then copy the answers into Play Console > App content > Data safety.',
        policy: POLICIES.dataSafety,
        evidence: [],
    })

    findings.sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity))
    return { dataSafety, findings }
}
