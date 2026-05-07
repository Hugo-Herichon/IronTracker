// ===========================================================
// IRONTRACKER — app.js
// Toute la logique de l'application
// ===========================================================

// ===========================================================
// DONNÉES DE RÉFÉRENCE & ETAT
// ===========================================================
var ACTIVITES = [
  { id: 'swim',     label: 'Natation', xpParKm: 40, forfait: 0  },
  { id: 'bike',     label: 'Vélo',     xpParKm: 3,  forfait: 0  },
  { id: 'run',      label: 'Course',   xpParKm: 10, forfait: 0  },
  { id: 'crossfit', label: 'Crossfit', xpParKm: 0,  forfait: 80 },
  { id: 'rest',     label: 'Repos',    xpParKm: 0,  forfait: 0  }
];
var JOURS = ['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];

// ===========================================================
// SYSTÈME DE NIVEAUX
// ===========================================================
// Formule : XP cumulé requis pour atteindre le niveau N
// Plus N est grand, plus l'écart entre niveaux augmente
function xpRequisPourNiveau(niveau) {
  if (niveau <= 1) return 0;
  return 100 * niveau * (niveau - 1);
}

// Calcule le niveau actuel à partir de l'XP total
function calculerNiveau(xpTotal) {
  var niveau = 1;
  while (xpRequisPourNiveau(niveau + 1) <= xpTotal) {
    niveau++;
  }
  var xpDebutNiveau = xpRequisPourNiveau(niveau);
  var xpProchainNiveau = xpRequisPourNiveau(niveau + 1);
  var xpDansNiveau = xpTotal - xpDebutNiveau;
  var xpRestant = xpProchainNiveau - xpTotal;
  var xpEcart = xpProchainNiveau - xpDebutNiveau;
  var pourcentage = Math.min(100, Math.round((xpDansNiveau / xpEcart) * 100));

  return {
    niveau: niveau,
    xpTotal: xpTotal,
    xpDansNiveau: xpDansNiveau,
    xpEcart: xpEcart,
    xpRestant: xpRestant,
    pourcentage: pourcentage
  };
}

function chargerEtat() {
  var sauv = localStorage.getItem('irontracker_v3');
  if (sauv) return JSON.parse(sauv);
  return {
    xpTotal: 0,
    semaine: JOURS.map(function(j) { return { jour: j, plan: [], realise: {}, valide: false, xpGagne: 0 }; })
  };
}

function sauvegarderEtat() { localStorage.setItem('irontracker_v3', JSON.stringify(state)); }
var state = chargerEtat();

if (state.poids && Array.isArray(state.poids)) {
  state.poids.forEach(function(p) {
    p.valeur = Math.round(p.valeur * 100) / 100;
  });
  sauvegarderEtat();
}

// Initialiser l'historique des semaines si absent
if (!state.historiqueSemaines) {
  state.historiqueSemaines = [];
  sauvegarderEtat();
}


function calculerXPSeance(realise) {
  var total = 0;
  Object.keys(realise).forEach(function(id) {
    var act = ACTIVITES.find(function(a) { return a.id === id; });
    if (!act) return;
    var distance = parseFloat(realise[id]) || 0;
    if (act.forfait > 0 && distance > 0) total += act.forfait;
    else total += Math.round(distance * act.xpParKm);
  });
  return total;
}

// ===========================================================
// NAVIGATION
// ===========================================================
function activerOnglet(cible) {
  document.querySelectorAll('.nav-btn').forEach(function(b) { b.classList.remove('active'); });
  document.querySelectorAll('.app-section').forEach(function(s) { s.classList.remove('active'); });
  var bouton = document.querySelector('[data-target="' + cible + '"]');
  var section = document.getElementById('section-' + cible);
  if (bouton) bouton.classList.add('active');
  if (section) section.classList.add('active');
  localStorage.setItem('irontracker_onglet', cible);

  // Si on revient sur Avatar et que l'avatar 3D doit s'afficher
  if (cible === 'avatar') {
    setTimeout(function() {
      var canvasContainer = document.getElementById('avatar-3d-canvas');
      // Le canvas doit être attaché au container actuel
      if (canvasContainer && avatar3D && avatar3D.renderer && avatar3D.renderer.domElement) {
        if (avatar3D.renderer.domElement.parentNode !== canvasContainer) {
          canvasContainer.appendChild(avatar3D.renderer.domElement);
        }
        if (typeof redimensionnerAvatar === 'function') {
          redimensionnerAvatar();
        }
      }
    }, 50);
  }
}

document.querySelectorAll('.nav-btn').forEach(function(btn) {
  btn.addEventListener('click', function() { activerOnglet(btn.dataset.target); });
});

// ===========================================================
// SEMAINIER
// ===========================================================
function jourAujourdhui() {
  var d = new Date().getDay();
  return d === 0 ? 6 : d - 1;
}

function rendreSemainier() {
  var grid = document.getElementById('week-grid');
  var today = jourAujourdhui();
  grid.innerHTML = '';

  state.semaine.forEach(function(jour, i) {
    var aPlan = jour.plan.length > 0;
    var estRest = jour.plan.indexOf('rest') !== -1;
    var tagsHTML = jour.plan.map(function(id) {
      var act = ACTIVITES.find(function(a) { return a.id === id; });
      return '<span class="tag tag-' + id + '">' + act.label + '</span>';
    }).join('');

    var statusHTML = '';
    if (aPlan) {
      if (jour.valide) statusHTML = '<span class="day-status valide">+' + jour.xpGagne + ' XP</span>';
      else if (estRest) statusHTML = '<span class="day-status off">OFF</span>';
      else statusHTML = '<span class="day-status on">ON</span>';
    }

    var actionsHTML = '';
    if (aPlan && !estRest && !jour.valide) {
      actionsHTML = '<div class="day-card-actions"><button class="btn-validate" data-index="' + i + '">Valider</button></div>';
    }

    var card = document.createElement('div');
    card.className = 'day-card' + (i === today ? ' today' : '');
    card.innerHTML = '<span class="day-name">' + jour.jour.slice(0, 3) + '</span><div class="day-tags">' + tagsHTML + '</div>' + statusHTML + actionsHTML;

    card.querySelector('.day-tags').addEventListener('click', function(e) { e.stopPropagation(); ouvrirModalPlan(i); });
    card.querySelector('.day-name').addEventListener('click', function(e) { e.stopPropagation(); ouvrirModalPlan(i); });

    var btnValider = card.querySelector('.btn-validate');
    if (btnValider) btnValider.addEventListener('click', function(e) { e.stopPropagation(); ouvrirModalValidation(i); });

    grid.appendChild(card);
  });
}

function rafraichirStats() {
  // Les anciens éléments stat-sessions / stat-on / stat-xp n'existent plus
  // dans le nouveau dashboard — on appelle juste le rafraîchissement du niveau,
  // et le rendu du dashboard met à jour les widgets concernés.
  rafraichirNiveau();
}

function rafraichirNiveau() {
  var info = calculerNiveau(state.xpTotal);

  // Barre fine du header (toujours présente)
  var headerFill = document.getElementById('xp-header-fill');
  if (headerFill) headerFill.style.width = info.pourcentage + '%';

  // Anciens éléments de la carte niveau (peuvent ne plus exister)
  var levelNum = document.getElementById('level-number');
  if (levelNum) levelNum.textContent = info.niveau;
  var levelXpCurrent = document.getElementById('level-xp-current');
  if (levelXpCurrent) levelXpCurrent.textContent = info.xpDansNiveau;
  var levelXpNeeded = document.getElementById('level-xp-needed');
  if (levelXpNeeded) levelXpNeeded.textContent = info.xpEcart;
  var levelXpFill = document.getElementById('level-xp-fill');
  if (levelXpFill) levelXpFill.style.width = info.pourcentage + '%';

  // Mise à jour visuelle de l'avatar 3D
  if (typeof appliquerNiveauAvatar === 'function') {
    appliquerNiveauAvatar();
  }
}

// ===========================================================
// MODAL PLANIFICATION
// ===========================================================
var indexEnCoursPlan = null;
var selectionPlan = new Set();

function creerModalPlan() {
  var overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'modal-plan';

  var boutons = ACTIVITES.map(function(a) {
    var preview = '';
    if (a.xpParKm > 0) preview = '<small>' + a.xpParKm + ' XP/km</small>';
    else if (a.forfait > 0) preview = '<small>+' + a.forfait + ' XP fixe</small>';
    return '<button class="activite-btn" data-id="' + a.id + '">' + a.label + preview + '</button>';
  }).join('');

  overlay.innerHTML =
    '<div class="modal-sheet"><div class="modal-handle"></div><p class="modal-title" id="plan-titre">Jour</p>' +
    '<div class="activite-grid">' + boutons + '</div>' +
    '<div class="modal-actions"><button class="btn-ghost" id="plan-annuler">Annuler</button><button class="btn-primary" id="plan-sauver">Planifier</button></div></div>';

  document.body.appendChild(overlay);

  overlay.addEventListener('click', function(e) { if (e.target === overlay) fermerModalPlan(); });
  document.getElementById('plan-annuler').addEventListener('click', fermerModalPlan);
  document.getElementById('plan-sauver').addEventListener('click', sauverPlan);

  overlay.querySelectorAll('.activite-btn').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var id = btn.dataset.id;
      if (id === 'rest') { selectionPlan.clear(); selectionPlan.add('rest'); }
      else {
        selectionPlan.delete('rest');
        if (selectionPlan.has(id)) selectionPlan.delete(id); else selectionPlan.add(id);
      }
      rafraichirBoutonsPlan();
    });
  });
}

function rafraichirBoutonsPlan() {
  document.querySelectorAll('#modal-plan .activite-btn').forEach(function(btn) {
    var id = btn.dataset.id;
    btn.className = 'activite-btn' + (selectionPlan.has(id) ? ' selected ' + id : '');
  });
}

function ouvrirModalPlan(i) {
  indexEnCoursPlan = i;
  selectionPlan = new Set(state.semaine[i].plan);
  document.getElementById('plan-titre').textContent = state.semaine[i].jour;
  rafraichirBoutonsPlan();
  document.getElementById('modal-plan').classList.add('open');
}

function fermerModalPlan() { document.getElementById('modal-plan').classList.remove('open'); indexEnCoursPlan = null; }

