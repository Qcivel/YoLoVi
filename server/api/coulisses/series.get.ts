import type { RowDataPacket } from "mysql2/promise";

// Liste des séries pour la liste déroulante du formulaire d'ajout de photo.
// Toutes les séries, brouillons compris (contrairement à /api/series/[artist], qui ne renvoie que les séries publiées).
// En attendant la connexion (#10) : toutes les séries ; ensuite, seulement celles de l'artiste connecté.
export default defineEventHandler(async () => {
  const [rows] = await useDb().query<RowDataPacket[]>(
    `SELECT s.Id_Series, s.title_series, u.firstname_user, u.lastname_user
     FROM Series s
     JOIN \`User\` u ON u.Id_User = s.Id_User
     ORDER BY u.lastname_user, s.title_series`,
  );

  // On ne renvoie que ce dont la liste déroulante a besoin
  return rows.map((row) => ({
    id: row.Id_Series,
    title: row.title_series,
    artist: `${row.firstname_user} ${row.lastname_user}`,
  }));
});
