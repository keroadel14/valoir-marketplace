/**
 * Public demo accounts whose password is published in the README. The API refuses every change
 * they try to make (problem code `demo_read_only`); the UI uses this list only to say so up front.
 * Keep it in step with the API's `Demo:ReadOnlyEmails` setting.
 */
const DEFAULT_READ_ONLY = 'admin@demo.valoir'

export const DEMO_READ_ONLY_CODE = 'demo_read_only'

export const DEMO_READ_ONLY_EMAILS: string[] = (import.meta.env.VITE_DEMO_READONLY_EMAILS || DEFAULT_READ_ONLY)
  .split(',')
  .map((e: string) => e.trim().toLowerCase())
  .filter(Boolean)

export function isDemoReadOnly(email: string | null | undefined): boolean {
  if (!email) return false
  return DEMO_READ_ONLY_EMAILS.includes(email.trim().toLowerCase())
}

export function demoReadOnlyMessage(lang: string): string {
  return lang === 'ar'
    ? 'ده حساب عرض تجريبي، فالتعديل مقفول. تقدر تتفرج على كل حاجة، بس مفيش حاجة هتتحفظ.'
    : 'This is a view-only demo account, so changes are turned off. You can browse everything, but nothing will be saved.'
}