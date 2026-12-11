# Google Play compliance report: com.example.shop

Scanned 2026-12-11 with play-compliance-kit 0.1.0.

- Package: `com.example.shop`
- Platforms: android-native
- Target SDK: 34 (`app/build.gradle:7`)
- Manifest: `app/src/debug/AndroidManifest.xml`, `app/src/main/AndroidManifest.xml`
- Files scanned: 1

| Blockers | Actions | Warnings | Info |
| --- | --- | --- | --- |
| 3 | 6 | 4 | 2 |

Blockers will most likely get the release rejected. Actions are forms or declarations Play Console asks for. Warnings are risks a reviewer may flag.

## Findings

### 1. [BLOCKER] Target SDK 34 is below the required API level 36

Since 2026-08-31, new apps and app updates must target Android 16 (API level 36) or higher. Play Console refuses the upload otherwise.

**Fix:** Set targetSdk (or targetSdkVersion) to 36 and test the Android 16 behavior changes before you upload.

**Policy:** [Target API level requirements for Google Play apps](https://support.google.com/googleplay/android-developer/answer/11926878)

**Evidence** (rule `target-sdk-low`):

- `app/build.gradle:7` `targetSdk 34`

### 2. [BLOCKER] SMS permissions are restricted

Apps must be registered as the default SMS, Phone or Assistant handler before asking for SMS or Call Log permissions. Most apps are rejected. Found: READ_SMS.

**Fix:** Remove these permissions. For one-time codes use the SMS Retriever or SMS User Consent API, which need no SMS permission.

**Policy:** [Use of SMS or Call Log permission groups](https://support.google.com/googleplay/android-developer/answer/10208820)

**Evidence** (rule `sms-permissions`):

- `app/src/main/AndroidManifest.xml:8` `<uses-permission android:name="android.permission.READ_SMS" />`

### 3. [BLOCKER] Accounts can be created, but no in-app account deletion was found

The app has a sign-up flow. Apps that let users create an account must offer a path inside the app to delete the account and its data, and a web page where users can request deletion without reinstalling the app.

**Fix:** Add a "Delete account" action in the account or settings screen that deletes the account and its data on the server, then publish the generated delete-account page and enter its URL in the Data safety form.

**Policy:** [Understanding Google Play's app account deletion requirements](https://support.google.com/googleplay/android-developer/answer/13327111)

**Evidence** (rule `account-deletion-missing`):

- `app/src/main/java/com/example/SignUpActivity.kt:5` `val title = "Create account"`

### 4. [ACTION] Precise location permission

The app requests ACCESS_FINE_LOCATION. Play treats device location as personal and sensitive data, and expects the minimum scope the feature needs. Found: ACCESS_FINE_LOCATION.

**Fix:** Keep it only if a feature needs precise location. Otherwise request ACCESS_COARSE_LOCATION alone. If location leaves the device, declare Precise location in Data safety and show an in-app disclosure before the runtime prompt.

**Policy:** [Permissions and APIs that Access Sensitive Information](https://support.google.com/googleplay/android-developer/answer/9888170)

**Evidence** (rule `location-precise`):

- `app/src/main/AndroidManifest.xml:7` `<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />`

### 5. [ACTION] Advertising ID is declared

The manifest contains the AD_ID permission, so the Advertising ID declaration in App content must say the app uses it, and Data safety must list Device or other IDs. Found: com.google.android.gms.permission.AD_ID.

**Fix:** If no ads or attribution SDK needs it, remove it with tools:node="remove". If you keep it, answer Yes in the Advertising ID declaration and pick the purposes.

**Policy:** [User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311)

**Evidence** (rule `advertising-id`):

- `app/src/main/AndroidManifest.xml:14` `<uses-permission android:name="com.google.android.gms.permission.AD_ID" />`

### 6. [ACTION] Foreground services need a declaration

Apps that target Android 14 or later must declare each foreground service type in App content, with a description and a video. Types found: location.

**Fix:** Fill the Foreground service permissions declaration. Use WorkManager or a user-initiated data transfer job when the work does not need to be visible to the user.

**Policy:** [Understanding foreground service and full-screen intent requirements](https://support.google.com/googleplay/android-developer/answer/13392821)

**Evidence** (rule `foreground-service`):

- `app/src/main/AndroidManifest.xml:13` `<uses-permission android:name="android.permission.FOREGROUND_SERVICE_LOCATION" />`
- `app/src/main/AndroidManifest.xml:19` `<service android:name=".TrackingService" android:foregroundServiceType="location" />`

### 7. [ACTION] Ads or attribution SDK found

Google Mobile Ads (AdMob) found. These SDKs usually read the Advertising ID and share data with the ad network.

**Fix:** In App content answer "Contains ads", complete the Advertising ID declaration, and mark the shared data types in Data safety. Check each SDK's own Data safety guidance in the Google Play SDK Index.

**Policy:** [User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311)

**Evidence** (rule `ads-declarations`):

- `app/build.gradle:11` `implementation 'com.google.android.gms:play-services-ads:23.0.0'`

### 8. [ACTION] Publish a web page for account deletion requests

The Data safety form asks for a URL where users can request account and data deletion without the app installed. No such URL was found in the code.

**Fix:** Publish delete-account.md (generated next to this report) on your website, name the app and developer as on the store listing, and paste the URL into Data safety > Data deletion.

**Policy:** [Understanding Google Play's app account deletion requirements](https://support.google.com/googleplay/android-developer/answer/13327111)

Rule: `account-deletion-web`

### 9. [ACTION] No privacy policy link found in the app

Apps on Google Play need a privacy policy URL in Play Console and a link to it inside the app. The policy must name the app or the developer shown on the store listing.

**Fix:** Publish privacy-policy.md (generated next to this report) on a public, non-PDF web page, link it from the app's settings or about screen, and enter the URL in App content > Privacy policy.

**Policy:** [User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311)

Rule: `privacy-policy-link`

### 10. [WARNING] Legacy Bluetooth permissions without maxSdkVersion

BLUETOOTH and BLUETOOTH_ADMIN only apply up to Android 11. Shipped without a limit, they keep the app looking like it needs location on every Android version.

**Fix:** Add android:maxSdkVersion="30" to BLUETOOTH, BLUETOOTH_ADMIN and to any location permission you hold only for Bluetooth scanning, and use BLUETOOTH_SCAN and BLUETOOTH_CONNECT for Android 12 and later.

**Policy:** [Permissions and APIs that Access Sensitive Information](https://support.google.com/googleplay/android-developer/answer/9888170)

**Evidence** (rule `bluetooth-legacy`):

- `app/src/main/AndroidManifest.xml:9` `<uses-permission android:name="android.permission.BLUETOOTH" />`

### 11. [WARNING] BLUETOOTH_SCAN without neverForLocation

Without android:usesPermissionFlags="neverForLocation", Android treats Bluetooth scan results as a location source, and you must hold and declare location.

**Fix:** If the app never derives location from scans (printers, scanners, scales), add android:usesPermissionFlags="neverForLocation" to BLUETOOTH_SCAN.

**Policy:** [Permissions and APIs that Access Sensitive Information](https://support.google.com/googleplay/android-developer/answer/9888170)

**Evidence** (rule `bluetooth-scan-location`):

- `app/src/main/AndroidManifest.xml:11` `<uses-permission android:name="android.permission.BLUETOOTH_SCAN" />`

### 12. [WARNING] Storage permissions without maxSdkVersion

READ_EXTERNAL_STORAGE and WRITE_EXTERNAL_STORAGE have no effect for apps that target Android 13 or later, but still appear on the install page.

**Fix:** Add android:maxSdkVersion="32" to READ_EXTERNAL_STORAGE and android:maxSdkVersion="28" to WRITE_EXTERNAL_STORAGE, or remove them.

**Policy:** [Permissions and APIs that Access Sensitive Information](https://support.google.com/googleplay/android-developer/answer/9888170)

**Evidence** (rule `storage-legacy`):

- `app/src/main/AndroidManifest.xml:12` `<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" />`

### 13. [WARNING] Unencrypted HTTP traffic

The app allows or uses plain HTTP. The Data safety form asks whether all user data is encrypted in transit, and plain HTTP makes the answer No.

**Fix:** Use HTTPS for every remote host, remove usesCleartextTraffic="true" and Capacitor server.cleartext, or limit cleartext to local development hosts with a network security config.

**Policy:** [Provide information for Google Play's Data safety section](https://support.google.com/googleplay/android-developer/answer/10787469)

**Evidence** (rule `cleartext-traffic`):

- `app/src/main/AndroidManifest.xml:18` `<application android:usesCleartextTraffic="true" android:label="Shop">`
- `app/src/main/java/com/example/SignUpActivity.kt:4` `val api = "http://api.example-shop.io/v1"`

### 14. [INFO] Google Play Billing found

Play Console only lets you create in-app products and subscriptions after you upload an app bundle that includes the com.android.vending.BILLING permission (the billing library adds it).

**Fix:** Upload the bundle to a testing track first, then create the products with the same IDs the code uses, and add license testers.

**Policy:** [Understanding Google Play's Payments policy](https://support.google.com/googleplay/android-developer/answer/10281818)

**Evidence** (rule `play-billing-setup`):

- `app/src/main/java/com/example/SignUpActivity.kt:6` `fun buy() { val client = BillingClient.newBuilder(this) }`

### 15. [INFO] Data safety draft: 10 data types

8 confirmed by SDKs or permissions, 2 to confirm from how the app uses them. Server-side processing cannot be seen by a scanner.

**Fix:** Walk through data-safety.md with whoever knows the backend, then copy the answers into Play Console > App content > Data safety.

**Policy:** [Provide information for Google Play's Data safety section](https://support.google.com/googleplay/android-developer/answer/10787469)

Rule: `data-safety-draft`

## Permissions

| Permission | Source | Declaration in Play Console | Where |
| --- | --- | --- | --- |
| ACCESS_FINE_LOCATION | manifest | - | `app/src/main/AndroidManifest.xml:7` |
| BLUETOOTH | manifest | - | `app/src/main/AndroidManifest.xml:9` |
| BLUETOOTH_ADMIN (maxSdkVersion=30) | manifest | - | `app/src/main/AndroidManifest.xml:10` |
| BLUETOOTH_SCAN | manifest | - | `app/src/main/AndroidManifest.xml:11` |
| com.google.android.gms.permission.AD_ID | manifest | Advertising ID declaration | `app/src/main/AndroidManifest.xml:14` |
| FOREGROUND_SERVICE_LOCATION | manifest | - | `app/src/main/AndroidManifest.xml:13` |
| INTERNET | manifest | - | `app/src/main/AndroidManifest.xml:6` |
| READ_EXTERNAL_STORAGE | manifest | - | `app/src/main/AndroidManifest.xml:12` |
| READ_SMS | manifest | Permissions declaration (SMS) | `app/src/main/AndroidManifest.xml:8` |

## SDKs and services

| SDK or service | Kind | Found via |
| --- | --- | --- |
| Google Mobile Ads (AdMob) | ads | gradle: com.google.android.gms:play-services-ads |
| Firebase Crashlytics | crash | gradle: com.google.firebase:firebase-crashlytics |
| Google Play Billing | billing | code |

## Generated files

- `data-safety.md`: draft answers for Play Console > App content > Data safety.
- `privacy-policy.md`: privacy policy draft built from the data types found.
- `delete-account.md`: web page for account and data deletion requests.
- `declarations.md`: draft text for the permission and feature declarations.
- `result.json`: everything above as JSON, for CI or other tools.

## Limits

This is a static scan of the repository. It cannot see what your server does with data, what a library does at runtime, or how reviewers will read your store listing. Treat every answer as a draft for a person who knows the app to confirm. It is not legal advice.