function sauverPlan() {
  if (indexEnCoursPlan === null) return;
  var jour = state.semaine[indexEnCoursPlan];
  jour.plan = Array.from(selectionPlan);
  jour.valide = false; jour.realise = {}; jour.xpGagne = 0;
  sauvegarderEtat();
  fermerModalPlan();
  rendreSemainier();
  rafraichirStats();
  rendreDashboard();
  rendreNutrition();
}

// ===========================================================
// MODAL VALIDATION
// ===========================================================
var indexEnCoursValidation = null;

function creerModalValidation() {
  var overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'modal-validation';
  overlay.innerHTML =
    '<div class="modal-sheet"><div class="modal-handle"></div><p class="modal-title" id="val-titre">Valider la séance</p>' +
    '<div id="val-rows"></div><p class="xp-summary">XP gagné : <strong id="val-xp-total">0</strong></p>' +
    '<div class="modal-actions"><button class="btn-ghost" id="val-annuler">Annuler</button><button class="btn-primary" id="val-sauver">Valider</button></div></div>';
  document.body.appendChild(overlay);

  overlay.addEventListener('click', function(e) { if (e.target === overlay) fermerModalValidation(); });
  document.getElementById('val-annuler').addEventListener('click', fermerModalValidation);
  document.getElementById('val-sauver').addEventListener('click', sauverValidation);
}

function ouvrirModalValidation(i) {
  indexEnCoursValidation = i;
  var jour = state.semaine[i];
  document.getElementById('val-titre').textContent = 'Valider — ' + jour.jour;
  var rowsHTML = jour.plan.filter(function(id) { return id !== 'rest'; })
    .map(function(id) {
      var act = ACTIVITES.find(function(a) { return a.id === id; });
      var valeurInit = jour.realise[id] || '';
      if (act.forfait > 0) {
        return '<div class="validation-row"><span class="validation-tag tag tag-' + id + '">' + act.label + '</span>' +
               '<label style="flex:1; display:flex; align-items:center; gap:8px; color:var(--text-secondary); font-size:14px; cursor:pointer;"><input type="checkbox" class="val-check" data-id="' + id + '" ' + (valeurInit ? 'checked' : '') + ' />Séance effectuée</label>' +
               '<span class="validation-xp-preview" data-preview="' + id + '">' + (valeurInit ? '+' + act.forfait + ' XP' : '0 XP') + '</span></div>';
      }
      return '<div class="validation-row"><span class="validation-tag tag tag-' + id + '">' + act.label + '</span>' +
             '<input type="number" step="0.1" min="0" placeholder="0" class="validation-input val-num" data-id="' + id + '" value="' + valeurInit + '" /><span class="validation-unit">km</span>' +
             '<span class="validation-xp-preview" data-preview="' + id + '">+' + Math.round((parseFloat(valeurInit) || 0) * act.xpParKm) + ' XP</span></div>';
    }).join('');

  document.getElementById('val-rows').innerHTML = rowsHTML;
  rafraichirPreviewXP();
  document.querySelectorAll('#modal-validation .val-num').forEach(function(input) { input.addEventListener('input', rafraichirPreviewXP); });
  document.querySelectorAll('#modal-validation .val-check').forEach(function(input) { input.addEventListener('change', rafraichirPreviewXP); });
  document.getElementById('modal-validation').classList.add('open');
}

function lireRealiseDepuisModal() {
  var realise = {};
  document.querySelectorAll('#modal-validation .val-num').forEach(function(input) { var v = parseFloat(input.value); if (v > 0) realise[input.dataset.id] = v; });
  document.querySelectorAll('#modal-validation .val-check').forEach(function(input) { if (input.checked) realise[input.dataset.id] = 1; });
  return realise;
}

function rafraichirPreviewXP() {
  var realise = lireRealiseDepuisModal();
  var total = 0;
  Object.keys(realise).forEach(function(id) {
    var act = ACTIVITES.find(function(a) { return a.id === id; });
    var xp = act.forfait > 0 ? act.forfait : Math.round(realise[id] * act.xpParKm);
    total += xp;
    var preview = document.querySelector('[data-preview="' + id + '"]');
    if (preview) preview.textContent = '+' + xp + ' XP';
  });
  document.querySelectorAll('[data-preview]').forEach(function(el) {
    var id = el.dataset.preview;
    if (!realise[id]) el.textContent = '0 XP';
  });
  document.getElementById('val-xp-total').textContent = total;
}

function fermerModalValidation() { document.getElementById('modal-validation').classList.remove('open'); indexEnCoursValidation = null; }

function sauverValidation() {
  if (indexEnCoursValidation === null) return;
  var jour = state.semaine[indexEnCoursValidation];
  var realise = lireRealiseDepuisModal();
  var xp = calculerXPSeance(realise);

  // Niveau AVANT validation
  var niveauAvant = calculerNiveau(state.xpTotal).niveau;

  jour.realise = realise;
  jour.valide = true;
  jour.xpGagne = xp;
  state.xpTotal += xp;

  sauvegarderEtat();
  fermerModalValidation();
  rendreSemainier();
  rafraichirStats();
  rendreDashboard();

  // Niveau APRÈS validation
  var niveauApres = calculerNiveau(state.xpTotal).niveau;

  // Si on a passé un palier, célébrer
  if (niveauApres > niveauAvant) {
    setTimeout(function() {
      afficherLevelUp(niveauApres);
    }, 400);
  }
}

// ===========================================================
// NUTRITION - Format PDF Diététicien
// ===========================================================

if (!state.nutrition) {
  var baseRepas = {
    matin: { fromageBlanc: '100g', proteine: '3 oeufs', glucides: "60g flocons d'avoine", chocolat: '2 carrés', fruit: '1 fruit' },
    midi: { vpo: '150g', fc: '70g', legumes: '200g', huile: '1 c.à.s (15g)', dessert1: '1 fruit', dessert2: '1 fromage blanc' },
    collation: { snack: '1 part de gâteau protéiné' },
    soir: { vpo: '150g', fc: '40g', legumes: '200g', huile: '1 c.à.s (15g)', dessert: '1 fromage blanc' }
  };
  state.nutrition = {
    ON: JSON.parse(JSON.stringify(baseRepas)),
    OFF: JSON.parse(JSON.stringify(baseRepas))
  };
  sauvegarderEtat();
}

var modeEditionNutri = 'ON';

function creerModalNutrition() {
  var overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'modal-nutrition';

  overlay.innerHTML =
    '<div class="modal-sheet">' +
      '<div class="modal-handle"></div>' +
      '<p class="modal-title" id="nutri-modal-titre">Éditer Plan</p>' +
      '<div id="form-nutri-content">' +
        '<h4 style="color:var(--accent-cyan); margin-bottom:8px;">Petit-Déjeuner</h4>' +
        '<div class="form-group"><label>Fromage blanc</label><input type="text" id="nut-m-fb" class="validation-input"></div>' +
        '<div class="form-group"><label>Protéine (Oeufs / Dinde...)</label><input type="text" id="nut-m-pro" class="validation-input"></div>' +
        '<div class="form-group"><label>Glucides (Avoine / Pain...)</label><input type="text" id="nut-m-glu" class="validation-input"></div>' +
        '<div class="form-group"><label>Chocolat</label><input type="text" id="nut-m-cho" class="validation-input"></div>' +
        '<div class="form-group"><label>Fruit</label><input type="text" id="nut-m-fru" class="validation-input"></div>' +
        '<h4 style="color:var(--accent-cyan); margin:16px 0 8px;">Déjeuner</h4>' +
        '<div class="form-group"><label>Plat : VPO (Viande-Poisson-Oeuf)</label><input type="text" id="nut-mid-vpo" class="validation-input"></div>' +
        '<div class="form-group"><label>Plat : FC (Féculents cru)</label><input type="text" id="nut-mid-fc" class="validation-input"></div>' +
        '<div class="form-group"><label>Plat : Légumes</label><input type="text" id="nut-mid-leg" class="validation-input"></div>' +
        '<div class="form-group"><label>Assaisonnement (Huile)</label><input type="text" id="nut-mid-hui" class="validation-input"></div>' +
        '<div class="form-group"><label>Dessert 1</label><input type="text" id="nut-mid-d1" class="validation-input"></div>' +
        '<div class="form-group"><label>Dessert 2</label><input type="text" id="nut-mid-d2" class="validation-input"></div>' +
        '<h4 style="color:var(--accent-cyan); margin:16px 0 8px;">Collation</h4>' +
        '<div class="form-group"><label>Recette / Snack</label><input type="text" id="nut-col-snack" class="validation-input"></div>' +
        '<h4 style="color:var(--accent-cyan); margin:16px 0 8px;">Dîner</h4>' +
        '<div class="form-group"><label>Plat : VPO</label><input type="text" id="nut-s-vpo" class="validation-input"></div>' +
        '<div class="form-group"><label>Plat : FC cru</label><input type="text" id="nut-s-fc" class="validation-input"></div>' +
        '<div class="form-group"><label>Plat : Légumes</label><input type="text" id="nut-s-leg" class="validation-input"></div>' +
        '<div class="form-group"><label>Assaisonnement (Huile)</label><input type="text" id="nut-s-hui" class="validation-input"></div>' +
        '<div class="form-group"><label>Dessert</label><input type="text" id="nut-s-des" class="validation-input"></div>' +
      '</div>' +
      '<div class="modal-actions" style="margin-top:24px;">' +
        '<button class="btn-ghost" id="nutri-annuler">Annuler</button>' +
        '<button class="btn-primary" id="nutri-sauver">Sauvegarder</button>' +
      '</div>' +
    '</div>';

  document.body.appendChild(overlay);

  overlay.addEventListener('click', function(e) { if (e.target === overlay) fermerModalNutrition(); });
  document.getElementById('nutri-annuler').addEventListener('click', fermerModalNutrition);
  document.getElementById('nutri-sauver').addEventListener('click', sauverModalNutrition);
}

