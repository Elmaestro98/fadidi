import assert from "node:assert/strict";
import { test } from "node:test";
import { estServicePush, jourDuBilan, menusManquants, nuanceRepas, rappelDeFin, resumerPlats, schemaPush, serviceTermine } from "@/lib/notifications/regles";

const jour = (n: number) => new Date(Date.UTC(2027, 0, n));

test("adresse d'envoi : seulement les services des navigateurs", () => {
  for (const ok of ["https://fcm.googleapis.com/fcm/send/abc", "https://updates.push.services.mozilla.com/wpush/v2/a", "https://web.push.apple.com/abc", "https://wns2-par02p.notify.windows.com/w/?token=a"]) assert.ok(estServicePush(ok), ok);
  for (const non of ["http://fcm.googleapis.com/a", "https://localhost/a", "https://169.254.169.254/", "https://fcm.googleapis.com.pirate.test/a", "https://fcm.googleapis.com:8443/a", "https://a@fcm.googleapis.com/a", "https://pirate-web.push.apple.com.test/", "rien"]) assert.ok(!estServicePush(non), non);
  const keys = { p256dh: "B".repeat(87), auth: "a".repeat(22) };
  assert.ok(schemaPush.safeParse({ endpoint: "https://fcm.googleapis.com/fcm/send/abc", expirationTime: null, keys }).success);
  assert.ok(!schemaPush.safeParse({ endpoint: "https://fcm.googleapis.com/a", keys: { ...keys, auth: "é" } }).success);
});

test("fin d'abonnement : trois jours avant, puis la veille", () => {
  const a = { dateFin: jour(10), repasRestants: 4 };
  assert.deepEqual([6, 7, 8, 9, 10].map((n) => rappelDeFin(a, [], jour(n))), [null, 3, null, 1, null]);
  assert.equal(rappelDeFin({ ...a, repasRestants: null }, [], jour(9)), 1, "illimité");
  assert.equal(rappelDeFin({ ...a, repasRestants: 0 }, [], jour(9)), null, "tout est mangé");
  assert.equal(rappelDeFin(a, [{ dateFin: jour(40) }], jour(9)), null, "déjà renouvelé");
  assert.equal(rappelDeFin(a, [{ dateFin: jour(5) }], jour(9)), 1);
});

test("message après un repas", () => assert.deepEqual([null, 12, 3, 1, 0].map(nuanceRepas), ["illimite", "normal", "bientot", "bientot", "dernier"]));

test("menu du jour manquant : seulement les services publiés d'habitude", () => {
  const midi = (n: number) => ({ jour: jour(n), creneau: "MIDI" as const });
  assert.deepEqual(menusManquants(["MIDI", "SOIR"], [midi(8)], jour(10)), ["MIDI"], "le soir n'est jamais publié");
  assert.deepEqual(menusManquants(["MIDI", "SOIR"], [midi(8), midi(10)], jour(10)), []);
  assert.deepEqual(menusManquants([], [midi(8)], jour(10)), [], "restaurant fermé");
});

test("bilan : après minuit, c'est encore celui de la veille", () => {
  assert.deepEqual(jourDuBilan(new Date("2027-01-10T23:10:00Z")), jour(10));
  assert.deepEqual(jourDuBilan(new Date("2027-01-11T00:20:00Z")), jour(10));
});

test("annonce du menu : service fini et liste des plats", () => {
  assert.equal(serviceTermine(jour(10), "15:00", new Date("2027-01-10T14:59:00Z")), false);
  assert.equal(serviceTermine(jour(10), "15:00", new Date("2027-01-10T15:00:00Z")), true);
  assert.equal(serviceTermine(jour(11), "15:00", new Date("2027-01-10T20:00:00Z")), false, "menu de demain");
  assert.deepEqual(resumerPlats(["a", "b"]), { noms: ["a", "b"], autres: 0 });
  assert.deepEqual(resumerPlats(["a", "b", "c", "d", "e", "f"]), { noms: ["a", "b", "c", "d"], autres: 2 });
});
