// Lance une tâche automatique sur l'ordinateur, comme Vercel le fait chaque jour (Fadidi doit être démarré).
// npm run rappels : clients, 17 h. npm run rappels matin : gérants, 8 h. npm run rappels soir : gérants, 23 h.
const TACHES = { clients: "reminders", matin: "morning", soir: "evening" };
const tache = TACHES[process.argv[2] ?? "clients"];
const secret = process.env.CRON_SECRET;
if (!tache || !secret) {
  console.error(tache ? "CRON_SECRET manque dans .env.local." : "Choisissez : clients, matin ou soir.");
  process.exit(1);
}
const reponse = await fetch(`http://localhost:3000/api/cron/${tache}`, { headers: { authorization: `Bearer ${secret}` } }).catch(() => null);
if (!reponse) console.error("Fadidi ne répond pas : lancez « npm start » dans un autre terminal.");
else console.log(reponse.status, await reponse.text());
