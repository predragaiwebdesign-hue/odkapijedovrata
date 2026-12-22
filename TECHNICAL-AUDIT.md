# Tehnički pregled: CRO/UI faza 2

Grana: `cro-phase-2` (od `origin/main`, commit `7b53bc9`). Datum: 22.12.2026.

## 1. Početno stanje (pregled pre izmena)

- **Repozitorijum:** `predragaiwebdesign-hue/odkapijedovrata`. GitHub Pages služi `index.html` sa `main`. Lokalni `.gitignore`, `.nojekyll` i README nisu bili komitovani. Sačuvani su, ništa nije prepisano.
- **Stranica:** jedan statički `index.html` (inline CSS i JS, bez frameworka). Fontovi Playfair Display i Manrope.
- **Forma:** samo provera na klijentu, pa „Hvala na upitu“. Glumila je uspešno slanje.
- **Linkovi:** kartice kategorija i nazivi proizvoda vodili su samo na sidra ili filter galerije, a ne na postojeće stranice proizvoda.
- **SEO:**
  - demo ima `noindex, nofollow` (ispravno za GitHub Pages);
  - nije bilo canonical, `og:url`, `robots.txt` ni `sitemap.xml` za produkciju;
  - JSON-LD `HomeAndConstructionBusiness` je postojao.
- **Slike:** sve se učitavaju direktno sa `odkapijedovrata.rs/wp-content/uploads/2025/07/` (hotlink). Nije bilo `srcset`, a lightbox je prikazivao istu umanjenu datoteku.

### Produkcijski sajt (provereno popisom stranica 22.12.2026)

- 43 URL-a iz `sitemap_index.xml`, svi HTTP 200, bez preusmerenja. Spisak je u `seo-url-map.csv`.
- `/politika-privatnosti/`, `/privacy-policy/`, `/uslovi-koriscenja/`, `/galerija/` i `/realizacije/` vraćaju **404**.
- `/sitemap.xml` vraća 301 na `/sitemap_index.xml`. `robots.txt` je pod upravom Cloudflare-a.
- Postojeće veličine slika na WordPress-u su proverene za svaku korišćenu sliku: originali i `-300`, `-768` i `-1024` varijante. Za `kapija-2` postoji samo original (480×662).

## 2. Šta je urađeno

### P0: Forma

Fajlovi: `index.html`, `inquiry-validation.js`, `server/`, `api/`, `site-config.js`.

- **Polja i grupe:**
  - **Vaši podaci:** ime i prezime, telefon, email (opciono);
  - **O projektu:**
    - kategorija, sa polaznom vrednošću „Izaberite kategoriju“ (prazna i obavezna);
    - mesto projekta;
    - okvirne dimenzije (opciono);
    - opis.
- **Fotografija (opciono):** polje se vidi samo uz `uploadsEnabled: true` i endpoint. Server je prima samo uz `INQUIRY_UPLOADS_ENABLED=true` (JPG, PNG ili WebP do 5 MB).
- **Ista pravila na klijentu i na serveru** (`inquiry-validation.js`):
  - telefon se normalizuje u oblik +381…; strani brojevi se prihvataju sa `+`;
  - proveravaju se email, dužine polja i kategorija sa liste.
- **Zaštita od spama:**
  - skriveno polje-zamka;
  - odbija se slanje kraće od 3 s od otvaranja stranice;
  - ograničenje po IP adresi (5 upita u 10 minuta, podesivo);
  - opciona lista dozvoljenih domena (`ALLOWED_ORIGINS`).
- **Stanja forme:**
  - poruka ispod polja (`aria-invalid`, `aria-describedby`) i fokus na prvo pogrešno polje;
  - zaključano dugme dok traje slanje, pa nema dvostrukog slanja;
  - uspeh **samo** uz odgovor servera `200 { ok: true }`, a tada se forma prazni;
  - zasebne poruke za 422, 429, grešku servera i prekid veze; podaci ostaju u formi.
- **Demo režim:** kada je `inquiryEndpoint` prazan, iznad forme stoji jasna napomena. Slanje se ne izvršava, a korisnik dobija poruku „Upit nije poslat“ uz telefon i email.
- **Server:**
  - `server/inquiry-handler.mjs` nema zavisnosti (Node 18+);
  - provajder `resend` ili `outbox` (samo lokalno, odbija rad uz `NODE_ENV=production`);
  - bez podešavanja vraća 503;
  - tajni podaci se čitaju samo iz env promenljivih.
- **Adapteri:**
  - `api/inquiry.mjs` (Vercel);
  - `server/dev-server.mjs` (lokalni server, sam generiše `site-config.js`).
