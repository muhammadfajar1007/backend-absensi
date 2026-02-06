const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const app = express();

// --- KONFIGURASI CORS ---
app.use(cors({
    origin: 'https://absensimagang.netlify.app', 
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: true
}));

app.use(express.json({ limit: '50mb' }));

const db = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
    port: process.env.DB_PORT || 4000, 
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    ssl: {
        rejectUnauthorized: true 
    }
});

const SECRET = process.env.JWT_SECRET || 'secret';

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.sendStatus(401);
    jwt.verify(token, SECRET, (err, user) => {
        if (err) return res.sendStatus(403);
        req.user = user;
        next();
    });
};

const n = (val) => (val === undefined || val === "" ? null : val);

// --- ENDPOINTS ---

app.get('/api/time', (req, res) => {
    const now = new Date();
    const wib = new Date(now.getTime() + (7 * 60 * 60 * 1000));
    res.json({ 
        iso: wib.toISOString(),
        time: wib.toTimeString().split(' ')[0].substring(0, 5),
        date: wib.toISOString().split('T')[0] 
    });
});

app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    db.execute('SELECT * FROM users WHERE email = ?', [email], async (err, results) => {
        if (err) return res.status(500).json({ message: err.message });
        if (results.length === 0) return res.status(401).json({ message: "User tidak ditemukan" });
        
        const user = results[0];
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) return res.status(401).json({ message: "Password salah" });
        
        const token = jwt.sign({ id: user.id, role: user.role }, SECRET, { expiresIn: '7d' });
        delete user.password;
        res.json({ user, token });
    });
});

app.post('/api/register', async (req, res) => {
    const u = req.body;
    try {
        const hashedPassword = await bcrypt.hash(u.password, 10);
        const sql = `INSERT INTO users (id, name, email, password, role, accountStatus, university, major, division, phone, startDate, endDate) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`;
        db.execute(sql, [n(u.id), n(u.name), n(u.email), hashedPassword, 'PESERTA MAGANG', 'PENDING', n(u.university), n(u.major), n(u.division), n(u.phone), n(u.startDate), n(u.endDate)], (err) => {
            if (err) return res.status(500).json({ message: "Email sudah terdaftar atau terjadi kesalahan database." });
            res.json({ success: true });
        });
    } catch (e) {
        res.status(500).json({ message: "Gagal memproses pendaftaran." });
    }
});

app.post('/api/attendance', authenticateToken, (req, res) => {
    const a = req.body;
    const dateStr = a.date && a.date.includes('T') ? a.date.split('T')[0] : a.date;
    
    const sql = `
        INSERT INTO attendance (id, userId, userName, date, clockIn, status, lateMinutes, photoIn, latIn, lngIn, note) 
        VALUES (?,?,?,?,?,?,?,?,?,?,?)
        ON DUPLICATE KEY UPDATE 
        clockOut = COALESCE(VALUES(clockOut), clockOut),
        photoOut = COALESCE(VALUES(photoOut), photoOut),
        latOut = COALESCE(VALUES(latOut), latOut),
        lngOut = COALESCE(VALUES(lngOut), lngOut),
        status = VALUES(status),
        note = COALESCE(VALUES(note), note)
    `;

    if (a.clockOut) {
        db.execute('UPDATE attendance SET clockOut=?, photoOut=?, latOut=?, lngOut=?, status=?, note=? WHERE userId=? AND date=?', 
        [n(a.clockOut), n(a.photoOut), n(a.latOut), n(a.lngOut), n(a.status), n(a.note), n(a.userId), n(dateStr)], (e) => {
            if (e) return res.status(500).json({ message: e.message });
            res.json({ success: true });
        });
    } else {
        db.execute(sql, [n(a.id), n(a.userId), n(a.userName), n(dateStr), n(a.clockIn), n(a.status), n(a.lateMinutes) || 0, n(a.photoIn), n(a.latIn), n(a.lngIn), n(a.note)], (e) => {
            if (e) return res.status(500).json({ message: e.message });
            res.json({ success: true });
        });
    }
});

app.get('/api/attendance/:userId', authenticateToken, (req, res) => {
    db.execute(`SELECT *, DATE_FORMAT(date, '%Y-%m-%d') as date FROM attendance WHERE userId = ? ORDER BY date DESC`, [req.params.userId], (err, results) => res.json(results));
});

app.get('/api/users', authenticateToken, (req, res) => {
    db.execute('SELECT id, name, email, role, accountStatus, university, major, division, phone, startDate, endDate, supervisorName, supervisorId FROM users', (err, results) => res.json(results));
});

