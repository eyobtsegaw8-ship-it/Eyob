const express = require('express');
const mysql = require('mysql2');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const bodyParser = require('body-parser');
const multer = require('multer');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));

// Database connection
const db = mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'prison_management_system'
});

db.connect((err) => {
    if (err) {
        console.error('Database connection failed:', err);
        return;
    }
    console.log('Connected to MySQL database');
});

// JWT Secret
const JWT_SECRET = process.env.JWT_SECRET || 'prison-management-secret-key';

// Authentication middleware
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
        return res.status(401).json({ error: 'Access token required' });
    }
    
    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Invalid token' });
        }
        req.user = user;
        next();
    });
};

// Role-based authorization middleware
const authorizeRole = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({ error: 'Insufficient permissions' });
        }
        next();
    };
};

// ============ AUTHENTICATION ROUTES ============
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    
    const query = 'SELECT * FROM users WHERE username = ? AND status = "active"';
    db.execute(query, [username], async (err, results) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        
        if (results.length === 0) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        const user = results[0];
        const passwordMatch = await bcrypt.compare(password, user.password);
        
        if (!passwordMatch) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        // Update last login
        db.execute('UPDATE users SET last_login = NOW() WHERE user_id = ?', [user.user_id]);
        
        // Log activity
        db.execute(
            'INSERT INTO activity_logs (user_id, activity_type, description) VALUES (?, ?, ?)',
            [user.user_id, 'login', 'User logged into the system']
        );
        
        const token = jwt.sign(
            { 
                userId: user.user_id, 
                username: user.username, 
                role: user.role,
                firstName: user.first_name 
            },
            JWT_SECRET,
            { expiresIn: '8h' }
        );
        
        res.json({ 
            token, 
            user: {
                id: user.user_id,
                username: user.username,
                role: user.role,
                firstName: user.first_name,
                fatherName: user.father_name
            }
        });
    });
});

app.post('/api/logout', authenticateToken, (req, res) => {
    const userId = req.user.userId;
    
    db.execute(
        'INSERT INTO activity_logs (user_id, activity_type, description) VALUES (?, ?, ?)',
        [userId, 'logout', 'User logged out of the system']
    );
    
    res.json({ message: 'Logged out successfully' });
});

