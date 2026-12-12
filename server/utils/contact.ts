// Logique métier du formulaire de contact, isolée du handler h3.
// Le serveur revérifie lui-même les données reçues, avec les mêmes règles que le navigateur
// (shared/utils/contactRules.ts) : il ne fait jamais confiance à la validation de la page.

import { normalizeContactFields, validateContactFields, type ContactFields } from '#shared/utils/contactRules'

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

  // Consentement RGPD : la case doit avoir été cochée (strictement true, pas "true" ni 1)
  if (data.gdpr !== true)
    return { error: 'Vous devez accepter la politique de traitement des données pour envoyer votre message.' }

  // String(...) garantit du texte, même si on reçoit un tableau ou un nombre,
  // puis on applique le même nettoyage que dans le navigateur
  const payload = normalizeContactFields({
    recipient: data.recipient,
    firstName: String(data.firstName ?? ''),
    lastName:  String(data.lastName ?? ''),
    email:     String(data.email ?? ''),
    subject:   String(data.subject ?? ''),
    message:   String(data.message ?? ''),
  })

    // Les mêmes vérifications que dans le navigateur : on renvoie la première erreur trouvée
  const [firstError] = Object.values(validateContactFields(payload))
  return firstError ? { error: firstError } : { payload }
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