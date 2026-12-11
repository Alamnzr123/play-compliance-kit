import type { DataTypeRow, ScanResult } from '../types.js'
import { today } from './util.js'

export interface PolicyOptions {
    lang?: 'en' | 'id'
    appName?: string
    developer?: string
    email?: string
    website?: string
    /** Days within which deletion requests are completed. */
    deletionDays?: number
}

interface Filled {
    app: string
    developer: string
    email: string
    website: string
    days: number
}

function fill(result: ScanResult, options: PolicyOptions): Filled {
    return {
        app: options.appName ?? result.project.name ?? '[APP NAME]',
        developer: options.developer ?? '[DEVELOPER OR COMPANY NAME]',
        email: options.email ?? '[CONTACT EMAIL]',
        website: options.website ?? '[WEBSITE]',
        days: options.deletionDays ?? 30,
    }
}

const PURPOSE_ID: Record<string, string> = {
    'App functionality': 'fungsi aplikasi',
    Analytics: 'analitik',
    'Developer communications': 'komunikasi dari pengembang',
    'Advertising or marketing': 'iklan atau pemasaran',
    'Fraud prevention, security, and compliance': 'pencegahan penipuan, keamanan, dan kepatuhan',
    Personalization: 'personalisasi',
    'Account management': 'pengelolaan akun',
}

const TYPE_ID: Record<string, string> = {
    'Approximate location': 'Lokasi perkiraan',
    'Precise location': 'Lokasi akurat',
    Name: 'Nama',
    'Email address': 'Alamat email',
    'User IDs': 'ID pengguna',
    Address: 'Alamat',
    'Phone number': 'Nomor telepon',
    'Other info': 'Informasi pribadi lain',
    'User payment info': 'Informasi pembayaran',
    'Purchase history': 'Riwayat pembelian',
    'Other financial info': 'Informasi keuangan lain',
    'Health info': 'Informasi kesehatan',
    'Fitness info': 'Informasi kebugaran',
    Emails: 'Email',
    'SMS or MMS': 'SMS atau MMS',
    'Other in-app messages': 'Pesan dalam aplikasi',
    Photos: 'Foto',
    Videos: 'Video',
    'Voice or sound recordings': 'Rekaman suara',
    'Files and docs': 'File dan dokumen',
    'Calendar events': 'Acara kalender',
    Contacts: 'Kontak',
    'App interactions': 'Interaksi dengan aplikasi',
    'In-app search history': 'Riwayat pencarian dalam aplikasi',
    'Installed apps': 'Aplikasi terpasang',
    'Other user-generated content': 'Konten yang dibuat pengguna',
    'Other actions': 'Tindakan lain',
    'Web browsing history': 'Riwayat penjelajahan web',
    'Crash logs': 'Log error',
    Diagnostics: 'Diagnostik',
    'Other app performance data': 'Data performa aplikasi lain',
    'Device or other IDs': 'ID perangkat atau ID lain',
}

function dataList(rows: DataTypeRow[], lang: 'en' | 'id'): string {
    if (!rows.length) return lang === 'en' ? '- [List the data the app collects.]' : '- [Tuliskan data yang dikumpulkan aplikasi.]'
    return rows
        .map(row => {
            const purposes = lang === 'en' ? row.purposes.join(', ').toLowerCase() : row.purposes.map(purpose => PURPOSE_ID[purpose] ?? purpose).join(', ')
            const type = lang === 'en' ? row.type : TYPE_ID[row.type] ?? row.type
            const check = row.collected === 'review' ? (lang === 'en' ? ' [CONFIRM]' : ' [PASTIKAN]') : ''
            return lang === 'en' ? `- **${type}**, used for ${purposes}.${check}` : `- **${type}**, untuk ${purposes}.${check}`
        })
        .join('\n')
}

function thirdParties(result: ScanResult, lang: 'en' | 'id'): string {
    const sdks = result.sdks.filter(sdk => sdk.kind !== 'google-api')
    if (!sdks.length) return lang === 'en' ? '- [None. Remove this section if the app uses no third-party services.]' : '- [Tidak ada. Hapus bagian ini jika aplikasi tidak memakai layanan pihak ketiga.]'
    return sdks.map(sdk => `- ${sdk.name}`).join('\n')
}

