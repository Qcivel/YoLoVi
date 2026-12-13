// CONT-03 : ce test envoie un VRAI mail, à la boîte de test (yolovitest@gmail.com).
// Il est dans son propre fichier pour pouvoir le lancer à part :
//   npx cypress run --spec test/e2e/contact-mail.cy.ts
// Après le test, vérifier que le mail est bien arrivé dans la boîte de test.

describe('API contact : envoi réel', () => {
  it('CONT-03 : un message valide est accepté et envoyé (200)', () => {
    cy.request('POST', '/api/contact', {
      recipient: 'test-contact',
      firstName: 'Jack',
      lastName: 'Sparrow',
      email: 'jack.sparrow@example.com',
      subject: 'Test Cypress CONT-03',
      message: 'Message envoyé automatiquement par le test Cypress CONT-03.',
      gdpr: true,
    }).then((response) => {
      expect(response.status).to.eq(200)
      expect(response.body).to.deep.equal({ success: true })
    })
  })
})
