import { parsePhoneNumberFromString } from 'libphonenumber-js/min'

export type ValidationResult = { ok: true; value: string } | { ok: false; message: string }

const NOT_A_NAME = new Set([
  'hey', 'hi', 'hii', 'hello', 'helo', 'hola', 'yo', 'sup', 'hai', 'heyy', 'heyyy', 'ok', 'okay', 'lol', 'test',
  'testing', 'tester', 'name', 'myname', 'none', 'nil', 'null', 'na', 'n/a', 'no', 'yes', 'nothing', 'user',
  'admin', 'anonymous', 'anon', 'guest', 'me', 'you', 'abc', 'xyz', 'asdf', 'qwerty', 'trader', 'crypto',
  'good', 'morning', 'afternoon', 'evening', 'thanks', 'thank', 'please', 'idk', 'whatever', 'sir', 'madam',
  'mr', 'mrs', 'ms', 'dr', 'boss', 'bro', 'dude', 'buy', 'sell', 'usdt', 'btc', 'bitcoin', 'whatsapp',
  'there', 'guys', 'team', 'man', 'dear', 'friend', 'here', 'all', 'everyone', 'what', 'how', 'is', 'my', 'the',
])

const SHORT_SURNAMES = new Set(['ng'])

const KEYBOARD_RUNS = ['qwe', 'wer', 'ert', 'asd', 'sdf', 'dfg', 'fgh', 'ghj', 'hjk', 'jkl', 'zxc', 'xcv', 'cvb', 'vbn', 'bnm']

function stripAccents(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '')
}

function looksLikeRealWord(word: string) {
  const latin = stripAccents(word).toLowerCase().replace(/['\u2019.-]/g, '')
  if (!/^[a-z]+$/.test(latin)) return true
  if (SHORT_SURNAMES.has(latin)) return true
  if (latin.length < 2) return false
  if (/(.)\1\1/.test(latin)) return false
  if (/[bcdfghjklmnpqrstvwxz]{5,}/.test(latin)) return false
  if (KEYBOARD_RUNS.some((run) => latin.includes(run)) && latin.length <= 6) return false
  const hasVowel = /[aeiou]/.test(latin) || /y(?!$)/.test(latin)
  return hasVowel
}

export function validateName(raw: string): ValidationResult {
  const name = raw.trim().replace(/\s+/g, ' ')
  if (name.length < 2) return { ok: false, message: 'What should we call you?' }
  if (name.length > 80) return { ok: false, message: 'That name is a bit long. Try just your first and last name.' }
  if (!/^[\p{L}\p{M}][\p{L}\p{M}'\u2019.\- ]*$/u.test(name)) {
    return { ok: false, message: 'Letters only please. Numbers and symbols can\u2019t be in a name.' }
  }
  const words = name.split(' ')
  const lowered = words.map((word) => stripAccents(word).toLowerCase().replace(/[.']/g, ''))
  if (lowered.every((word) => NOT_A_NAME.has(word))) {
    return { ok: false, message: 'Please enter your real name so our desk knows who to expect.' }
  }
  if (!words.every(looksLikeRealWord)) {
    return { ok: false, message: 'That doesn\u2019t look like a name. Please enter your real name.' }
  }
  return { ok: true, value: name }
}

const EMAIL_RE =
  /^[a-z0-9](?:[a-z0-9._%+-]{0,62}[a-z0-9])?@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/

const BLOCKED_EMAIL_DOMAINS = new Set([
  'example.com', 'example.org', 'example.net', 'test.com', 'test.test', 'email.com', 'domain.com', 'mail.test',
  'mailinator.com', 'guerrillamail.com', '10minutemail.com', 'tempmail.com', 'temp-mail.org', 'yopmail.com',
  'trashmail.com', 'sharklasers.com', 'throwawaymail.com', 'fakeinbox.com', 'getnada.com', 'dispostable.com',
])

const DOMAIN_TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.con': 'gmail.com', 'gmail.cm': 'gmail.com',
  'gmaill.com': 'gmail.com', 'yahooo.com': 'yahoo.com', 'yaho.com': 'yahoo.com', 'yahoo.co': 'yahoo.com',
  'yahoo.con': 'yahoo.com', 'hotmial.com': 'hotmail.com', 'hotmai.com': 'hotmail.com', 'hotmail.co': 'hotmail.com',
  'hotmail.con': 'hotmail.com', 'outlok.com': 'outlook.com', 'outlook.co': 'outlook.com', 'outlook.con': 'outlook.com',
  'iclod.com': 'icloud.com', 'icloud.co': 'icloud.com',
}

const FAKE_LOCAL_PARTS = new Set(['test', 'testing', 'asdf', 'qwerty', 'abc', 'abcd', 'xyz', 'fake', 'none', 'noemail', 'nomail', 'null'])

export function validateEmail(raw: string): ValidationResult {
  const email = raw.trim().toLowerCase()
  if (!email) return { ok: false, message: 'Please enter your email address.' }
  if (email.length > 254 || !EMAIL_RE.test(email) || email.includes('..')) {
    return { ok: false, message: 'That email doesn\u2019t look quite right. Check it and try again.' }
  }
  const [local, domain] = email.split('@')
  const suggestion = DOMAIN_TYPOS[domain]
  if (suggestion) return { ok: false, message: `Did you mean ${local}@${suggestion}?` }
  if (BLOCKED_EMAIL_DOMAINS.has(domain)) {
    return { ok: false, message: 'Please use an email you actually check. Temporary or sample addresses won\u2019t work.' }
  }
  if (FAKE_LOCAL_PARTS.has(local)) {
    return { ok: false, message: 'Please use your real email so we can send your confirmation.' }
  }
  return { ok: true, value: email }
}

const PHONE_HINT = 'Enter a 10-digit number, like 0540000000, or include your country code, like +233 54 000 0000.'

export function validatePhone(raw: string): ValidationResult {
  const compact = raw.trim().replace(/[\s().-]/g, '')
  if (!compact) return { ok: false, message: 'Please enter your phone number.' }
  if (!/^(\+|00)?\d+$/.test(compact)) return { ok: false, message: PHONE_HINT }

  if (/^\d{10}$/.test(compact)) {
    if (/^(\d)\1{9}$/.test(compact)) return { ok: false, message: PHONE_HINT }
    return { ok: true, value: compact }
  }

  const hasInternationalPrefix = compact.startsWith('+') || compact.startsWith('00')
  const digits = compact.replace(/^(\+|00)/, '')

  const parsed = parsePhoneNumberFromString(`+${digits}`)
  if (parsed?.isValid()) return { ok: true, value: parsed.number }

  return {
    ok: false,
    message: hasInternationalPrefix
      ? 'That number doesn\u2019t match its country code. Check the digits and try again.'
      : PHONE_HINT,
  }
}
