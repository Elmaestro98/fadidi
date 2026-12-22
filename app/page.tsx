import Image from "next/image";

// Page d'accueil provisoire du lot 0. Le site public des maquettes la remplacera,
// et les textes passeront par next-intl au lot 1.
export default function Home() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-primary p-6 text-primary-content">
      <Image src="/logo/fadidi-logo-creme.svg" alt="Fadidi" width={220} height={60} priority />
      <p className="text-center text-lg">Abonnements repas pour restaurants, au Sénégal.</p>
    </main>
  );
}
