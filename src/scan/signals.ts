import type { Evidence, SignalHit, Signals } from '../types.js'
import { lineOf, snippetAt, type SourceFile } from './files.js'

type SignalKey = Exclude<keyof Signals, 'privacyPolicyUrls' | 'deletionUrls'>

interface SignalRule {
    key: SignalKey
    patterns: RegExp[]
    /** Number of matches needed before the signal counts. Keeps loose words from raising flags. */
    min?: number
    /** Matches must come from at least this many files. */
    minFiles?: number
    /** A match is dropped when its line matches this. */
    exclude?: RegExp
}

const RULES: SignalRule[] = [
    {
        key: 'accountCreation',
        patterns: [
            /\bcreateUserWithEmailAndPassword\s*\(/g,
            /\.auth\.signUp\s*\(/g,
            /['"`]\/(?:api\/)?(?:v\d\/)?(?:auth\/)?(?:register|signup|sign-up)['"`/?]/gi,
            /['"`>]\s*(?:Create (?:an |your )?account|Sign up|Register now|Buat akun|Daftar akun|Daftar sekarang)\s*['"`<]/gi,
        ],
    },
    {
        key: 'socialSignIn',
        patterns: [/\bsignInWith(?:Popup|Redirect|Credential)\s*\(/g, /\bGoogleSignin\.signIn\s*\(/g, /\bGoogleAuth\.signIn\s*\(/g, /\bsignInWithOAuth\s*\(/g],
    },
    {
        key: 'accountDeletion',
        patterns: [
            /\bdeleteUser\s*\(/g,
            /\bdelete_?account\b/gi,
            /\bdeleteAccount\b/g,
            /['"`>]\s*(?:Delete (?:my |your )?account|Hapus akun(?: saya)?)\s*['"`<]/gi,
            /['"`]\/(?:api\/)?(?:v\d\/)?(?:account|accounts\/me|users\/me|me)['"`][^;]{0,80}method\s*:\s*['"`]DELETE/gi,
        ],
    },
    {
        key: 'externalDigitalPaymentLinks',
        patterns: [/https?:\/\/(?:www\.)?(?:patreon\.com|ko-fi\.com|buymeacoffee\.com|[a-z0-9-]+\.itch\.io|itch\.io|gumroad\.com|paypal\.me|saweria\.co|trakteer\.id|sociabuzz\.com|[a-z0-9-]+\.lemonsqueezy\.com|buy\.stripe\.com|checkout\.stripe\.com)[^\s'"`)<]*/gi],
    },
    {
        key: 'paymentGateways',
        patterns: [/\b(?:midtrans|xendit|snap\.pay\s*\(|stripe\.redirectToCheckout|paypal\.Buttons|duitku|ipaymu|tripay|doku)\b/gi],
    },
    {
        key: 'subscriptionWording',
        patterns: [/\b(?:subscribe now|subscription plans?|monthly subscription|annual subscription|upgrade to (?:pro|premium)|premium plan|pro plan|berlangganan|paket langganan|langganan (?:bulanan|tahunan|premium)|paket premium)\b/gi],
        min: 2,
    },
    {
        key: 'playBilling',
        patterns: [/\bBillingClient\b/g, /com\.android\.vending\.BILLING/g, /\bqueryProductDetailsAsync\b/g, /\blaunchBillingFlow\b/g],
    },
    {
        key: 'health',
        patterns: [/\b(?:patients?|pasien|rekam medis|medical records?|diagnos[ie]s|ICD-?10|prescriptions?|resep obat|BPJS Kesehatan|rawat (?:jalan|inap)|electronic health record|EHR|EMR|telemedicine|telemedisin)\b/gi],
        min: 5,
        minFiles: 2,
    },
    {
        key: 'lending',
        patterns: [/\b(?:pinjaman online|personal loan|loan application|pengajuan pinjaman|paylater|bunga pinjaman|APR)\b/gi],
        min: 3,
        minFiles: 2,
    },
    {
        key: 'aiGeneration',
        patterns: [/\bgenerateContent(?:Stream)?\s*\(/g, /\bchat\.completions\.create\s*\(/g, /\bmessages\.create\s*\(/g, /\bresponses\.create\s*\(/g, /\bgenerateText\s*\(/g, /\bstreamText\s*\(/g, /\bgenerateImages?\s*\(/g],
    },
    {
        key: 'aiReporting',
        patterns: [/['"`>]\s*(?:Report (?:this )?(?:content|response|message|answer)|Flag (?:this )?(?:content|response)|Laporkan(?: konten| jawaban| respons)?)\s*['"`<]/gi, /\breport(?:Ai|AI)?(?:Content|Response|Message)\s*\(/g],
    },
    {
        key: 'cleartext',
        patterns: [/['"`]http:\/\/(?!localhost|127\.0\.0\.1|0\.0\.0\.0|10\.\d|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|schemas\.|www\.w3\.org|xmlns|ns\.adobe\.com|purl\.org|(?:[a-z0-9-]+\.)*hl7\.org|loinc\.org|snomed\.info|unitsofmeasure\.org|(?:www\.)?schema\.org|json-schema\.org|example\.(?:com|org|net)|www\.apache\.org|opensource\.org)[a-z0-9.-]+\.[a-z]{2,}[^'"`]*['"`]/gi],
        // Identifiers that look like URLs (FHIR code systems, XML namespaces, JSON-LD) are never fetched.
        exclude: /^\s*(?:\/\/|\*|#)|codeSystem|\bsystem\s*:|xmlns|\$schema|namespace|@context/i,
    },
    { key: 'webGeolocation', patterns: [/\bnavigator\.geolocation\.(?:getCurrentPosition|watchPosition)\b/g, /\bGeolocation\.(?:getCurrentPosition|watchPosition)\s*\(/g] },
    { key: 'webCamera', patterns: [/\bgetUserMedia\s*\(\s*\{[^}]*video/g, /\bBrowserMultiFormatReader\b/g, /\bCamera\.getPhoto\s*\(/g, /\bBarcodeScanner\.(?:scan|startScan)\s*\(/g] },
    { key: 'webMicrophone', patterns: [/\bgetUserMedia\s*\(\s*\{[^}]*audio\s*:\s*true/g, /\bSpeechRecognition\b/g] },
    { key: 'webBluetooth', patterns: [/\bnavigator\.bluetooth\b/g, /\bBleClient\.\w+\s*\(/g] },
    { key: 'emailField', patterns: [/type\s*=\s*["']email["']/gi, /\bkeyboardType\s*=\s*\{?\s*["']email-address["']/g, /TextInputType\.emailAddress/g] },
    { key: 'phoneField', patterns: [/type\s*=\s*["']tel["']/gi, /\bkeyboardType\s*=\s*\{?\s*["']phone-pad["']/g, /TextInputType\.phone/g, /placeholder\s*=\s*["'][^"']*(?:nomor (?:hp|telepon|whatsapp)|phone number|whatsapp)[^"']*["']/gi] },
    { key: 'nameField', patterns: [/placeholder\s*=\s*["'][^"']*(?:full name|your name|nama lengkap|nama anda)[^"']*["']/gi, /autoComplete\s*=\s*["']name["']/gi] },
    { key: 'addressField', patterns: [/placeholder\s*=\s*["'][^"']*(?:street address|alamat lengkap|alamat pengiriman|shipping address)[^"']*["']/gi, /autoComplete\s*=\s*["']street-address["']/gi] },
    { key: 'fileUpload', patterns: [/type\s*=\s*["']file["']/gi, /\bFilePicker\.\w+\s*\(/g, /\bDocumentPicker\.\w+\s*\(/g] },
    { key: 'chat', patterns: [/\b(?:sendMessage|postMessageToThread|chatMessages|chat_messages)\b/g], min: 3 },
]

const TEST_FILE = /(?:^|\/)(?:__tests__|__mocks__|test|tests|spec|e2e|fixtures|docs?)\/|\.(?:test|spec|stories)\.[a-z]+$/i

const MAX_EVIDENCE = 6

export function collectSignals(files: SourceFile[]): Signals {
    const signals: Signals = { privacyPolicyUrls: [], deletionUrls: [] }
    const sources = files.filter(file => !TEST_FILE.test(file.rel))

    for (const rule of RULES) {
        const evidence: Evidence[] = []
        const filesHit = new Set<string>()
        let count = 0
        for (const file of sources) {
            for (const pattern of rule.patterns) {
                pattern.lastIndex = 0
                for (const match of file.text.matchAll(pattern)) {
                    if (rule.exclude && rule.exclude.test(snippetAt(file.text, match.index ?? 0))) continue
                    count++
                    filesHit.add(file.rel)
                    if (evidence.length < MAX_EVIDENCE && !evidence.some(item => item.file === file.rel && item.line === lineOf(file.text, match.index ?? 0))) {
                        evidence.push({ file: file.rel, line: lineOf(file.text, match.index ?? 0), snippet: snippetAt(file.text, match.index ?? 0) })
                    }
                }
            }
        }
        if (count === 0) continue
        if (rule.min && count < rule.min) continue
        if (rule.minFiles && filesHit.size < rule.minFiles) continue
        const hit: SignalHit = { evidence, count }
        signals[rule.key] = hit
    }

    const privacy = new Set<string>()
    const deletion = new Set<string>()
    for (const file of sources) {
        for (const match of file.text.matchAll(/https?:\/\/[^\s'"`<>()\\]*privacy[^\s'"`<>()\\]*/gi)) privacy.add(clean(match[0]))
        for (const match of file.text.matchAll(/https?:\/\/[^\s'"`<>()\\]*(?:delete|deletion|hapus)[^\s'"`<>()\\]*/gi)) {
            if (!/googleapis|firebase|github\.com/.test(match[0])) deletion.add(clean(match[0]))
        }
    }
    signals.privacyPolicyUrls = [...privacy].slice(0, 10)
    signals.deletionUrls = [...deletion].slice(0, 10)
    return signals
}

function clean(url: string): string {
    return url.replace(/[.,;:]+$/, '').replace(/\$\{[^}]*$/, '')
}

/** Matches an in-app link or route to a privacy policy, even without a full URL. */
export function hasPrivacyLink(files: SourceFile[]): Evidence | undefined {
    const pattern = /['"`>]\s*(?:Privacy Policy|Kebijakan Privasi)\s*['"`<]|['"`]\/(?:[\w-]+\/)?privacy(?:-policy)?['"`]/i
    for (const file of files) {
        if (TEST_FILE.test(file.rel)) continue
        const index = file.text.search(pattern)
        if (index >= 0) return { file: file.rel, line: lineOf(file.text, index), snippet: snippetAt(file.text, index) }
    }
    return undefined
}
