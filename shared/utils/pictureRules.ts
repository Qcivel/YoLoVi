// Règles du formulaire d'ajout de photo, partagées entre le navigateur et le serveur.

export const PICTURE_LIMITS = {
  titleMax: 60,                      // VARCHAR(60) en base
  descriptionMax: 1000,
  fileMaxBytes: 10 * 1024 * 1024,    // 10 Mo
} as const

// Titre : tous les caractères de contrôle invisibles sont interdits
const TITLE_CONTROL_RE = /\p{Cc}/u
// Description : mêmes caractères interdits, sauf la tabulation et les retours à la ligne
const DESCRIPTION_CONTROL_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/

export interface PictureFields {
  title: string
  description: string
  seriesId: number
}

export type PictureFieldErrors = Partial<Record<keyof PictureFields, string>>

/** Valide des champs déjà nettoyés. Retourne uniquement les champs en erreur. */
export function validatePictureFields(fields: PictureFields): PictureFieldErrors {
  const { title, description, seriesId } = fields
  const errors: PictureFieldErrors = {}

  if (!title)                                      errors.title = 'Le titre est obligatoire.'
  else if (title.length > PICTURE_LIMITS.titleMax) errors.title = `Le titre ne doit pas dépasser ${PICTURE_LIMITS.titleMax} caractères.`
  else if (TITLE_CONTROL_RE.test(title))           errors.title = 'Le titre contient des caractères non autorisés.'

  if (description.length > PICTURE_LIMITS.descriptionMax) errors.description = `La description ne doit pas dépasser ${PICTURE_LIMITS.descriptionMax} caractères.`
  else if (DESCRIPTION_CONTROL_RE.test(description))      errors.description = 'La description contient des caractères non autorisés.'

  if (!Number.isInteger(seriesId) || seriesId <= 0) errors.seriesId = 'Veuillez choisir une série.'

  return errors
}

// Types proposés par le sélecteur de fichier (attribut accept) et vérifiés dans le navigateur.
// Le serveur, lui, vérifie le contenu réel du fichier avec sharp.
export const PICTURE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/** Vérifie le fichier choisi, pour le confort dans le navigateur (le serveur refait ses propres contrôles). */
export function validatePictureFile(file: { size: number, type: string } | null): string | undefined {
  const maxMo = PICTURE_LIMITS.fileMaxBytes / 1024 / 1024
  if (!file)                                   return 'Veuillez choisir une photo.'
  if (file.size === 0)                         return 'La photo est vide.'
  if (file.size > PICTURE_LIMITS.fileMaxBytes) return `La photo ne doit pas dépasser ${maxMo} Mo.`
  if (!PICTURE_TYPES.includes(file.type))      return 'Formats acceptés : JPEG, PNG ou WebP.'
}