function ouvrirModalNutrition(mode) {
  modeEditionNutri = mode;
  document.getElementById('nutri-modal-titre').textContent = 'Éditer le Plan ' + mode;
  var data = state.nutrition[mode];

  document.getElementById('nut-m-fb').value = data.matin.fromageBlanc;
  document.getElementById('nut-m-pro').value = data.matin.proteine;
  document.getElementById('nut-m-glu').value = data.matin.glucides;
  document.getElementById('nut-m-cho').value = data.matin.chocolat;
  document.getElementById('nut-m-fru').value = data.matin.fruit;
  document.getElementById('nut-mid-vpo').value = data.midi.vpo;
  document.getElementById('nut-mid-fc').value = data.midi.fc;
  document.getElementById('nut-mid-leg').value = data.midi.legumes;
  document.getElementById('nut-mid-hui').value = data.midi.huile;
  document.getElementById('nut-mid-d1').value = data.midi.dessert1;
  document.getElementById('nut-mid-d2').value = data.midi.dessert2;
  document.getElementById('nut-col-snack').value = data.collation.snack;
  document.getElementById('nut-s-vpo').value = data.soir.vpo;
  document.getElementById('nut-s-fc').value = data.soir.fc;
  document.getElementById('nut-s-leg').value = data.soir.legumes;
  document.getElementById('nut-s-hui').value = data.soir.huile;
  document.getElementById('nut-s-des').value = data.soir.dessert;

  document.getElementById('modal-nutrition').classList.add('open');
}

function fermerModalNutrition() { document.getElementById('modal-nutrition').classList.remove('open'); }

function sauverModalNutrition() {
  var data = state.nutrition[modeEditionNutri];
  data.matin.fromageBlanc = document.getElementById('nut-m-fb').value;
  data.matin.proteine = document.getElementById('nut-m-pro').value;
  data.matin.glucides = document.getElementById('nut-m-glu').value;
  data.matin.chocolat = document.getElementById('nut-m-cho').value;
  data.matin.fruit = document.getElementById('nut-m-fru').value;
  data.midi.vpo = document.getElementById('nut-mid-vpo').value;
  data.midi.fc = document.getElementById('nut-mid-fc').value;
  data.midi.legumes = document.getElementById('nut-mid-leg').value;
  data.midi.huile = document.getElementById('nut-mid-hui').value;
  data.midi.dessert1 = document.getElementById('nut-mid-d1').value;
  data.midi.dessert2 = document.getElementById('nut-mid-d2').value;
  data.collation.snack = document.getElementById('nut-col-snack').value;
  data.soir.vpo = document.getElementById('nut-s-vpo').value;
  data.soir.fc = document.getElementById('nut-s-fc').value;
  data.soir.legumes = document.getElementById('nut-s-leg').value;
  data.soir.huile = document.getElementById('nut-s-hui').value;
  data.soir.dessert = document.getElementById('nut-s-des').value;

  sauvegarderEtat();
  fermerModalNutrition();
  rendreNutrition();
}

function rendreNutrition() {
  var todayIdx = jourAujourdhui();
  var planAujourdhui = state.semaine[todayIdx].plan;

  var modeActuel = 'ON';
  if (planAujourdhui.length === 0 || planAujourdhui.indexOf('rest') !== -1) {
    modeActuel = 'OFF';
  }

  var badge = document.getElementById('nutri-status-badge');
  badge.textContent = 'MODE ' + modeActuel;
  badge.className = 'day-status ' + (modeActuel === 'ON' ? 'on' : 'off');

  var data = state.nutrition[modeActuel];
  var display = document.getElementById('nutri-display');

  function ligne(label, valeur) {
    if (!valeur) return '';
    return '<div class="meal-item"><span class="meal-label">' + label + '</span><span class="meal-value">' + valeur + '</span></div>';
  }
  function sousTitre(texte) {
    return '<div class="meal-subtitle">' + texte + '</div>';
  }

  display.innerHTML =
    '<div class="meal-card">' +
      '<div class="meal-title">Petit-Déjeuner</div>' +
      '<div class="meal-items">' +
        ligne('Fromage blanc', data.matin.fromageBlanc) +
        ligne('Protéine', data.matin.proteine) +
        ligne('Glucides', data.matin.glucides) +
        ligne('Chocolat', data.matin.chocolat) +
        ligne('Fruit', data.matin.fruit) +
      '</div>' +
    '</div>' +
    '<div class="meal-card">' +
      '<div class="meal-title">Déjeuner</div>' +
      '<div class="meal-items">' +
        sousTitre('Plat') +
        ligne('VPO', data.midi.vpo) +
        ligne('FC Cru', data.midi.fc) +
        ligne('Légumes', data.midi.legumes) +
        sousTitre('Assaisonnement & Cuisson') +
        ligne('Huile', data.midi.huile) +
        sousTitre('Dessert') +
        ligne('1er', data.midi.dessert1) +
        ligne('2ème', data.midi.dessert2) +
      '</div>' +
    '</div>' +
    '<div class="meal-card">' +
      '<div class="meal-title">Collation</div>' +
      '<div class="meal-items">' + ligne('Recette', data.collation.snack) + '</div>' +
    '</div>' +
    '<div class="meal-card">' +
      '<div class="meal-title">Dîner</div>' +
      '<div class="meal-items">' +
        sousTitre('Plat') +
        ligne('VPO', data.soir.vpo) +
        ligne('FC Cru', data.soir.fc) +
        ligne('Légumes', data.soir.legumes) +
        sousTitre('Assaisonnement & Cuisson') +
        ligne('Huile', data.soir.huile) +
        sousTitre('Dessert') +
        ligne('Dessert', data.soir.dessert) +
      '</div>' +
    '</div>';
}

// ===========================================================
// SUIVI DU POIDS
// ===========================================================

if (!state.poids) {
  state.poids = [];
  sauvegarderEtat();
}

// ===========================================================
// DASHBOARD — état des widgets
// ===========================================================
if (!state.dashboard) {
  state.dashboard = {
    // Widgets activés par défaut + leur ordre
    widgets: ['avatar3d', 'level', 'countdown']
  };
  sauvegarderEtat();
}

var chartWeight = null;

function creerModalPoids() {
  var overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'modal-poids';
  overlay.innerHTML =
    '<div class="modal-sheet">' +
      '<div class="modal-handle"></div>' +
      '<p class="modal-title">Ajouter une mesure</p>' +
      '<div class="form-group">' +
        '<label>Date</label>' +
        '<input type="date" id="poids-date" class="validation-input" />' +
      '</div>' +
      '<div class="form-group">' +
        '<label>Poids (kg)</label>' +
        '<input type="number" step="0.1" min="30" max="200" id="poids-valeur" class="validation-input" placeholder="75.2" />' +
      '</div>' +
      '<div class="modal-actions" style="margin-top:16px;">' +
        '<button class="btn-ghost" id="poids-annuler">Annuler</button>' +
        '<button class="btn-primary" id="poids-sauver">Enregistrer</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(overlay);

  overlay.addEventListener('click', function(e) { if (e.target === overlay) fermerModalPoids(); });
  document.getElementById('poids-annuler').addEventListener('click', fermerModalPoids);
  document.getElementById('poids-sauver').addEventListener('click', sauverPoids);
}

function ouvrirModalPoids() {
  var aujourdhui = new Date().toISOString().slice(0, 10);
  document.getElementById('poids-date').value = aujourdhui;
  document.getElementById('poids-valeur').value = '';
  document.getElementById('modal-poids').classList.add('open');
  setTimeout(function() { document.getElementById('poids-valeur').focus(); }, 300);
}

function fermerModalPoids() { document.getElementById('modal-poids').classList.remove('open'); }

function sauverPoids() {
  var date = document.getElementById('poids-date').value;
  var valeur = Math.round(parseFloat(document.getElementById('poids-valeur').value) * 100) / 100;
  if (!date || !valeur || valeur < 30 || valeur > 200) {
    alert('Date et poids valides requis (entre 30 et 200 kg)');
    return;
  }

  var existant = state.poids.findIndex(function(p) { return p.date === date; });
  if (existant !== -1) state.poids[existant].valeur = valeur;
  else state.poids.push({ date: date, valeur: valeur });

  state.poids.sort(function(a, b) { return a.date.localeCompare(b.date); });

  sauvegarderEtat();
  fermerModalPoids();
  rendreSuiviPoids();
  rendreDashboard();
}

function supprimerPoids(date) {
  if (!confirm('Supprimer cette mesure ?')) return;
  state.poids = state.poids.filter(function(p) { return p.date !== date; });
  sauvegarderEtat();
  rendreSuiviPoids();
  rendreDashboard();
}

function calculerStatsPoids() {
  if (state.poids.length === 0) return { actuel: null, delta: null, tendance: null };

  var actuel = state.poids[state.poids.length - 1].valeur;
  var premier = state.poids[0].valeur;
  var delta = actuel - premier;

  var tendance = null;
  if (state.poids.length >= 2) {
    var derniereDate = new Date(state.poids[state.poids.length - 1].date);
    var ilY7Jours = new Date(derniereDate);
    ilY7Jours.setDate(ilY7Jours.getDate() - 7);

    var refIndex = 0;
    for (var i = state.poids.length - 1; i >= 0; i--) {
      if (new Date(state.poids[i].date) <= ilY7Jours) { refIndex = i; break; }
    }
    if (refIndex !== state.poids.length - 1) tendance = actuel - state.poids[refIndex].valeur;
  }

  return { actuel: actuel, delta: delta, tendance: tendance };
}

function formatDelta(d) {
  if (d === null || d === undefined) return '—';
  var signe = d > 0 ? '+' : '';
  return signe + d.toFixed(1) + ' kg';
}

function classeDelta(d) {
  if (d === null || d === undefined || d === 0) return '';
  return d > 0 ? 'up' : 'down';
}

function rendreStatsPoids() {
  var stats = calculerStatsPoids();

  var elActuel = document.getElementById('ws-current');
  elActuel.textContent = stats.actuel !== null ? stats.actuel.toFixed(1) : '—';

  var elDelta = document.getElementById('ws-delta');
  elDelta.textContent = formatDelta(stats.delta);
  elDelta.className = 'weight-stat-value ' + classeDelta(stats.delta);

  var elTrend = document.getElementById('ws-trend');
  elTrend.textContent = formatDelta(stats.tendance);
  elTrend.className = 'weight-stat-value ' + classeDelta(stats.tendance);
}

