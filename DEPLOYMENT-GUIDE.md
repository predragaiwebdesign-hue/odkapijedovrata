# Uputstvo za postavljanje

Ovaj repozitorijum **ne objavljuje ništa na `odkapijedovrata.rs`** i ne menja DNS. Postojeći WordPress sajt se ne briše. Svi koraci ispod se rade ručno, uz odobrenje vlasnika.

## 1. Lokalno

```powershell
npm test
```

```powershell
Copy-Item .env.example .env
```

U `.env` za probu stavite `INQUIRY_PROVIDER=outbox`, pa pokrenite:

```powershell
npm run dev
```

Sajt je na http://127.0.0.1:8787. Upiti se upisuju u `outbox/`.

## 2. Demo (GitHub Pages)

- GitHub Pages služi izvorne fajlove iz korena repozitorijuma: `noindex`, demo režim forme, slike sa WordPress-a.
- U `site-config.js` `inquiryEndpoint` mora ostati prazan.
- `api/`, `server/` i `scripts/` se na Pages-u ne izvršavaju.

## 3. Podešavanje slanja upita (Resend)

1. Napravite Resend nalog i verifikujte domen `odkapijedovrata.rs`: DNS zapise (SPF/DKIM) dodaje vlasnik domena.
2. Na hostingu (npr. Vercel → Settings → Environment Variables) unesite:
   - `INQUIRY_PROVIDER=resend`
   - `RESEND_API_KEY`
   - `INQUIRY_TO=ironeandstone@gmail.com`
   - `INQUIRY_FROM=upiti@odkapijedovrata.rs`
   - `ALLOWED_ORIGINS`
3. Fotografije uz upit (opciono): `INQUIRY_UPLOADS_ENABLED=true`. Build će tada upisati `uploadsEnabled: true` u `site-config.js`.
4. Pošaljite probni upit i proverite da je email stigao **pre** nego što se forma najavi kupcima.

Drugi provajder (SMTP, Postmark, CRM) dodaje se kao nova funkcija `deliver…` u `server/inquiry-handler.mjs`. Ostatak koda ostaje isti.

## 4. Produkcijski build

```powershell
npm run build
```

Pravi `dist/`:

- `index.html` sa `index, follow`, canonical i `og:url`;
- `politika-privatnosti/index.html`;
- `site-config.js` sa `/api/inquiry`;
- `robots.txt` i `sitemap.xml`;
- `assets/img/` (lokalne kopije slika, bez hotlinka).

Na Vercel-u: Output Directory `dist`, Build Command `npm run build`, a funkcija iz `api/` se objavljuje automatski.

## 5. Kako zameniti produkcijsku početnu stranu

Izaberite jedan od dva puta i ne mešajte ih.

**A. WordPress ostaje** (preporuka dok se ne prerade sve stranice)

- Novu početnu ugraditi kao šablon početne strane u postojeću temu.
- Endpoint upita ostaje zasebna funkcija, uz `ALLOWED_ORIGINS=https://odkapijedovrata.rs`.
- Sve ostale adrese ostaju iste. Koristi se postojeći `sitemap_index.xml`, **ne** `dist/sitemap.xml` ni `dist/robots.txt`.

**B. Ceo sajt prelazi na novi hosting**

Pre prebacivanja DNS-a moraju postojati sve stranice iz `seo-url-map.csv` na istim adresama. Ako se neka adresa menja, ide 301 preusmerenje, a kolona „Redirect required“ se ažurira. Tada se `sitemap.xml` proširuje svim stranicama.

**Provera pre i posle prebacivanja:**

- svaki red iz `seo-url-map.csv` vraća 200 (ili planirani 301);
- `noindex` ne postoji u produkciji;
- `site:` pretraga i Google Search Console (ponovo poslati sitemap).

Migracija se ne smatra završenom dok ova provera ne prođe.

## 6. Pre lansiranja: šta mora da odobri vlasnik

- Tekst politike privatnosti (polja u [zagradama], pravni osnov, rok čuvanja, provajderi), uz pravnika.
- Fotografije i opisi za „Izdvojene projekte“ (unos u `#projects-data` sa `"approved": true`).
- Hero tekst i tvrdnje: „isporuka širom Srbije“, „domaći materijali“, „izrada po meri“, „inostranstvo“.
- Primalac upita (`INQUIRY_TO`) i radno vreme za online upite (09:00–21:00).
- Mapiranje „Klizna vrata“ na `/vrata/sobna-vrata/vrata-sa-staklom/` i „Gelenderi“ bez sopstvene stranice.
