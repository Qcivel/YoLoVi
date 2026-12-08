// Traitement et stockage des fichiers photo sur le disque.
import { mkdir, writeFile, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import sharp from 'sharp'

const MAX_WIDTH = 2000
const UPLOADS_DIR = join(process.cwd(), 'public', 'uploads', 'series')

/**
 * Redimensionne la photo, la convertit en WebP (sans métadonnées EXIF) et l'écrit sur le disque.
 * Renvoie le chemin du fichier (pour pouvoir le supprimer en cas d'erreur) et son URL publique.
 */
export async function savePictureFile(data: Buffer, seriesId: number): Promise<{ path: string, url: string }> {
  const webp = await sharp(data)
    .rotate()                                                // remet droites les photos de téléphone, d'après l'EXIF, avant qu'il soit retiré
    .resize({ width: MAX_WIDTH, withoutEnlargement: true })  // 2000 px de large maximum, sans jamais agrandir
    .webp({ quality: 85 })
    .toBuffer()

  // Nom unique : aucune donnée venue du navigateur dans le chemin
  const fileName = `${randomUUID()}.webp`
  const dir = join(UPLOADS_DIR, String(seriesId))
  await mkdir(dir, { recursive: true })                      // crée le dossier s'il n'existe pas (sans erreur s'il existe)

  const path = join(dir, fileName)
  await writeFile(path, webp)

  return { path, url: `/uploads/series/${seriesId}/${fileName}` }
}

/** Supprime un fichier photo (utilisé pour ne pas laisser de fichier orphelin si l'enregistrement en base échoue). */
export async function deletePictureFile(path: string): Promise<void> {
  await unlink(path).catch(() => {})
}