function rendreListePoids() {
  var liste = document.getElementById('weight-list');
  liste.innerHTML = '';

  var inverse = state.poids.slice().reverse();

  inverse.forEach(function(p, i) {
    var indexOriginal = state.poids.length - 1 - i;
    var precedent = indexOriginal > 0 ? state.poids[indexOriginal - 1].valeur : null;
    var delta = precedent !== null ? p.valeur - precedent : null;

    var dateAffichee = new Date(p.date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });

    var deltaHTML = '';
    if (delta !== null) {
      var signe = delta > 0 ? '+' : '';
      deltaHTML = '<span class="weight-row-delta ' + classeDelta(delta) + '">' + signe + delta.toFixed(1) + '</span>';
    }

    var row = document.createElement('div');
    row.className = 'weight-row';
    row.innerHTML =
      '<span class="weight-row-date">' + dateAffichee + '</span>' +
      '<span class="weight-row-value">' + p.valeur.toFixed(1) + ' kg</span>' +
      deltaHTML +
      '<button class="btn-delete" data-date="' + p.date + '">🗑️</button>';

    row.querySelector('.btn-delete').addEventListener('click', function() { supprimerPoids(p.date); });
    liste.appendChild(row);
  });
}

function rendreGraphiquePoids() {
  var canvas = document.getElementById('chart-weight');
  var empty = document.getElementById('chart-empty');

  if (state.poids.length < 2) {
    canvas.style.display = 'none';
    empty.style.display = 'flex';
    if (chartWeight) { chartWeight.destroy(); chartWeight = null; }
    return;
  }

  canvas.style.display = 'block';
  empty.style.display = 'none';

  var labels = state.poids.map(function(p) {
    return new Date(p.date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
  });
  var valeurs = state.poids.map(function(p) { return p.valeur; });

  if (chartWeight) chartWeight.destroy();

  chartWeight = new Chart(canvas, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        data: valeurs,
        borderColor: '#06b6d4',
        backgroundColor: 'rgba(6,182,212,0.15)',
        borderWidth: 2,
        tension: 0.3,
        fill: true,
        pointBackgroundColor: '#06b6d4',
        pointBorderColor: '#fff',
        pointBorderWidth: 2,
        pointRadius: 4,
        pointHoverRadius: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
            backgroundColor: '#1a1a24',
            borderColor: 'rgba(255,255,255,0.16)',
            borderWidth: 1,
            padding: 10,
            callbacks: { label: function(ctx) { return ctx.parsed.y.toFixed(1) + ' kg'; } }
        }
      },
     scales: {
         x: {
             grid: { color: 'rgba(255,255,255,0.05)' },
             ticks: { color: '#b8b7c4', font: { size: 11 } }
         },
         y: {
             grid: { color: 'rgba(255,255,255,0.05)' },
             ticks: {
                 color: '#b8b7c4',
                 font: { size: 11 },
                 callback: function(v) {
        // Arrondi à 1 décimale max pour éviter les 104.000000001
        return (Math.round(v * 10) / 10) + ' kg';
      }
    }
  }
}
    }
  });
}

function rendreSuiviPoids() {
  rendreStatsPoids();
  rendreListePoids();
  rendreGraphiquePoids();
}

// ===========================================================
// COUNTDOWN — date de course
// ===========================================================

if (!state.course) {
  state.course = { nom: '', date: null };
  sauvegarderEtat();
}

function creerModalCourse() {
  var overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'modal-course';
  overlay.innerHTML =
    '<div class="modal-sheet">' +
      '<div class="modal-handle"></div>' +
      '<p class="modal-title">Ma course cible</p>' +
      '<div class="form-group">' +
        '<label>Nom de la course</label>' +
        '<input type="text" id="course-nom" class="validation-input" placeholder="Ironman Nice 2026" />' +
      '</div>' +
      '<div class="form-group">' +
        '<label>Date de la course</label>' +
        '<input type="date" id="course-date" class="validation-input" />' +
      '</div>' +
      '<div class="modal-actions" style="margin-top:16px;">' +
        '<button class="btn-ghost" id="course-annuler">Annuler</button>' +
        '<button class="btn-primary" id="course-sauver">Sauvegarder</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(overlay);

  overlay.addEventListener('click', function(e) { if (e.target === overlay) fermerModalCourse(); });
  document.getElementById('course-annuler').addEventListener('click', fermerModalCourse);
  document.getElementById('course-sauver').addEventListener('click', sauverCourse);
}

function ouvrirModalCourse() {
  document.getElementById('course-nom').value = state.course.nom || '';
  document.getElementById('course-date').value = state.course.date || '';
  document.getElementById('modal-course').classList.add('open');
}

function fermerModalCourse() { document.getElementById('modal-course').classList.remove('open'); }

function sauverCourse() {
  var nom = document.getElementById('course-nom').value.trim();
  var date = document.getElementById('course-date').value;
  if (!nom || !date) { alert('Renseigne le nom et la date de ta course'); return; }
  state.course.nom = nom;
  state.course.date = date;
  sauvegarderEtat();
  fermerModalCourse();
  rafraichirCountdown();
  rendreDashboard();
}

function rafraichirCountdown() {
  var raceBadge = document.getElementById('race-badge');
  var raceName = document.getElementById('cd-race-name');
  var display = document.getElementById('cd-display');
  var empty = document.getElementById('cd-empty');

  if (!state.course.date) {
    raceBadge.textContent = '🏁 J-—';
    raceName.textContent = '— Aucune course définie —';
    display.style.display = 'none';
    empty.style.display = 'block';
    return;
  }

  var maintenant = new Date();
  var courseDate = new Date(state.course.date + 'T08:00:00');
  var diff = courseDate - maintenant;

  if (diff <= 0) {
    raceBadge.textContent = '🏁 LE JOUR J !';
    raceName.textContent = state.course.nom + ' — C\'est aujourd\'hui ou passé !';
    display.style.display = 'none';
    empty.style.display = 'block';
    empty.textContent = '🎉 Bonne chance pour ta course !';
    return;
  }

  var jours   = Math.floor(diff / (1000 * 60 * 60 * 24));
  var heures  = Math.floor((diff / (1000 * 60 * 60)) % 24);
  var minutes = Math.floor((diff / (1000 * 60)) % 60);
  var secondes = Math.floor((diff / 1000) % 60);

  raceBadge.textContent = '🏁 J-' + jours;
  raceName.textContent = state.course.nom;
  display.style.display = 'grid';
  empty.style.display = 'none';

  document.getElementById('cd-days').textContent  = jours;
  document.getElementById('cd-hours').textContent = heures;
  document.getElementById('cd-mins').textContent  = minutes;
  document.getElementById('cd-secs').textContent  = secondes;
}

// ===========================================================
// ANIMATION LEVEL UP
// ===========================================================

function afficherLevelUp(nouveauNiveau) {
  var overlay = document.getElementById('levelup-overlay');
  document.getElementById('levelup-number').textContent = nouveauNiveau;
  document.getElementById('levelup-msg').textContent =
    'Tu as atteint le niveau ' + nouveauNiveau + ' !';
  overlay.classList.add('show');
}

document.getElementById('levelup-close').addEventListener('click', function() {
  document.getElementById('levelup-overlay').classList.remove('show');
});
// Fermer aussi en cliquant sur le fond
document.getElementById('levelup-overlay').addEventListener('click', function(e) {
  if (e.target === this) this.classList.remove('show');
});

// ===========================================================
// EXPORT / IMPORT des données
// ===========================================================

function exporterDonnees() {
  var contenu = JSON.stringify(state, null, 2);
  var blob = new Blob([contenu], { type: 'application/json' });
  var url = URL.createObjectURL(blob);

  var date = new Date().toISOString().slice(0, 10);
  var nomFichier = 'irontracker-' + date + '.json';

  var lien = document.createElement('a');
  lien.href = url;
  lien.download = nomFichier;
  document.body.appendChild(lien);
  lien.click();
  document.body.removeChild(lien);
  URL.revokeObjectURL(url);
}

function importerDonnees(fichier) {
  var lecteur = new FileReader();
  lecteur.onload = function(e) {
    try {
      var donnees = JSON.parse(e.target.result);

      if (!donnees.semaine || !Array.isArray(donnees.semaine)) {
        alert('Fichier invalide : structure inattendue');
        return;
      }

      if (!confirm('Cela va écraser tes données actuelles. Continuer ?')) return;

      Object.keys(state).forEach(function(k) { delete state[k]; });
      Object.keys(donnees).forEach(function(k) { state[k] = donnees[k]; });

      sauvegarderEtat();

      rendreSemainier();
      rafraichirStats();
      rendreNutrition();
      rafraichirCountdown();
      rendreSuiviPoids();
      rendreDashboard();

      alert('✅ Données importées avec succès');
    } catch (err) {
      alert('Erreur de lecture : ' + err.message);
    }
  };
  lecteur.readAsText(fichier);
}

// ===========================================================
// CATALOGUE DES WIDGETS
// ===========================================================
// Chaque widget définit :
//   id          : identifiant unique
//   label       : nom affiché dans le catalogue
//   icon        : emoji
//   description : phrase courte
//   fullWidth   : true = pleine largeur, false = demi (2 colonnes)
//   render(el)  : génère le HTML interne du widget
//   refresh(el) : (optionnel) actualise les valeurs sans regénérer
// ===========================================================

