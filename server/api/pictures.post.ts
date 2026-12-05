import { defineEventHandler, readMultipartFormData, getRequestHeader, createError } from 'h3'
import { PICTURE_LIMITS, validatePictureFields } from '#shared/utils/pictureRules'

// La requête contient la photo, plus les champs texte et les séparateurs du multipart : on prévoit 64 Ko de marge
const MAX_REQUEST_BYTES = PICTURE_LIMITS.fileMaxBytes + 64 * 1024
const MAX_SIZE_LABEL = `${PICTURE_LIMITS.fileMaxBytes / 1024 / 1024} Mo`

// Reçoit une photo envoyée depuis les Coulisses (formulaire en multipart/form-data)
export default defineEventHandler(async (event) => {
  // 1. Taille annoncée, vérifiée AVANT de lire le corps : un fichier énorme n'est jamais chargé en mémoire
  const contentLength = Number(getRequestHeader(event, 'content-length'))
  if (!contentLength)
    throw createError({ statusCode: 411, message: 'La taille de la requête est inconnue.' })
  if (contentLength > MAX_REQUEST_BYTES)
    throw createError({ statusCode: 413, message: `La photo ne doit pas dépasser ${MAX_SIZE_LABEL}.` })

  // Découpe le corps de la requête en "parts" : une par champ du formulaire
  const parts = await readMultipartFormData(event)
  if (!parts)
    throw createError({ statusCode: 400, message: 'Le formulaire est vide.' })

  // Un fichier a un "filename", un champ texte n'en a pas
  const file = parts.find(part => part.name === 'picture' && part.filename)
  const getField = (name: string) =>
    parts.find(part => part.name === name && !part.filename)?.data.toString('utf8') ?? ''

  if (!file)
    throw createError({ statusCode: 400, message: 'Aucune photo reçue.' })

  // 2. Taille réelle du fichier reçu
  if (file.data.length === 0)
    throw createError({ statusCode: 400, message: 'La photo est vide.' })
  if (file.data.length > PICTURE_LIMITS.fileMaxBytes)
    throw createError({ statusCode: 413, message: `La photo ne doit pas dépasser ${MAX_SIZE_LABEL}.` })

  // Nettoyage : espaces multiples réduits dans le titre, espaces du bord retirés, texte converti en nombre
  const fields = {
    title:       getField('title').replace(/\s+/g, ' ').trim(),
    description: getField('description').trim(),
    seriesId:    Number(getField('seriesId')),
  }

  // Le serveur revérifie avec les mêmes règles que le navigateur : on renvoie la première erreur
  const [firstError] = Object.values(validatePictureFields(fields))
  if (firstError)
    throw createError({ statusCode: 400, message: firstError })

  // Réponse provisoire, pour vérifier
  return { ...fields, filename: file.filename, size: file.data.length }
})