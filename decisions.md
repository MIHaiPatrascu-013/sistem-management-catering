# Technical & Architectural Decisions Log (`decisions.md`)
**Proiect:** Sistem de Management al unei Firme de Catering (*Bistro Catering*)  
**Tehnologii:** Node.js, Express.js, PostgreSQL 17, HTML5, CSS3, JavaScript

---

## Decision 1: Alegerea arhitecturii 3-Tier (Client – Server – Bază de Date)
* **Data:** Etapa 1
* **Context:** Aplicația trebuie să gestioneze meniul, comenzile, stocurile și angajații unei firme de catering, cu actualizări în timp real și acces simultan pentru mai mulți utilizatori.
* **Decizie:** Separarea aplicației pe 3 niveluri:
    1. **Nivelul de prezentare (Frontend):** Pagini HTML5, stilizare în `bistro.css` și logică client-side în JavaScript nativ (`fetch` API).
    2. **Nivelul de aplicație (Backend):** Server REST API construit în Node.js cu framework-ul Express (`server.js`).
    3. **Nivelul de date (Database):** Bază de date relațională PostgreSQL 17 (`catering_db`).
* **Alternative respinse:** Baze de date NoSQL (ex. MongoDB), deoarece legăturile dintre comenzi, produse și stocuri impun constrângeri stricte de integritate referențială.
* **Impact:** Cod modular, ușor de depanat și scalabil.

---

## Decision 2: Normalizarea bazei de date în 9 tabele relaționale
* **Data:** Etapa 1
* **Context:** Eliminarea redundanței datelor și păstrarea istoricului exact al comenzilor chiar dacă prețul unui preparat se modifică ulterior.
* **Decizie:** Structurarea bazei de date `catering_db` în 9 tabele: `roluri`, `personal`, `categorii_produse`, `produse`, `clienti`, `comenzi`, `detalii_comanda`, `categorii_marfa` și `stoc_marfa`. Relația *many-to-many* dintre `comenzi` și `produse` a fost rezolvată prin tabela asociativă `detalii_comanda`.
* **Impact:** Integritate garantată prin `PRIMARY KEY` și `FOREIGN KEY`, fără duplicarea datelor despre clienți sau preparate.

---

## Decision 3: Autentificare cu sesiuni și securitate RBAC pe două niveluri
* **Data:** Etapa 2
* **Context:** Angajații firmei (`director`, `bucatar`, `livrator`) au responsabilități diferite și nu trebuie să aibă acces la aceleași date (ex. salariile personalului sau rapoartele financiare).
* **Decizie:**
    * Criptarea parolelor în tabela `personal` folosind **`bcrypt`** (cu *salt* generat automat).
    * Gestionarea autentificării prin sesiuni pe server cu **`express-session`**.
    * Aplicarea controlului accesului bazat pe roluri (**RBAC**) atât în **Frontend** (ascunderea dinamică a tab-urilor interzise), cât și în **Backend** (middleware-ul `verificaRol` care blochează rutele neautorizate cu `403 Forbidden`).
* **Impact:** Protecție împotriva accesului neautorizat inclusiv la apeluri directe către API (ex. Postman / DevTools).

---

## Decision 4: Exportul rapoartelor manageriale direct din Backend
* **Data:** Etapa 2
* **Context:** Rolul de `director` necesită descărcarea situațiilor operaționale și financiare în formate standard de birou.
* **Decizie:** Generarea fișierelor pe server folosind librăriile **`pdfkit`** (pentru `.pdf`), **`exceljs`** (pentru `.xlsx`) și formatare nativă **`.csv`** prin rutele `/api/rapoarte/...`.
* **Impact:** Rapoartele sunt generate instantaneu pe baza datelor curente din PostgreSQL, fără procesare greoaie în browser.

---

## Decision 5: Optimizarea interogărilor SQL cu 4 indecși B-Tree
* **Data:** Etapa 3
* **Context:** PostgreSQL creează indecși automat doar pentru `PRIMARY KEY` și `UNIQUE`, nu și pentru cheile externe sau coloanele folosite frecvent în clauzele `WHERE` și `JOIN`.
* **Decizie:** Crearea a 4 indecși B-Tree dedicați:
    * `idx_produse_pret` pe `produse(pret)` — filtrare și sortare după preț.
    * `idx_produse_categorie` pe `produse(id_categorie)` — accelerarea `JOIN`-ului dintre produse și categorii.
    * `idx_comenzi_status` pe `comenzi(status_comanda)` — filtrarea comenzilor în bucătărie și livrare.
    * `idx_stoc_cantitate` pe `stoc_marfa(cantitate)` — identificarea rapidă a stocurilor scăzute.
* **Impact:** Trecerea de la `Seq Scan` la `Index Scan` în planurile de execuție (`EXPLAIN ANALYZE`).

---

## Decision 6: Excluderea dependențelor din Git prin `.gitignore`
* **Data:** Etapa 3
* **Context:** Folderul `node_modules/` conține mii de fișiere care nu trebuie versionate în repository-ul de pe GitHub.
* **Decizie:** Configurarea fișierului `.gitignore` pentru a exclude `node_modules/` și fișierele temporare, versionând doar codul sursă, `package.json` și `package-lock.json`.
* **Impact:** Repository curat pe GitHub (`sistem-management-catering`) și clonare rapidă pe orice sistem.