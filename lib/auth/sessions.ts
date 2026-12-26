import "server-only";
import { getClerk } from "@/lib/clerk";

/** Ferme toutes les sessions d'un compte : ses téléphones devront se reconnecter avec un nouveau QR. */
export async function fermerSessions(clerkUserId: string) {
  const clerk = getClerk();
  const { data } = await clerk.sessions.getSessionList({ userId: clerkUserId, status: "active", limit: 100 });
  await Promise.all(data.map((s) => clerk.sessions.revokeSession(s.id)));
}
