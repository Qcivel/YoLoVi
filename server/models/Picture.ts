// Entité : une photo, telle qu'elle est enregistrée dans la table Picture.
// Comme une entité Doctrine, elle ne contient que des données : les requêtes SQL sont dans PictureRepository.
export class Picture {
  id: number | null = null          // attribué par la base à l'insertion (AUTO_INCREMENT)
  title: string
  url: string
  description: string | null
  status: string                    // nom du statut : 'Brouillon' ou 'Publie'

  constructor(title: string, url: string, description: string | null = null, status = 'Brouillon') {
    this.title = title
    this.url = url
    this.description = description
    this.status = status
  }
}