// Tests de la route POST /api/contact, appelée directement, sans passer par la page.
// Ils vérifient que le serveur refuse lui-même les données invalides : la validation du navigateur
// peut être contournée par n'importe qui avec curl ou Postman.

// Message valide : chaque test ne modifie que le champ qu'il vérifie
const validBody = {
  recipient: 'test-contact',
  firstName: 'Jack',
  lastName: 'Sparrow',
  email: 'jack.sparrow@example.com',
  subject: 'Demande de renseignements',
  message: 'Bonjour, je voudrais des informations sur vos ateliers.',
  gdpr: true,
}

/** Envoie le corps à la route. failOnStatusCode: false : une réponse 400 ne fait pas échouer le test. */
function sendContact(body: object) {
  return cy.request({ method: 'POST', url: '/api/contact', body, failOnStatusCode: false })
}

describe('API contact : refus côté serveur', () => {
  // CONT-01 : seul le booléen true est accepté (pas "true" ni 1)
  const refusedGdpr = [
    { label: 'absente', value: undefined },
    { label: 'false', value: false },
    { label: 'le texte "true"', value: 'true' },
    { label: 'le nombre 1', value: 1 },
  ]

  refusedGdpr.forEach(({ label, value }) => {
    it(`CONT-01 : case RGPD ${label} : refus 400`, () => {
      sendContact({ ...validBody, gdpr: value }).then((response) => {
        expect(response.status).to.eq(400)
        expect(response.body.message).to.contain('politique de traitement des données')
      })
    })
  })

  // CONT-02 : le navigateur envoie une clé, jamais une adresse mail (sinon le site servirait de relais de spam)
  it('CONT-02 : destinataire inconnu (adresse mail à la place de la clé) : refus 400', () => {
    sendContact({ ...validBody, recipient: 'pirate@example.com' }).then((response) => {
      expect(response.status).to.eq(400)
      expect(response.body.message).to.eq('Destinataire invalide.')
    })
  })
})
