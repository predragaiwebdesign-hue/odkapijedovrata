# Od kapije do vrata: predlog početne strane

Interaktivni predlog nove početne strane za **Od kapije do vrata** (Iron & Stone), salon prirodnog kamena, kovanog gvožđa, vrata i PVC stolarije iz Obrenovca.

> Tamo gde dizajn ne poznaje rok trajanja

Ovo je predlog dizajna, a ne zvanični sajt. Zvanični sajt je [odkapijedovrata.rs](https://odkapijedovrata.rs).

## Sadržaj

| Fajl | Namena |
|---|---|
| `index.html` | Početna strana (CSS i JS u fajlu, bez frameworka) |
| `site-config.js` | Javna podešavanja forme; prazan endpoint znači demo režim |
| `inquiry-validation.js` | Pravila provere upita, ista za pregledač i server |
| `politika-privatnosti.html` | **Nacrt** politike privatnosti, čeka proveru vlasnika i pravnika |
| `server/`, `api/` | Prijem upita (Resend ili lokalni outbox), Vercel funkcija, lokalni dev server |
| `scripts/build-production.mjs` | Produkcijski build u `dist/` (index, follow, canonical, sitemap, lokalne slike) |
| `tests/` | Automatski testovi (`npm test`) |
| `seo-url-map.csv` | Sve postojeće adrese produkcionog sajta i šta se sa njima dešava |

Dokumentacija: [TECHNICAL-AUDIT.md](TECHNICAL-AUDIT.md), [TEST-REPORT.md](TEST-REPORT.md), [DEPLOYMENT-GUIDE.md](DEPLOYMENT-GUIDE.md).

Na GitHub Pages forma radi u **demo režimu**: proverava polja, ali ne šalje upit i to jasno piše. Nikad ne prikazuje lažnu potvrdu.

## Pokretanje lokalno

Statički (demo režim):

```powershell
python -m http.server 8000
```

Sa prijemom upita (potreban Node 18+; u `.env` stavite `INQUIRY_PROVIDER=outbox`):

```powershell
npm run dev
```

pa otvorite http://127.0.0.1:8787.

## Objavljivanje na GitHub Pages

1. Na GitHub-u napravite novi repozitorijum i pošaljite ovaj kod na granu `main`.
2. U repozitorijumu otvorite **Settings → Pages**.
3. Pod **Source** izaberite **Deploy from a branch**, granu `main` i fasciklu `/ (root)`, pa sačuvajte.
4. Posle minut-dva sajt je na adresi `https://<korisničko-ime>.github.io/<ime-repozitorijuma>/`.

Strana ima oznaku `noindex`, da je pretraživači ne bi prikazivali umesto zvaničnog sajta. Oznaku ne treba brisati ručno: produkcijski build (`npm run build`) pravi verziju za indeksiranje u `dist/`. Vidi [DEPLOYMENT-GUIDE.md](DEPLOYMENT-GUIDE.md).

## Kontakt

Od kapije do vrata, Vojvode Mišića 191, 11500 Obrenovac
069 393 50 90 · ironeandstone@gmail.com