var WIDGETS = {

  avatar3d: {
    label: 'Avatar 3D',
    icon: '🧬',
    description: 'Ton athlète qui évolue avec ton niveau',
    fullWidth: true,
    render: function(el) {
      el.classList.add('widget-avatar3d');
      el.innerHTML =
        '<div class="widget-header">' +
            '<span class="widget-icon">🧬</span>' +
            '<span class="widget-title">Athlète</span>' +
        '</div>' +
        '<div id="avatar-3d-canvas"></div>';

      var container = el.querySelector('#avatar-3d-canvas');

      setTimeout(function() {
        // Cas 1 : pas encore initialisé → première init complète
        if (typeof initAvatar3D === 'function' && (!avatar3D || !avatar3D.initialise)) {
          initAvatar3D();
          return;
        }
        // Cas 2 : déjà initialisé → on déplace simplement le canvas existant
        if (avatar3D && avatar3D.renderer && avatar3D.renderer.domElement) {
          container.appendChild(avatar3D.renderer.domElement);
          // Re-dimensionner au cas où le widget aurait changé de taille
          if (typeof redimensionnerAvatar === 'function') {
            redimensionnerAvatar();
          }
        }
      }, 50);
    }
  },

  level: {
    label: 'Niveau & XP',
    icon: '⭐',
    description: 'Ton niveau actuel et progression',
    fullWidth: false,
    render: function(el) {
      el.classList.add('widget-level');
      var info = calculerNiveau(state.xpTotal);
      el.innerHTML =
        '<div class="widget-header">' +
          '<span class="widget-icon">⭐</span>' +
          '<span class="widget-title">Niveau</span>' +
        '</div>' +
        '<div class="level-num">' + info.niveau + '</div>' +
        '<div class="level-mini-bar"><div class="level-mini-fill" style="width:' + info.pourcentage + '%"></div></div>' +
        '<div class="level-mini-info">' + info.xpDansNiveau + ' / ' + info.xpEcart + ' XP</div>';
    }
  },

  countdown: {
    label: 'Compte à rebours',
    icon: '🏁',
    description: 'Date de ta course cible',
    fullWidth: false,
    render: function(el) {
      el.classList.add('widget-countdown');
      el.innerHTML =
        '<div class="widget-header">' +
          '<span class="widget-icon">🏁</span>' +
          '<span class="widget-title">Course</span>' +
        '</div>' +
        '<div class="cd-content"></div>';
      WIDGETS.countdown.refresh(el);
    },
    refresh: function(el) {
      var content = el.querySelector('.cd-content');
      if (!content) return;

      if (!state.course || !state.course.date) {
        content.innerHTML = '<div class="cd-empty-mini">Aucune course définie</div>';
        return;
      }

      var courseDate = new Date(state.course.date + 'T08:00:00');
      var diff = courseDate - new Date();

      if (diff <= 0) {
        content.innerHTML =
          '<div class="cd-name">' + state.course.nom + '</div>' +
          '<div class="cd-empty-mini">🎉 Le jour J !</div>';
        return;
      }

      var jours = Math.floor(diff / 86400000);
      var heures = Math.floor((diff / 3600000) % 24);
      var mins = Math.floor((diff / 60000) % 60);

      content.innerHTML =
        '<div class="cd-name">' + state.course.nom + '</div>' +
        '<div class="cd-mini-display">' +
          '<div class="cd-mini-unit">' +
            '<span class="cd-mini-value">' + jours + '</span>' +
            '<span class="cd-mini-name">jours</span>' +
          '</div>' +
          '<div class="cd-mini-unit">' +
            '<span class="cd-mini-value">' + heures + '</span>' +
            '<span class="cd-mini-name">h</span>' +
          '</div>' +
          '<div class="cd-mini-unit">' +
            '<span class="cd-mini-value">' + mins + '</span>' +
            '<span class="cd-mini-name">min</span>' +
          '</div>' +
        '</div>';
    }
  },

  stats: {
    label: 'Stats hebdo',
    icon: '📊',
    description: 'Séances, jours ON, XP',
    fullWidth: true,
    render: function(el) {
      var sessions = 0, jourON = 0;
      state.semaine.forEach(function(j) {
        if (j.plan.length === 0) return;
        if (j.plan.indexOf('rest') === -1) {
          jourON++;
          sessions += j.plan.length;
        }
      });
      el.innerHTML =
        '<div class="widget-header">' +
          '<span class="widget-icon">📊</span>' +
          '<span class="widget-title">Cette semaine</span>' +
        '</div>' +
        '<div class="widget-stats-grid">' +
          '<div><div class="stat-mini-value">' + sessions + '</div><div class="stat-mini-label">Séances</div></div>' +
          '<div><div class="stat-mini-value">' + jourON + '</div><div class="stat-mini-label">Jours ON</div></div>' +
          '<div><div class="stat-mini-value">' + state.xpTotal + '</div><div class="stat-mini-label">XP Total</div></div>' +
        '</div>';
    }
  },

  weight: {
    label: 'Poids actuel',
    icon: '⚖️',
    description: 'Dernière mesure et variation',
    fullWidth: false,
    render: function(el) {
      el.classList.add('widget-weight');
      var html =
        '<div class="widget-header">' +
          '<span class="widget-icon">⚖️</span>' +
          '<span class="widget-title">Poids</span>' +
        '</div>';

      if (!state.poids || state.poids.length === 0) {
        html += '<div class="weight-empty">Aucune mesure</div>';
      } else {
        var stats = calculerStatsPoids();
        html += '<div><span class="weight-num">' + stats.actuel.toFixed(1) + '</span><span class="weight-num-unit">kg</span></div>';
        if (stats.delta !== null && stats.delta !== 0) {
          var classe = stats.delta > 0 ? 'up' : 'down';
          var signe = stats.delta > 0 ? '+' : '';
          html += '<div class="weight-delta ' + classe + '">' + signe + stats.delta.toFixed(1) + ' kg total</div>';
        }
      }
      el.innerHTML = html;
    }
  },

  miniChart: {
    label: 'Graphique poids',
    icon: '📈',
    description: 'Évolution sur la période',
    fullWidth: true,
    render: function(el) {
      el.classList.add('widget-mini-chart');
      el.innerHTML =
        '<div class="widget-header">' +
          '<span class="widget-icon">📈</span>' +
          '<span class="widget-title">Évolution poids</span>' +
        '</div>';

      if (!state.poids || state.poids.length < 2) {
        el.innerHTML += '<div class="weight-empty" style="text-align:center; padding:30px 0;">Au moins 2 mesures requises</div>';
        return;
      }

      var canvas = document.createElement('canvas');
      el.appendChild(canvas);

      new Chart(canvas, {
        type: 'line',
        data: {
          labels: state.poids.map(function(p) {
            return new Date(p.date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
          }),
          datasets: [{
            data: state.poids.map(function(p) { return p.valeur; }),
            borderColor: '#06b6d4',
            backgroundColor: 'rgba(6,182,212,0.15)',
            borderWidth: 2,
            tension: 0.3,
            fill: true,
            pointRadius: 0,
            pointHoverRadius: 4
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false }, tooltip: { enabled: false } },
          scales: {
            x: { display: false },
            y: { display: false }
          }
        }
      });
    }
  },

  todayPlan: {
    label: 'Plan du jour',
    icon: '📅',
    description: 'Activités prévues aujourd\'hui',
    fullWidth: false,
    render: function(el) {
      var todayIdx = jourAujourdhui();
      var jour = state.semaine[todayIdx];
      el.innerHTML =
        '<div class="widget-header">' +
          '<span class="widget-icon">📅</span>' +
          '<span class="widget-title">Aujourd\'hui</span>' +
        '</div>';

      if (jour.plan.length === 0) {
        el.innerHTML += '<div class="widget-today-empty">Aucune séance planifiée</div>';
        return;
      }

      var tags = jour.plan.map(function(id) {
        var act = ACTIVITES.find(function(a) { return a.id === id; });
        return '<span class="tag tag-' + id + '">' + act.label + '</span>';
      }).join('');

      var status = '';
      if (jour.valide) status = '<div style="font-size:11px; color:var(--accent-orange); font-weight:700;">✓ Validé · +' + jour.xpGagne + ' XP</div>';

      el.innerHTML += '<div class="widget-today-tags">' + tags + '</div>' + status;
    }
  },

  quickAction: {
    label: 'Validation rapide',
    icon: '✓',
    description: 'Bouton pour valider la séance du jour',
    fullWidth: false,
    render: function(el) {
      el.classList.add('widget-quick-action');
      var todayIdx = jourAujourdhui();
      var jour = state.semaine[todayIdx];

      el.innerHTML =
        '<div class="widget-header">' +
          '<span class="widget-icon">✓</span>' +
          '<span class="widget-title">Action rapide</span>' +
        '</div>';

      var disable = (jour.plan.length === 0) || (jour.plan.indexOf('rest') !== -1) || jour.valide;
      var label = 'Valider';
      var hint = '';

      if (jour.plan.length === 0) { label = 'Rien planifié'; hint = 'Planifie ta séance d\'abord'; }
      else if (jour.plan.indexOf('rest') !== -1) { label = 'Jour de repos'; hint = 'Bonne récupération !'; }
      else if (jour.valide) { label = '✓ Déjà validé'; hint = '+' + jour.xpGagne + ' XP gagnés'; }
      else { label = '+ Valider la séance'; }

      el.innerHTML +=
        '<button class="btn-quick"' + (disable ? ' disabled' : '') + ' onclick="ouvrirModalValidation(' + todayIdx + ')">' + label + '</button>' +
        (hint ? '<div class="quick-hint">' + hint + '</div>' : '');
    }
  }
};

// ===========================================================
// RENDU DU DASHBOARD
// ===========================================================

var dashboardEditing = false;

function rendreDashboard() {
  var grid = document.getElementById('dashboard-grid');
  if (!grid) return;

  grid.innerHTML = '';

  state.dashboard.widgets.forEach(function(id, index) {
    var def = WIDGETS[id];
    if (!def) return;

    var widget = document.createElement('div');
    widget.className = 'widget' + (def.fullWidth ? ' full-width' : '');
    widget.dataset.widgetId = id;
    widget.dataset.index = index;
    widget.draggable = true;

    // Contenu du widget D'ABORD (sinon innerHTML l'écrase)
    def.render(widget);

    // Bouton de suppression APRÈS le render
    var removeBtn = document.createElement('button');
    removeBtn.className = 'widget-remove';
    removeBtn.textContent = '×';
    removeBtn.title = 'Retirer ce widget';
    removeBtn.addEventListener('click', function(e) {
      e.stopPropagation();
      e.preventDefault();
      retirerWidget(id);
    });
    widget.appendChild(removeBtn);

    grid.appendChild(widget);
  });

  // Bouton "Ajouter widget"
  var btnAdd = document.createElement('button');
  btnAdd.className = 'widget-add';
  btnAdd.innerHTML = '<span style="font-size:20px;">+</span> Ajouter un widget';
  btnAdd.addEventListener('click', ouvrirCatalogueWidgets);
  grid.appendChild(btnAdd);

  if (dashboardEditing) brancherDragDrop();
}

// Rafraîchir uniquement les widgets qui ont une fonction refresh()
function rafraichirDashboard() {
  var grid = document.getElementById('dashboard-grid');
  if (!grid) return;
  grid.querySelectorAll('.widget').forEach(function(el) {
    var id = el.dataset.widgetId;
    var def = WIDGETS[id];
    if (def && def.refresh) def.refresh(el);
  });
}

// Toggle mode édition
function toggleEditDashboard() {
  dashboardEditing = !dashboardEditing;
  var grid = document.getElementById('dashboard-grid');
  var btn = document.getElementById('btn-edit-dashboard');
  var label = document.getElementById('btn-edit-label');

  grid.classList.toggle('editing', dashboardEditing);
  btn.classList.toggle('active', dashboardEditing);
  label.textContent = dashboardEditing ? 'Terminer' : 'Éditer';

  if (dashboardEditing) brancherDragDrop();
}

// Retrait d'un widget
function retirerWidget(id) {
  state.dashboard.widgets = state.dashboard.widgets.filter(function(w) { return w !== id; });
  sauvegarderEtat();
  rendreDashboard();
}

// ===========================================================
// CATALOGUE — modal d'ajout
// ===========================================================

function creerModalCatalogue() {
  if (document.getElementById('modal-catalogue')) return;

  var overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'modal-catalogue';
  overlay.innerHTML =
    '<div class="modal-sheet">' +
      '<div class="modal-handle"></div>' +
      '<p class="modal-title">Ajouter un widget</p>' +
      '<div class="widget-catalog" id="widget-catalog-list"></div>' +
      '<div class="modal-actions">' +
        '<button class="btn-ghost" id="catalogue-fermer">Fermer</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(overlay);

  overlay.addEventListener('click', function(e) {
    if (e.target === overlay) fermerCatalogue();
  });
  document.getElementById('catalogue-fermer').addEventListener('click', fermerCatalogue);
}

function ouvrirCatalogueWidgets() {
  var liste = document.getElementById('widget-catalog-list');
  liste.innerHTML = '';

  Object.keys(WIDGETS).forEach(function(id) {
    var def = WIDGETS[id];
    var actif = state.dashboard.widgets.indexOf(id) !== -1;

    var item = document.createElement('div');
    item.className = 'catalog-item' + (actif ? ' disabled' : '');
    item.innerHTML =
      '<span class="catalog-item-icon">' + def.icon + '</span>' +
      '<div class="catalog-item-info">' +
        '<div class="catalog-item-name">' + def.label + '</div>' +
        '<div class="catalog-item-desc">' + def.description + '</div>' +
      '</div>' +
      (actif ? '<span class="catalog-item-status active">Actif</span>' : '');

    if (!actif) {
      item.addEventListener('click', function() {
        ajouterWidget(id);
        fermerCatalogue();
      });
    }
    liste.appendChild(item);
  });

  document.getElementById('modal-catalogue').classList.add('open');
}

function fermerCatalogue() {
  document.getElementById('modal-catalogue').classList.remove('open');
}

function ajouterWidget(id) {
  if (state.dashboard.widgets.indexOf(id) === -1) {
    state.dashboard.widgets.push(id);
    sauvegarderEtat();
    rendreDashboard();
  }
}

// ===========================================================
// DRAG & DROP
// ===========================================================

var dragSource = null;

function brancherDragDrop() {
  var grid = document.getElementById('dashboard-grid');
  var widgets = grid.querySelectorAll('.widget');

  widgets.forEach(function(el) {
    el.addEventListener('dragstart', function(e) {
      if (!dashboardEditing) { e.preventDefault(); return; }
      dragSource = el;
      el.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
    });

    el.addEventListener('dragend', function() {
      el.classList.remove('dragging');
      grid.querySelectorAll('.widget').forEach(function(w) { w.classList.remove('drag-over'); });
    });

    el.addEventListener('dragover', function(e) {
      if (!dashboardEditing || !dragSource || dragSource === el) return;
      e.preventDefault();
      el.classList.add('drag-over');
    });

    el.addEventListener('dragleave', function() {
      el.classList.remove('drag-over');
    });

    el.addEventListener('drop', function(e) {
      if (!dashboardEditing || !dragSource || dragSource === el) return;
      e.preventDefault();
      el.classList.remove('drag-over');

      var fromId = dragSource.dataset.widgetId;
      var toId = el.dataset.widgetId;
      var widgets = state.dashboard.widgets;
      var fromIdx = widgets.indexOf(fromId);
      var toIdx = widgets.indexOf(toId);

      // Réorganiser
      widgets.splice(fromIdx, 1);
      widgets.splice(toIdx, 0, fromId);

      sauvegarderEtat();
      rendreDashboard();
      // Rebrancher l'édition
      var grid = document.getElementById('dashboard-grid');
      grid.classList.add('editing');
    });
  });
}

// ===========================================================
// NOUVELLE SEMAINE — archivage
// ===========================================================

function demarrerNouvelleSemaine() {
  // Confirmation utilisateur
  var nbSeances = state.semaine.filter(function(j) { return j.valide; }).length;
  var xpSemaine = state.semaine.reduce(function(acc, j) { return acc + (j.xpGagne || 0); }, 0);

  var msg = 'Démarrer une nouvelle semaine ?\n\n';
  msg += 'Semaine actuelle : ' + nbSeances + ' séances validées · ' + xpSemaine + ' XP\n';
  msg += 'Cette semaine sera archivée et le planning remis à blanc.';

  if (!confirm(msg)) return;

  // Archiver la semaine actuelle si elle a au moins 1 activité planifiée
  var aDuContenu = state.semaine.some(function(j) { return j.plan.length > 0; });

  if (aDuContenu) {
    state.historiqueSemaines.push({
      dateArchivage: new Date().toISOString().slice(0, 10),
      seances: nbSeances,
      xpGagne: xpSemaine,
      details: JSON.parse(JSON.stringify(state.semaine)) // copie profonde
    });
  }

  // Réinitialiser la semaine
  state.semaine = JOURS.map(function(j) {
    return { jour: j, plan: [], realise: {}, valide: false, xpGagne: 0 };
  });

  sauvegarderEtat();
  rendreSemainier();
  rendreHistoriqueSemaines();
  rafraichirStats();
  rendreDashboard();

  alert('✅ Nouvelle semaine démarrée ! L\'ancienne est archivée.');
}

function rendreHistoriqueSemaines() {
  var container = document.getElementById('historique-semaines');
  if (!container) return;

  if (!state.historiqueSemaines || state.historiqueSemaines.length === 0) {
    container.innerHTML = '';
    return;
  }

  // Affichage du plus récent au plus ancien
  var html = '<div class="historique-titre">Historique (' + state.historiqueSemaines.length + ')</div>';

  state.historiqueSemaines.slice().reverse().forEach(function(s) {
    var dateAffichee = new Date(s.dateArchivage).toLocaleDateString('fr-FR', {
      day: '2-digit', month: 'short', year: 'numeric'
    });
    html +=
      '<div class="historique-item">' +
        '<div class="historique-item-info">' +
          '<div class="historique-item-date">Semaine du ' + dateAffichee + '</div>' +
          '<div class="historique-item-stats">' + s.seances + ' séances validées</div>' +
        '</div>' +
        '<div class="historique-item-xp">+' + s.xpGagne + ' XP</div>' +
      '</div>';
  });

  container.innerHTML = html;
}

// ===========================================================
// FIREBASE — Authentification & Sync
// ===========================================================

var currentUser = null;
var unsubscribeSnapshot = null;     // pour stopper l'écoute Firestore quand on se déconnecte
var skipNextLocalSave = false;       // évite les boucles de sync (cloud → local → cloud → ...)
var syncStatus = 'disconnected';     // 'disconnected' | 'syncing' | 'synced' | 'error'

// ---------- Connexion Google ----------
function connecterGoogle() {
  var provider = new firebase.auth.GoogleAuthProvider();
  setSyncStatus('syncing', 'Connexion...');

  auth.signInWithPopup(provider)
    .then(function(result) {
      console.log('✅ Connecté :', result.user.email);
      // onAuthStateChanged va prendre le relais automatiquement
    })
    .catch(function(err) {
      console.error('❌ Erreur connexion :', err);
      setSyncStatus('error', 'Erreur de connexion');
      alert('Erreur de connexion : ' + err.message);
    });
}

// ---------- Déconnexion ----------
function deconnecter() {
  if (!confirm('Te déconnecter ? Tes données restent sur cet appareil.')) return;
  auth.signOut().then(function() {
    console.log('👋 Déconnecté');
  });
}

// ---------- Mise à jour UI selon l'état ----------
function setSyncStatus(status, text) {
  syncStatus = status;
  var el = document.getElementById('auth-status');
  if (!el) return;
  el.className = 'auth-status' + (status === 'syncing' ? ' syncing' : '') + (status === 'error' ? ' error' : '');
  document.getElementById('auth-status-text').textContent = text || 'Synchronisé';
}

function afficherUtilisateur(user) {
  if (user) {
    document.getElementById('auth-disconnected').style.display = 'none';
    document.getElementById('auth-connected').style.display = 'flex';
    document.getElementById('auth-name').textContent = user.displayName || user.email;
    document.getElementById('auth-avatar').src = user.photoURL || '';
    document.getElementById('auth-avatar').alt = user.displayName || '';
  } else {
    document.getElementById('auth-disconnected').style.display = 'block';
    document.getElementById('auth-connected').style.display = 'none';
  }
}

// ---------- Fusion des données local ↔ cloud ----------
// Stratégie simple : "le plus récemment modifié gagne"
// Champ state.lastModified (timestamp en ms) servant de référence
function fusionnerStates(local, cloud) {
  var localTime = local.lastModified || 0;
  var cloudTime = cloud.lastModified || 0;

  if (cloudTime > localTime) {
    console.log('☁️ Cloud plus récent, on prend le cloud');
    return cloud;
  } else {
    console.log('💻 Local plus récent (ou égal), on garde le local');
    return local;
  }
}

// ---------- Téléverser le state local vers Firestore ----------
// ---------- Téléverser le state local vers Firestore ----------
function uploadVersFirestore() {
  if (!currentUser) return;
  setSyncStatus('syncing', 'Sync en cours...');

  state.lastModified = Date.now();
  // Sauvegarde directe en localStorage SANS passer par le wrapper (évite la boucle)
  localStorage.setItem('irontracker_v3', JSON.stringify(state));

  db.collection('users').doc(currentUser.uid).set(state)
    .then(function() {
      setSyncStatus('synced', 'Synchronisé');
      console.log('☁️ Upload réussi');
    })
    .catch(function(err) {
      console.error('❌ Upload échoué :', err);
      setSyncStatus('error', 'Erreur de sync');
    });
}

// Version "debounced" — évite de spammer Firestore
var uploadTimer = null;
function planifierUpload() {
  if (!currentUser) return;
  clearTimeout(uploadTimer);
  uploadTimer = setTimeout(uploadVersFirestore, 1000);
}

// ---------- Écoute en temps réel des changements distants ----------
function ecouterFirestore() {
  if (unsubscribeSnapshot) unsubscribeSnapshot();

  unsubscribeSnapshot = db.collection('users').doc(currentUser.uid)
    .onSnapshot({ includeMetadataChanges: false }, function(doc) {
      // Ignore les snapshots qui viennent de NOTRE PROPRE écriture
      // (hasPendingWrites = true tant que l'écriture n'a pas été confirmée)
      if (doc.metadata.hasPendingWrites) {
        return;
      }

      if (!doc.exists) {
        console.log('☁️ Premier login, upload du local vers le cloud');
        uploadVersFirestore();
        return;
      }

      var cloudState = doc.data();
      var localTime = state.lastModified || 0;
      var cloudTime = cloudState.lastModified || 0;

      // Si l'écart est petit (< 2s), c'est probablement notre propre upload qui revient
      if (Math.abs(cloudTime - localTime) < 2000) {
        setSyncStatus('synced', 'Synchronisé');
        return;
      }

      if (cloudTime > localTime) {
        console.log('☁️ Cloud plus récent, mise à jour locale');
        skipNextLocalSave = true;

        Object.keys(state).forEach(function(k) { delete state[k]; });
        Object.keys(cloudState).forEach(function(k) { state[k] = cloudState[k]; });
        sauvegarderEtat();

        rendreSemainier();
        rafraichirStats();
        rendreNutrition();
        rafraichirCountdown();
        rendreSuiviPoids();
        rendreDashboard();
        rendreHistoriqueSemaines();

        setSyncStatus('synced', 'Synchronisé');
      } else {
        setSyncStatus('synced', 'Synchronisé');
      }
    }, function(err) {
      console.error('❌ Snapshot error :', err);
      setSyncStatus('error', 'Erreur de sync');
    });
}

// ---------- Hook : appelé à chaque login/logout ----------

auth.onAuthStateChanged(function(user) {
  currentUser = user;
  afficherUtilisateur(user);

  if (user) {
    console.log('🔐 Auth état : connecté', user.email);
    setSyncStatus('syncing', 'Synchronisation...');
    ecouterFirestore();
    cacherEcranBienvenue();
  } else {
    console.log('🔓 Auth état : déconnecté');
    if (unsubscribeSnapshot) {
      unsubscribeSnapshot();
      unsubscribeSnapshot = null;
    }
    // Si l'utilisateur n'a jamais choisi "skip", on lui montre l'écran
    if (!localStorage.getItem('irontracker_skip_auth')) {
      afficherEcranBienvenue();
    }
  }
});

// ---------- Écran de bienvenue ----------
function afficherEcranBienvenue() {
  var screen = document.getElementById('welcome-screen');
  if (screen) screen.classList.remove('hidden');
}

function cacherEcranBienvenue() {
  var screen = document.getElementById('welcome-screen');
  if (screen) screen.classList.add('hidden');
}

function continuerSansCompte() {
  localStorage.setItem('irontracker_skip_auth', '1');
  cacherEcranBienvenue();
}

// ---------- Wrapper pour sauvegarderEtat() : sync auto ----------
var sauvegarderEtatOriginal = sauvegarderEtat;
sauvegarderEtat = function() {
  sauvegarderEtatOriginal();
  if (skipNextLocalSave) {
    skipNextLocalSave = false;
    return;
  }
  if (currentUser) {
    state.lastModified = Date.now();
    localStorage.setItem('irontracker_v3', JSON.stringify(state));
    planifierUpload();
  }
};

// ===========================================================
// INITIALISATION FINALE
// ===========================================================
creerModalPlan();
creerModalValidation();
creerModalNutrition();
creerModalCourse();
creerModalPoids();
rendreSemainier();
rafraichirStats();
rendreNutrition();
rafraichirCountdown();
rendreSuiviPoids();
creerModalCatalogue();
rendreDashboard();

document.getElementById('btn-set-race').addEventListener('click', ouvrirModalCourse);
document.getElementById('btn-add-weight').addEventListener('click', ouvrirModalPoids);
document.getElementById('btn-edit-dashboard').addEventListener('click', toggleEditDashboard);
document.getElementById('btn-new-week').addEventListener('click', demarrerNouvelleSemaine);
rendreHistoriqueSemaines();

document.getElementById('btn-export').addEventListener('click', exporterDonnees);
document.getElementById('btn-import').addEventListener('click', function() {
  document.getElementById('file-import').click();
});
document.getElementById('file-import').addEventListener('change', function(e) {
  if (e.target.files.length > 0) importerDonnees(e.target.files[0]);
  e.target.value = '';
});

setInterval(function() {
  rafraichirCountdown();
  // Rafraîchir aussi le widget countdown si présent
  rafraichirDashboard();
}, 1000);

activerOnglet(localStorage.getItem('irontracker_onglet') || 'avatar');

// ===========================================================
// AVATAR 3D — Three.js
// ===========================================================

var avatar3D = {
  scene: null,
  camera: null,
  renderer: null,
  controls: null,
  athlete: null,      // groupe parent qui contient toutes les pièces
  parts: {},          // référence à chaque partie (tête, torse, etc.)
  equipment: {},      // référence aux équipements (bandeau, casquette...)
  aura: null,         // halo lumineux niveau 10+
  clock: null,        // horloge pour les animations
  initialise: false
};

// Couleurs par palier
function couleurNiveau(niveau) {
  if (niveau >= 10) return 0xfbbf24; // or
  if (niveau >= 8)  return 0xef4444; // rouge
  if (niveau >= 6)  return 0xf97316; // orange
  if (niveau >= 4)  return 0x22c55e; // vert
  if (niveau >= 2)  return 0x06b6d4; // cyan
  return 0x6a6a7e; // gris
}

// ---------- Construction de l'athlète V2 ----------
function construireAthlete() {
  var THREE = window.THREE;
  var groupe = new THREE.Group();

  // === MATÉRIAUX ===
  var couleurPeau = 0xe8b896;
  var matPeau = new THREE.MeshStandardMaterial({
    color: couleurPeau, roughness: 0.7, metalness: 0
  });
  var matCheveux = new THREE.MeshStandardMaterial({
    color: 0x3d2817, roughness: 0.85
  });
  var matVetements = new THREE.MeshStandardMaterial({
    color: 0x6a6a7e, roughness: 0.6, metalness: 0.1
  });
  var matPantalon = new THREE.MeshStandardMaterial({
    color: 0x1a1a24, roughness: 0.7
  });
  var matBaskets = new THREE.MeshStandardMaterial({
    color: 0xeacc7a, roughness: 0.5, metalness: 0.1
  });
  var matSemelle = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.9
  });

  // === TÊTE (grosse, style chibi) ===
  var tete = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 24, 20),
    matPeau
  );
  tete.position.y = 1.95;
  // Légèrement aplatie pour un look stylisé
  tete.scale.set(1, 0.95, 0.95);

  // --- Cheveux (calotte arrière) ---
  var cheveuxArriere = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 24, 20, 0, Math.PI * 2, 0, Math.PI * 0.55),
    matCheveux
  );
  cheveuxArriere.position.y = 2.0;
  cheveuxArriere.rotation.x = -0.2;

  // --- Barbe (demi-sphère sous le menton) ---
  var barbe = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 16, 12, 0, Math.PI * 2, Math.PI * 0.4, Math.PI * 0.5),
    matCheveux
  );
  barbe.position.set(0, 1.78, 0.05);

  // --- Yeux ---
  var matYeuxBlanc = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  var matPupille = new THREE.MeshStandardMaterial({ color: 0x1a1a24, roughness: 0.2 });
  var geomYeuxBlanc = new THREE.SphereGeometry(0.08, 12, 10);
  var geomPupille = new THREE.SphereGeometry(0.045, 10, 8);

  var oeilG_blanc = new THREE.Mesh(geomYeuxBlanc, matYeuxBlanc);
  oeilG_blanc.position.set(-0.18, 1.97, 0.45);
  var oeilG_pup = new THREE.Mesh(geomPupille, matPupille);
  oeilG_pup.position.set(-0.18, 1.97, 0.51);

  var oeilD_blanc = new THREE.Mesh(geomYeuxBlanc, matYeuxBlanc);
  oeilD_blanc.position.set(0.18, 1.97, 0.45);
  var oeilD_pup = new THREE.Mesh(geomPupille, matPupille);
  oeilD_pup.position.set(0.18, 1.97, 0.51);

  // --- Sourcils ---
  var matSourcil = matCheveux;
  var geomSourcil = new THREE.BoxGeometry(0.12, 0.025, 0.04);
  var sourcilG = new THREE.Mesh(geomSourcil, matSourcil);
  sourcilG.position.set(-0.18, 2.10, 0.49);
  var sourcilD = new THREE.Mesh(geomSourcil, matSourcil);
  sourcilD.position.set(0.18, 2.10, 0.49);

  // --- Nez (petit cône) ---
  var nez = new THREE.Mesh(
    new THREE.ConeGeometry(0.06, 0.12, 8),
    matPeau
  );
  nez.position.set(0, 1.88, 0.52);
  nez.rotation.x = Math.PI;

  // --- Bouche (petite courbe = tore aplati partiel) ---
  var bouche = new THREE.Mesh(
    new THREE.TorusGeometry(0.08, 0.018, 6, 12, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x8a4848, roughness: 0.5 })
  );
  bouche.position.set(0, 1.78, 0.50);
  bouche.rotation.set(Math.PI, 0, 0);

  // === TORSE (sweat) ===
  var torse = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 1.0, 0.55, 4, 4, 4),
    matVetements
  );
  torse.position.y = 1.05;
  // Légère courbe en arrondissant les coins via scale
  torse.geometry = arrondirBoite(torse.geometry, 0.08);

  // --- Col du sweat ---
  var col = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12),
    matVetements
  );
  col.position.y = 1.55;

  // --- Bras ---
  var geomBras = new THREE.CylinderGeometry(0.13, 0.13, 0.85, 10);
  var brasG = new THREE.Mesh(geomBras, matVetements);
  brasG.position.set(-0.55, 1.10, 0);
  brasG.rotation.z = 0.08;
  var brasD = new THREE.Mesh(geomBras, matVetements);
  brasD.position.set(0.55, 1.10, 0);
  brasD.rotation.z = -0.08;

  // --- Mains ---
  var geomMain = new THREE.SphereGeometry(0.13, 12, 10);
  var mainG = new THREE.Mesh(geomMain, matPeau);
  mainG.position.set(-0.6, 0.65, 0);
  var mainD = new THREE.Mesh(geomMain, matPeau);
  mainD.position.set(0.6, 0.65, 0);

  // === PANTALON ===
  var geomJambe = new THREE.CylinderGeometry(0.16, 0.14, 0.95, 10);
  var jambeG = new THREE.Mesh(geomJambe, matPantalon);
  jambeG.position.set(-0.2, 0.1, 0);
  var jambeD = new THREE.Mesh(geomJambe, matPantalon);
  jambeD.position.set(0.2, 0.1, 0);

  // === BASKETS ===
  // Corps de la basket
  var geomBasket = new THREE.BoxGeometry(0.22, 0.14, 0.42);
  geomBasket = arrondirBoite(geomBasket, 0.04);
  var basketG = new THREE.Mesh(geomBasket, matBaskets);
  basketG.position.set(-0.2, -0.42, 0.06);
  var basketD = new THREE.Mesh(geomBasket, matBaskets);
  basketD.position.set(0.2, -0.42, 0.06);
  // Semelles blanches
  var geomSemelle = new THREE.BoxGeometry(0.24, 0.05, 0.44);
  var semelleG = new THREE.Mesh(geomSemelle, matSemelle);
  semelleG.position.set(-0.2, -0.5, 0.06);
  var semelleD = new THREE.Mesh(geomSemelle, matSemelle);
  semelleD.position.set(0.2, -0.5, 0.06);

  // === ASSEMBLAGE ===
  groupe.add(
    tete, cheveuxArriere, barbe,
    oeilG_blanc, oeilG_pup, oeilD_blanc, oeilD_pup,
    sourcilG, sourcilD, nez, bouche,
    torse, col,
    brasG, brasD, mainG, mainD,
    jambeG, jambeD,
    basketG, basketD, semelleG, semelleD
  );

  // Stocker les références pour animations & changements de couleur
  avatar3D.parts = {
    tete: tete, torse: torse, col: col,
    brasG: brasG, brasD: brasD,
    jambeG: jambeG, jambeD: jambeD,
    matCorps: matVetements, // c'est ce matériau qui change de couleur par niveau
    matCheveux: matCheveux
  };

  return groupe;
}

