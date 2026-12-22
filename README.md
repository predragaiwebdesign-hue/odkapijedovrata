# Od kapije do vrata: predlog početne strane

Interaktivni predlog nove početne strane za **Od kapije do vrata** (Iron & Stone), salon prirodnog kamena, kovanog gvožđa, vrata i PVC stolarije iz Obrenovca.

> Tamo gde dizajn ne poznaje rok trajanja

Ovo je predlog dizajna, a ne zvanični sajt. Zvanični sajt je [odkapijedovrata.rs](https://odkapijedovrata.rs).

## Sadržaj

Sajt je jedan statički fajl, `index.html`, bez build koraka i bez zavisnosti:

- CSS i JavaScript su u samom fajlu
- fontovi se učitavaju sa Google Fonts (Playfair Display i Manrope)
- fotografije se učitavaju direktno sa `odkapijedovrata.rs`

Sekcije: zaglavlje sa menijem, hero, ponuda (kamen, metal i gvožđe, vrata, PVC stolarija), galerija sa filterom i uvećanim prikazom, način rada, salon i kontakt forma.

Kontakt forma ne šalje poruke: proverava polja i prikazuje potvrdu, jer je ovo predlog.

## Pokretanje lokalno

Dovoljno je otvoriti `index.html` u pregledaču. Za prikaz bliži stvarnom serveru:

```powershell
python -m http.server 8000
```

pa otvoriti http://localhost:8000.

## Objavljivanje na GitHub Pages

1. Na GitHub-u napravite novi repozitorijum i pošaljite ovaj kod na granu `main`.
2. U repozitorijumu otvorite **Settings → Pages**.
3. Pod **Source** izaberite **Deploy from a branch**, granu `main` i fasciklu `/ (root)`, pa sačuvajte.
4. Posle minut-dva sajt je na adresi `https://<korisničko-ime>.github.io/<ime-repozitorijuma>/`.

Strana ima oznaku `noindex`, da je pretraživači ne bi prikazivali umesto zvaničnog sajta. Kada predlog postane pravi sajt, tu oznaku treba ukloniti iz `index.html`.

## Kontakt

Od kapije do vrata, Vojvode Mišića 191, 11500 Obrenovac
069 393 50 90 · ironeandstone@gmail.com
