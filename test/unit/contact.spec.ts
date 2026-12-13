// CONT-04 : injection d'en-têtes dans le mail de contact.
// Dans un mail, chaque en-tête (From, To, Subject, Bcc…) tient sur une ligne. Si l'objet saisi contient
// un retour à la ligne, un attaquant pourrait ajouter son propre en-tête, par exemple "Bcc:", et se servir
// du site pour envoyer des mails à d'autres personnes.
// Cypress ne voit pas les en-têtes du mail envoyé : on teste donc directement les fonctions qui le préparent.

import { describe, it, expect } from 'vitest'
import { parseContactPayload, buildContactMail, type ContactPayload } from '../../server/utils/contact'

const SMTP_USER = 'site@example.com'
const INJECTED_SUBJECT = 'Bonjour\r\nBcc: pirate@example.com'

// Message valide : chaque test ne modifie que ce qu'il vérifie
const validPayload: ContactPayload = {
  recipient: 'test-contact',
  firstName: 'Jack',
  lastName: 'Sparrow',
  email: 'jack.sparrow@example.com',
  subject: 'Demande de renseignements',
  message: 'Bonjour, je voudrais des informations sur vos ateliers.',
}

describe('CONT-04 : pas d\'injection d\'en-tête dans le mail de contact', () => {
  it('buildContactMail retire les retours à la ligne de l\'objet', () => {
    const mail = buildContactMail({ ...validPayload, subject: INJECTED_SUBJECT }, SMTP_USER)

    expect(mail.subject).not.toMatch(/[\r\n]/)
    expect(mail.subject).toBe('[YoLoVi] Bonjour Bcc: pirate@example.com')
  })

  it('de la requête reçue jusqu\'au mail, l\'objet reste sur une seule ligne', () => {
    // Le même parcours que la route POST /api/contact : vérification de la requête, puis construction du mail
    const result = parseContactPayload({ ...validPayload, subject: INJECTED_SUBJECT, gdpr: true })
    if ('error' in result) throw new Error(`Requête refusée : ${result.error}`)

    const mail = buildContactMail(result.payload, SMTP_USER)

    expect(mail.subject).not.toMatch(/[\r\n]/)
    // Le mail part toujours vers l'adresse prévue pour cette clé, jamais vers une adresse ajoutée par l'attaquant
    expect(mail.to).toBe('yolovitest@gmail.com')
    expect(mail).not.toHaveProperty('bcc')
  })
})
