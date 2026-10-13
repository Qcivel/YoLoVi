// Logique métier du formulaire de contact, isolée du handler h3.
// Le serveur revérifie lui-même les données reçues : il ne fait jamais confiance à la validation du navigateur.

import { CONTACT_LIMITS, EMAIL_RE, NAME_RE, type ContactFields } from '#shared/utils/contactRules'

export const RECIPIENT_EMAILS = {
  'test-contact': 'yolovitest@gmail.com',
  'julie-garrido': 'julie@yolovi.fr',
  'theo-renaut':   'theo@yolovi.fr',
  'remy-gabalda':  'remy@yolovi.fr',
  'collectif':     'contact@yolovi.fr',
} as const

export type RecipientKey = keyof typeof RECIPIENT_EMAILS

export interface ContactPayload extends ContactFields {
  recipient: RecipientKey
}

/** Vérifie le corps de la requête et renvoie soit le payload nettoyé, soit le message de la première erreur. */
export function parseContactPayload(body: any): { payload: ContactPayload } | { error: string } {
  const data = body ?? {}

  // Le destinataire doit être l'une de nos clés (jamais une adresse venue du navigateur)
  if (!Object.keys(RECIPIENT_EMAILS).includes(data.recipient))
    return { error: 'Destinataire invalide.' }

  // String(...) garantit du texte, même si on reçoit un tableau ou un nombre
  const firstName = String(data.firstName ?? '').trim()
  const lastName  = String(data.lastName ?? '').trim()
  const email     = String(data.email ?? '').trim()
  const subject   = String(data.subject ?? '').trim()
  const message   = String(data.message ?? '').trim()

  const { nameMax, emailMax, subjectMax, messageMin, messageMax } = CONTACT_LIMITS

  // La longueur est vérifiée AVANT l'expression régulière : une chaîne énorme est refusée sans la tester
  if (firstName.length > nameMax || !NAME_RE.test(firstName)) return { error: 'Prénom invalide.' }
  if (lastName.length > nameMax  || !NAME_RE.test(lastName))  return { error: 'Nom invalide.' }
  if (email.length > emailMax    || !EMAIL_RE.test(email))    return { error: 'E-mail invalide.' }
  if (!subject || subject.length > subjectMax || /[\r\n]/.test(subject)) return { error: 'Objet invalide.' }
  if (message.length < messageMin || message.length > messageMax)        return { error: 'Message invalide.' }

  return { payload: { recipient: data.recipient, firstName, lastName, email, subject, message } }
}

export function buildContactMail(payload: ContactPayload, smtpUser: string) {
  const { recipient, firstName, lastName, email, subject, message } = payload
  return {
    from: { name: 'Site YoLoVi', address: smtpUser },
    to: RECIPIENT_EMAILS[recipient],
    replyTo: { name: `${firstName} ${lastName}`, address: email },
    // Neutralise les retours à la ligne pour empêcher l'injection d'en-têtes
    subject: `[YoLoVi] ${subject.replace(/[\r\n]+/g, ' ')}`,
    text: `De : ${firstName} ${lastName} <${email}>\n\n${message}`,
  }
}