// Helper : arrondir une BoxGeometry en bougeant les vertices vers une sphère
function arrondirBoite(geometry, intensite) {
  var pos = geometry.attributes.position;
  var v = new THREE.Vector3();
  for (var i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    var len = v.length();
    v.normalize().multiplyScalar(len + intensite * (1 - len / 2));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function construireEquipements() {
  var THREE = window.THREE;
  var equip = {};

  // --- Bandeau de tête (niveau 2+) ---
  var bandeau = new THREE.Mesh(
    new THREE.TorusGeometry(0.52, 0.06, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x06b6d4, emissiveIntensity: 0.4, roughness: 0.4 })
  );
  bandeau.position.y = 2.05;
  bandeau.rotation.x = Math.PI / 2;
  bandeau.scale.y = 0.7;
  bandeau.visible = false;
  equip.bandeau = bandeau;

  // --- Chrono au poignet (niveau 4+) ---
  var chronoCorps = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.10, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.3, metalness: 0.7 })
  );
  var chronoEcran = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.08, 0.01),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.6 })
  );
  chronoEcran.position.z = 0.035;
  var chrono = new THREE.Group();
  chrono.add(chronoCorps, chronoEcran);
  chrono.position.set(0.6, 0.78, 0);
  chrono.visible = false;
  equip.chrono = chrono;

  // --- Dossard (niveau 6+) ---
  var dossard = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 0.32),
    new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.9 })
  );
  dossard.position.set(0, 1.10, 0.30);
  dossard.visible = false;
  equip.dossard = dossard;

  // --- Casquette (niveau 8+) ---
  var matCasquette = new THREE.MeshStandardMaterial({ color: 0xeacc7a, roughness: 0.5 });
  var casquetteCorps = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
    matCasquette
  );
  casquetteCorps.position.y = 2.20;
  casquetteCorps.scale.set(1, 0.6, 1);
  var visiere = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.04, 0.35),
    matCasquette
  );
  visiere.position.set(0, 2.13, 0.32);
  var casquette = new THREE.Group();
  casquette.add(casquetteCorps, visiere);
  casquette.visible = false;
  equip.casquette = casquette;

  return equip;
}

