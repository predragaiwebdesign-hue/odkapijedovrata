# Izveštaj o testiranju: CRO/UI faza 2

Datum: 22.12.2026.

**Okruženje:**
- ugrađeni Chromium pregledač (emulirane širine);
- Node 24.22.1;
- lokalni `server/dev-server.mjs` u outbox režimu (127.0.0.1:8787);
- statički server za demo režim (127.0.0.1:8765).

Testirano je samo ono što je ovde navedeno. Ništa nije testirano na produkcionom domenu ni sa pravim Resend nalogom.

## Automatski testovi (`npm test`)

13/13 prolazi:

- **Validacija:**
  - normalizacija telefona (domaći, +381, 00381, fiksni, strani, neispravni);
  - email;
  - obavezna polja;
  - kategorija van liste;
  - prilog (isključen, dozvoljen i nedozvoljen tip).
- **Server:**
  - bez provajdera vraća 503;
  - zamka za botove i prebrzo slanje vraćaju 400;
  - greška validacije vraća 422 sa poljima;
  - ograničenje vraća 429 sa `Retry-After`;
  - outbox upisuje fajl sa normalizovanim telefonom;
  - outbox se odbija u produkciji;
  - Resend bez ključa nije spreman;
  - nedozvoljen origin vraća 403, a GET vraća 405;
  - neispravan JSON vraća 400.

## Ručni testovi u pregledaču

| Provera | Rezultat |
|---|---|
| Prazna forma | Greške ispod 5 obaveznih polja, `aria-invalid`, fokus na „Ime i prezime“, status „Proverite označena polja (5)“ |
| Ispravna forma, outbox | Dugme „Šaljemo upit…“ i zaključano, zatim uspeh. Forma prazna, fokus na poruci. Fajl u outbox-u sa `+381640000000` i kategorijom „Metal i gvožđe“ |
| Server vraća 503 (simulirano) | Greška, podaci ostaju u formi, dugme ponovo aktivno |
| Prekid mreže (simulirano) | Greška sa telefonom i emailom |
| Ograničenje (RATE_LIMIT_MAX=4) | 4 × 200, zatim 429. U formi poruka „Poslato je više upita za kratko vreme…“ |
| Demo režim (prazan endpoint) | Napomena vidljiva, 0 mrežnih zahteva, poruka „Upit nije poslat…“, nema uspeha |
| Polje za fotografiju dok je slanje isključeno | Skriveno. Ispravljena greška: `.field{display:grid}` je poništavao `hidden`, dodato je `[hidden]{display:none!important}` |
| Početna vrednost kategorije | „Izaberite kategoriju“ (prazna vrednost) |
| „Ponuda za vrata“ | Skrol na `#kontakt`, kategorija „Vrata“ izabrana |
| „Radovi u galeriji“ (Kamen) | Filter „Kamen“ aktivan, 4 fotografije |
| Lightbox | Otvaranje, brojač „4 / 8“, original 2880×2880 za rolo vrata, strelica desno na 5/8 (gelender, original 800 px), zatvaranje, fokus vraćen na pločicu |
| Učitavanje originala | Učitani samo originali otvorenih fotografija |
| Linkovi ka produkciji | 25 jedinstvenih adresa, sve HTTP 200 (curl) |
| Interna sidra | Svi `href="#…"` imaju odredište |
| `politika-privatnosti.html` | 200 |
| Konzola | Bez grešaka |
| Neučitane slike | 0 |
| Produkcijski build | `index, follow`, canonical, `og:url`, 0 adresa `wp-content` u `dist/index.html`, slike preuzete, `robots.txt` i `sitemap.xml` napravljeni |

## Širine

| Širina | Horizontalni preliv | Ostalo |
|---|---|---|
| 1440×900 | nema | Hero, kartice, forma pregledani na snimku |
| 1280×800 | nema | Pun meni, razmak logo–meni 31 px, meni–dugmad 34 px; dugme heroja do 637 px (vidljivo) |
| 768×1024 | nema | Hamburger meni, mobilna traka isključena, dugme heroja do 984 px (vidljivo) |
| 390×844 | nema | Naslov 334–450 px, dugme 604–659 px, traka od 778 px; dugmad trake 48 px; traka se skriva uz otvoren meni i kod forme |
| 360×740 | nema | Dugme heroja do 643 px, traka od 674 px |

## Nije testirano

- Stvarno slanje emaila preko Resend-a (nema ključa).
- Slanje fotografije kroz formu (isključeno; pokriva ga samo test validacije).
- Vercel funkcija `api/inquiry.mjs` na samoj platformi (testirana je ista logika preko lokalnog servera).
- Pravi uređaji (iOS Safari, Android), safe-area na telefonu sa zarezom, prevlačenje u lightboxu na ekranu osetljivom na dodir.
- Čitači ekrana (NVDA, VoiceOver); provereni su samo ARIA atributi i fokus.
- `prefers-reduced-motion` je u kodu zadržan, ali nije posebno emuliran u ovoj fazi.
- Lighthouse i Core Web Vitals.
