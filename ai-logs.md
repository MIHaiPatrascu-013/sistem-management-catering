# AI Interaction Logs (`ai-logs.md`)
**Proiect:** Sistem de Management al unei Firme de Catering (*Bistro Catering*)  
**Scop:** Evidența cronologică a utilizării asistenței AI, a deciziilor de acceptare/adaptare și a validării manuale.

---

## Log #01 — Structurarea bazei de date relaționale (`catering_db`)
* **Obiectiv:** Definirea schemei PostgreSQL pentru gestionarea completă a fluxului de catering.
* **Solicitare către AI:** Proiectarea tabelelor, cheilor primare și cheilor externe pentru preparate, categorii, clienți, comenzi, stocuri și angajați.
* **Răspuns / Sugestie AI:** Propunerea unei structuri normalizate cu 9 tabele și introducerea tabelei asociative `detalii_comanda` pentru a lega comenzile de produse cu cantitate și preț unitar.
* **Acțiune și Validare Umană:**
    * Am creat baza de date `catering_db` în **pgAdmin 4**.
    * Am rulat scriptul SQL de creare și populare a tabelelor, verificând relațiile `FOREIGN KEY` și integritatea datelor prin interogări `SELECT ... JOIN`.

---

## Log #02 — Implementarea autentificării și a rolurilor (RBAC)
* **Obiectiv:** Securizarea aplicației pentru cele 3 roluri (`director`, `bucatar`, `livrator`).
* **Solicitare către AI:** Exemplu de middleware Express pentru verificarea sesiunii și a rolului utilizatorului, plus criptarea parolelor.
* **Răspuns / Sugestie AI:** Utilizarea `bcrypt` pentru hash-uirea parolelor, `express-session` pentru menținerea sesiunii și crearea funcției middleware `verificaRol(...)` aplicată pe rutele API protejate.
* **Acțiune și Validare Umană:**
    * Am integrat middleware-ul în `server.js` și am configurat conturile de test (`director@catering.ro`, `maria@catering.ro`, `andrei@catering.ro`).
    * Am testat manual logarea cu fiecare rol în browser și am verificat că un `livrator` sau `bucatar` primește eroarea `403 Forbidden` dacă încearcă să acceseze rutele de administrare personal sau rapoarte.

---

## Log #03 — Depanarea stilizării și încărcării fișierelor statice (`bistro.css`)
* **Obiectiv:** Rezolvarea problemei de afișare a stilurilor CSS în paginile HTML ale aplicației.
* **Solicitare către AI:** Identificarea motivului pentru care foaia de stil `bistro.css` nu se aplica corect în browser la accesarea paginilor prin `localhost:3000`.
* **Răspuns / Sugestie AI:** Verificarea căii relative din tag-ul `<link rel="stylesheet">` și a configurării `express.static('public')` din `server.js`.
* **Acțiune și Validare Umană:**
    * Am mutat/aliniat fișierul `bistro.css` în directorul `public` și am actualizat referințele din paginile HTML.
    * Am reîncărcat aplicația în Chrome (`Ctrl + F5`) și am confirmat în *DevTools -> Network* statusul `200 OK` pentru `bistro.css`.

---

## Log #04 — Optimizarea interogărilor SQL și analiza planului de execuție
* **Obiectiv:** Demonstrarea impactului indecșilor asupra performanței interogărilor în PostgreSQL.
* **Solicitare către AI:** Scrierea comenzilor `CREATE INDEX` pentru coloanele critice și explicarea diferenței dintre `Seq Scan` și `Index Scan` în `EXPLAIN ANALYZE`.
* **Răspuns / Sugestie AI:** Crearea indecșilor `idx_produse_pret`, `idx_produse_categorie`, `idx_comenzi_status` și `idx_stoc_cantitate`, precum și utilizarea `SET enable_seqscan = off` pentru a demonstra forțat utilizarea indexului pe un set mic de date (71 de produse).
* **Acțiune și Validare Umană:**
    * Am rulat `EXPLAIN ANALYZE` înainte și după indexare în *pgAdmin 4 Query Tool*.
    * Am salvat capturile de ecran cu planurile de execuție (`Seq Scan on produse` vs. `Index Scan using idx_produse_pret`) pentru documentația proiectului.

---

## Log #05 — Testarea sub sarcină (*Load Testing*) și versionarea pe GitHub
* **Obiectiv:** Măsurarea stabilității serverului sub trafic concurent și publicarea codului pe GitHub.
* **Solicitare către AI:** Comandă de testare a performanței API-ului și pașii pentru încărcarea proiectului din WebStorm pe GitHub fără `node_modules`.
* **Răspuns / Sugestie AI:** Rularea unui benchmark cu `autocannon` (50 conexiuni simultane timp de 15 secunde) și folosirea comenzilor `git add`, `git commit` și `git push origin master` după verificarea `.gitignore`.
* **Acțiune și Validare Umană:**
    * Am executat `npx autocannon -c 50 -d 15 http://localhost:3000/api/produse` în terminalul WebStorm, obținând **49.000 cereri procesate**, **3.255,8 req/sec**, latență medie de **14,88 ms** și **0 erori**.
    * Am autentificat GitHub în WebStorm și am verificat online în repository-ul `MIHaiPatrascu-013/sistem-management-catering` prezența tuturor fișierelor.