// ---------- Aura niveau 10+ ----------
function construireAura() {
  var THREE = window.THREE;
  var aura = new THREE.Mesh(
    new THREE.SphereGeometry(1.5, 16, 16),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.08,
      side: THREE.BackSide
    })
  );
  aura.position.y = 1;
  aura.visible = false;
  return aura;
}

// ---------- Initialisation de la scène 3D ----------
function initAvatar3D() {
  if (avatar3D.initialise) return;
  if (typeof THREE === 'undefined') {
    console.warn('Three.js non chargé');
    return;
  }

  var container = document.getElementById('avatar-3d-canvas');
  var width = container.clientWidth;
  var height = container.clientHeight;

  // Scène
  avatar3D.scene = new THREE.Scene();

  // Caméra
  avatar3D.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
  avatar3D.camera.position.set(0, 1.4, 5);
  avatar3D.camera.lookAt(0, 1, 0);

  // Renderer
  avatar3D.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  avatar3D.renderer.setSize(width, height);
  avatar3D.renderer.setPixelRatio(window.devicePixelRatio);
  avatar3D.renderer.setClearColor(0x000000, 0);
  container.appendChild(avatar3D.renderer.domElement);


  // === ÉCLAIRAGE STUDIO 3 POINTS ===
  // 1. Lumière ambiante douce (remplit les ombres)
  var ambiante = new THREE.AmbientLight(0xffffff, 0.45);

  // 2. Key light (lumière principale, du dessus)
  var keyLight = new THREE.DirectionalLight(0xfff5e6, 1.2);
  keyLight.position.set(2, 4, 3);

  // 3. Fill light (côté opposé, plus douce)
  var fillLight = new THREE.DirectionalLight(0xb8d4e8, 0.5);
  fillLight.position.set(-3, 2, 2);

  // 4. Rim light cyan (contour magique derrière)
  var rimLight = new THREE.PointLight(0x06b6d4, 1.5, 8);
  rimLight.position.set(-2, 2.5, -3);

  // 5. Touche orange légère pour la chaleur
  var accentOrange = new THREE.PointLight(0xf97316, 0.4, 6);
  accentOrange.position.set(3, 1, -1);

  avatar3D.scene.add(ambiante, keyLight, fillLight, rimLight, accentOrange);

  // Contrôles (rotation à la souris/doigt)
  avatar3D.controls = new THREE.OrbitControls(avatar3D.camera, avatar3D.renderer.domElement);
  avatar3D.controls.enableDamping = true;
  avatar3D.controls.dampingFactor = 0.08;
  avatar3D.controls.enableZoom = false;
  avatar3D.controls.enablePan = false;
  avatar3D.controls.minPolarAngle = Math.PI / 3;
  avatar3D.controls.maxPolarAngle = Math.PI / 1.8;
  avatar3D.controls.target.set(0, 1, 0);

  // Construction du personnage et des équipements
  avatar3D.athlete = construireAthlete();
  avatar3D.equipment = construireEquipements();
  avatar3D.aura = construireAura();

  // Ajout dans la scène
  avatar3D.scene.add(avatar3D.athlete);
  Object.keys(avatar3D.equipment).forEach(function(k) {
    avatar3D.athlete.add(avatar3D.equipment[k]);
  });
  avatar3D.athlete.add(avatar3D.aura);

  // Horloge pour les animations
  avatar3D.clock = new THREE.Clock();
  avatar3D.initialise = true;

  // Application du style selon le niveau actuel
  appliquerNiveauAvatar();

  // Lancement de la boucle d'animation
  animerAvatar();

  // Adaptation au redimensionnement
  window.addEventListener('resize', redimensionnerAvatar);
}

