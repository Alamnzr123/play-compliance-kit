# Changelog

## 0.1.0 (2026-12-11)

First release.

- Scans native Android, Capacitor, Cordova, Expo, React Native and Flutter projects.
- Reads release manifests, the merged release manifest when present, Gradle files, version catalogs, `package.json`, `pubspec.yaml`, `app.json` and `capacitor.config.*`.
- Infers permissions from plugins when the Android project is not in the repository.
- 30+ rules: target API level, restricted permissions, permission hygiene, account deletion, privacy policy link, payments, health and finance features, generative AI reporting, cleartext traffic.
- Detects 25+ SDK families and maps them to Data safety data types.
- Writes a report, a Data safety draft, a privacy policy and an account deletion page (English and Bahasa Indonesia), and declaration drafts.
- `--json` output and `--fail-on` exit codes for CI.
- Agent skill for Claude Code in `skills/play-compliance`.
