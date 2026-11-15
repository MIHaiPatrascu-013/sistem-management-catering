const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'catering_db',
    password: 'parola',
    port: 5432,
});

async function initDatabase() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS roluri (
                id SERIAL PRIMARY KEY,
                nume VARCHAR(50) UNIQUE NOT NULL
            );

            CREATE TABLE IF NOT EXISTS personal (
                id SERIAL PRIMARY KEY,
                nume VARCHAR(100) NOT NULL,
                email VARCHAR(100) UNIQUE NOT NULL,
                parola_hash VARCHAR(255) NOT NULL,
                telefon VARCHAR(15),
                functie VARCHAR(80) NOT NULL,
                salariu DECIMAL(10, 2) CHECK (salariu >= 0),
                id_rol INT NOT NULL,
                data_angajare DATE DEFAULT CURRENT_DATE,
                CONSTRAINT fk_personal_rol FOREIGN KEY (id_rol) REFERENCES roluri (id) ON DELETE RESTRICT
            );

            CREATE TABLE IF NOT EXISTS categorii_produse (
                id SERIAL PRIMARY KEY,
                nume VARCHAR(100) UNIQUE NOT NULL
            );

            CREATE TABLE IF NOT EXISTS produse (
                id SERIAL PRIMARY KEY,
                nume VARCHAR(120) NOT NULL,
                gramaj VARCHAR(30) NOT NULL,
                pret DECIMAL(10, 2) NOT NULL CHECK (pret > 0),
                disponibil BOOLEAN DEFAULT TRUE,
                id_categorie INT NOT NULL,
                CONSTRAINT fk_produs_categorie FOREIGN KEY (id_categorie) REFERENCES categorii_produse (id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS comenzi (
                id SERIAL PRIMARY KEY,
                nume_client VARCHAR(100) NOT NULL,
                telefon_client VARCHAR(20) NOT NULL,
                adresa_livrare TEXT NOT NULL,
                status_comanda VARCHAR(50) DEFAULT 'in_asteptare',
                total DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
                data_comanda TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                id_personal INT NOT NULL,
                CONSTRAINT fk_comanda_personal FOREIGN KEY (id_personal) REFERENCES personal (id) ON DELETE RESTRICT
            );

            CREATE TABLE IF NOT EXISTS detalii_comanda (
                id_comanda INT NOT NULL,
                id_produs INT NOT NULL,
                cantitate INT NOT NULL CHECK (cantitate > 0),
                pret_unitar DECIMAL(10, 2) NOT NULL CHECK (pret_unitar >= 0),
                PRIMARY KEY (id_comanda, id_produs),
                CONSTRAINT fk_detalii_comanda FOREIGN KEY (id_comanda) REFERENCES comenzi (id) ON DELETE CASCADE,
                CONSTRAINT fk_detalii_produs FOREIGN KEY (id_produs) REFERENCES produse (id) ON DELETE RESTRICT
            );

            CREATE TABLE IF NOT EXISTS categorii_marfa (
                id SERIAL PRIMARY KEY,
                nume VARCHAR(100) UNIQUE NOT NULL
            );

            CREATE TABLE IF NOT EXISTS stoc_marfa (
                id SERIAL PRIMARY KEY,
                nume VARCHAR(100) NOT NULL,
                cantitate DECIMAL(10, 2) NOT NULL CHECK (cantitate >= 0),
                unitate_masura VARCHAR(20) NOT NULL,
                stoc_minim DECIMAL(10, 2) DEFAULT 5.00 CHECK (stoc_minim >= 0),
                pret_achizitie DECIMAL(10, 2) CHECK (pret_achizitie >= 0),
                id_categorie_marfa INT NOT NULL,
                ultima_actualizare TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT fk_marfa_categorie FOREIGN KEY (id_categorie_marfa) REFERENCES categorii_marfa (id) ON DELETE CASCADE
            );
        `);

        const checkRoluri = await pool.query('SELECT COUNT(*) FROM roluri');
        if (parseInt(checkRoluri.rows[0].count, 10) === 0) {
            await pool.query(`
                INSERT INTO roluri (nume) VALUES ('director'), ('bucatar'), ('livrator');

                INSERT INTO personal (nume, email, parola_hash, telefon, functie, salariu, id_rol) VALUES 
                ('Ion Popescu', 'director@catering.ro', 'hash_parola_director', '0711111111', 'Director', 7500.00, 1),
                ('Maria Ionescu', 'maria@catering.ro', 'hash_parola_bucatar1', '0722111111', 'Bucătar Șef', 5500.00, 2),
                ('George Marin', 'george@catering.ro', 'hash_parola_bucatar2', '0722222222', 'Bucătar', 4800.00, 2),
                ('Elena Stan', 'elena@catering.ro', 'hash_parola_bucatar3', '0722333333', 'Bucătar', 4800.00, 2),
                ('Andrei Vasilescu', 'andrei@catering.ro', 'hash_parola_livrator1', '0733111111', 'Livrator', 4100.00, 3),
                ('Cristian Radu', 'cristian@catering.ro', 'hash_parola_livrator2', '0733222222', 'Livrator', 4100.00, 3),
                ('Mihai Dobre', 'mihai@catering.ro', 'hash_parola_livrator3', '0733333333', 'Livrator', 4000.00, 3),
                ('Vlad Tudor', 'vlad@catering.ro', 'hash_parola_livrator4', '0733444444', 'Livrator', 4000.00, 3),
                ('Alexandru Stoica', 'alex@catering.ro', 'hash_parola_livrator5', '0733555555', 'Livrator', 4000.00, 3);

                INSERT INTO categorii_produse (nume) VALUES 
                ('Garnituri'), ('Aperitive'), ('Ciorbe și Supe'), ('Feluri Principale'),
                ('Pizza și Paste'), ('Salate'), ('Deserturi'), ('Băuturi'), ('Sosuri');

                INSERT INTO produse (nume, gramaj, pret, id_categorie) VALUES 
                ('Cartofi pai', '150g', 10.00, 1),
                ('Cartofi natur', '150g', 10.00, 1),
                ('Cartofi țărănești', '150g', 12.00, 1),
                ('Piure de cartofi', '150g', 11.00, 1),
                ('Orez cu legume', '150g', 11.00, 1),
                ('Orez cu ciuperci', '150g', 12.00, 1),
                ('Fasole bătută', '250g', 16.00, 2),
                ('Salată de cartofi', '300g', 18.00, 2),
                ('Cașcaval pane', '200g', 22.00, 2),
                ('Bruschete cu roșii', '200g', 18.00, 2),
                ('Salată de vinete cu ceapă și roșii', '300g', 20.00, 2),
                ('Ciorbă de văcuță', '350g', 24.00, 3),
                ('Ciorbă de burtă', '350g', 25.00, 3),
                ('Ciorbă rădăuțeană', '350g', 23.00, 3),
                ('Ciorbă de fasole', '350g', 19.00, 3),
                ('Ciorbă de legume', '350g', 18.00, 3),
                ('Ciorbă de perișoare', '350g', 22.00, 3),
                ('Supă de pui cu tăiței de casă', '350g', 19.00, 3),
                ('Pulpă de pui la grătar', '200g', 26.00, 4),
                ('Piept de pui la grătar', '200g', 27.00, 4),
                ('Ceafă de porc la grătar', '220g', 32.00, 4),
                ('Tocăniță de vită', '300g', 36.00, 4),
                ('Sarmale cu mămăligă', '350g', 36.00, 4),
                ('Fasole cu ciolan afumat', '400g', 38.00, 4),
                ('Șnițel de pui', '200g', 28.00, 4),
                ('Cârnați la grătar', '200g', 26.00, 4),
                ('Mititei cu muștar', '240g', 25.00, 4),
                ('Musaca', '350g', 33.00, 4),
                ('Chiftele marinate', '300g', 30.00, 4),
                ('Ciulama de pui cu ciuperci', '300g', 32.00, 4),
                ('Pizza Margherita', '420g', 30.00, 5),
                ('Pizza Quattro Stagioni', '480g', 38.00, 5),
                ('Pizza Quattro Formaggi', '450g', 39.00, 5),
                ('Pizza Diavola', '460g', 37.00, 5),
                ('Pizza Capricciosa', '480g', 38.00, 5),
                ('Pizza Casei', '500g', 42.00, 5),
                ('Paste Carbonara', '350g', 35.00, 5),
                ('Paste Bolognese', '380g', 36.00, 5),
                ('Paste cu sos Pesto', '330g', 34.00, 5),
                ('Paste cu fructe de mare', '380g', 45.00, 5),
                ('Salată de varză', '200g', 10.00, 6),
                ('Salată de sfeclă roșie', '200g', 12.00, 6),
                ('Salată de roșii', '200g', 13.00, 6),
                ('Salată Caesar', '320g', 32.00, 6),
                ('Salată Grecească', '320g', 29.00, 6),
                ('Clătite cu dulceață (afine, căpșuni, vișine, caise)', '200g', 18.00, 7),
                ('Clătite cu ciocolată', '200g', 18.00, 7),
                ('Tiramisu', '180g', 22.00, 7),
                ('Papanași', '280g', 26.00, 7),
                ('Savarină', '180g', 17.00, 7),
                ('Amandină', '160g', 17.00, 7),
                ('Albă ca Zăpada', '160g', 16.00, 7),
                ('Coca-Cola 330ml', '330ml', 8.00, 8),
                ('Coca-Cola 500ml', '500ml', 10.00, 8),
                ('Fanta 330ml', '330ml', 8.00, 8),
                ('Fanta 500ml', '500ml', 10.00, 8),
                ('Sprite 330ml', '330ml', 8.00, 8),
                ('Sprite 500ml', '500ml', 10.00, 8),
                ('Pepsi 330ml', '330ml', 8.00, 8),
                ('Pepsi 500ml', '500ml', 10.00, 8),
                ('7UP 330ml', '330ml', 8.00, 8),
                ('7UP 500ml', '500ml', 10.00, 8),
                ('Apă minerală 500ml', '500ml', 7.00, 8),
                ('Apă minerală 750ml', '750ml', 10.00, 8),
                ('Apă plată 500ml', '500ml', 7.00, 8),
                ('Apă plată 750ml', '750ml', 10.00, 8),
                ('Maioneză', '50g', 5.00, 9),
                ('Ketchup', '50g', 5.00, 9),
                ('Sos de usturoi', '50g', 5.00, 9),
                ('Sos picant', '50g', 5.00, 9),
                ('Sos de iaurt', '50g', 6.00, 9);

                INSERT INTO comenzi (nume_client, telefon_client, adresa_livrare, status_comanda, total, id_personal) VALUES 
                ('SC TechCorp SRL', '0740111222', 'Str. Brăilei nr. 45, Galați', 'in_preparare', 122.00, 5),
                ('Mihai Georgescu', '0755333444', 'Str. Domnească nr. 12, Galați', 'in_asteptare', 54.00, 6);

                INSERT INTO detalii_comanda (id_comanda, id_produs, cantitate, pret_unitar) VALUES 
                (1, 13, 2, 25.00),
                (1, 23, 2, 36.00),
                (2, 21, 1, 32.00),
                (2, 3, 1, 12.00),
                (2, 41, 1, 10.00);

                INSERT INTO categorii_marfa (nume) VALUES 
                ('Carne & Mezeluri'),
                ('Legume & Fructe'),
                ('Lactate & Ouă'),
                ('Băcănie & Ingrediente de bază'),
                ('Băuturi');

                INSERT INTO stoc_marfa (nume, cantitate, unitate_masura, stoc_minim, pret_achizitie, id_categorie_marfa) VALUES 
                ('Bacon', 10.00, 'kg', 3.00, 34.00, 1),
                ('Burtă de vită prefiartă', 12.00, 'kg', 4.00, 28.00, 1),
                ('Carne de vită', 15.00, 'kg', 5.00, 42.00, 1),
                ('Carne tocată (porc-vită)', 20.00, 'kg', 6.00, 25.00, 1),
                ('Cârnați proaspeți', 14.00, 'kg', 4.00, 27.00, 1),
                ('Ceafă de porc fără os', 18.00, 'kg', 6.00, 28.00, 1),
                ('Ciolan afumat de porc', 12.00, 'kg', 4.00, 26.00, 1),
                ('Mix fructe de mare', 8.00, 'kg', 3.00, 55.00, 1),
                ('Pastă de mici', 15.00, 'kg', 5.00, 24.00, 1),
                ('Piept de pui dezosat', 25.50, 'kg', 10.00, 24.50, 1),
                ('Pulpă de pui dezosată', 20.00, 'kg', 8.00, 21.00, 1),
                ('Salam picant', 2.50, 'kg', 3.00, 44.00, 1),
                ('Șuncă presată', 9.00, 'kg', 3.00, 32.00, 1),
                ('Cartofi albi', 60.00, 'kg', 20.00, 3.20, 2),
                ('Castraveți proaspeți', 14.00, 'kg', 5.00, 6.50, 2),
                ('Ceapă galbenă și roșie', 25.00, 'kg', 8.00, 3.50, 2),
                ('Ciuperci champignon', 12.00, 'kg', 4.00, 13.00, 2),
                ('Roșii proaspete', 4.50, 'kg', 5.00, 7.50, 2),
                ('Salată iceberg', 15.00, 'buc', 5.00, 6.00, 2),
                ('Sfeclă roșie', 10.00, 'kg', 4.00, 4.00, 2),
                ('Usturoi', 5.00, 'kg', 2.00, 18.00, 2),
                ('Varză albă', 20.00, 'kg', 6.00, 3.00, 2),
                ('Vinete proaspete', 12.00, 'kg', 4.00, 7.00, 2),
                ('Brânză telemea / Feta', 10.00, 'kg', 3.00, 32.00, 3),
                ('Cașcaval', 12.00, 'kg', 4.00, 35.00, 3),
                ('Lapte 3.5%', 24.00, 'litri', 8.00, 6.50, 3),
                ('Mascarpone', 5.00, 'kg', 2.00, 38.00, 3),
                ('Mozzarella', 16.00, 'kg', 5.00, 34.00, 3),
                ('Ouă', 180.00, 'buc', 60.00, 1.10, 3),
                ('Parmezan', 4.50, 'kg', 2.00, 68.00, 3),
                ('Smântână de gătit 32%', 12.00, 'litri', 4.00, 16.00, 3),
                ('Unt 82%', 6.00, 'kg', 2.00, 42.00, 3),
                ('Dulceață (afine, căpșuni, vișine, caise)', 8.00, 'kg', 3.00, 22.00, 4),
                ('Făină albă', 30.00, 'kg', 10.00, 3.20, 4),
                ('Fasole boabe uscată', 15.00, 'kg', 5.00, 9.50, 4),
                ('Mălai', 15.00, 'kg', 5.00, 4.00, 4),
                ('Orez basmati', 18.00, 'kg', 6.00, 9.00, 4),
                ('Paste (spaghete și penne)', 20.00, 'kg', 6.00, 8.50, 4),
                ('Ulei de floarea-soarelui', 35.00, 'litri', 10.00, 7.50, 4),
                ('7UP 330ml', 48.00, 'buc', 15.00, 3.50, 5),
                ('7UP 500ml', 48.00, 'buc', 15.00, 4.50, 5),
                ('Apă minerală 500ml', 96.00, 'buc', 24.00, 1.90, 5),
                ('Apă minerală 750ml', 48.00, 'buc', 15.00, 3.20, 5),
                ('Apă plată 500ml', 120.00, 'buc', 30.00, 1.80, 5),
                ('Apă plată 750ml', 60.00, 'buc', 20.00, 3.10, 5),
                ('Coca-Cola 330ml', 72.00, 'buc', 24.00, 3.80, 5),
                ('Coca-Cola 500ml', 72.00, 'buc', 24.00, 4.80, 5),
                ('Fanta 330ml', 48.00, 'buc', 15.00, 3.60, 5),
                ('Fanta 500ml', 48.00, 'buc', 15.00, 4.60, 5),
                ('Pepsi 330ml', 48.00, 'buc', 15.00, 3.60, 5),
                ('Pepsi 500ml', 48.00, 'buc', 15.00, 4.60, 5),
                ('Sprite 330ml', 48.00, 'buc', 15.00, 3.60, 5),
                ('Sprite 500ml', 48.00, 'buc', 15.00, 4.60, 5);
            `);
            console.log('Fixtures (cele 8 tabele) au fost inserate automat.');
        } else {
            console.log('Conexiune reușită la PostgreSQL. Datele inițiale există deja.');
        }
    } catch (err) {
        console.error('Eroare la inițializarea bazei de date:', err.message);
    }
}

module.exports = { pool, initDatabase };