- **Konfiguracija:** `.env.example`; `.env`, `outbox/` i `dist/` su u `.gitignore`.

### P0: Linkovi i pozivi na akciju

- **Kartice kategorija** imaju tri linka:
  - „Sve o …“ vodi na `/kamen/`, `/metal-gvozde/`, `/vrata/` i `/pvc-stolarija/`;
  - „Radovi u galeriji“ zadržava filter galerije;
  - „Ponuda za …“ vodi na formu i unapred bira kategoriju.
- **Proizvodi u karticama i futeru** vode na postojeće stranice; 25 adresa je provereno (HTTP 200).
  - „Gelenderi“ nema svoju stranicu, pa je ostao običan tekst; u futeru je zamenjen sa „Elementi od gvožđa“.
  - „Klizna vrata“ vodi na `/vrata/sobna-vrata/vrata-sa-staklom/`, čiji je naslov na produkciji „Klizna vrata“.
- **Pozivi na akciju:** glavni je „Zatražite ponudu“ (`#kontakt`); „Pozovite“ koristi `tel:+381693935090`.

### P1

- **Hero:**
  - oznaka „Iron & Stone · Obrenovac“;
  - naslov i tekst prema briefu;
  - dugmad „Zatražite ponudu“ i „Pogledajte radove“;
  - slogan je ostao u sekciji vrednosti.
- **Izdvojeni projekti:**
  - sekcija, šablon kartice i JSON blok `#projects-data` postoje;
  - sekcija ostaje **skrivena** dok se ne unese bar jedan projekat sa `"approved": true`;
  - nijedan projekat nije izmišljen.

  Šema:

  ```json
  { "approved": true, "title": "", "category": "", "location": "", "description": "",
    "formCategory": "Kamen", "image": { "src": "", "srcset": "", "alt": "", "width": 0, "height": 0 } }
  ```

- **Poverenje:** nema izmišljenih ocena, brojeva, nagrada ni godina.
- **Mobilna traka** (do 759 px):
  - „Pozovite“ i „Ponuda“;
  - safe-area (`viewport-fit=cover`), dugmad visoka 48 px;
  - skriva se uz otvoren meni i kada je kontakt sekcija na ekranu;
  - futer ima dodatni donji razmak.
- **Politika privatnosti:**
  - `politika-privatnosti.html` je **nacrt** sa vidljivom oznakom i [poljima] za vlasnika i pravnika;
  - link stoji ispod forme i u futeru;
  - nema obaveznog pristanka na marketing.

### P2: SEO, slike, lightbox

- **Demo:** zadržava `noindex, nofollow`; canonical i `og:url` su uklonjeni iz demo verzije.
- **`scripts/build-production.mjs` pravi `dist/`:**
  - `index, follow`;
  - canonical i `og:url`;
  - `robots.txt` i `sitemap.xml`;
  - `site-config.js` sa endpointom;
  - lokalne kopije svih korišćenih slika u `dist/assets/img/`.
  - Build se prekida ako `noindex` ostane u izlazu.
- **JSON-LD:** dodati su `@id`, `description` i `areaServed`. Svi podaci odgovaraju vidljivom sadržaju stranice.
- **Slike:**
  - `srcset` i `sizes` samo sa veličinama koje postoje na serveru;
  - hero ima `fetchpriority="high"` i učitava se odmah, ostale imaju `loading="lazy"`;
  - sve slike imaju `width` i `height`.
- **Lightbox:**
  - prikaže već učitanu sliku, pa je zameni originalom (`data-full`) kada se original učita;
  - originali se učitavaju samo za otvorene fotografije;
  - tastatura, Esc, prevlačenje i vraćanje fokusa su zadržani;
  - tekst galerije je promenjen u „u većem prikazu“.

## 3. Strategija za slike

1. **Demo:** slike i dalje sa WordPress-a, što je prihvatljivo samo za predlog.
2. **Produkcija:** `npm run build` kopira korišćene datoteke u `/assets/img/`.
3. **Kasnije:** AVIF i WebP varijante od većih originala (hero ima samo 1200×600). Potrebni su originalni fajlovi od vlasnika.

## 4. Ograničenja i rizici

- Ograničenje broja upita čuva podatke u memoriji jedne instance. Na serverless platformi je zato delimično; za jaču zaštitu predlaže se Upstash Redis ili Cloudflare Turnstile.
- Google Fonts šalje IP adresu posetioca Google-u. Predlaže se lokalno učitavanje fontova.
- `dist/sitemap.xml` sadrži samo stranice iz build-a. Ako WordPress ostaje, koristi se postojeći `sitemap_index.xml`.
- Odobrenih fotografija projekata nema, pa je sekcija skrivena.
