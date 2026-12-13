const express = require('express');
const cors = require('cors');
const path = require('path');
const session = require('express-session');
const bcrypt = require('bcrypt');
const PDFDocument = require('pdfkit');
const ExcelJS = require('exceljs');
const { pool, initDatabase } = require('./db');

const app = express();
const PORT = 3000;

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(session({
    secret: 'bistro_catering_secret_key_2026',
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, maxAge: 1000 * 60 * 60 * 4 } // 4 ore
}));
app.use(express.static(path.join(__dirname, 'public')));

// Criptează parola implicită 'parola123' pentru angajații care nu au încă un hash bcrypt valid
async function initAuthFixtures() {
    const hash = await bcrypt.hash('parola123', 10);
    await pool.query(
        `UPDATE personal
         SET parola_hash = $1
         WHERE parola_hash IS NULL OR parola_hash NOT LIKE '$2%'`,
        [hash]
    );
}

// Middleware pentru controlul accesului pe bază de roluri
function verificaRol(...roluriPermise) {
    return (req, res, next) => {
        if (!req.session || !req.session.user) {
            return res.status(401).json({ error: 'Neautentificat. Te rugăm să te loghezi.' });
        }
        if (!roluriPermise.includes(req.session.user.rol)) {
            return res.status(403).json({ error: `Acces interzis pentru rolul: ${req.session.user.rol}` });
        }
        next();
    };
}

async function recalculeazaTotalComanda(idComanda) {
    await pool.query(`
        UPDATE comenzi
        SET total = COALESCE((
            SELECT SUM(cantitate * pret_unitar)
            FROM detalii_comanda
            WHERE id_comanda = $1
        ), 0)
        WHERE id = $1
    `, [idComanda]);
}

// ================= AUTENTIFICARE =================
app.post('/api/auth/login', async (req, res) => {
    const { email, parola } = req.body;
    try {
        const result = await pool.query(`
            SELECT p.id, p.nume, p.email, p.parola_hash, r.nume AS rol
            FROM personal p
            JOIN roluri r ON p.id_rol = r.id
            WHERE p.email = $1
        `, [email]);

        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Email sau parolă incorectă.' });
        }

        const user = result.rows[0];
        const parolaCorecta = await bcrypt.compare(parola, user.parola_hash || '');
        if (!parolaCorecta) {
            return res.status(401).json({ error: 'Email sau parolă incorectă.' });
        }

        req.session.user = { id: user.id, nume: user.nume, email: user.email, rol: user.rol };
        res.json({ message: 'Autentificare reușită', user: req.session.user });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/auth/me', (req, res) => {
    if (req.session && req.session.user) {
        return res.json({ authenticated: true, user: req.session.user });
    }
    res.json({ authenticated: false });
});

app.post('/api/auth/logout', (req, res) => {
    req.session.destroy(() => res.json({ message: 'Deconectat cu succes' }));
});

