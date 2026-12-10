/**
 * Player data access is intentionally isolated from UI components.
 * Only source-verified records should be added to the production pool.
 * Missing portraits remain missing; never substitute another cricketer's photo.
 */
const records = [];
export function searchPlayers(query = "") {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return [...records];
  return records.filter(player =>
    [player.name, player.country, player.role, player.team]
      .filter(Boolean).some(value => String(value).toLocaleLowerCase().includes(q))
  );
}
export function getPlayerById(id) {
  return records.find(player => player.id === id) ?? null;
}
export function getPlayerPoolStatus() {
  return { total: records.length, verified: records.filter(p => p.verified).length, source: "Awaiting audited player import" };
}