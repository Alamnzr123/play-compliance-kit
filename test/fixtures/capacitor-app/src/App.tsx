import { getAuth, GoogleAuthProvider, signInWithPopup, deleteUser } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'
import { GoogleGenAI } from '@google/genai'

const PATREON = 'https://www.patreon.com/example'
const fhir = { codeSystem: 'http://loinc.org', display: 'Lab' }

export async function signIn() {
    return signInWithPopup(getAuth(), new GoogleAuthProvider())
}

export async function removeMe() {
    await deleteUser(getAuth().currentUser!)
}

export async function ask(prompt: string) {
    const ai = new GoogleGenAI({ apiKey: 'x' })
    return ai.models.generateContent({ model: 'gemini-2.5-flash', contents: prompt })
}

export function Footer() {
    return (
        <footer>
            <a href="/privacy-policy">Privacy Policy</a>
            <button>Report this response</button>
            <input type="email" />
        </footer>
    )
}
