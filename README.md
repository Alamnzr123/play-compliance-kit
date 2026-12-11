# play-compliance-kit

Find the Google Play policy problems in your Android app before the reviewer does.

[![npm](https://img.shields.io/npm/v/play-compliance-kit)](https://www.npmjs.com/package/play-compliance-kit)
[![CI](https://github.com/Alamnzr123/play-compliance-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/Alamnzr123/play-compliance-kit/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/play-compliance-kit)](LICENSE)

One command scans a native Android, Capacitor, Cordova, Expo, React Native or Flutter project and writes:

- a **compliance report** with every finding linked to the Google Play policy page and to the line of code that caused it,
- a **Data safety draft** you can copy into Play Console,
- a **privacy policy** and an **account deletion page** built from the data your app actually handles (English or Bahasa Indonesia),
- draft text for the **permission and feature declarations** Play Console asks for.

No account, no upload, no dependencies. Your code never leaves your machine.

```bash
npx play-compliance-kit .
```

```text
play-compliance 0.1.0  com.example.shop  android-native

  BLOCKER  Target SDK 34 is below the required API level 36  app/build.gradle:7
  BLOCKER  SMS permissions are restricted  app/src/main/AndroidManifest.xml:8
  BLOCKER  Accounts can be created, but no in-app account deletion was found  app/src/main/java/com/example/SignUpActivity.kt:5
  ACTION   Precise location permission  app/src/main/AndroidManifest.xml:7
  ACTION   Advertising ID is declared  app/src/main/AndroidManifest.xml:14
  ACTION   Foreground services need a declaration  app/src/main/AndroidManifest.xml:13
  ACTION   Ads or attribution SDK found  app/build.gradle:11
  ACTION   Publish a web page for account deletion requests
  ACTION   No privacy policy link found in the app
  WARNING  Legacy Bluetooth permissions without maxSdkVersion  app/src/main/AndroidManifest.xml:9
  WARNING  BLUETOOTH_SCAN without neverForLocation  app/src/main/AndroidManifest.xml:11
  WARNING  Storage permissions without maxSdkVersion  app/src/main/AndroidManifest.xml:12
  WARNING  Unencrypted HTTP traffic  app/src/main/AndroidManifest.xml:18
  INFO     Google Play Billing found  app/src/main/java/com/example/SignUpActivity.kt:6
  INFO     Data safety draft: 10 data types

  3 blocker, 6 action, 4 warning, 2 info. 10 Data safety data types drafted.
```

See the full output for that example in [docs/example](docs/example): [report](docs/example/report.md), [Data safety draft](docs/example/data-safety.md), [privacy policy](docs/example/privacy-policy.md), [deletion page](docs/example/delete-account.md), [declarations](docs/example/declarations.md).

## Why

Play Console rejections arrive days after you submit, and the email rarely says which line of code is the problem. I prepared five apps for Google Play in one month and kept running into the same problems: a missing account deletion path, a location permission that a Bluetooth printer pulled in, a Data safety form that did not match the SDKs, donation links in a game, a medical app submitted from a personal account. This tool checks for those before you press **Send for review**.

## What it checks

| Area | Examples of what it finds |
| --- | --- |
| Target API level | `targetSdk` below the level Play requires for new apps and updates (API 36 since 2026-08-31) |
| Restricted permissions | SMS and Call Log, All files access, `QUERY_ALL_PACKAGES`, `REQUEST_INSTALL_PACKAGES`, background location, broad photo and video access, exact alarms, full-screen intents, accessibility services |
| Permission hygiene | Legacy Bluetooth and storage permissions without `maxSdkVersion`, `BLUETOOTH_SCAN` without `neverForLocation`, foreground service types that need a declaration, the `AD_ID` permission |
| Accounts | Sign-up or sign-in (including Firebase and Google sign-in) without an in-app account deletion path, and the web deletion URL the Data safety form asks for |
| Privacy policy | No privacy policy link inside the app |
| Payments | Links to Patreon, Ko-fi, itch.io, Gumroad and similar pages; subscriptions sold through Stripe, Midtrans, Xendit and other gateways instead of Google Play Billing |
| Health and finance | Medical features that need the Health apps declaration and an organization account; lending features |
| Generative AI | Gemini, OpenAI or Anthropic output with no in-app way to report offensive content |
| Transport | `usesCleartextTraffic`, Capacitor `cleartext`, plain `http://` endpoints |
| Data safety | Data types inferred from 25+ SDK families (Firebase, AdMob, Meta, AppsFlyer, Sentry, Mixpanel, RevenueCat, Stripe, Midtrans, Xendit, Supabase, Gemini, OpenAI and more), permissions, Google APIs, form fields and web APIs |

Every finding has a stable rule id, a fix, a link to the Google Play policy page, and file and line evidence.

## Supported projects

| Project | What is read |
| --- | --- |
| Native Android | `AndroidManifest.xml` (release only, comments and `tools:node="remove"` respected), `build.gradle`, `build.gradle.kts`, version catalogs, Kotlin and Java sources |
| Capacitor, Cordova | `package.json`, `capacitor.config.*`, web sources; permissions inferred from plugins when `android/` is not in the repository |
| Expo, React Native | `app.json` permissions, `package.json`, sources |
| Flutter | `pubspec.yaml`, `android/`, Dart sources |

If you have run a release build, the merged manifest in `android/app/build/intermediates/**/release/**` is used instead, so permissions added by libraries are included.

## Usage

```bash
npx play-compliance-kit [dir] [options]
```

| Option | Meaning |
| --- | --- |
| `-o, --out <dir>` | Output folder (default `<dir>/play-compliance`) |
| `--json` | Print the full result as JSON and write no files |
| `--no-files` | Print the summary only |
| `--lang <en\|id>` | Language of the privacy policy and deletion page |
| `--app-name`, `--developer`, `--email`, `--website` | Fill the generated pages |
| `--deletion-days <n>` | Days to complete a deletion request (default 30) |
| `--fail-on <level>` | Exit 1 when a finding is at or above `blocker` (default), `action`, `warning`, or never |
| `--ignore-rule <id>` | Skip a rule, can be repeated |
| `--ignore <name>` | Skip a folder or file name, can be repeated |

Add `play-compliance/` to `.gitignore` if you do not want the output in your repository.

### In CI

```yaml
- run: npx play-compliance-kit . --no-files --fail-on blocker
```

### As a library

```ts
import { scan, renderDataSafety } from 'play-compliance-kit'

const result = await scan('./my-app')
const blockers = result.findings.filter(finding => finding.severity === 'blocker')
console.log(renderDataSafety(result))
```

### With Claude Code and other coding agents

The package ships an agent skill in [`skills/play-compliance`](skills/play-compliance/SKILL.md). Copy that folder to `~/.claude/skills/` (or your project's `.claude/skills/`). Then ask your agent to "check this app for Google Play" and it runs the scan, reads the evidence, fixes what can be fixed in code, and fills the Data safety answers with you.

## Severity levels

| Level | Meaning |
| --- | --- |
| `blocker` | The release will most likely be rejected or refused at upload |
| `action` | Play Console will ask for a form, a declaration or a URL |
| `warning` | A reviewer may flag it, or it weakens your Data safety answers |
| `info` | Context and what the scan found |

## Limits

This is a static scan. It cannot see what your server does with data, what a library does at runtime, or how a reviewer will read your store listing. Rows marked **Check** in the Data safety draft need someone who knows the app to confirm them. Google changes its policies often; every finding links to the page it is based on, and the policy links were last checked on 2026-12-11. This tool does not give legal advice.

## Contributing

Most improvements are one entry in a table:

- a new SDK: [`src/knowledge/sdks.ts`](src/knowledge/sdks.ts)
- a plugin that adds permissions: [`src/knowledge/plugins.ts`](src/knowledge/plugins.ts)
- a permission rule: [`src/knowledge/permissions.ts`](src/knowledge/permissions.ts)

Add a fixture under `test/fixtures`, a test in `test/scan.test.mjs`, and run `npm test`. Please link the Google Play or SDK documentation the rule is based on.

## Bahasa Indonesia

play-compliance-kit memeriksa aplikasi Android (native, Capacitor, Expo, React Native, Flutter) sebelum dikirim ke Google Play. Satu perintah menghasilkan laporan kepatuhan dengan lokasi baris kode, draf jawaban Data safety, kebijakan privasi, halaman penghapusan akun, dan draf teks deklarasi izin.

```bash
npx play-compliance-kit . --lang id --developer "PT Nama Usaha" --email privasi@domain.id --website https://domain.id
```

Opsi `--lang id` membuat kebijakan privasi dan halaman hapus akun dalam Bahasa Indonesia, termasuk rujukan UU Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi. Hasilnya tetap draf: pastikan setiap baris bertanda **Check** sesuai dengan cara aplikasi dan server Anda memproses data.

## Author

Built by [Rahmad Alamsyah Nazaruddin](https://github.com/Alamnzr123) at [DIGASS (Digital Assignment Solution)](https://digass.my.id), a software house in Medan, Indonesia.

## License

[MIT](LICENSE)
