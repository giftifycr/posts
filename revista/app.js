(function () {
  "use strict";

  var STORAGE_KEY = "giftify-carta-navidad-2026";
  var WA_GIFTIFY = "https://wa.me/50662447946?text=";
  var WA_SHARE = "https://wa.me/?text=";
  var dataEl = document.getElementById("products-data");
  var PRODUCTS = [];
  try {
    PRODUCTS = JSON.parse(dataEl.textContent);
  } catch (err) {
    PRODUCTS = [];
  }
  var byKey = {};
  PRODUCTS.forEach(function (p) { byKey[p.key] = p; });

  var state = {
    q: "",
    section: "all",
    cat: "all",
    price: "all",
    keys: [],
    name: "",
    age: "",
    conduct: ""
  };

  function loadCarta() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var saved = JSON.parse(raw);
      if (Array.isArray(saved.keys)) state.keys = saved.keys.filter(function (k) { return byKey[k]; });
      if (typeof saved.name === "string") state.name = saved.name;
      if (typeof saved.age === "string" || typeof saved.age === "number") state.age = String(saved.age);
      if (typeof saved.conduct === "string") state.conduct = saved.conduct;
    } catch (err) {}
  }

  function saveCarta() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        keys: state.keys,
        name: state.name,
        age: state.age,
        conduct: state.conduct
      }));
    } catch (err) {}
  }

  function crc(n) {
    var s = String(Math.round(Number(n)));
    var out = "";
    for (var i = s.length; i > 0; i -= 3) {
      var start = Math.max(0, i - 3);
      out = s.slice(start, i) + (out ? "." + out : "");
    }
    return "₡" + out;
  }

  function toast(msg) {
    var el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove("show"); }, 1800);
  }

  function inPrice(price, bucket) {
    if (bucket === "all") return true;
    if (bucket === "0-15000") return price <= 15000;
    if (bucket === "15000-30000") return price > 15000 && price <= 30000;
    if (bucket === "30000-50000") return price > 30000 && price <= 50000;
    if (bucket === "50000+") return price > 50000;
    return true;
  }

  function matchesCard(card) {
    var p = byKey[card.getAttribute("data-key")];
    if (!p) return false;
    var sec = card.getAttribute("data-section");
    if (state.section !== "all" && sec !== state.section) return false;
    if (state.cat !== "all" && p.cat !== state.cat) return false;
    if (!inPrice(p.price, state.price)) return false;
    if (state.q) {
      var hay = (p.name + " " + p.desc + " " + p.catLabel + " " + (p.variants || "")).toLowerCase();
      if (hay.indexOf(state.q) === -1) return false;
    }
    return true;
  }

  function applyFilters() {
    var visibleKeys = {};
    var secVisible = {};
    document.querySelectorAll(".card[data-key]").forEach(function (card) {
      var ok = matchesCard(card);
      card.hidden = !ok;
      if (ok) {
        visibleKeys[card.getAttribute("data-key")] = true;
        var id = card.getAttribute("data-section");
        secVisible[id] = (secVisible[id] || 0) + 1;
      }
    });
    document.querySelectorAll(".sec[data-section]").forEach(function (sec) {
      var id = sec.getAttribute("data-section");
      sec.hidden = !secVisible[id];
    });
    var visible = Object.keys(visibleKeys).length;
    var empty = document.getElementById("empty-results");
    if (empty) empty.hidden = visible > 0;
    var count = document.getElementById("result-count");
    if (count) {
      count.textContent = visible === 1 ? "1 producto" : visible + " productos";
    }
  }

  function setChipGroup(group, value) {
    document.querySelectorAll('[data-filter="' + group + '"]').forEach(function (btn) {
      var on = btn.getAttribute("data-value") === value;
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.classList.toggle("is-on", on);
    });
  }

  function syncStars() {
    var selected = {};
    state.keys.forEach(function (k) { selected[k] = true; });
    document.querySelectorAll(".star-btn").forEach(function (btn) {
      var key = btn.getAttribute("data-key");
      var on = !!selected[key];
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.setAttribute("aria-label", on ? "Quitar de la carta a Santa" : "Agregar a la carta a Santa");
    });
    var n = state.keys.length;
    document.querySelectorAll("[data-carta-count]").forEach(function (el) {
      el.textContent = String(n);
    });
  }

  function toggleStar(key, fromUser) {
    if (!byKey[key]) return;
    var i = state.keys.indexOf(key);
    if (i >= 0) {
      state.keys.splice(i, 1);
      if (fromUser) toast("Se quitó de la carta");
    } else {
      state.keys.push(key);
      if (fromUser) toast("¡Agregado a la carta a Santa!");
    }
    saveCarta();
    syncStars();
    renderLetter();
  }

  function letterItems() {
    return state.keys.map(function (k) { return byKey[k]; }).filter(Boolean);
  }

  function letterText(forGiftify) {
    var name = (state.name || "").trim() || "___________";
    var age = (state.age || "").trim();
    var ageBit = age ? " y tengo " + age + " años" : "";
    var conductMap = {
      super: "¡Súper bien!",
      bien: "Bien",
      mejorando: "Mejorando 😅"
    };
    var lines = [];
    if (forGiftify) {
      lines.push("Hola, esta es la carta a Santa de " + name + (age ? " (" + age + " años)" : "") + ", de la revista navideña Giftify.");
      lines.push("");
    }
    lines.push("Querido Santa:");
    lines.push("");
    lines.push("Me llamo " + name + ageBit + ".");
    if (state.conduct && conductMap[state.conduct]) {
      lines.push("Este año me porté: " + conductMap[state.conduct]);
    }
    lines.push("");
    lines.push("Estos son los regalos que más me gustan:");
    var total = 0;
    letterItems().forEach(function (p, idx) {
      total += p.price;
      lines.push((idx + 1) + ". " + p.name + " (" + crc(p.price) + ")");
    });
    if (!letterItems().length) {
      lines.push("(Todavía no elige regalos)");
    }
    lines.push("");
    lines.push("Total: " + crc(total));
    lines.push("");
    lines.push("Con mucho cariño,");
    lines.push(name);
    if (forGiftify) {
      lines.push("");
      lines.push("Nos gustaría apartar o encargar estos productos.");
    }
    return lines.join("\n");
  }

  function renderLetter() {
    var list = document.getElementById("letter-list");
    var totalEl = document.getElementById("letter-total-value");
    var empty = document.getElementById("letter-empty");
    var items = letterItems();
    if (list) {
      list.innerHTML = items.map(function (p) {
        return '<div class="wish">' +
          '<img src="' + p.photo + '" alt="" width="48" height="48">' +
          "<div><b>" + escapeHtml(p.name) + "</b></div>" +
          '<span class="wp">' + crc(p.price) + "</span>" +
          '<button type="button" class="remove" data-remove="' + p.key + '" aria-label="Quitar ' + escapeHtml(p.name) + '">×</button>' +
          "</div>";
      }).join("");
    }
    var total = items.reduce(function (s, p) { return s + p.price; }, 0);
    if (totalEl) totalEl.textContent = crc(total);
    if (empty) empty.hidden = items.length > 0;
    var previewName = document.getElementById("letter-name-preview");
    var previewAge = document.getElementById("letter-age-preview");
    if (previewName) previewName.textContent = (state.name || "").trim() || "___________";
    if (previewAge) previewAge.textContent = (state.age || "").trim() || "__";

    var share = document.getElementById("share-letter");
    var send = document.getElementById("send-letter");
    var emptyList = items.length === 0;
    if (share) {
      share.href = WA_SHARE + encodeURIComponent("🎄 Carta a Santa — Revista de Navidad Giftify\n\n" + letterText(false));
      share.classList.toggle("is-disabled", emptyList);
      if (emptyList) share.setAttribute("aria-disabled", "true");
      else share.removeAttribute("aria-disabled");
    }
    if (send) {
      send.href = WA_GIFTIFY + encodeURIComponent(letterText(true));
      send.classList.toggle("is-disabled", emptyList);
      if (emptyList) send.setAttribute("aria-disabled", "true");
      else send.removeAttribute("aria-disabled");
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }

  function fillFields() {
    var name = document.getElementById("child-name");
    var age = document.getElementById("child-age");
    if (name) name.value = state.name;
    if (age) age.value = state.age;
    document.querySelectorAll("input[name='conduct']").forEach(function (el) {
      el.checked = el.value === state.conduct;
    });
  }

  loadCarta();

  var search = document.getElementById("search");
  if (search) {
    search.addEventListener("input", function () {
      state.q = search.value.trim().toLowerCase();
      applyFilters();
    });
  }

  document.querySelectorAll("[data-filter]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var group = btn.getAttribute("data-filter");
      var value = btn.getAttribute("data-value");
      if (state[group] === value) {
        /* keep selected; do not toggle off except we always set */
      }
      state[group] = value;
      setChipGroup(group, value);
      applyFilters();
      if (group === "section") {
        var cat = document.getElementById("catalogo");
        if (cat) cat.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });

  var moreBtn = document.getElementById("toggle-filters");
  var more = document.getElementById("more-filters");
  if (moreBtn && more) {
    moreBtn.addEventListener("click", function () {
      var open = more.hasAttribute("hidden");
      if (open) more.removeAttribute("hidden");
      else more.setAttribute("hidden", "");
      moreBtn.setAttribute("aria-expanded", open ? "true" : "false");
      moreBtn.textContent = open ? "Menos filtros" : "Categoría y precio";
    });
  }

  var clearBtn = document.getElementById("clear-filters");
  if (clearBtn) {
    clearBtn.addEventListener("click", function () {
      state.q = "";
      state.section = "all";
      state.cat = "all";
      state.price = "all";
      if (search) search.value = "";
      setChipGroup("section", "all");
      setChipGroup("cat", "all");
      setChipGroup("price", "all");
      applyFilters();
    });
  }

  document.addEventListener("click", function (ev) {
    var star = ev.target.closest(".star-btn");
    if (star) {
      ev.preventDefault();
      toggleStar(star.getAttribute("data-key"), true);
      return;
    }
    var remove = ev.target.closest("[data-remove]");
    if (remove) {
      toggleStar(remove.getAttribute("data-remove"), true);
    }
  });

  var name = document.getElementById("child-name");
  var age = document.getElementById("child-age");
  if (name) {
    name.addEventListener("input", function () {
      state.name = name.value;
      saveCarta();
      renderLetter();
    });
  }
  if (age) {
    age.addEventListener("input", function () {
      state.age = age.value;
      saveCarta();
      renderLetter();
    });
  }
  document.querySelectorAll("input[name='conduct']").forEach(function (el) {
    el.addEventListener("change", function () {
      state.conduct = el.checked ? el.value : "";
      document.querySelectorAll("input[name='conduct']").forEach(function (other) {
        if (other !== el) other.checked = false;
      });
      if (!el.checked) state.conduct = "";
      saveCarta();
      renderLetter();
    });
  });

  fillFields();
  syncStars();
  renderLetter();
  applyFilters();
})();