export function renderPrivacyPolicy(result: ScanResult, options: PolicyOptions = {}): string {
    const lang = options.lang ?? 'en'
    const f = fill(result, options)
    const rows = result.dataSafety.rows
    const accounts = result.dataSafety.accountCreation !== 'none'
    const shares = rows.some(row => row.shared !== 'no')
    const google = result.sdks.some(sdk => sdk.kind === 'google-api')

    if (lang === 'id') {
        return [
            `# Kebijakan Privasi ${f.app}`,
            '',
            `Berlaku sejak: ${today()}`,
            '',
            `Kebijakan ini menjelaskan data apa yang dikumpulkan aplikasi ${f.app}, untuk apa data itu dipakai, dan bagaimana Anda dapat menghapusnya. Aplikasi ini dikelola oleh ${f.developer}.`,
            '',
            '## Data yang kami kumpulkan',
            '',
            dataList(rows, 'id'),
            '',
            'Data yang hanya diproses di perangkat Anda dan tidak dikirim ke server tidak kami kumpulkan.',
            '',
            '## Layanan pihak ketiga',
            '',
            'Aplikasi memakai layanan berikut untuk menjalankan fiturnya. Layanan ini memproses data atas nama kami dan tunduk pada kebijakan privasi masing-masing.',
            '',
            thirdParties(result, 'id'),
            '',
            shares
                ? 'Sebagian data dibagikan kepada mitra iklan atau analitik seperti tercantum di atas. [PASTIKAN dan sebutkan mitranya.]'
                : 'Kami tidak menjual data Anda dan tidak membagikannya kepada pihak lain di luar penyedia layanan di atas, kecuali diwajibkan oleh hukum.',
            '',
            ...(google
                ? ['## Data dari layanan Google', '', `Penggunaan dan pemindahan informasi yang diterima dari Google API oleh ${f.app} mematuhi Google API Services User Data Policy, termasuk ketentuan Limited Use.`, '']
                : []),
            '## Keamanan',
            '',
            'Data dikirim melalui koneksi terenkripsi (HTTPS). Akses ke data dibatasi hanya untuk keperluan menjalankan layanan.',
            '',
            '## Penyimpanan dan penghapusan data',
            '',
            accounts
                ? `Anda dapat menghapus akun dan datanya langsung dari aplikasi, atau melalui halaman ${f.website}/delete-account. Permintaan diproses paling lambat ${f.days} hari. Data yang wajib kami simpan menurut hukum (misalnya catatan transaksi untuk keperluan pajak) disimpan selama masa yang diwajibkan, lalu dihapus.`
                : `Anda dapat meminta penghapusan data dengan menghubungi ${f.email}. Permintaan diproses paling lambat ${f.days} hari.`,
            '',
            '## Anak-anak',
            '',
            `${f.app} tidak ditujukan untuk anak di bawah 13 tahun, dan kami tidak dengan sengaja mengumpulkan data mereka. [Sesuaikan jika aplikasi ditujukan untuk anak.]`,
            '',
            '## Hak Anda',
            '',
            'Anda dapat meminta akses, perbaikan, atau penghapusan data pribadi Anda sesuai Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi dan hukum lain yang berlaku.',
            '',
            '## Perubahan kebijakan',
            '',
            'Jika kebijakan ini berubah, kami memperbarui tanggal di atas dan memberi tahu Anda di aplikasi bila perubahannya penting.',
            '',
            '## Kontak',
            '',
            `${f.developer}, ${f.email}, ${f.website}`,
            '',
        ].join('\n')
    }

    return [
        `# ${f.app} Privacy Policy`,
        '',
        `Effective date: ${today()}`,
        '',
        `This policy explains what data the ${f.app} app collects, why, and how you can delete it. The app is operated by ${f.developer}.`,
        '',
        '## Data we collect',
        '',
        dataList(rows, 'en'),
        '',
        'Data that is processed only on your device and never sent to a server is not collected by us.',
        '',
        '## Third-party services',
        '',
        'The app uses the following services to run its features. They process data on our behalf and under their own privacy policies.',
        '',
        thirdParties(result, 'en'),
        '',
        shares
            ? 'Some data is shared with the advertising or analytics partners listed above. [CONFIRM and name the partners.]'
            : 'We do not sell your data, and we do not share it with anyone other than the service providers above, except when the law requires it.',
        '',
        ...(google
            ? ['## Data from Google services', '', `${f.app}'s use and transfer of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements.`, '']
            : []),
        '## Security',
        '',
        'Data is sent over encrypted connections (HTTPS). Access to data is limited to what is needed to run the service.',
        '',
        '## Retention and deletion',
        '',
        accounts
            ? `You can delete your account and its data from inside the app, or at ${f.website}/delete-account. Requests are completed within ${f.days} days. Data we must keep by law (for example transaction records for tax purposes) is kept for the required period and then deleted.`
            : `You can request deletion of your data by writing to ${f.email}. Requests are completed within ${f.days} days.`,
        '',
        '## Children',
        '',
        `${f.app} is not directed to children under 13, and we do not knowingly collect their data. [Adjust if the app is for children.]`,
        '',
        '## Your rights',
        '',
        'You can ask to access, correct or delete your personal data under the data protection laws that apply to you.',
        '',
        '## Changes',
        '',
        'If this policy changes, we update the date above and tell you in the app when the change matters.',
        '',
        '## Contact',
        '',
        `${f.developer}, ${f.email}, ${f.website}`,
        '',
    ].join('\n')
}

