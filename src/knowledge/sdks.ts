import type { Purpose, SdkKind } from '../types.js'
import type { DataTypeKey } from './datatypes.js'

export interface SdkData {
    key: DataTypeKey
    purposes: Purpose[]
    shared?: 'no' | 'likely' | 'review'
    /** True when collection depends on how the app uses the SDK. */
    review?: boolean
}

export interface SdkRule {
    id: string
    name: string
    kind: SdkKind
    npm?: string[]
    npmPrefix?: string[]
    gradle?: string[]
    pub?: string[]
    /** Matched against source files: imports, script tags, API hosts. */
    code?: RegExp[]
    data: SdkData[]
    note?: string
}

const FN: Purpose[] = ['App functionality']
const ANALYTICS: Purpose[] = ['Analytics']
const ADS: Purpose[] = ['Advertising or marketing', 'Analytics', 'Fraud prevention, security, and compliance']
const ACCOUNT: Purpose[] = ['App functionality', 'Account management']

export const SDK_RULES: SdkRule[] = [
    {
        id: 'firebase-analytics',
        name: 'Google Analytics for Firebase',
        kind: 'analytics',
        npm: ['@react-native-firebase/analytics', '@capacitor-firebase/analytics', '@capacitor-community/firebase-analytics'],
        gradle: ['com.google.firebase:firebase-analytics'],
        pub: ['firebase_analytics'],
        code: [/from\s+['"]firebase\/(compat\/)?analytics['"]/, /\bgetAnalytics\s*\(/],
        data: [
            { key: 'appInteractions', purposes: ANALYTICS },
            { key: 'deviceIds', purposes: ANALYTICS },
        ],
        note: 'Check the SDK provider\'s Data safety guidance in the Google Play SDK Index.',
    },
    {
        id: 'firebase-crashlytics',
        name: 'Firebase Crashlytics',
        kind: 'crash',
        npm: ['@react-native-firebase/crashlytics', '@capacitor-firebase/crashlytics'],
        gradle: ['com.google.firebase:firebase-crashlytics'],
        pub: ['firebase_crashlytics'],
        data: [
            { key: 'crashLogs', purposes: ['App functionality', 'Analytics'] },
            { key: 'diagnostics', purposes: ['App functionality', 'Analytics'] },
        ],
    },
    {
        id: 'firebase-auth',
        name: 'Firebase Authentication',
        kind: 'auth',
        npm: ['@react-native-firebase/auth', '@capacitor-firebase/authentication'],
        gradle: ['com.google.firebase:firebase-auth'],
        pub: ['firebase_auth'],
        code: [/from\s+['"]firebase\/(compat\/)?auth['"]/, /\bgetAuth\s*\(/],
        data: [
            { key: 'userIds', purposes: ACCOUNT },
            { key: 'email', purposes: ACCOUNT, review: true },
            { key: 'name', purposes: ACCOUNT, review: true },
        ],
    },
    {
        id: 'firebase-database',
        name: 'Cloud Firestore / Realtime Database / Cloud Storage',
        kind: 'database',
        npm: ['@react-native-firebase/firestore', '@react-native-firebase/database', '@react-native-firebase/storage', '@capacitor-firebase/firestore'],
        gradle: ['com.google.firebase:firebase-firestore', 'com.google.firebase:firebase-database', 'com.google.firebase:firebase-storage'],
        pub: ['cloud_firestore', 'firebase_database', 'firebase_storage'],
        code: [/from\s+['"]firebase\/(compat\/)?(firestore|database|storage)['"]/, /\bgetFirestore\s*\(/],
        data: [{ key: 'otherUgc', purposes: FN, review: true }],
        note: 'Everything the app writes to the database is collected. List each kind of record you store.',
    },
    {
        id: 'fcm',
        name: 'Firebase Cloud Messaging / push notifications',
        kind: 'push',
        npm: ['@capacitor/push-notifications', '@react-native-firebase/messaging', 'expo-notifications', '@capacitor-firebase/messaging'],
        gradle: ['com.google.firebase:firebase-messaging'],
        pub: ['firebase_messaging'],
        code: [/from\s+['"]firebase\/(compat\/)?messaging['"]/],
        data: [{ key: 'deviceIds', purposes: ['App functionality', 'Developer communications'] }],
        note: 'The push token is a device identifier once it is sent to your server.',
    },
    {
        id: 'onesignal',
        name: 'OneSignal',
        kind: 'push',
        npm: ['onesignal-cordova-plugin', 'react-native-onesignal', 'react-onesignal'],
        gradle: ['com.onesignal:OneSignal'],
        pub: ['onesignal_flutter'],
        data: [
            { key: 'deviceIds', purposes: ['App functionality', 'Developer communications', 'Analytics'] },
            { key: 'appInteractions', purposes: ANALYTICS, review: true },
        ],
    },
    {
        id: 'google-mobile-ads',
        name: 'Google Mobile Ads (AdMob)',
        kind: 'ads',
        npm: ['react-native-google-mobile-ads', '@capacitor-community/admob'],
        gradle: ['com.google.android.gms:play-services-ads'],
        pub: ['google_mobile_ads'],
        data: [
            { key: 'deviceIds', purposes: ADS, shared: 'likely' },
            { key: 'approxLocation', purposes: ADS, shared: 'likely' },
            { key: 'appInteractions', purposes: ADS, shared: 'likely' },
            { key: 'diagnostics', purposes: ['Analytics'], shared: 'likely' },
        ],
        note: 'Also answer "Contains ads: Yes" in App content.',
    },
    {
        id: 'meta-sdk',
        name: 'Meta (Facebook) SDK',
        kind: 'ads',
        npm: ['react-native-fbsdk-next', 'cordova-plugin-facebook-connect'],
        gradle: ['com.facebook.android:facebook-android-sdk', 'com.facebook.android:facebook-core', 'com.facebook.android:audience-network-sdk'],
        pub: ['facebook_app_events', 'flutter_facebook_auth'],
        data: [
            { key: 'deviceIds', purposes: ADS, shared: 'likely' },
            { key: 'appInteractions', purposes: ADS, shared: 'likely' },
        ],
    },
    {
        id: 'attribution',
        name: 'Mobile attribution (AppsFlyer, Adjust, Branch)',
        kind: 'attribution',
        npm: ['react-native-appsflyer', 'cordova-plugin-appsflyer-sdk', 'react-native-adjust', 'react-native-branch'],
        gradle: ['com.appsflyer:af-android-sdk', 'com.adjust.sdk:adjust-android', 'io.branch.sdk.android:library'],
        pub: ['appsflyer_sdk', 'adjust_sdk', 'flutter_branch_sdk'],
        data: [
            { key: 'deviceIds', purposes: ['Advertising or marketing', 'Analytics'], shared: 'likely' },
            { key: 'appInteractions', purposes: ['Advertising or marketing', 'Analytics'], shared: 'likely' },
        ],
    },
    {
        id: 'product-analytics',
        name: 'Product analytics (Mixpanel, Amplitude, PostHog, Segment)',
        kind: 'analytics',
        npm: ['mixpanel-browser', 'mixpanel-react-native', '@amplitude/analytics-browser', '@amplitude/analytics-react-native', 'posthog-js', 'posthog-react-native', '@segment/analytics-react-native', '@segment/analytics-next'],
        gradle: ['com.mixpanel.android:mixpanel-android', 'com.amplitude:analytics-android', 'com.posthog:posthog-android'],
        pub: ['mixpanel_flutter', 'amplitude_flutter', 'posthog_flutter'],
        data: [
            { key: 'appInteractions', purposes: ANALYTICS },
            { key: 'deviceIds', purposes: ANALYTICS },
        ],
    },
    {
        id: 'google-analytics-web',
        name: 'Google Analytics (gtag.js)',
        kind: 'analytics',
        code: [/googletagmanager\.com\/gtag\/js/, /\bgtag\s*\(\s*['"]config['"]/],
        data: [
            { key: 'appInteractions', purposes: ANALYTICS },
            { key: 'deviceIds', purposes: ANALYTICS },
        ],
    },
    {
        id: 'crash-reporting',
        name: 'Crash reporting (Sentry, Bugsnag, Datadog)',
        kind: 'crash',
        npmPrefix: ['@sentry/', '@bugsnag/', '@datadog/'],
        gradle: ['io.sentry:', 'com.bugsnag:', 'com.datadoghq:'],
        pub: ['sentry_flutter', 'bugsnag_flutter', 'datadog_flutter_plugin'],
        data: [
            { key: 'crashLogs', purposes: ['App functionality', 'Analytics'] },
            { key: 'diagnostics', purposes: ['App functionality', 'Analytics'] },
        ],
    },
    {
        id: 'google-sign-in',
        name: 'Google Sign-In',
        kind: 'auth',
        npm: ['@react-native-google-signin/google-signin', '@codetrix-studio/capacitor-google-auth', 'expo-auth-session', '@capacitor-firebase/authentication'],
        gradle: ['com.google.android.gms:play-services-auth', 'androidx.credentials:credentials', 'com.google.android.libraries.identity.googleid:googleid'],
        pub: ['google_sign_in'],
        code: [/\bGoogleAuthProvider\b/, /accounts\.google\.com\/gsi\/client/],
        data: [
            { key: 'name', purposes: ACCOUNT },
            { key: 'email', purposes: ACCOUNT },
            { key: 'userIds', purposes: ACCOUNT },
        ],
    },
    {
        id: 'supabase',
        name: 'Supabase',
        kind: 'database',
        npm: ['@supabase/supabase-js'],
        pub: ['supabase_flutter'],
        data: [
            { key: 'userIds', purposes: ACCOUNT, review: true },
            { key: 'email', purposes: ACCOUNT, review: true },
            { key: 'otherUgc', purposes: FN, review: true },
        ],
    },
    {
        id: 'play-billing',
        name: 'Google Play Billing',
        kind: 'billing',
        npm: ['react-native-iap', 'cordova-plugin-purchase', '@capgo/native-purchases', 'react-native-purchases', '@revenuecat/purchases-capacitor', 'expo-in-app-purchases'],
        gradle: ['com.android.billingclient:billing', 'com.revenuecat.purchases:purchases'],
        pub: ['in_app_purchase', 'purchases_flutter'],
        code: [/\bBillingClient\b/, /com\.android\.vending\.BILLING/],
        data: [{ key: 'purchaseHistory', purposes: FN }],
    },
    {
        id: 'stripe',
        name: 'Stripe',
        kind: 'payments',
        npm: ['@stripe/stripe-react-native', '@stripe/stripe-js', 'stripe', '@capacitor-community/stripe'],
        gradle: ['com.stripe:stripe-android'],
        pub: ['flutter_stripe'],
        code: [/js\.stripe\.com/],
        data: [
            { key: 'purchaseHistory', purposes: FN },
            { key: 'paymentInfo', purposes: FN, review: true },
        ],
        note: 'Card details typed into Stripe\'s own UI go to Stripe, not to you. Declare them only if your app or server receives them.',
    },
    {
        id: 'midtrans',
        name: 'Midtrans',
        kind: 'payments',
        npm: ['midtrans-client'],
        pub: ['midtrans_sdk'],
        code: [/app\.(sandbox\.)?midtrans\.com/, /api\.(sandbox\.)?midtrans\.com/],
        data: [
            { key: 'purchaseHistory', purposes: FN },
            { key: 'paymentInfo', purposes: FN, review: true },
        ],
    },
    {
        id: 'xendit',
        name: 'Xendit',
        kind: 'payments',
        npm: ['xendit-node', 'xendit-js-node'],
        code: [/checkout(-staging)?\.xendit\.co/, /api\.xendit\.co/],
        data: [
            { key: 'purchaseHistory', purposes: FN },
            { key: 'paymentInfo', purposes: FN, review: true },
        ],
    },
    {
        id: 'local-gateways',
        name: 'Indonesian payment gateway (DOKU, Duitku, iPaymu, Tripay)',
        kind: 'payments',
        code: [/api\.doku\.com|sandbox\.doku\.com/, /duitku\.com/, /ipaymu\.com/, /tripay\.co\.id/],
        data: [{ key: 'purchaseHistory', purposes: FN }],
    },
    {
        id: 'paypal',
        name: 'PayPal',
        kind: 'payments',
        npm: ['@paypal/react-paypal-js', '@paypal/paypal-js'],
        code: [/www\.paypal\.com\/sdk\/js/],
        data: [{ key: 'purchaseHistory', purposes: FN }],
    },
    {
        id: 'generative-ai',
        name: 'Generative AI API (Gemini, OpenAI, Anthropic)',
        kind: 'ai',
        npm: ['@google/genai', '@google/generative-ai', 'openai', '@anthropic-ai/sdk', 'ai', '@ai-sdk/google', '@ai-sdk/openai', '@ai-sdk/anthropic'],
        pub: ['google_generative_ai', 'firebase_vertexai', 'firebase_ai', 'dart_openai'],
        gradle: ['com.google.ai.client.generativeai:generativeai', 'com.google.firebase:firebase-ai', 'com.google.firebase:firebase-vertexai'],
        code: [/from\s+['"]firebase\/(vertexai|ai)['"]/, /generativelanguage\.googleapis\.com/, /api\.openai\.com/, /api\.anthropic\.com/],
        data: [
            { key: 'otherUgc', purposes: FN, review: true },
            { key: 'inAppMessages', purposes: FN, review: true },
        ],
        note: 'Prompts and files sent to an AI API leave the device. A provider that only processes data for you is a service provider, which Play does not count as sharing.',
    },
    {
        id: 'google-maps',
        name: 'Google Maps SDK',
        kind: 'maps',
        npm: ['react-native-maps', '@capacitor/google-maps', '@react-google-maps/api', '@vis.gl/react-google-maps'],
        gradle: ['com.google.android.gms:play-services-maps'],
        pub: ['google_maps_flutter'],
        code: [/maps\.googleapis\.com\/maps\/api\/js/],
        data: [{ key: 'approxLocation', purposes: FN, review: true }],
    },
    {
        id: 'customer-chat',
        name: 'Customer chat (Intercom, Crisp, Tawk.to, Zendesk)',
        kind: 'support',
        npm: ['@intercom/intercom-react-native', '@intercom/messenger-js-sdk', 'crisp-sdk-web', 'react-native-crisp-chat-sdk', '@tawk.to/tawk-messenger-react', 'react-native-zendesk-messaging'],
        gradle: ['io.intercom.android:intercom-sdk', 'im.crisp:crisp-sdk', 'zendesk.messaging:messaging-android'],
        code: [/embed\.tawk\.to/, /client\.crisp\.chat/, /widget\.intercom\.io/],
        data: [
            { key: 'inAppMessages', purposes: ['App functionality', 'Developer communications'] },
            { key: 'name', purposes: ['App functionality', 'Developer communications'], review: true },
            { key: 'email', purposes: ['App functionality', 'Developer communications'], review: true },
        ],
    },
    {
        id: 'google-calendar-api',
        name: 'Google Calendar API',
        kind: 'google-api',
        code: [/googleapis\.com\/auth\/calendar/, /googleapis\.com\/calendar\/v3/],
        data: [{ key: 'calendar', purposes: FN, review: true }],
        note: 'Google user data from Google APIs also falls under the Google API Services User Data Policy (Limited Use).',
    },
    {
        id: 'google-drive-api',
        name: 'Google Drive API',
        kind: 'google-api',
        code: [/googleapis\.com\/auth\/drive/, /googleapis\.com\/drive\/v3/],
        data: [{ key: 'files', purposes: FN, review: true }],
        note: 'Drive scopes are restricted by Google and need OAuth verification, and a security assessment for broad scopes.',
    },
    {
        id: 'google-contacts-api',
        name: 'Google People API (contacts)',
        kind: 'google-api',
        code: [/googleapis\.com\/auth\/contacts/, /people\.googleapis\.com/],
        data: [{ key: 'contacts', purposes: FN, review: true }],
    },
]
