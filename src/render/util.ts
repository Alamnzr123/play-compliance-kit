import type { Evidence, Severity } from '../types.js'

export function cell(text: string): string {
    return text.replace(/\|/g, '\\|').replace(/\n/g, ' ')
}

export function where(evidence: Evidence): string {
    return evidence.line ? `${evidence.file}:${evidence.line}` : evidence.file
}

export function evidenceList(list: Evidence[], indent = ''): string {
    return list
        .map(item => {
            const snippet = item.snippet ? ` ${inlineCode(item.snippet)}` : ''
            return `${indent}- \`${where(item)}\`${snippet}`
        })
        .join('\n')
}

/** Wraps text in backticks that cannot collide with backticks inside it. */
export function inlineCode(text: string): string {
    const longest = Math.max(0, ...[...text.matchAll(/`+/g)].map(match => match[0].length))
    const fence = '`'.repeat(longest + 1)
    const pad = text.startsWith('`') || text.endsWith('`') ? ' ' : ''
    return `${fence}${pad}${text}${pad}${fence}`
}

export const SEVERITY_LABEL: Record<Severity, string> = {
    blocker: 'BLOCKER',
    action: 'ACTION',
    warning: 'WARNING',
    info: 'INFO',
}

export function today(): string {
    return new Date().toISOString().slice(0, 10)
}
