import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { clePublique } from "@/lib/notifications/envoi";
import { CarteNotifications, type ActionsPush } from "./carte-notifications";

/** Notifications sur CE téléphone, pour le client ou le gérant (F-06). Rien tant que les clés du serveur ne sont pas réglées. */
export async function Notifications({ espace, actions, permanente = false }: { espace: "client" | "gerant"; actions: ActionsPush; permanente?: boolean }) {
  const cle = clePublique();
  if (!cle) return null;
  const { notifications, ui } = await getMessages();
  return (
    <NextIntlClientProvider messages={{ notifications: { carte: notifications.carte }, ui }}>
      <CarteNotifications clePublique={cle} espace={espace} actions={actions} permanente={permanente} />
    </NextIntlClientProvider>
  );
}