// ================= ROLURI =================
app.get('/api/roluri', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM roluri ORDER BY id ASC');
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/roluri', verificaRol('director'), async (req, res) => {
    try {
        const { nume } = req.body;
        const result = await pool.query('INSERT INTO roluri (nume) VALUES ($1) RETURNING *', [nume]);
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/roluri/:id', verificaRol('director'), async (req, res) => {
    try {
        const { id } = req.params;
        const { nume } = req.body;
        const result = await pool.query('UPDATE roluri SET nume = $1 WHERE id = $2 RETURNING *', [nume, id]);
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/roluri/:id', verificaRol('director'), async (req, res) => {
    try {
        const { id } = req.params;
        await pool.query('DELETE FROM roluri WHERE id = $1', [id]);
        res.json({ message: 'Rol șters' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ================= PERSONAL (Doar director) =================
app.get('/api/personal', verificaRol('director'), async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT p.id, p.nume, p.email, p.telefon, p.functie, p.salariu, p.id_rol, p.data_angajare, r.nume AS nume_rol
            FROM personal p
            JOIN roluri r ON p.id_rol = r.id
            ORDER BY p.id ASC
        `);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/personal', verificaRol('director'), async (req, res) => {
    try {
        const { nume, email, parola_hash, telefon, functie, salariu, id_rol } = req.body;
        const hash = await bcrypt.hash(parola_hash || 'parola123', 10);
        const result = await pool.query(
            `INSERT INTO personal (nume, email, parola_hash, telefon, functie, salariu, id_rol)
             VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, nume, email, telefon, functie, salariu, id_rol`,
            [nume, email, hash, telefon, functie, salariu || 0, id_rol]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/personal/:id', verificaRol('director'), async (req, res) => {
    try {
        const { id } = req.params;
        const { nume, email, telefon, functie, salariu, id_rol } = req.body;
        const result = await pool.query(
            `UPDATE personal SET nume = $1, email = $2, telefon = $3, functie = $4, salariu = $5, id_rol = $6
             WHERE id = $7 RETURNING id, nume, email, telefon, functie, salariu, id_rol`,
            [nume, email, telefon, functie, salariu, id_rol, id]
        );
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/personal/:id', verificaRol('director'), async (req, res) => {
    try {
        const { id } = req.params;
        await pool.query('DELETE FROM personal WHERE id = $1', [id]);
        res.json({ message: 'Angajat șters' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ================= CATEGORII PRODUSE & PRODUSE =================
app.get('/api/categorii-produse', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM categorii_produse ORDER BY id ASC');
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/categorii-produse', verificaRol('director', 'bucatar'), async (req, res) => {
    try {
        const { nume } = req.body;
        const result = await pool.query(
            'INSERT INTO categorii_produse (nume) VALUES ($1) RETURNING *',
            [nume]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/categorii-produse/:id', verificaRol('director', 'bucatar'), async (req, res) => {
    try {
        const { id } = req.params;
        const { nume } = req.body;
        const result = await pool.query(
            'UPDATE categorii_produse SET nume = $1 WHERE id = $2 RETURNING *',
            [nume, id]
        );
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/categorii-produse/:id', verificaRol('director', 'bucatar'), async (req, res) => {
    try {
        const { id } = req.params;
        await pool.query('DELETE FROM categorii_produse WHERE id = $1', [id]);
        res.json({ message: 'Categorie ștearsă' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/produse', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT p.*, c.nume AS nume_categorie
            FROM produse p
            JOIN categorii_produse c ON p.id_categorie = c.id
            ORDER BY c.id ASC, p.id ASC
        `);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/produse', verificaRol('director', 'bucatar'), async (req, res) => {
    try {
        const { nume, gramaj, pret, disponibil, id_categorie } = req.body;
        const result = await pool.query(
            'INSERT INTO produse (nume, gramaj, pret, disponibil, id_categorie) VALUES ($1, $2, $3, $4, $5) RETURNING *',
            [nume, gramaj || 250, pret, disponibil !== undefined ? disponibil : true, id_categorie]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/produse/:id', verificaRol('director', 'bucatar'), async (req, res) => {
    try {
        const { id } = req.params;
        const { nume, gramaj, pret, disponibil, id_categorie } = req.body;
        const result = await pool.query(
            'UPDATE produse SET nume = $1, gramaj = $2, pret = $3, disponibil = $4, id_categorie = $5 WHERE id = $6 RETURNING *',
            [nume, gramaj, pret, disponibil, id_categorie, id]
        );
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/produse/:id', verificaRol('director', 'bucatar'), async (req, res) => {
    try {
        const { id } = req.params;
        await pool.query('DELETE FROM produse WHERE id = $1', [id]);
        res.json({ message: 'Produs șters' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ================= COMENZI & DETALII COMANDA =================
app.get('/api/comenzi', verificaRol('director', 'bucatar', 'livrator'), async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT c.*, p.nume AS nume_angajat
            FROM comenzi c
            JOIN personal p ON c.id_personal = p.id
            ORDER BY c.id DESC
        `);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/comenzi', verificaRol('director', 'bucatar'), async (req, res) => {
    try {
        const { nume_client, telefon_client, adresa_livrare, status_comanda, total, id_personal } = req.body;
        const result = await pool.query(
            `INSERT INTO comenzi (nume_client, telefon_client, adresa_livrare, status_comanda, total, id_personal)
             VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
            [nume_client, telefon_client, adresa_livrare, status_comanda || 'in_asteptare', total || 0, id_personal]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/comenzi/:id', verificaRol('director', 'bucatar', 'livrator'), async (req, res) => {
    try {
        const { id } = req.params;
        const { nume_client, telefon_client, adresa_livrare, status_comanda, total, id_personal } = req.body;
        const result = await pool.query(
            `UPDATE comenzi SET nume_client = $1, telefon_client = $2, adresa_livrare = $3, status_comanda = $4, total = $5, id_personal = $6
             WHERE id = $7 RETURNING *`,
            [nume_client, telefon_client, adresa_livrare, status_comanda, total, id_personal, id]
        );
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/comenzi/:id', verificaRol('director'), async (req, res) => {
    try {
        const { id } = req.params;
        await pool.query('DELETE FROM comenzi WHERE id = $1', [id]);
        res.json({ message: 'Comandă ștearsă' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/detalii-comanda', verificaRol('director', 'bucatar', 'livrator'), async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT dc.*, p.nume AS nume_produs, p.gramaj, c.nume_client
            FROM detalii_comanda dc
            JOIN produse p ON dc.id_produs = p.id
            JOIN comenzi c ON dc.id_comanda = c.id
            ORDER BY dc.id_comanda ASC, dc.id_produs ASC
        `);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/detalii-comanda', verificaRol('director', 'bucatar'), async (req, res) => {
    try {
        const { id_comanda, id_produs, cantitate, pret_unitar } = req.body;
        const result = await pool.query(
            'INSERT INTO detalii_comanda (id_comanda, id_produs, cantitate, pret_unitar) VALUES ($1, $2, $3, $4) RETURNING *',
            [id_comanda, id_produs, cantitate, pret_unitar]
        );
        await recalculeazaTotalComanda(id_comanda);
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/detalii-comanda/:id_comanda/:id_produs', verificaRol('director', 'bucatar'), async (req, res) => {
    try {
        const { id_comanda, id_produs } = req.params;
        const { cantitate, pret_unitar } = req.body;
        const result = await pool.query(
            'UPDATE detalii_comanda SET cantitate = $1, pret_unitar = $2 WHERE id_comanda = $3 AND id_produs = $4 RETURNING *',
            [cantitate, pret_unitar, id_comanda, id_produs]
        );
        await recalculeazaTotalComanda(id_comanda);
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/detalii-comanda/:id_comanda/:id_produs', verificaRol('director', 'bucatar'), async (req, res) => {
    try {
        const { id_comanda, id_produs } = req.params;
        await pool.query('DELETE FROM detalii_comanda WHERE id_comanda = $1 AND id_produs = $2', [id_comanda, id_produs]);
        await recalculeazaTotalComanda(id_comanda);
        res.json({ message: 'Produs eliminat din comandă' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ================= STOC MARFĂ (Director & Bucătar) =================
app.get('/api/categorii-marfa', verificaRol('director', 'bucatar'), async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM categorii_marfa ORDER BY id ASC');
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/categorii-marfa', verificaRol('director', 'bucatar'), async (req, res) => {
    try {
        const { nume } = req.body;
        const result = await pool.query(
            'INSERT INTO categorii_marfa (nume) VALUES ($1) RETURNING *',
            [nume]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/categorii-marfa/:id', verificaRol('director', 'bucatar'), async (req, res) => {
    try {
        const { id } = req.params;
        const { nume } = req.body;
        const result = await pool.query(
            'UPDATE categorii_marfa SET nume = $1 WHERE id = $2 RETURNING *',
            [nume, id]
        );
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/categorii-marfa/:id', verificaRol('director'), async (req, res) => {
    try {
        const { id } = req.params;
        await pool.query('DELETE FROM categorii_marfa WHERE id = $1', [id]);
        res.json({ message: 'Categorie marfă ștearsă' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/stoc-marfa', verificaRol('director', 'bucatar'), async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT s.*, cm.nume AS nume_categorie_marfa
            FROM stoc_marfa s
            JOIN categorii_marfa cm ON s.id_categorie_marfa = cm.id
            ORDER BY cm.id ASC, s.nume ASC
        `);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/stoc-marfa', verificaRol('director', 'bucatar'), async (req, res) => {
    try {
        const { nume, cantitate, unitate_masura, stoc_minim, pret_achizitie, id_categorie_marfa } = req.body;
        const result = await pool.query(
            `INSERT INTO stoc_marfa (nume, cantitate, unitate_masura, stoc_minim, pret_achizitie, id_categorie_marfa)
             VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
            [nume, cantitate, unitate_masura, stoc_minim || 5, pret_achizitie || 0, id_categorie_marfa]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/stoc-marfa/:id', verificaRol('director', 'bucatar'), async (req, res) => {
    try {
        const { id } = req.params;
        const { nume, cantitate, unitate_masura, stoc_minim, pret_achizitie, id_categorie_marfa } = req.body;
        const result = await pool.query(
            `UPDATE stoc_marfa 
             SET nume = $1, cantitate = $2, unitate_masura = $3, stoc_minim = $4, pret_achizitie = $5, id_categorie_marfa = $6, ultima_actualizare = CURRENT_TIMESTAMP
             WHERE id = $7 RETURNING *`,
            [nume, cantitate, unitate_masura, stoc_minim, pret_achizitie, id_categorie_marfa, id]
        );
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/stoc-marfa/:id', verificaRol('director', 'bucatar'), async (req, res) => {
    try {
        const { id } = req.params;
        await pool.query('DELETE FROM stoc_marfa WHERE id = $1', [id]);
        res.json({ message: 'Articol stoc șters' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ================= RAPOARTE PDF, EXCEL, CSV (Doar director) =================
app.get('/api/rapoarte/csv', verificaRol('director'), async (req, res) => {
    try {
        const { rows } = await pool.query(`
            SELECT c.id, c.nume_client, c.telefon_client, c.adresa_livrare, c.status_comanda, c.total, p.nume AS responsabil
            FROM comenzi c
            JOIN personal p ON c.id_personal = p.id
            ORDER BY c.id DESC
        `);
        const headers = ['id', 'nume_client', 'telefon_client', 'adresa_livrare', 'status_comanda', 'total', 'responsabil'];
        const csv = [
            headers.join(','),
            ...rows.map((r) => headers.map((h) => `"${r[h] ?? ''}"`).join(','))
        ].join('\n');

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="raport-comenzi-bistro.csv"');
        res.send(csv);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/rapoarte/excel', verificaRol('director'), async (req, res) => {
    try {
        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet('Catalog Produse');
        const { rows } = await pool.query(`
            SELECT p.id, p.nume, c.nume AS categorie, p.gramaj, p.pret, p.disponibil
            FROM produse p
            JOIN categorii_produse c ON p.id_categorie = c.id
            ORDER BY c.id ASC, p.id ASC
        `);

        sheet.columns = [
            { header: 'ID', key: 'id', width: 10 },
            { header: 'PREPARAT', key: 'nume', width: 32 },
            { header: 'CATEGORIE', key: 'categorie', width: 22 },
            { header: 'GRAMAJ (g)', key: 'gramaj', width: 14 },
            { header: 'PRET (RON)', key: 'pret', width: 15 },
            { header: 'DISPONIBIL', key: 'disponibil', width: 14 }
        ];
        rows.forEach((r) => sheet.addRow(r));

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename="raport-produse-bistro.xlsx"');
        await workbook.xlsx.write(res);
        res.end();
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/rapoarte/pdf', verificaRol('director'), async (req, res) => {
    try {
        const { rows: comenzi } = await pool.query(`
            SELECT c.id, c.nume_client, c.status_comanda, c.total, p.nume AS responsabil
            FROM comenzi c
            JOIN personal p ON c.id_personal = p.id
            ORDER BY c.id DESC
            LIMIT 30
        `);
        const doc = new PDFDocument({ margin: 40 });

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename="raport-executiv-bistro.pdf"');
        doc.pipe(res);

        doc.fontSize(20).fillColor('#AD343E').text('Bistro Catering - Raport Comenzi', { align: 'center' });
        doc.moveDown(0.5);
        doc.fontSize(11).fillColor('#414536').text(`Generat la: ${new Date().toLocaleString('ro-RO')}`, { align: 'center' });
        doc.moveDown(1.5);

        comenzi.forEach((c, idx) => {
            doc.fontSize(10).fillColor('#2C2F24').text(
                `${idx + 1}. Comanda #${c.id} | Client: ${c.nume_client} | Status: ${c.status_comanda} | Total: ${c.total} RON | Resp: ${c.responsabil}`
            );
            doc.moveDown(0.4);
        });

        doc.end();
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

initDatabase().then(async () => {
    await initAuthFixtures();
    app.listen(PORT, () => {
        console.log(`Serverul rulează la adresa: http://localhost:${PORT}`);
    });
});