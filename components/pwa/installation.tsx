import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { CarteInstallation } from "./carte-installation";

/** Proposer d'installer Fadidi sur l'écran d'accueil, avec un guide pour iPhone (F-06). */
export async function Installation({ permanente = false }: { permanente?: boolean }) {
  const { installation, ui } = await getMessages();
  return (
    <NextIntlClientProvider messages={{ installation, ui }}>
      <CarteInstallation permanente={permanente} />
    </NextIntlClientProvider>
  );
}