export function renderDeleteAccount(result: ScanResult, options: PolicyOptions = {}): string {
    const lang = options.lang ?? 'en'
    const f = fill(result, options)
    const types = result.dataSafety.rows.map(row => (lang === 'en' ? row.type : TYPE_ID[row.type] ?? row.type))
    const listed = types.length ? types.join(', ') : lang === 'en' ? '[list the data]' : '[sebutkan datanya]'

    if (lang === 'id') {
        return [
            `# Hapus akun ${f.app}`,
            '',
            `Halaman ini untuk pengguna aplikasi ${f.app} dari ${f.developer} yang ingin menghapus akun dan datanya.`,
            '',
            '## Dari dalam aplikasi',
            '',
            '1. Buka aplikasi dan masuk ke akun Anda.',
            '2. Buka [Pengaturan > Akun]. [Sesuaikan dengan nama menu di aplikasi.]',
            '3. Pilih **Hapus akun**, lalu konfirmasi.',
            '',
            '## Tanpa aplikasi',
            '',
            `Kirim email ke ${f.email} dari alamat email yang terdaftar, dengan subjek "Hapus akun ${f.app}". Kami dapat meminta konfirmasi untuk memastikan permintaan datang dari pemilik akun.`,
            '',
            '## Data yang dihapus',
            '',
            `Akun Anda beserta data terkait: ${listed}.`,
            '',
            '## Data yang disimpan sementara',
            '',
            '[Contoh: catatan transaksi disimpan 10 tahun sesuai kewajiban perpajakan, lalu dihapus. Hapus bagian ini jika tidak ada.]',
            '',
            '## Waktu proses',
            '',
            `Penghapusan selesai paling lambat ${f.days} hari setelah permintaan dikonfirmasi.`,
            '',
        ].join('\n')
    }

    return [
        `# Delete your ${f.app} account`,
        '',
        `This page is for users of the ${f.app} app by ${f.developer} who want to delete their account and its data.`,
        '',
        '## In the app',
        '',
        '1. Open the app and sign in.',
        '2. Go to [Settings > Account]. [Match the menu names in your app.]',
        '3. Tap **Delete account** and confirm.',
        '',
        '## Without the app',
        '',
        `Email ${f.email} from the address registered to your account, with the subject "Delete my ${f.app} account". We may ask you to confirm that the request comes from the account owner.`,
        '',
        '## What is deleted',
        '',
        `Your account and the data linked to it: ${listed}.`,
        '',
        '## What is kept, and for how long',
        '',
        '[Example: transaction records are kept for 10 years to meet tax law, then deleted. Remove this section if nothing is kept.]',
        '',
        '## How long it takes',
        '',
        `Deletion is completed within ${f.days} days after the request is confirmed.`,
        '',
    ].join('\n')
}
