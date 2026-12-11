export type Severity = 'blocker' | 'action' | 'warning' | 'info'

export const SEVERITY_ORDER: Severity[] = ['blocker', 'action', 'warning', 'info']

export interface Evidence {
    file: string
    line?: number
    snippet?: string
}

export interface PolicyRef {
    title: string
    url: string
}

export interface Finding {
    id: string
    severity: Severity
    title: string
    detail: string
    fix: string
    policy?: PolicyRef
    evidence: Evidence[]
}

export type Platform = 'android-native' | 'capacitor' | 'cordova' | 'expo' | 'react-native' | 'flutter'

export interface SdkLevel {
    value: number
    evidence: Evidence
}

export interface ProjectInfo {
    root: string
    name?: string
    packageId?: string
    platforms: Platform[]
    targetSdk?: SdkLevel
    minSdk?: SdkLevel
    manifests: string[]
    hasAndroidSources: boolean
}

export type PermissionSource = 'manifest' | 'expo-config' | 'plugin'

export interface PermissionUse {
    name: string
    source: PermissionSource
    via?: string
    maxSdkVersion?: number
    neverForLocation?: boolean
    evidence: Evidence[]
}

export type Ecosystem = 'npm' | 'gradle' | 'pub'

export interface Dependency {
    name: string
    ecosystem: Ecosystem
    version?: string
    evidence: Evidence
}

export type SdkKind =
    | 'analytics'
    | 'ads'
    | 'attribution'
    | 'crash'
    | 'auth'
    | 'database'
    | 'push'
    | 'payments'
    | 'billing'
    | 'ai'
    | 'maps'
    | 'support'
    | 'google-api'

export interface DetectedSdk {
    id: string
    name: string
    kind: SdkKind
    via: string[]
    evidence: Evidence[]
}

export type Purpose =
    | 'App functionality'
    | 'Analytics'
    | 'Developer communications'
    | 'Advertising or marketing'
    | 'Fraud prevention, security, and compliance'
    | 'Personalization'
    | 'Account management'

export type Tri = 'yes' | 'no' | 'review'

export interface DataTypeRow {
    category: string
    type: string
    collected: 'yes' | 'review'
    shared: 'no' | 'likely' | 'review'
    optional: 'required' | 'optional' | 'review'
    purposes: Purpose[]
    reasons: string[]
    evidence: Evidence[]
}

export interface SignalHit {
    evidence: Evidence[]
    count: number
}

export interface Signals {
    accountCreation?: SignalHit
    socialSignIn?: SignalHit
    accountDeletion?: SignalHit
    privacyPolicyUrls: string[]
    deletionUrls: string[]
    externalDigitalPaymentLinks?: SignalHit
    paymentGateways?: SignalHit
    subscriptionWording?: SignalHit
    playBilling?: SignalHit
    health?: SignalHit
    lending?: SignalHit
    aiGeneration?: SignalHit
    aiReporting?: SignalHit
    cleartext?: SignalHit
    webGeolocation?: SignalHit
    webCamera?: SignalHit
    webMicrophone?: SignalHit
    webBluetooth?: SignalHit
    emailField?: SignalHit
    phoneField?: SignalHit
    nameField?: SignalHit
    addressField?: SignalHit
    fileUpload?: SignalHit
    chat?: SignalHit
}

export interface DataSafetyDraft {
    collectsOrShares: Tri
    encryptedInTransit: Tri
    accountCreation: 'none' | 'username-password' | 'oauth' | 'username-password-and-oauth' | 'review'
    accountDeletionInApp: Tri
    deletionUrl?: string
    rows: DataTypeRow[]
}

export interface ScanOptions {
    /** Extra directory or file names to skip while walking the project. */
    ignore?: string[]
    /** Largest file in bytes that is read for code signals. */
    maxFileBytes?: number
}

export interface ScanResult {
    tool: { name: string; version: string }
    scannedAt: string
    project: ProjectInfo
    permissions: PermissionUse[]
    dependencies: Dependency[]
    sdks: DetectedSdk[]
    signals: Signals
    dataSafety: DataSafetyDraft
    findings: Finding[]
    stats: { filesScanned: number; filesSkipped: number }
}
