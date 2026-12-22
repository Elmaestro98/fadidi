/*
 * Petit moteur des maquettes Fadidi. Il sert seulement à rendre les fichiers HTML
 * cliquables sans installation. NE PAS le reprendre dans l'application Next.js.
 *
 * Correspondance avec React :
 *   <template data-pour="liste" data-nom="x">  ->  {liste.map((x) => ...)}
 *   <template data-si="condition">             ->  {condition && ...}
 *   {{ x.nom }}                                ->  {x.nom}
 *   data-clic / data-saisie / data-envoi       ->  onClick / onChange / onSubmit
 *   class Ecran { state, donnees() }           ->  useState + valeurs calculées
 */
class Maquette {
  setState(suite) {
    const s = typeof suite === 'function' ? suite(this.state) : suite;
    this.state = { ...this.state, ...s };
    this.dessiner();
  }
  dessiner() {
    const neuf = document.createElement('div');
    Maquette.remplir(document.getElementById('ecran').content, neuf, this.donnees());
    Maquette.fusionner(document.getElementById('racine'), neuf);
  }
  static lire(chemin, portee) {
    return chemin.trim().split('.').reduce((o, c) => (o == null ? o : o[c]), portee);
  }
  static texte(t, portee) {
    return t.replace(/\{\{(.*?)\}\}/g, (_, c) => String(Maquette.lire(c, portee) ?? ''));
  }
  static remplir(source, cible, portee) {
    for (const n of source.childNodes) {
      if (n.nodeType === 3) { cible.append(Maquette.texte(n.data, portee)); continue; }
      if (n.nodeType !== 1) continue;
      if (n.localName === 'template') {
        if (n.dataset.pour) (Maquette.lire(n.dataset.pour, portee) || []).forEach((x) => Maquette.remplir(n.content, cible, { ...portee, [n.dataset.nom]: x }));
        else if (Maquette.lire(n.dataset.si, portee)) Maquette.remplir(n.content, cible, portee);
        continue;
      }
      const e = n.cloneNode(false);
      e.actions = {};
      for (const a of [...e.attributes]) {
        const action = { 'data-clic': 'click', 'data-saisie': 'input', 'data-envoi': 'submit' }[a.name];
        if (action) { e.actions[action] = Maquette.lire(a.value, portee); e.removeAttribute(a.name); }
        else if (a.value.includes('{{')) e.setAttribute(a.name, Maquette.texte(a.value, portee));
      }
      Maquette.remplir(n, e, portee);
      cible.append(e);
    }
  }
  static fusionner(ancien, neuf) {
    const a = [...ancien.childNodes], b = [...neuf.childNodes];
    b.forEach((n, i) => {
      const o = a[i];
      if (!o) return ancien.append(n);
      if (o.nodeName !== n.nodeName) return o.replaceWith(n);
      if (n.nodeType === 3) { if (o.data !== n.data) o.data = n.data; return; }
      for (const x of [...o.attributes]) if (!n.hasAttribute(x.name) && x.name !== 'open') o.removeAttribute(x.name);
      for (const x of [...n.attributes]) if (o.getAttribute(x.name) !== x.value) o.setAttribute(x.name, x.value);
      if (o.localName === 'input' && n.hasAttribute('value') && o.value !== n.getAttribute('value')) o.value = n.getAttribute('value');
      o.actions = n.actions;
      Maquette.fusionner(o, n);
    });
    a.slice(b.length).forEach((n) => n.remove());
  }
  static lancer(Ecran) {
    const ecran = new Ecran();
    ecran.state = ecran.state || {};
    ecran.dessiner();
    const racine = document.getElementById('racine');
    for (const type of ['click', 'input', 'submit']) racine.addEventListener(type, (ev) => {
      if (type === 'submit') ev.preventDefault();
      for (let e = ev.target; e && e !== racine; e = e.parentElement) {
        if (e.actions && e.actions[type]) { e.actions[type]({ target: e, preventDefault: () => ev.preventDefault() }); return; }
      }
    });
    racine.addEventListener('click', (ev) => { const l = ev.target.closest('a[href="#"]'); if (l) ev.preventDefault(); });
    if (ecran.componentDidMount) ecran.componentDidMount();
  }
}
