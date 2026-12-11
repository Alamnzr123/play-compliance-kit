---
name: play-compliance
description: Check an Android, Capacitor, Cordova, Expo, React Native or Flutter app against Google Play policy before release, fix what can be fixed in code, and draft the Data safety form, privacy policy, account deletion page and permission declarations. Use when preparing a Play Store submission, after a Play Console rejection, or when filling App content forms.
---

# Google Play compliance check

Use the `play-compliance-kit` scanner, then do the parts a scanner cannot: read the server code, confirm each data type, and fix the app.

## 1. Scan

Run from the app's root folder:

```bash
npx play-compliance-kit . --json --fail-on never > /tmp/play-compliance.json
```

If the project has an `android/` folder that was built in release mode, the merged manifest is used automatically. For Capacitor or Expo projects without `android/`, permissions are inferred from plugins; say so when you report.

Read the JSON. The fields that matter: `findings` (sorted blocker, action, warning, info), `permissions`, `sdks`, `dataSafety.rows`, `project.targetSdk`.

## 2. Confirm the evidence

For every `blocker` and `action` finding, open the files in `evidence` and confirm the finding is real. Drop false positives and tell the user which rule id was wrong and why, so they can pass `--ignore-rule <id>` next time.

Then look at what the scanner cannot see:

- Server routes and database writes: which user fields are stored, for how long, and which third parties receive them.
- What each AI call sends (prompts, files, personal data) and whether output is shown to users.
- Whether camera, microphone or file data is processed only on the device (not collected) or uploaded (collected).

## 3. Fix in code, with the user's approval

Propose the smallest change for each blocker, and make it only after the user agrees:

- Missing account deletion: add a "Delete account" action in settings that deletes the server-side account and data, plus a confirmation step.
- Restricted permissions: remove them from the manifest, or use `tools:node="remove"` when a library adds them; suggest the alternative API named in the finding.
- External payment links in the Play build: hide them behind a build flag, or move the item to Google Play Billing.
- Generative AI: add a "Report" control next to generated output.
- Target SDK: raise `targetSdk` and list the behavior changes to test.

Run the scan again after the fixes and show the new summary.

## 4. Draft the Play Console answers

Write the generated files with the user's details:

```bash
npx play-compliance-kit . --developer "<name on the store listing>" --email <contact> --website <site> --lang <en|id>
```

Walk the user through `play-compliance/data-safety.md` row by row. For each row marked Check, ask the one question that settles it, or answer it from the code you read in step 2. Then give the final answers in the order Play Console asks them.

## Rules

- Never tell the user the app "is compliant" or "will be approved". Say which checks pass and what is left.
- Quote policy only from the links in the findings; do not invent requirements.
- The user submits forms in Play Console. Do not submit anything on their behalf.
- A privacy policy must be a public web page that names the app or the developer on the store listing; publishing it is the user's step.
