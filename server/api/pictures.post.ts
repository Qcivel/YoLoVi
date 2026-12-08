import {
  defineEventHandler,
  readMultipartFormData,
  getRequestHeader,
  createError,
  setResponseStatus,
} from "h3";
import {
  PICTURE_LIMITS,
  validatePictureFields,
} from "#shared/utils/pictureRules";
import sharp from "sharp";
import { Picture } from "../models/Picture";
import { PictureRepository } from "../models/PictureRepository";
import { SerieRepository } from "../models/SerieRepository";
import { savePictureFile, deletePictureFile } from "../utils/pictureStorage";

// La requête contient la photo, plus les champs texte et les séparateurs du multipart : on prévoit 64 Ko de marge
const MAX_REQUEST_BYTES = PICTURE_LIMITS.fileMaxBytes + 64 * 1024;
const MAX_SIZE_LABEL = `${PICTURE_LIMITS.fileMaxBytes / 1024 / 1024} Mo`;
// Formats acceptés, d'après le contenu réel du fichier (jamais son nom ni le type annoncé par le client)
const ALLOWED_FORMATS: string[] = ["jpeg", "png", "webp"];

// Reçoit une photo envoyée depuis les Coulisses (formulaire en multipart/form-data)
export default defineEventHandler(async (event) => {
  // 1. Taille annoncée, vérifiée AVANT de lire le corps : un fichier énorme n'est jamais chargé en mémoire
  const contentLength = Number(getRequestHeader(event, "content-length"));
  if (!contentLength)
    throw createError({
      statusCode: 411,
      message: "La taille de la requête est inconnue.",
    });
  if (contentLength > MAX_REQUEST_BYTES)
    throw createError({
      statusCode: 413,
      message: `La photo ne doit pas dépasser ${MAX_SIZE_LABEL}.`,
    });

  // Découpe le corps de la requête en "parts" : une par champ du formulaire
  const parts = await readMultipartFormData(event);
  if (!parts)
    throw createError({ statusCode: 400, message: "Le formulaire est vide." });

  // Un fichier a un "filename", un champ texte n'en a pas
  const file = parts.find((part) => part.name === "picture" && part.filename);
  const getField = (name: string) =>
    parts
      .find((part) => part.name === name && !part.filename)
      ?.data.toString("utf8") ?? "";

  if (!file)
    throw createError({ statusCode: 400, message: "Aucune photo reçue." });

  // 2. Taille réelle du fichier reçu
  if (file.data.length === 0)
    throw createError({ statusCode: 400, message: "La photo est vide." });
  if (file.data.length > PICTURE_LIMITS.fileMaxBytes)
    throw createError({
      statusCode: 413,
      message: `La photo ne doit pas dépasser ${MAX_SIZE_LABEL}.`,
    });

  // Nettoyage : espaces multiples réduits dans le titre, espaces du bord retirés, texte converti en nombre
  const fields = {
    title: getField("title").replace(/\s+/g, " ").trim(),
    description: getField("description").trim(),
    seriesId: Number(getField("seriesId")),
  };

  // Le serveur revérifie avec les mêmes règles que le navigateur : on renvoie la première erreur
  const [firstError] = Object.values(validatePictureFields(fields));
  if (firstError) throw createError({ statusCode: 400, message: firstError });
  // La série doit exister, et le titre doit être libre dans cette série
  if (!(await new SerieRepository().exists(fields.seriesId)))
    throw createError({
      statusCode: 400,
      message: "La série choisie n'existe pas.",
    });

  if (
    await new PictureRepository().titleExistsInSeries(
      fields.title,
      fields.seriesId,
    )
  )
    throw createError({
      statusCode: 409,
      message: "Une photo porte déjà ce titre dans cette série.",
    });
  // 3. Vrai format : sharp lit l'en-tête binaire du fichier pour savoir ce qu'il contient vraiment
  const metadata = await sharp(file.data)
    .metadata()
    .catch(() => null);
  if (!metadata)
    throw createError({
      statusCode: 415,
      message: "Le fichier n'est pas une image valide.",
    });
  if (!metadata.format || !ALLOWED_FORMATS.includes(metadata.format))
    throw createError({
      statusCode: 415,
      message: "Formats acceptés : JPEG, PNG ou WebP.",
    });

  // 4. Traitement de l'image et écriture du fichier sur le disque
  let saved: { path: string; url: string };
  try {
    saved = await savePictureFile(file.data, fields.seriesId);
  } catch (error) {
    // Le détail reste dans les journaux du serveur : le navigateur ne reçoit qu'un message générique
    console.error("Traitement ou écriture de la photo impossible :", error);
    throw createError({
      statusCode: 500,
      message: "L'enregistrement de la photo a échoué.",
    });
  }

  // 5. Enregistrement en base, avec le statut "Brouillon" par défaut (voir l'entité Picture)
  const picture = new Picture(
    fields.title,
    saved.url,
    fields.description || null,
  );
  try {
    await new PictureRepository().insert(picture, fields.seriesId);
  } catch (error) {
    // Aucune ligne n'a été créée : on supprime le fichier pour ne pas laisser d'orphelin sur le disque
    await deletePictureFile(saved.path);

    // Titre pris entre la vérification et l'INSERT (deux envois simultanés) : la contrainte UNIQUE l'a bloqué
    if ((error as { code?: string }).code === "ER_DUP_ENTRY")
      throw createError({
        statusCode: 409,
        message: "Une photo porte déjà ce titre dans cette série.",
      });

    console.error("Enregistrement de la photo en base impossible :", error);
    throw createError({
      statusCode: 500,
      message: "L'enregistrement de la photo a échoué.",
    });
  }

  // 201 Created : une nouvelle ressource a été créée
  setResponseStatus(event, 201);
  return {
    id: picture.id,
    title: picture.title,
    url: picture.url,
    status: picture.status,
  };
});
