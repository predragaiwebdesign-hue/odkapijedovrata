/*
 * Javna podešavanja sajta. Ovde NIKADA ne upisujte API ključeve, lozinke ni tokene:
 * ovaj fajl dobija svaki posetilac.
 *
 * inquiryEndpoint: adresa serverske funkcije koja prima upit (npr. "/api/inquiry").
 *   Prazno = DEMO režim: forma proverava polja, ali upit se ne šalje i uspeh se ne prikazuje.
 * uploadsEnabled: true samo kada server ima INQUIRY_UPLOADS_ENABLED=true.
 *
 * Lokalni dev server (server/dev-server.mjs) i produkcijski build
 * (scripts/build-production.mjs) generišu ovaj fajl sami.
 */
window.SITE_CONFIG = {
  inquiryEndpoint: "",
  uploadsEnabled: false
};