// ---------- Mise à jour visuelle selon le niveau ----------
function appliquerNiveauAvatar() {
  if (typeof avatar3D === 'undefined' || !avatar3D.initialise) return;

  var niveau = calculerNiveau(state.xpTotal).niveau;

  // Couleur du corps
  avatar3D.parts.matCorps.color.setHex(couleurNiveau(niveau));

  // Visibilité des équipements (cumulatifs)
  avatar3D.equipment.bandeau.visible   = niveau >= 2;
  avatar3D.equipment.chrono.visible    = niveau >= 4;
  avatar3D.equipment.dossard.visible   = niveau >= 6;
  avatar3D.equipment.casquette.visible = niveau >= 8;
  avatar3D.aura.visible                = niveau >= 10;
}

// ---------- Boucle d'animation ----------
function animerAvatar() {
  requestAnimationFrame(animerAvatar);
  if (!avatar3D.initialise) return;

  var t = avatar3D.clock.getElapsedTime();

  // Respiration légère du torse
  if (avatar3D.parts.torse) {
    avatar3D.parts.torse.scale.y = 1 + Math.sin(t * 1.5) * 0.02;
  }

  // Léger balancement des bras
  if (avatar3D.parts.brasG && avatar3D.parts.brasD) {
    avatar3D.parts.brasG.rotation.x = Math.sin(t * 1.2) * 0.05;
    avatar3D.parts.brasD.rotation.x = -Math.sin(t * 1.2) * 0.05;
  }

  // Aura qui pulse (si niveau 10+)
  if (avatar3D.aura && avatar3D.aura.visible) {
    avatar3D.aura.scale.setScalar(1 + Math.sin(t * 2) * 0.05);
    avatar3D.aura.material.opacity = 0.06 + Math.sin(t * 2) * 0.04;
  }

  avatar3D.controls.update();
  avatar3D.renderer.render(avatar3D.scene, avatar3D.camera);
}

// ---------- Redimensionnement ----------
function redimensionnerAvatar() {
  if (!avatar3D.initialise) return;
  var container = document.getElementById('avatar-3d-canvas');
  var w = container.clientWidth;
  var h = container.clientHeight;
  avatar3D.camera.aspect = w / h;
  avatar3D.camera.updateProjectionMatrix();
  avatar3D.renderer.setSize(w, h);
}

// ---------- Initialisation ----------

document.getElementById('btn-login-google').addEventListener('click', connecterGoogle);
document.getElementById('btn-logout').addEventListener('click', deconnecter);
document.getElementById('welcome-btn-google').addEventListener('click', connecterGoogle);
document.getElementById('welcome-btn-skip').addEventListener('click', continuerSansCompte);
