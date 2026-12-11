import type { PolicyRef, Purpose, Severity } from '../types.js'
import type { DataTypeKey } from './datatypes.js'
import { POLICIES } from './policies.js'

export interface PermissionData {
    key: DataTypeKey
    purposes: Purpose[]
    /** True when holding the permission does not prove the data leaves the device. */
    review?: boolean
}

export interface PermissionRule {
    names: string[]
    data?: PermissionData[]
    finding?: {
        id: string
        severity: Severity
        title: string
        detail: string
        fix: string
        policy?: PolicyRef
    }
    /** A declaration form in Play Console is required when the app ships this permission. */
    declaration?: string
}

const FN: Purpose[] = ['App functionality']

export const PERMISSION_RULES: PermissionRule[] = [
    {
        names: ['ACCESS_FINE_LOCATION'],
        data: [{ key: 'preciseLocation', purposes: FN, review: true }],
        finding: {
            id: 'location-precise',
            severity: 'action',
            title: 'Precise location permission',
            detail: 'The app requests ACCESS_FINE_LOCATION. Play treats device location as personal and sensitive data, and expects the minimum scope the feature needs.',
            fix: 'Keep it only if a feature needs precise location. Otherwise request ACCESS_COARSE_LOCATION alone. If location leaves the device, declare Precise location in Data safety and show an in-app disclosure before the runtime prompt.',
            policy: POLICIES.sensitivePermissions,
        },
    },
    {
        names: ['ACCESS_COARSE_LOCATION'],
        data: [{ key: 'approxLocation', purposes: FN, review: true }],
    },
    {
        names: ['ACCESS_BACKGROUND_LOCATION'],
        data: [{ key: 'preciseLocation', purposes: FN, review: true }],
        declaration: 'Location permissions declaration (background location)',
        finding: {
            id: 'location-background',
            severity: 'action',
            title: 'Background location needs a declaration and a video',
            detail: 'ACCESS_BACKGROUND_LOCATION must be approved through the Permissions declaration form in Play Console. Without approval, updates can be blocked.',
            fix: 'Remove it unless a core feature cannot work in the foreground. If you keep it, fill the declaration, record a short video of the feature and the in-app disclosure, and link the privacy policy in the app and in the listing.',
            policy: POLICIES.backgroundLocation,
        },
    },
    {
        names: ['READ_SMS', 'SEND_SMS', 'RECEIVE_SMS', 'RECEIVE_MMS', 'RECEIVE_WAP_PUSH', 'WRITE_SMS'],
        data: [{ key: 'sms', purposes: FN }],
        declaration: 'Permissions declaration (SMS)',
        finding: {
            id: 'sms-permissions',
            severity: 'blocker',
            title: 'SMS permissions are restricted',
            detail: 'Apps must be registered as the default SMS, Phone or Assistant handler before asking for SMS or Call Log permissions. Most apps are rejected.',
            fix: 'Remove these permissions. For one-time codes use the SMS Retriever or SMS User Consent API, which need no SMS permission.',
            policy: POLICIES.smsCallLog,
        },
    },
    {
        names: ['READ_CALL_LOG', 'WRITE_CALL_LOG', 'PROCESS_OUTGOING_CALLS'],
        declaration: 'Permissions declaration (Call Log)',
        finding: {
            id: 'call-log-permissions',
            severity: 'blocker',
            title: 'Call Log permissions are restricted',
            detail: 'Call Log permissions are allowed only for the default Phone or Assistant handler and a short list of permitted uses.',
            fix: 'Remove these permissions unless the app is a dialer or assistant set as the default handler.',
            policy: POLICIES.smsCallLog,
        },
    },
    {
        names: ['READ_PHONE_NUMBERS'],
        data: [{ key: 'phone', purposes: FN, review: true }],
    },
    {
        names: ['READ_CONTACTS', 'WRITE_CONTACTS', 'GET_ACCOUNTS'],
        data: [{ key: 'contacts', purposes: FN, review: true }],
    },
    {
        names: ['READ_CALENDAR', 'WRITE_CALENDAR'],
        data: [{ key: 'calendar', purposes: FN, review: true }],
    },
    {
        names: ['CAMERA'],
        data: [{ key: 'photos', purposes: FN, review: true }],
    },
    {
        names: ['RECORD_AUDIO'],
        data: [{ key: 'voice', purposes: FN, review: true }],
    },
    {
        names: ['READ_MEDIA_IMAGES', 'READ_MEDIA_VIDEO'],
        data: [
            { key: 'photos', purposes: FN, review: true },
            { key: 'videos', purposes: FN, review: true },
        ],
        declaration: 'Photo and video permissions declaration',
        finding: {
            id: 'photo-video-permissions',
            severity: 'action',
            title: 'Broad photo and video access needs a declaration',
            detail: 'Apps that target Android 13 or later may request READ_MEDIA_IMAGES or READ_MEDIA_VIDEO only when a system picker is not enough, and must declare why in Play Console.',
            fix: 'If the app only picks a few photos (profile picture, receipt, attachment), remove these permissions and use the Android photo picker. Keep them only for gallery-style apps that need persistent access.',
            policy: POLICIES.photoVideo,
        },
    },
    {
        names: ['READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE'],
        data: [{ key: 'files', purposes: FN, review: true }],
    },
    {
        names: ['MANAGE_EXTERNAL_STORAGE'],
        data: [{ key: 'files', purposes: FN, review: true }],
        declaration: 'All files access declaration',
        finding: {
            id: 'all-files-access',
            severity: 'blocker',
            title: 'All files access is almost always rejected',
            detail: 'MANAGE_EXTERNAL_STORAGE is allowed only when managing files outside app storage is the core purpose (file managers, backup, antivirus and similar).',
            fix: 'Remove it and use the Storage Access Framework, MediaStore or app-specific storage.',
            policy: POLICIES.allFilesAccess,
        },
    },
    {
        names: ['QUERY_ALL_PACKAGES'],
        data: [{ key: 'installedApps', purposes: FN, review: true }],
        declaration: 'QUERY_ALL_PACKAGES declaration',
        finding: {
            id: 'query-all-packages',
            severity: 'action',
            title: 'Broad package visibility needs a declaration',
            detail: 'QUERY_ALL_PACKAGES is restricted to apps whose core feature needs to see every installed app. It is often added by a library, not by you.',
            fix: 'Replace it with <queries> entries for the specific apps or intents you need. If a library adds it, remove it with tools:node="remove" in your manifest.',
            policy: POLICIES.queryAllPackages,
        },
    },
    {
        names: ['REQUEST_INSTALL_PACKAGES'],
        declaration: 'REQUEST_INSTALL_PACKAGES declaration',
        finding: {
            id: 'request-install-packages',
            severity: 'action',
            title: 'Installing other packages needs a declaration',
            detail: 'REQUEST_INSTALL_PACKAGES is restricted. Apps may not use it to install or update themselves outside Google Play.',
            fix: 'Remove it unless installing other apps is a core feature (for example a file manager or enterprise installer).',
            policy: POLICIES.permissionsTopic,
        },
    },
    {
        names: ['USE_FULL_SCREEN_INTENT'],
        declaration: 'Full-screen intent declaration',
        finding: {
            id: 'full-screen-intent',
            severity: 'action',
            title: 'Full-screen intent needs a declaration',
            detail: 'On Android 14 and later, full-screen intent notifications are limited to calling and alarm apps, and you must answer a declaration in Play Console.',
            fix: 'Remove it unless the app is an alarm clock or receives calls. A normal high-priority notification is enough for reminders.',
            policy: POLICIES.foregroundService,
        },
    },
    {
        names: ['USE_EXACT_ALARM'],
        declaration: 'Exact alarm declaration',
        finding: {
            id: 'use-exact-alarm',
            severity: 'action',
            title: 'USE_EXACT_ALARM is for alarm and calendar apps only',
            detail: 'Google Play allows USE_EXACT_ALARM only when exact timing is a core function, such as an alarm clock, timer or calendar app.',
            fix: 'Use SCHEDULE_EXACT_ALARM (user can revoke it) or inexact alarms with WorkManager for reminders.',
            policy: POLICIES.permissionsTopic,
        },
    },
    {
        names: ['SYSTEM_ALERT_WINDOW'],
        finding: {
            id: 'system-alert-window',
            severity: 'warning',
            title: 'Drawing over other apps',
            detail: 'SYSTEM_ALERT_WINDOW lets the app draw over other apps. Reviewers look closely at overlays because of the Device and Network Abuse policy.',
            fix: 'Remove it unless an overlay is part of the core feature, and send users to the system settings page to grant it.',
            policy: POLICIES.deviceAbuse,
        },
    },
    {
        names: ['BIND_ACCESSIBILITY_SERVICE'],
        declaration: 'AccessibilityService API declaration',
        finding: {
            id: 'accessibility-service',
            severity: 'action',
            title: 'Accessibility service needs a declaration',
            detail: 'Apps that use the AccessibilityService API must declare it, show a prominent disclosure and get consent.',
            fix: 'Keep it only if helping people with disabilities, or another permitted use, is the purpose.',
            policy: POLICIES.permissionsTopic,
        },
    },
    {
        names: ['BODY_SENSORS', 'BODY_SENSORS_BACKGROUND', 'ACTIVITY_RECOGNITION'],
        data: [{ key: 'fitnessInfo', purposes: FN, review: true }],
        finding: {
            id: 'health-sensors',
            severity: 'action',
            title: 'Health and fitness permissions',
            detail: 'Body sensor and activity permissions bring the app into the scope of the Health apps declaration.',
            fix: 'Complete the Health apps declaration in App content and declare Health and fitness data in Data safety.',
            policy: POLICIES.healthApps,
        },
    },
    {
        names: ['com.google.android.gms.permission.AD_ID'],
        data: [{ key: 'deviceIds', purposes: ['Advertising or marketing', 'Analytics'] }],
        declaration: 'Advertising ID declaration',
        finding: {
            id: 'advertising-id',
            severity: 'action',
            title: 'Advertising ID is declared',
            detail: 'The manifest contains the AD_ID permission, so the Advertising ID declaration in App content must say the app uses it, and Data safety must list Device or other IDs.',
            fix: 'If no ads or attribution SDK needs it, remove it with tools:node="remove". If you keep it, answer Yes in the Advertising ID declaration and pick the purposes.',
            policy: POLICIES.userData,
        },
    },
]

/** Health Connect permissions start with this prefix. */
export const HEALTH_CONNECT_PREFIX = 'android.permission.health.'

export function normalizePermission(name: string): string {
    return name.replace(/^android\.permission\./, '')
}

export function ruleFor(name: string): PermissionRule | undefined {
    const short = normalizePermission(name)
    return PERMISSION_RULES.find(rule => rule.names.includes(short) || rule.names.includes(name))
}