// ============ USER MANAGEMENT ROUTES ============
app.post('/api/users/create', authenticateToken, authorizeRole('admin'), async (req, res) => {
    const { username, password, email, role, firstName, fatherName } = req.body;
    
    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        
        const query = `
            INSERT INTO users (username, password, email, role, first_name, father_name) 
            VALUES (?, ?, ?, ?, ?, ?)
        `;
        
        db.execute(query, [username, hashedPassword, email, role, firstName, fatherName], (err, results) => {
            if (err) {
                return res.status(500).json({ error: 'Database error' });
            }
            
            // Log activity
            db.execute(
                'INSERT INTO activity_logs (user_id, activity_type, description) VALUES (?, ?, ?)',
                [req.user.userId, 'create_account', `Created account for ${username}`]
            );
            
            res.json({ 
                message: 'Account created successfully',
                userId: results.insertId 
            });
        });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

app.put('/api/users/change-account', authenticateToken, (req, res) => {
    const { currentUsername, currentPassword, newUsername, newPassword } = req.body;
    const userId = req.user.userId;
    
    // Verify current credentials
    const verifyQuery = 'SELECT password FROM users WHERE user_id = ?';
    db.execute(verifyQuery, [userId], async (err, results) => {
        if (err || results.length === 0) {
            return res.status(400).json({ error: 'User not found' });
        }
        
        const passwordMatch = await bcrypt.compare(currentPassword, results[0].password);
        if (!passwordMatch || req.user.username !== currentUsername) {
            return res.status(401).json({ error: 'Current credentials are incorrect' });
        }
        
        // Update account
        const hashedNewPassword = await bcrypt.hash(newPassword, 10);
        const updateQuery = `
            UPDATE users 
            SET username = ?, password = ? 
            WHERE user_id = ?
        `;
        
        db.execute(updateQuery, [newUsername, hashedNewPassword, userId], (err) => {
            if (err) {
                return res.status(500).json({ error: 'Database error' });
            }
            
            // Log activity
            db.execute(
                'INSERT INTO activity_logs (user_id, activity_type, description) VALUES (?, ?, ?)',
                [userId, 'change_account', 'Changed account credentials']
            );
            
            res.json({ message: 'Account updated successfully' });
        });
    });
});

// ============ PRISONER MANAGEMENT ROUTES ============
app.post('/api/prisoners/register', authenticateToken, authorizeRole('registrar_officer', 'admin'), (req, res) => {
    const prisonerData = req.body;
    
    const query = `
        INSERT INTO prisoners (
            prisoner_id, first_name, father_name, age, sex, face_color, crime_case, 
            judged_court, year_of_punishment, punishment_duration_years, height, 
            weight, nationality, registration_date, release_date, cell_number, user_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    
    const values = [
        prisonerData.prisonerId,
        prisonerData.firstName,
        prisonerData.fatherName,
        prisonerData.age,
        prisonerData.sex,
        prisonerData.faceColor,
        prisonerData.crimeCase,
        prisonerData.judgedCourt,
        prisonerData.yearOfPunishment,
        prisonerData.punishmentDurationYears,
        prisonerData.height,
        prisonerData.weight,
        prisonerData.nationality,
        new Date(),
        prisonerData.releaseDate,
        prisonerData.cellNumber,
        req.user.userId
    ];
    
    db.execute(query, values, (err, results) => {
        if (err) {
            return res.status(500).json({ error: 'Database error', details: err.message });
        }
        
        // Log activity
        db.execute(
            'INSERT INTO activity_logs (user_id, activity_type, description) VALUES (?, ?, ?)',
            [req.user.userId, 'register_prisoner', `Registered prisoner ${prisonerData.prisonerId}`]
        );
        
        res.json({ 
            message: 'Prisoner registered successfully',
            prisonerId: prisonerData.prisonerId 
        });
    });
});

app.get('/api/prisoners', authenticateToken, (req, res) => {
    const { search, status } = req.query;
    let query = 'SELECT * FROM prisoners WHERE 1=1';
    const params = [];
    
    if (search) {
        query += ' AND (first_name LIKE ? OR father_name LIKE ? OR prisoner_id LIKE ?)';
        const searchTerm = `%${search}%`;
        params.push(searchTerm, searchTerm, searchTerm);
    }
    
    if (status) {
        query += ' AND status = ?';
        params.push(status);
    }
    
    query += ' ORDER BY registration_date DESC';
    
    db.execute(query, params, (err, results) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        res.json(results);
    });
});

app.get('/api/prisoners/:id', authenticateToken, (req, res) => {
    const prisonerId = req.params.id;
    
    db.execute('SELECT * FROM prisoners WHERE prisoner_id = ?', [prisonerId], (err, results) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        
        if (results.length === 0) {
            return res.status(404).json({ error: 'Prisoner not found' });
        }
        
        res.json(results[0]);
    });
});

app.put('/api/prisoners/:id', authenticateToken, authorizeRole('admin', 'registrar_officer'), (req, res) => {
    const prisonerId = req.params.id;
    const updateData = req.body;
    
    // Build dynamic update query
    const fields = [];
    const values = [];
    
    Object.keys(updateData).forEach(key => {
        if (key !== 'prisonerId') {
            fields.push(`${key} = ?`);
            values.push(updateData[key]);
        }
    });
    
    if (fields.length === 0) {
        return res.status(400).json({ error: 'No fields to update' });
    }
    
    values.push(prisonerId);
    const query = `UPDATE prisoners SET ${fields.join(', ')} WHERE prisoner_id = ?`;
    
    db.execute(query, values, (err) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        
        // Log activity
        db.execute(
            'INSERT INTO activity_logs (user_id, activity_type, description) VALUES (?, ?, ?)',
            [req.user.userId, 'update_prisoner', `Updated prisoner ${prisonerId}`]
        );
        
        res.json({ message: 'Prisoner information updated successfully' });
    });
});

app.put('/api/prisoners/:id/inactive', authenticateToken, authorizeRole('admin'), (req, res) => {
    const prisonerId = req.params.id;
    
    db.execute(
        'UPDATE prisoners SET status = "inactive" WHERE prisoner_id = ?',
        [prisonerId],
        (err) => {
            if (err) {
                return res.status(500).json({ error: 'Database error' });
            }
            
            // Log activity
            db.execute(
                'INSERT INTO activity_logs (user_id, activity_type, description) VALUES (?, ?, ?)',
                [req.user.userId, 'inactive_prisoner', `Made prisoner ${prisonerId} inactive`]
            );
            
            res.json({ message: 'Prisoner status set to inactive' });
        }
    );
});

// ============ COURT APPOINTMENTS ROUTES ============
app.post('/api/court-appointments', authenticateToken, authorizeRole('registrar_officer', 'admin'), (req, res) => {
    const appointmentData = req.body;
    
    const query = `
        INSERT INTO court_appointments 
        (prisoner_id, appointment_date, appointment_time, court_name, case_type, remarks, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `;
    
    const values = [
        appointmentData.prisonerId,
        appointmentData.appointmentDate,
        appointmentData.appointmentTime,
        appointmentData.courtName,
        appointmentData.caseType,
        appointmentData.remarks,
        req.user.userId
    ];
    
    db.execute(query, values, (err, results) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        
        // Log activity
        db.execute(
            'INSERT INTO activity_logs (user_id, activity_type, description) VALUES (?, ?, ?)',
            [req.user.userId, 'record_appointment', `Recorded court appointment for prisoner ${appointmentData.prisonerId}`]
        );
        
        res.json({ 
            message: 'Court appointment recorded successfully',
            appointmentId: results.insertId 
        });
    });
});

app.get('/api/court-appointments', authenticateToken, (req, res) => {
    const { prisonerId, date } = req.query;
    let query = `
        SELECT ca.*, p.first_name, p.father_name 
        FROM court_appointments ca
        JOIN prisoners p ON ca.prisoner_id = p.prisoner_id
        WHERE 1=1
    `;
    const params = [];
    
    if (prisonerId) {
        query += ' AND ca.prisoner_id = ?';
        params.push(prisonerId);
    }
    
    if (date) {
        query += ' AND ca.appointment_date = ?';
        params.push(date);
    }
    
    query += ' ORDER BY ca.appointment_date, ca.appointment_time';
    
    db.execute(query, params, (err, results) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        res.json(results);
    });
});

// ============ TRANSFER REQUESTS ROUTES ============
app.post('/api/transfer-requests', authenticateToken, (req, res) => {
    const { prisonerId, transferCase, reason, destinationPrison } = req.body;
    
    // Check if prisoner is a user and making request
    let createdBy = req.user.userId;
    if (req.user.role === 'prisoner') {
        // Find prisoner's user ID
        db.execute(
            'SELECT user_id FROM prisoners WHERE prisoner_id = ?',
            [prisonerId],
            (err, results) => {
                if (err || results.length === 0) {
                    return res.status(400).json({ error: 'Prisoner not found' });
                }
                createdBy = results[0].user_id;
                createTransferRequest();
            }
        );
    } else {
        createTransferRequest();
    }
    
    function createTransferRequest() {
        const query = `
            INSERT INTO transfer_requests 
            (prisoner_id, transfer_case, reason, destination_prison, request_date)
            VALUES (?, ?, ?, ?, ?)
        `;
        
        db.execute(query, [prisonerId, transferCase, reason, destinationPrison, new Date()], (err, results) => {
            if (err) {
                return res.status(500).json({ error: 'Database error' });
            }
            
            // Log activity
            db.execute(
                'INSERT INTO activity_logs (user_id, activity_type, description) VALUES (?, ?, ?)',
                [createdBy, 'transfer_request', `Requested transfer for prisoner ${prisonerId}`]
            );
            
            res.json({ 
                message: 'Transfer request submitted successfully',
                requestId: results.insertId 
            });
        });
    }
});

app.put('/api/transfer-requests/:id/approve', authenticateToken, authorizeRole('police_officer', 'admin'), (req, res) => {
    const requestId = req.params.id;
    const { action } = req.body; // 'approve' or 'reject'
    
    const status = action === 'approve' ? 'approved' : 'rejected';
    
    db.execute(
        'UPDATE transfer_requests SET status = ?, approved_by = ?, approval_date = ? WHERE request_id = ?',
        [status, req.user.userId, new Date(), requestId],
        (err) => {
            if (err) {
                return res.status(500).json({ error: 'Database error' });
            }
            
            // If approved, update prisoner status
            if (action === 'approve') {
                db.execute(
                    'UPDATE prisoners SET status = "transferred" WHERE prisoner_id = (SELECT prisoner_id FROM transfer_requests WHERE request_id = ?)',
                    [requestId]
                );
            }
            
            // Log activity
            db.execute(
                'INSERT INTO activity_logs (user_id, activity_type, description) VALUES (?, ?, ?)',
                [req.user.userId, 'approve_transfer', `${status} transfer request ${requestId}`]
            );
            
            res.json({ message: `Transfer request ${status} successfully` });
        }
    );
});

app.get('/api/transfer-requests', authenticateToken, (req, res) => {
    const { status } = req.query;
    let query = `
        SELECT tr.*, p.first_name, p.father_name 
        FROM transfer_requests tr
        JOIN prisoners p ON tr.prisoner_id = p.prisoner_id
    `;
    const params = [];
    
    if (status) {
        query += ' WHERE tr.status = ?';
        params.push(status);
    }
    
    query += ' ORDER BY tr.request_date DESC';
    
    db.execute(query, params, (err, results) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        res.json(results);
    });
});

// ============ VISITING SCHEDULE ROUTES ============
app.post('/api/visiting-schedules', authenticateToken, (req, res) => {
    const visitData = req.body;
    
    const query = `
        INSERT INTO visiting_schedules 
        (prisoner_id, visitor_name, visitor_relation, visit_date, visit_time, purpose, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `;
    
    const values = [
        visitData.prisonerId,
        visitData.visitorName,
        visitData.visitorRelation,
        visitData.visitDate,
        visitData.visitTime,
        visitData.purpose,
        req.user.userId
    ];
    
    db.execute(query, values, (err, results) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        
        // Log activity
        db.execute(
            'INSERT INTO activity_logs (user_id, activity_type, description) VALUES (?, ?, ?)',
            [req.user.userId, 'reserve_visit', `Reserved visit for prisoner ${visitData.prisonerId}`]
        );
        
        res.json({ 
            message: 'Visit scheduled successfully',
            visitId: results.insertId 
        });
    });
});

app.get('/api/visiting-schedules', authenticateToken, (req, res) => {
    const { prisonerId, date } = req.query;
    let query = `
        SELECT vs.*, p.first_name, p.father_name 
        FROM visiting_schedules vs
        JOIN prisoners p ON vs.prisoner_id = p.prisoner_id
        WHERE 1=1
    `;
    const params = [];
    
    if (prisonerId) {
        query += ' AND vs.prisoner_id = ?';
        params.push(prisonerId);
    }
    
    if (date) {
        query += ' AND vs.visit_date = ?';
        params.push(date);
    }
    
    query += ' ORDER BY vs.visit_date, vs.visit_time';
    
    db.execute(query, params, (err, results) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        res.json(results);
    });
});

// ============ REPORTS ROUTES ============
app.post('/api/reports/generate', authenticateToken, authorizeRole('police_officer', 'admin'), (req, res) => {
    const { reportType, title, content } = req.body;
    
    const query = `
        INSERT INTO reports (report_type, title, content, generated_by)
        VALUES (?, ?, ?, ?)
    `;
    
    db.execute(query, [reportType, title, content, req.user.userId], (err, results) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        
        // Log activity
        db.execute(
            'INSERT INTO activity_logs (user_id, activity_type, description) VALUES (?, ?, ?)',
            [req.user.userId, 'generate_report', `Generated ${reportType} report: ${title}`]
        );
        
        res.json({ 
            message: 'Report generated successfully',
            reportId: results.insertId 
        });
    });
});

app.get('/api/reports', authenticateToken, (req, res) => {
    const { reportType } = req.query;
    let query = 'SELECT * FROM reports';
    const params = [];
    
    if (reportType) {
        query += ' WHERE report_type = ?';
        params.push(reportType);
    }
    
    query += ' ORDER BY generation_date DESC';
    
    db.execute(query, params, (err, results) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        res.json(results);
    });
});

// ============ WORK ASSIGNMENT ROUTES ============
app.post('/api/prisoner-work', authenticateToken, authorizeRole('police_officer', 'admin'), (req, res) => {
    const workData = req.body;
    
    const query = `
        INSERT INTO prisoner_work 
        (prisoner_id, work_type, work_description, assigned_date, assigned_by)
        VALUES (?, ?, ?, ?, ?)
    `;
    
    db.execute(query, [
        workData.prisonerId,
        workData.workType,
        workData.workDescription,
        new Date(),
        req.user.userId
    ], (err, results) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        
        // Log activity
        db.execute(
            'INSERT INTO activity_logs (user_id, activity_type, description) VALUES (?, ?, ?)',
            [req.user.userId, 'assign_work', `Assigned work to prisoner ${workData.prisonerId}`]
        );
        
        res.json({ 
            message: 'Work assigned successfully',
            workId: results.insertId 
        });
    });
});

app.get('/api/prisoner-work', authenticateToken, (req, res) => {
    const { prisonerId } = req.query;
    let query = `
        SELECT pw.*, p.first_name, p.father_name 
        FROM prisoner_work pw
        JOIN prisoners p ON pw.prisoner_id = p.prisoner_id
    `;
    const params = [];
    
    if (prisonerId) {
        query += ' WHERE pw.prisoner_id = ?';
        params.push(prisonerId);
    }
    
    query += ' ORDER BY pw.assigned_date DESC';
    
    db.execute(query, params, (err, results) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        res.json(results);
    });
});

// ============ STATISTICS ROUTES ============
app.get('/api/statistics', authenticateToken, (req, res) => {
    const queries = {
        totalPrisoners: 'SELECT COUNT(*) as count FROM prisoners WHERE status = "active"',
        totalReleased: 'SELECT COUNT(*) as count FROM prisoners WHERE status = "released"',
        totalTransferred: 'SELECT COUNT(*) as count FROM prisoners WHERE status = "transferred"',
        totalUsers: 'SELECT COUNT(*) as count FROM users',
        upcomingAppointments: 'SELECT COUNT(*) as count FROM court_appointments WHERE appointment_date >= CURDATE()',
        pendingTransfers: 'SELECT COUNT(*) as count FROM transfer_requests WHERE status = "pending"',
        scheduledVisits: 'SELECT COUNT(*) as count FROM visiting_schedules WHERE visit_date >= CURDATE() AND status = "scheduled"'
    };
    
    const results = {};
    let completedQueries = 0;
    const totalQueries = Object.keys(queries).length;
    
    Object.keys(queries).forEach((key, index) => {
        db.execute(queries[key], (err, data) => {
            if (!err && data.length > 0) {
                results[key] = data[0].count;
            }
            completedQueries++;
            
            if (completedQueries === totalQueries) {
                res.json(results);
            }
        });
    });
});

// ============ BACKUP ROUTES ============
app.post('/api/backup/create', authenticateToken, authorizeRole('admin'), (req, res) => {
    const { backupName, backupType } = req.body;
    
    // In a real system, you would implement actual database backup here
    // This is a simplified version
    const backupPath = `/backups/${backupName}_${Date.now()}.sql`;
    
    const query = `
        INSERT INTO backup_records (backup_name, backup_type, backup_path, created_by)
        VALUES (?, ?, ?, ?)
    `;
    
    db.execute(query, [backupName, backupType, backupPath, req.user.userId], (err, results) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        
        // Log activity
        db.execute(
            'INSERT INTO activity_logs (user_id, activity_type, description) VALUES (?, ?, ?)',
            [req.user.userId, 'create_backup', `Created backup: ${backupName}`]
        );
        
        res.json({ 
            message: 'Backup created successfully',
            backupId: results.insertId,
            backupPath: backupPath
        });
    });
});

// ============ ACTIVITY LOGS ROUTES ============
app.get('/api/activity-logs', authenticateToken, (req, res) => {
    const { userId, startDate, endDate } = req.query;
    let query = `
        SELECT al.*, u.username, u.first_name 
        FROM activity_logs al
        JOIN users u ON al.user_id = u.user_id
        WHERE 1=1
    `;
    const params = [];
    
    if (userId) {
        query += ' AND al.user_id = ?';
        params.push(userId);
    }
    
    if (startDate) {
        query += ' AND DATE(al.timestamp) >= ?';
        params.push(startDate);
    }
    
    if (endDate) {
        query += ' AND DATE(al.timestamp) <= ?';
        params.push(endDate);
    }
    
    query += ' ORDER BY al.timestamp DESC LIMIT 100';
    
    db.execute(query, params, (err, results) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        res.json(results);
    });
});

// ============ DASHBOARD DATA ROUTES ============
app.get('/api/dashboard', authenticateToken, (req, res) => {
    const userId = req.user.userId;
    const role = req.user.role;
    
    const dashboardData = {
        userInfo: {
            username: req.user.username,
            role: req.user.role,
            firstName: req.user.firstName
        },
        quickStats: {},
        recentActivities: []
    };
    
    // Get quick stats based on role
    let statsQuery = '';
    switch (role) {
        case 'admin':
            statsQuery = `
                SELECT 
                    (SELECT COUNT(*) FROM prisoners WHERE status = 'active') as activePrisoners,
                    (SELECT COUNT(*) FROM court_appointments WHERE DATE(appointment_date) = CURDATE()) as todaysAppointments,
                    (SELECT COUNT(*) FROM transfer_requests WHERE status = 'pending') as pendingTransfers,
                    (SELECT COUNT(*) FROM users WHERE status = 'active') as activeUsers
            `;
            break;
        case 'police_officer':
            statsQuery = `
                SELECT 
                    (SELECT COUNT(*) FROM prisoners WHERE status = 'active') as activePrisoners,
                    (SELECT COUNT(*) FROM transfer_requests WHERE status = 'pending') as pendingTransfers,
                    (SELECT COUNT(*) FROM prisoner_work WHERE status = 'ongoing') as ongoingWork,
                    (SELECT COUNT(*) FROM visiting_schedules WHERE DATE(visit_date) = CURDATE()) as todaysVisits
            `;
            break;
        case 'registrar_officer':
            statsQuery = `
                SELECT 
                    (SELECT COUNT(*) FROM prisoners WHERE status = 'active') as activePrisoners,
                    (SELECT COUNT(*) FROM court_appointments WHERE DATE(appointment_date) = CURDATE()) as todaysAppointments,
                    (SELECT COUNT(*) FROM prisoners WHERE DATE(registration_date) = CURDATE()) as todaysRegistrations
            `;
            break;
        default:
            statsQuery = `
                SELECT 0 as activePrisoners, 0 as todaysAppointments
            `;
    }
    
    // Execute stats query
    db.execute(statsQuery, (err, statsResults) => {
        if (!err && statsResults.length > 0) {
            dashboardData.quickStats = statsResults[0];
        }
        
        // Get recent activities
        const activitiesQuery = `
            SELECT al.*, u.username 
            FROM activity_logs al
            JOIN users u ON al.user_id = u.user_id
            ORDER BY al.timestamp DESC 
            LIMIT 10
        `;
        
        db.execute(activitiesQuery, (err, activityResults) => {
            if (!err) {
                dashboardData.recentActivities = activityResults;
            }
            
            // Get notifications
            const notificationsQuery = `
                SELECT 
                    'appointment' as type,
                    CONCAT('Court appointment today for prisoner ', p.first_name) as message,
                    ca.appointment_date as date
                FROM court_appointments ca
                JOIN prisoners p ON ca.prisoner_id = p.prisoner_id
                WHERE DATE(ca.appointment_date) = CURDATE()
                UNION
                SELECT 
                    'transfer' as type,
                    CONCAT('Pending transfer request for prisoner ', p.first_name) as message,
                    tr.request_date as date
                FROM transfer_requests tr
                JOIN prisoners p ON tr.prisoner_id = p.prisoner_id
                WHERE tr.status = 'pending'
                ORDER BY date DESC
                LIMIT 5
            `;
            
            db.execute(notificationsQuery, (err, notificationResults) => {
                if (!err) {
                    dashboardData.notifications = notificationResults;
                }
                res.json(dashboardData);
            });
        });
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});