app.post('/api/users/update', authenticateToken, async (req, res) => {
    const u = req.body;
    let sql = `UPDATE users SET name=?, email=?, university=?, major=?, division=?, phone=?, photoUrl=?, supervisorId=?, supervisorName=?, accountStatus=? WHERE id=?`;
    let params = [n(u.name), n(u.email), n(u.university), n(u.major), n(u.division), n(u.phone), n(u.photoUrl), n(u.supervisorId), n(u.supervisorName), n(u.accountStatus), n(u.id)];
    
    if (u.password && u.password.length > 5) {
        const hp = await bcrypt.hash(u.password, 10);
        sql = `UPDATE users SET name=?, email=?, password=?, university=?, major=?, division=?, phone=?, photoUrl=?, supervisorId=?, supervisorName=?, accountStatus=? WHERE id=?`;
        params = [n(u.name), n(u.email), hp, n(u.university), n(u.major), n(u.division), n(u.phone), n(u.photoUrl), n(u.supervisorId), n(u.supervisorName), n(u.accountStatus), n(u.id)];
    }
    db.execute(sql, params, (err) => res.json({ success: true }));
});

app.get('/api/permits', authenticateToken, (req, res) => {
    db.execute("SELECT *, DATE_FORMAT(date, '%Y-%m-%d') as date FROM permits ORDER BY date DESC", (err, results) => res.json(results));
});

app.post('/api/permits', authenticateToken, (req, res) => {
    const p = req.body;
    const sql = `INSERT INTO permits (id, userId, userName, type, date, reason, fileUrl, status, lat, lng) VALUES (?,?,?,?,?,?,?,?,?,?)`;
    db.execute(sql, [n(p.id), n(p.userId), n(p.userName), n(p.type), n(p.date), n(p.reason), n(p.fileUrl), 'Pending', n(p.lat), n(p.lng)], (err) => {
        if (err) return res.status(500).json({ message: "Anda sudah mengajukan izin pada tanggal ini." });
        res.json({ success: true });
    });
});

app.post('/api/permits/status', authenticateToken, (req, res) => {
    const { id, status } = req.body;
    db.execute('UPDATE permits SET status = ? WHERE id = ?', [status, id], (err) => res.json({ success: true }));
});

app.get('/api/edit-requests', authenticateToken, (req, res) => {
    db.execute("SELECT *, DATE_FORMAT(date, '%Y-%m-%d') as date FROM edit_requests ORDER BY createdAt DESC", (err, results) => res.json(results));
});

app.post('/api/edit-requests/status', authenticateToken, (req, res) => {
    const { id, status } = req.body;
    if (status === 'Approved') {
        db.execute('SELECT * FROM edit_requests WHERE id = ?', [id], (err, results) => {
            if (results.length > 0) {
                const r = results[0];
                db.execute('UPDATE attendance SET clockIn = ?, clockOut = ?, status = ? WHERE id = ?', [r.requestedIn, r.requestedOut, r.requestedStatus, r.attendanceId], () => {
                    db.execute('UPDATE edit_requests SET status = ? WHERE id = ?', [status, id], () => res.json({ success: true }));
                });
            } else res.json({ success: false });
        });
    } else {
        db.execute('UPDATE edit_requests SET status = ? WHERE id = ?', [status, id], (err) => res.json({ success: true }));
    }
});

app.delete('/api/users/:id', authenticateToken, (req, res) => {
    db.execute('DELETE FROM users WHERE id = ?', [req.params.id], (err) => res.json({ success: true }));
});

app.get('/api/supervisors', authenticateToken, (req, res) => {
    db.execute('SELECT * FROM supervisors', (err, results) => res.json(results));
});

app.post('/api/supervisors', authenticateToken, (req, res) => {
    const s = req.body;
    const sql = 'INSERT INTO supervisors (id, name, division, employeeId) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE name=?, division=?';
    db.execute(sql, [n(s.id), n(s.name), n(s.division), n(s.employeeId), n(s.name), n(s.division)], (err) => res.json({ success: true }));
});

app.delete('/api/supervisors/:id', authenticateToken, (req, res) => {
    db.execute('DELETE FROM supervisors WHERE id = ?', [req.params.id], (err) => res.json({ success: true }));
});

// --- PENYESUAIAN VERCEL (MENGGANTI app.listen LAMA) ---
if (process.env.NODE_ENV !== 'production') {
    const PORT = process.env.PORT || 3001;
    app.listen(PORT, () => console.log(`🚀 Secure Server Ready on port ${PORT}`));
}

// WAJIB UNTUK VERCEL:
module.exports = app;