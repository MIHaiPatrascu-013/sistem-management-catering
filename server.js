const express = require('express');
const cors = require('cors');
const path = require('path');
const { pool, initDatabase } = require('./db');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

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


app.get('/api/roluri', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM roluri ORDER BY id ASC');
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/roluri', async (req, res) => {
    try {
        const { nume } = req.body;
        const result = await pool.query('INSERT INTO roluri (nume) VALUES ($1) RETURNING *', [nume]);
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/roluri/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { nume } = req.body;
        const result = await pool.query('UPDATE roluri SET nume = $1 WHERE id = $2 RETURNING *', [nume, id]);
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/roluri/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await pool.query('DELETE FROM roluri WHERE id = $1', [id]);
        res.json({ message: 'Rol șters' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


app.get('/api/personal', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT p.*, r.nume AS nume_rol
            FROM personal p
            JOIN roluri r ON p.id_rol = r.id
            ORDER BY p.id ASC
        `);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/personal', async (req, res) => {
    try {
        const { nume, email, parola_hash, telefon, functie, salariu, id_rol } = req.body;
        const result = await pool.query(
            `INSERT INTO personal (nume, email, parola_hash, telefon, functie, salariu, id_rol)
             VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
            [nume, email, parola_hash || 'parola_provizorie', telefon, functie, salariu || 0, id_rol]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/personal/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { nume, email, telefon, functie, salariu, id_rol } = req.body;
        const result = await pool.query(
            `UPDATE personal SET nume = $1, email = $2, telefon = $3, functie = $4, salariu = $5, id_rol = $6
             WHERE id = $7 RETURNING *`,
            [nume, email, telefon, functie, salariu, id_rol, id]
        );
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/personal/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await pool.query('DELETE FROM personal WHERE id = $1', [id]);
        res.json({ message: 'Angajat șters' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/categorii-produse', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM categorii_produse ORDER BY id ASC');
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/categorii-produse', async (req, res) => {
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

app.put('/api/categorii-produse/:id', async (req, res) => {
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

app.delete('/api/categorii-produse/:id', async (req, res) => {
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

app.post('/api/produse', async (req, res) => {
    try {
        const { nume, gramaj, pret, disponibil, id_categorie } = req.body;
        const result = await pool.query(
            'INSERT INTO produse (nume, gramaj, pret, disponibil, id_categorie) VALUES ($1, $2, $3, $4, $5) RETURNING *',
            [nume, gramaj, pret, disponibil !== undefined ? disponibil : true, id_categorie]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/produse/:id', async (req, res) => {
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

app.delete('/api/produse/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await pool.query('DELETE FROM produse WHERE id = $1', [id]);
        res.json({ message: 'Produs șters' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


app.get('/api/comenzi', async (req, res) => {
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

app.post('/api/comenzi', async (req, res) => {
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

app.put('/api/comenzi/:id', async (req, res) => {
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

app.delete('/api/comenzi/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await pool.query('DELETE FROM comenzi WHERE id = $1', [id]);
        res.json({ message: 'Comandă ștearsă' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


app.get('/api/detalii-comanda', async (req, res) => {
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

app.post('/api/detalii-comanda', async (req, res) => {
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

app.put('/api/detalii-comanda/:id_comanda/:id_produs', async (req, res) => {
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

app.delete('/api/detalii-comanda/:id_comanda/:id_produs', async (req, res) => {
    try {
        const { id_comanda, id_produs } = req.params;
        await pool.query('DELETE FROM detalii_comanda WHERE id_comanda = $1 AND id_produs = $2', [id_comanda, id_produs]);
        await recalculeazaTotalComanda(id_comanda);
        res.json({ message: 'Produs eliminat din comandă' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


app.get('/api/categorii-marfa', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM categorii_marfa ORDER BY id ASC');
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/categorii-marfa', async (req, res) => {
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

app.put('/api/categorii-marfa/:id', async (req, res) => {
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

app.delete('/api/categorii-marfa/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await pool.query('DELETE FROM categorii_marfa WHERE id = $1', [id]);
        res.json({ message: 'Categorie marfă ștearsă' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/stoc-marfa', async (req, res) => {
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

app.post('/api/stoc-marfa', async (req, res) => {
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

app.put('/api/stoc-marfa/:id', async (req, res) => {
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

app.delete('/api/stoc-marfa/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await pool.query('DELETE FROM stoc_marfa WHERE id = $1', [id]);
        res.json({ message: 'Articol stoc șters' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

initDatabase().then(() => {
    app.listen(PORT, () => {
        console.log(`Serverul rulează la adresa: http://localhost:${PORT}`);
    });
});