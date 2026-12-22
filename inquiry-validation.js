/*
 * Zajednička pravila za upit sa sajta.
 * Isti fajl koriste forma u pregledaču (window.InquiryValidation)
 * i server (require), da bi provera bila ista na obe strane.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.InquiryValidation = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var CATEGORIES = ["Kamen", "Metal i gvožđe", "Vrata", "PVC stolarija", "Više kategorija"];
  var IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
  var MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
  var MIN_FILL_MS = 3000;

  var LIMITS = { ime: 80, telefon: 25, email: 120, lokacija: 100, dimenzije: 120, poruka: 3000 };

  function str(v) { return typeof v === "string" ? v.replace(/\s+/g, " ").trim() : ""; }
  function text(v) { return typeof v === "string" ? v.replace(/\r\n?/g, "\n").trim() : ""; }

  /* Vraća broj u obliku +381601234567 ili null ako broj nije ispravan. */
  function normalizePhone(raw) {
    if (typeof raw !== "string") return null;
    var s = raw.trim();
    if (!s || /[^\d\s+()./-]/.test(s)) return null;
    var plus = s.charAt(0) === "+";
    var d = s.replace(/\D/g, "");
    if (!plus && d.indexOf("00") === 0) { d = d.slice(2); plus = true; }
    if (d.indexOf("381") === 0) return srb(d.slice(3));
    if (plus) return d.length >= 8 && d.length <= 15 ? "+" + d : null;
    if (d.charAt(0) === "0") return srb(d.slice(1));
    return null;
  }
  function srb(national) {
    national = national.replace(/^0/, "");
    return /^[1-9]\d{7,9}$/.test(national) ? "+381" + national : null;
  }

  function isEmail(v) {
    return v.length <= LIMITS.email && /^[^\s@<>()",;]+@[^\s@<>()",;]+\.[a-z]{2,}$/i.test(v);
  }

  function base64Bytes(b64) {
    var pad = b64.slice(-2) === "==" ? 2 : b64.slice(-1) === "=" ? 1 : 0;
    return Math.floor(b64.length * 3 / 4) - pad;
  }

  /*
   * input: { ime, telefon, email, kategorija, lokacija, dimenzije, poruka, website, startedAt, prilog }
   * options: { now, uploadsEnabled, skipTiming }
   * Vraća { ok, values, errors, spam }
   */
  function validate(input, options) {
    input = input || {};
    options = options || {};
    var errors = {};
    var v = {
      ime: str(input.ime),
      telefon: str(input.telefon),
      email: str(input.email).toLowerCase(),
      kategorija: str(input.kategorija),
      lokacija: str(input.lokacija),
      dimenzije: str(input.dimenzije),
      poruka: text(input.poruka)
    };

    if (v.ime.length < 2 || !/[A-Za-zÀ-žА-я]/.test(v.ime)) errors.ime = "Unesite ime i prezime.";
    else if (v.ime.length > LIMITS.ime) errors.ime = "Ime je predugačko.";

    var phone = normalizePhone(v.telefon);
    if (!v.telefon) errors.telefon = "Unesite broj telefona na koji možemo da vas pozovemo.";
    else if (!phone) errors.telefon = "Proverite broj telefona, na primer 069 393 50 90.";
    v.telefonNormalized = phone;

    if (v.email && !isEmail(v.email)) errors.email = "Proverite email adresu.";

    if (!v.kategorija) errors.kategorija = "Izaberite kategoriju.";
    else if (CATEGORIES.indexOf(v.kategorija) === -1) errors.kategorija = "Izaberite kategoriju sa liste.";

    if (v.lokacija.length < 2) errors.lokacija = "Upišite mesto gde se radi projekat.";
    else if (v.lokacija.length > LIMITS.lokacija) errors.lokacija = "Naziv mesta je predugačak.";

    if (v.dimenzije.length > LIMITS.dimenzije) errors.dimenzije = "Skratite opis dimenzija.";

    if (v.poruka.length < 10) errors.poruka = "Opišite ukratko šta planirate (bar 10 znakova).";
    else if (v.poruka.length > LIMITS.poruka) errors.poruka = "Opis je predugačak (najviše 3000 znakova).";

    var att = input.prilog;
    if (att && (att.data || att.name)) {
      if (!options.uploadsEnabled) errors.prilog = "Slanje fotografija trenutno nije omogućeno.";
      else if (IMAGE_TYPES.indexOf(att.type) === -1) errors.prilog = "Dozvoljeni su JPG, PNG i WebP.";
      else if (typeof att.data !== "string" || !/^[A-Za-z0-9+/]+=*$/.test(att.data)) errors.prilog = "Fotografija nije ispravna.";
      else if (base64Bytes(att.data) > MAX_ATTACHMENT_BYTES) errors.prilog = "Fotografija je veća od 5 MB.";
      else v.prilog = { name: str(att.name).replace(/[^\w.\- ]+/g, "_").slice(0, 80) || "prilog", type: att.type, data: att.data };
    }

    var spam = false;
    if (str(input.website)) spam = true;
    if (!options.skipTiming) {
      var started = Number(input.startedAt), now = options.now || Date.now();
      if (!started || now - started < MIN_FILL_MS) spam = true;
    }

    return { ok: Object.keys(errors).length === 0 && !spam, values: v, errors: errors, spam: spam };
  }

  return {
    CATEGORIES: CATEGORIES,
    IMAGE_TYPES: IMAGE_TYPES,
    MAX_ATTACHMENT_BYTES: MAX_ATTACHMENT_BYTES,
    MIN_FILL_MS: MIN_FILL_MS,
    normalizePhone: normalizePhone,
    isEmail: isEmail,
    validate: validate
  };
});
