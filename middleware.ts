import { clerkMiddleware } from "@clerk/nextjs/server";

/*
 * Lit et rafraîchit la session Clerk à chaque requête. Il ne protège aucune page lui-même :
 * les droits sont vérifiés au plus près des données, par lib/auth/espaces.ts
 * (gabarits des espaces, Server Actions, routes API), comme le recommande Clerk.
 */
export default clerkMiddleware();

export const config = {
  matcher: [
    // Toutes les pages, sauf les fichiers internes de Next.js et les fichiers statiques.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|wasm)).*)",
    // Toujours pour les routes API.
    "/(api|trpc)(.*)",
  ],
};
