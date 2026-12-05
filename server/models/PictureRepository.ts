import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise'
import { useDb } from '../utils/db'
import type { Picture } from './Picture'

// Repository : toutes les requêtes SQL qui concernent la table Picture.
export class PictureRepository {
  private db = useDb()

  /** Le titre est-il déjà utilisé dans cette série ? (contrainte UNIQUE (Id_Series, title_picture)) */
  async titleExistsInSeries(title: string, seriesId: number): Promise<boolean> {
    const [rows] = await this.db.execute<RowDataPacket[]>(
      'SELECT 1 FROM Picture WHERE Id_Series = ? AND title_picture = ? LIMIT 1',
      [seriesId, title],
    )
    return rows.length > 0
  }

  /** Enregistre la photo dans la série, puis lui attribue l'identifiant créé par la base. */
  async insert(picture: Picture, seriesId: number): Promise<Picture> {
    const [result] = await this.db.execute<ResultSetHeader>(
      `INSERT INTO Picture (title_picture, url_picture, description_picture, Id_Series, Id_status)
       VALUES (?, ?, ?, ?, (SELECT Id_status FROM status WHERE name_status = ?))`,
      [picture.title, picture.url, picture.description, seriesId, picture.status],
    )
    picture.id = result.insertId
    return picture
  }
}