import { defineEventHandler, readMultipartFormData, createError } from 'h3'
import { validatePictureFields } from '#shared/utils/pictureRules'

// Reçoit une photo envoyée depuis les Coulisses (formulaire en multipart/form-data)
export default defineEventHandler(async (event) => {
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