import type { PolicyRef } from '../types.js'

const help = (id: string) => `https://support.google.com/googleplay/android-developer/answer/${id}`

/** Google Play Console Help and Policy Center pages the rules point to. Checked on 2026-12-11. */
export const POLICIES = {
    dataSafety: { title: 'Provide information for Google Play\'s Data safety section', url: help('10787469') },
    userData: { title: 'User Data policy', url: help('10144311') },
    accountDeletion: { title: 'Understanding Google Play\'s app account deletion requirements', url: help('13327111') },
    sensitivePermissions: { title: 'Permissions and APIs that Access Sensitive Information', url: help('9888170') },
    backgroundLocation: { title: 'Understanding location in the background permissions', url: help('9799150') },
    smsCallLog: { title: 'Use of SMS or Call Log permission groups', url: help('10208820') },
    allFilesAccess: { title: 'Use of All files access (MANAGE_EXTERNAL_STORAGE) permission', url: help('10467955') },
    queryAllPackages: { title: 'Use of the broad package (app) visibility (QUERY_ALL_PACKAGES) permission', url: help('10158779') },
    photoVideo: { title: 'Details on Google Play\'s Photo and Video Permissions policy', url: help('14115180') },
    foregroundService: { title: 'Understanding foreground service and full-screen intent requirements', url: help('13392821') },
    permissionsTopic: { title: 'Use of app permissions and APIs', url: 'https://support.google.com/googleplay/android-developer/topic/12798286' },
    deviceAbuse: { title: 'Device and Network Abuse policy', url: help('9888379') },
    payments: { title: 'Payments policy', url: help('9858738') },
    paymentsFaq: { title: 'Understanding Google Play\'s Payments policy', url: help('10281818') },
    healthApps: { title: 'Health apps declaration', url: help('13996367') },
    accountRequirements: { title: 'Play Console Requirements', url: help('10788890') },
    aiContent: { title: 'Understanding Google Play\'s AI-Generated Content policy', url: help('14094294') },
    targetApi: { title: 'Target API level requirements for Google Play apps', url: help('11926878') },
} satisfies Record<string, PolicyRef>

/**
 * New apps and app updates must target this API level. Raised every year on August 31.
 * From August 31, 2026: Android 16 (API level 36) for phone and tablet apps.
 */
export const REQUIRED_TARGET_SDK = 36
export const REQUIRED_TARGET_SDK_SINCE = '2026-08-31'
