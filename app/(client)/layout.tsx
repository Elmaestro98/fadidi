import { exigerClient } from "@/lib/auth/espaces";
import { BarreClient } from "@/components/nav/barre-client";
import { GarderPage } from "@/components/pwa/pwa";

// Espace client : réservé aux personnes clientes d'au moins un restaurant actif.
// Téléphone, 390 px de référence, fluide jusqu'à 448 px.
export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  await exigerClient();
  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <main className="px-4 pt-6 pb-28">{children}</main>
      <BarreClient />
      <GarderPage page="/my-qr" />
    </div>
  );
}
