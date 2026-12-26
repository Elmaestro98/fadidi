/**
 * Copie le lecteur de QR (WebAssembly) dans public/, après chaque « npm install ».
 * Sans cela, la bibliothèque irait le chercher sur un site extérieur à chaque ouverture du scanner.
 */
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";

mkdirSync("public/lecteur-qr", { recursive: true });
copyFileSync(createRequire(import.meta.url).resolve("zxing-wasm/reader/zxing_reader.wasm"), "public/lecteur-qr/zxing_reader.wasm");
