import type { RowDataPacket } from 'mysql2/promise'
import { useDb } from '../utils/db'

// Repository : les requêtes SQL qui concernent la table Series.
export class SerieRepository {
  private db = useDb()

  /** La série existe-t-elle ? L'identifiant vient du navigateur : on ne lui fait pas confiance. */
  async exists(seriesId: number): Promise<boolean> {
    const [rows] = await this.db.execute<RowDataPacket[]>(
      'SELECT 1 FROM Series WHERE Id_Series = ? LIMIT 1',
      [seriesId],
    )
    return rows.length > 0
  }
}