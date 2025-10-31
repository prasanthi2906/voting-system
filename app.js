const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const methodOverride = require('method-override');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride('_method'));
app.use(express.static(path.join(__dirname, 'public')));

// Session configuration
app.use(session({
    secret: 'voting-platform-secret-key-2024',
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 }
}));

// Set EJS as template engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Database initialization
const db = new sqlite3.Database('./voting.db', (err) => {
    if (err) {
        console.error('Error opening database:', err);
    } else {
        console.log('Connected to SQLite database');
        initializeDatabase();
    }
});

function initializeDatabase() {
    // Create tables one by one with proper error handling
    const tables = [
        `CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'voter',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        
        `CREATE TABLE IF NOT EXISTS elections (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            description TEXT,
            start_date DATETIME,
            end_date DATETIME,
            status TEXT DEFAULT 'draft',
            created_by INTEGER,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        
        `CREATE TABLE IF NOT EXISTS candidates (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            election_id INTEGER,
            name TEXT NOT NULL,
            description TEXT,
            votes INTEGER DEFAULT 0
        )`,
        
        `CREATE TABLE IF NOT EXISTS votes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            election_id INTEGER,
            candidate_id INTEGER,
            voter_id INTEGER,
            voted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(election_id, voter_id)
        )`,
        
        `CREATE TABLE IF NOT EXISTS voter_eligibility (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            election_id INTEGER,
            voter_id TEXT NOT NULL,
            voter_name TEXT NOT NULL,
            has_voted BOOLEAN DEFAULT FALSE
        )`
    ];

    let currentTable = 0;
    
    function createNextTable() {
        if (currentTable >= tables.length) {
            createDefaultUsers();
            return;
        }
        
        db.run(tables[currentTable], function(err) {
            if (err) {
                console.error(`Error creating table ${currentTable + 1}:`, err);
            } else {
                console.log(`Table ${currentTable + 1} created successfully`);
            }
            currentTable++;
            createNextTable();
        });
    }
    
    createNextTable();
}

function createDefaultUsers() {
    console.log('Creating default users...');
    
    const adminPassword = bcrypt.hashSync('admin123', 10);
    const voterPassword = bcrypt.hashSync('voter123', 10);
    
    // Create admin user
    db.run(`INSERT OR IGNORE INTO users (username, password, role) VALUES (?, ?, ?)`, 
        ['admin', adminPassword, 'admin'], function(err) {
            if (err) {
                console.error('Error creating admin user:', err);
            } else {
                console.log('Admin user created successfully');
            }
            
            // Create voter user
            db.run(`INSERT OR IGNORE INTO users (username, password, role) VALUES (?, ?, ?)`, 
                ['voter', voterPassword, 'voter'], function(err) {
                    if (err) {
                        console.error('Error creating voter user:', err);
                    } else {
                        console.log('Voter user created successfully');
                    }
                    
                    setTimeout(createSampleElection, 500);
                });
        });
}

function createSampleElection() {
    console.log('Creating sample election...');
    
    db.get(`SELECT id FROM elections WHERE title = 'Student Council Election 2024'`, (err, row) => {
        if (err) {
            console.error('Error checking for existing election:', err);
            return;
        }
        
        if (!row) {
            // FIXED: Correct number of parameters - 6 placeholders for 6 values
            db.run(`INSERT INTO elections (title, description, start_date, end_date, status, created_by) 
                    VALUES (?, ?, ?, ?, ?, ?)`,
                [
                    'Student Council Election 2024', 
                    'Annual election for student council positions including President, Vice President, and Secretary',
                    new Date().toISOString(),
                    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
                    'active', // This is now a parameter instead of hardcoded
                    1
                ], 
                function(err) {
                    if (err) {
                        console.error('Error creating sample election:', err);
                        console.error('Error details:', err.message);
                        return;
                    }

                    const electionId = this.lastID;
                    console.log('Sample election created with ID:', electionId);
                    
                    // Add candidates
                    const candidates = [
                        ['Sarah Johnson', '3rd Year Computer Science - Focus on campus events and student welfare'],
                        ['Michael Chen', '2nd Year Business - Prioritizing transparency and communication'],
                        ['Emily Davis', '4th Year Engineering - Experience in student governance']
                    ];
                    
                    let candidatesAdded = 0;
                    candidates.forEach((candidate) => {
                        db.run(`INSERT INTO candidates (election_id, name, description) VALUES (?, ?, ?)`,
                            [electionId, candidate[0], candidate[1]], (err) => {
                                if (err) {
                                    console.error('Error adding candidate:', err);
                                } else {
                                    candidatesAdded++;
                                    console.log(`Candidate added: ${candidate[0]}`);
                                }
                                
                                if (candidatesAdded === candidates.length) {
                                    console.log('All candidates added successfully');
                                    addVotersToElection(electionId);
                                }
                            });
                    });
                }
            );
        } else {
            console.log('Sample election already exists with ID:', row.id);
            addVotersToElection(row.id);
        }
    });
}

function addVotersToElection(electionId) {
    console.log('Adding voters to election:', electionId);
    
    const voters = [
        ['voter', 'Test Voter'],
        ['STU001', 'Alice Brown'],
        ['STU002', 'Bob Wilson'],
        ['STU003', 'Carol Davis']
    ];
    
    let votersAdded = 0;
    voters.forEach((voter) => {
        db.run(`INSERT OR IGNORE INTO voter_eligibility (election_id, voter_id, voter_name) VALUES (?, ?, ?)`,
            [electionId, voter[0], voter[1]], (err) => {
                if (err) {
                    console.error('Error adding voter:', err);
                } else {
                    votersAdded++;
                    console.log(`Voter added: ${voter[0]} - ${voter[1]}`);
                }
                
                if (votersAdded === voters.length) {
                    console.log('All voters added successfully');
                    console.log('🎉 Database initialization completed!');
                    console.log('✅ You can now login and test the voting system');
                }
            });
    });
}

// Middleware to check authentication
function requireAuth(req, res, next) {
    if (req.session.user) {
        next();
    } else {
        res.redirect('/login');
    }
}

function requireAdmin(req, res, next) {
    if (req.session.user && req.session.user.role === 'admin') {
        next();
    } else {
        res.status(403).render('error', { 
            message: 'Access denied. Admin privileges required.',
            user: req.session.user 
        });
    }
}

// Routes (keeping them the same as your working version)
app.get('/', (req, res) => {
    if (req.session.user) {
        if (req.session.user.role === 'admin') {
            res.redirect('/admin');
        } else {
            res.redirect('/voter');
        }
    } else {
        res.redirect('/login');
    }
});

app.get('/login', (req, res) => {
    res.render('login', { error: null, user: null });
});

app.post('/login', (req, res) => {
    const { username, password } = req.body;
    
    db.get('SELECT * FROM users WHERE username = ?', [username], (err, user) => {
        if (err) {
            console.error('Login error:', err);
            return res.render('login', { error: 'Database error', user: null });
        }
        
        if (user && bcrypt.compareSync(password, user.password)) {
            req.session.user = {
                id: user.id,
                username: user.username,
                role: user.role
            };
            
            if (user.role === 'admin') {
                res.redirect('/admin');
            } else {
                res.redirect('/voter');
            }
        } else {
            res.render('login', { error: 'Invalid credentials', user: null });
        }
    });
});

app.post('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/login');
});

// Admin routes
app.get('/admin', requireAuth, requireAdmin, (req, res) => {
    db.all(`SELECT 
        COUNT(*) as total_elections,
        SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active_elections,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_elections
        FROM elections WHERE created_by = ?`, 
        [req.session.user.id], (err, stats) => {
        
        if (err) {
            console.error(err);
            stats = [{ total_elections: 0, active_elections: 0, completed_elections: 0 }];
        }

        db.all(`SELECT * FROM elections WHERE created_by = ? ORDER BY created_at DESC LIMIT 5`, 
            [req.session.user.id], (err, elections) => {
            
            if (err) {
                console.error(err);
                elections = [];
            }

            res.render('admin/dashboard', {
                user: req.session.user,
                stats: stats[0],
                elections: elections
            });
        });
    });
});

app.get('/admin/elections', requireAuth, requireAdmin, (req, res) => {
    db.all(`SELECT * FROM elections WHERE created_by = ? ORDER BY created_at DESC`, 
        [req.session.user.id], (err, elections) => {
        
        if (err) {
            console.error(err);
            elections = [];
        }

        res.render('admin/elections', {
            user: req.session.user,
            elections: elections
        });
    });
});

app.get('/admin/elections/new', requireAuth, requireAdmin, (req, res) => {
    res.render('admin/election-form', {
        user: req.session.user,
        election: null,
        action: '/admin/elections'
    });
});

app.post('/admin/elections', requireAuth, requireAdmin, (req, res) => {
    const { title, description, start_date, end_date, candidate_names, candidate_descriptions } = req.body;
    
    db.run(`INSERT INTO elections (title, description, start_date, end_date, status, created_by) 
            VALUES (?, ?, ?, ?, 'active', ?)`,
        [title, description, start_date, end_date, req.session.user.id], 
        function(err) {
            if (err) {
                console.error(err);
                return res.render('admin/election-form', {
                    user: req.session.user,
                    election: null,
                    action: '/admin/elections',
                    error: 'Failed to create election'
                });
            }

            const electionId = this.lastID;
            
            if (candidate_names && Array.isArray(candidate_names)) {
                const stmt = db.prepare(`INSERT INTO candidates (election_id, name, description) VALUES (?, ?, ?)`);
                candidate_names.forEach((name, index) => {
                    if (name && name.trim()) {
                        const description = candidate_descriptions && candidate_descriptions[index] ? candidate_descriptions[index] : '';
                        stmt.run([electionId, name.trim(), description]);
                    }
                });
                stmt.finalize();
            }

            res.redirect('/admin/elections');
        });
});

// Voter routes
app.get('/voter', requireAuth, (req, res) => {
    const currentTime = new Date().toISOString();
    const voterUsername = req.session.user.username;
    
    db.all(`SELECT e.*, 
                   EXISTS(SELECT 1 FROM votes v WHERE v.election_id = e.id AND v.voter_id = ?) as has_voted,
                   EXISTS(SELECT 1 FROM voter_eligibility ve WHERE ve.election_id = e.id AND ve.voter_id = ?) as is_eligible
            FROM elections e
            WHERE e.status = 'active' 
            AND e.start_date <= ? 
            AND e.end_date >= ?`,
        [req.session.user.id, voterUsername, currentTime, currentTime], (err, activeElections) => {
        
        if (err) {
            console.error('Error in voter dashboard:', err);
            activeElections = [];
        }

        const eligibleActiveElections = activeElections.filter(e => e.is_eligible === 1);
        
        db.all(`SELECT e.*,
                       EXISTS(SELECT 1 FROM votes v WHERE v.election_id = e.id AND v.voter_id = ?) as has_voted,
                       EXISTS(SELECT 1 FROM voter_eligibility ve WHERE ve.election_id = e.id AND ve.voter_id = ?) as is_eligible
                FROM elections e
                WHERE e.status IN ('active', 'completed')`,
            [req.session.user.id, voterUsername], (err, allElections) => {
            
            if (err) {
                console.error('Error in voter dashboard (all elections):', err);
                allElections = [];
            }

            const eligibleAllElections = allElections.filter(e => e.is_eligible === 1);

            res.render('voter/dashboard', {
                user: req.session.user,
                activeElections: eligibleActiveElections,
                allElections: eligibleAllElections
            });
        });
    });
});

app.get('/vote/:electionId', requireAuth, (req, res) => {
    const electionId = req.params.electionId;
    const currentTime = new Date().toISOString();
    const voterUsername = req.session.user.username;
    
    db.get(`SELECT ve.*, e.title as election_title 
            FROM voter_eligibility ve 
            JOIN elections e ON ve.election_id = e.id 
            WHERE ve.election_id = ? AND ve.voter_id = ?`,
        [electionId, voterUsername], (err, eligibility) => {
        
        if (err || !eligibility) {
            return res.render('error', { 
                message: 'You are not eligible to vote in this election.',
                user: req.session.user 
            });
        }

        if (eligibility.has_voted) {
            return res.render('error', { 
                message: 'You have already voted in this election.',
                user: req.session.user 
            });
        }

        db.get(`SELECT e.* 
                FROM elections e 
                WHERE e.id = ? AND e.status = 'active' AND e.start_date <= ? AND e.end_date >= ?`,
            [electionId, currentTime, currentTime], (err, election) => {
            
            if (err || !election) {
                return res.render('error', { 
                    message: 'Election not found or not active.',
                    user: req.session.user 
                });
            }

            db.all(`SELECT * FROM candidates WHERE election_id = ?`, [electionId], (err, candidates) => {
                if (err) {
                    console.error(err);
                    candidates = [];
                }

                res.render('voter/vote', {
                    user: req.session.user,
                    election: election,
                    candidates: candidates,
                    voterInfo: eligibility
                });
            });
        });
    });
});

app.post('/vote/:electionId', requireAuth, (req, res) => {
    const electionId = req.params.electionId;
    const candidateId = req.body.candidateId;
    const userId = req.session.user.id;
    const username = req.session.user.username;
    
    if (!candidateId) {
        return res.render('error', { 
            message: 'Please select a candidate.',
            user: req.session.user 
        });
    }

    db.get(`SELECT * FROM voter_eligibility 
            WHERE election_id = ? AND voter_id = ? AND has_voted = FALSE`,
        [electionId, username], (err, eligibility) => {
        
        if (err || !eligibility) {
            return res.render('error', { 
                message: 'You are not eligible to vote or have already voted.',
                user: req.session.user 
            });
        }

        db.run(`INSERT INTO votes (election_id, candidate_id, voter_id) VALUES (?, ?, ?)`,
            [electionId, candidateId, userId], function(err) {
            
            if (err) {
                console.error(err);
                return res.render('error', { 
                    message: 'Failed to record vote.',
                    user: req.session.user 
                });
            }

            db.run(`UPDATE candidates SET votes = votes + 1 WHERE id = ?`, [candidateId]);
            db.run(`UPDATE voter_eligibility SET has_voted = TRUE WHERE election_id = ? AND voter_id = ?`,
                [electionId, username]);

            res.redirect('/voter/success?election=' + electionId);
        });
    });
});

app.get('/voter/success', requireAuth, (req, res) => {
    const electionId = req.query.election;
    
    db.get(`SELECT title FROM elections WHERE id = ?`, [electionId], (err, election) => {
        res.render('voter/success', {
            user: req.session.user,
            election: election
        });
    });
});

app.get('/error', (req, res) => {
    res.render('error', { 
        message: req.query.message || 'An error occurred',
        user: req.session.user 
    });
});

app.get('/debug', requireAuth, (req, res) => {
    if (req.session.user.role !== 'admin') {
        return res.status(403).send('Admin access required');
    }
    
    db.all(`SELECT name FROM sqlite_master WHERE type='table'`, (err, tables) => {
        db.all(`SELECT * FROM elections`, (err, elections) => {
            db.all(`SELECT * FROM voter_eligibility`, (err, voters) => {
                db.all(`SELECT * FROM users`, (err, users) => {
                    res.json({
                        tables: tables,
                        elections: elections,
                        voters: voters,
                        users: users,
                        currentUser: req.session.user
                    });
                });
            });
        });
    });
});

// Add these routes AFTER your existing routes but BEFORE the app.listen() line

// Voter Management Route - FIXED
app.get('/admin/voters', requireAuth, requireAdmin, (req, res) => {
    // Get all elections with voter counts
    db.all(`SELECT e.*, 
                   COUNT(ve.id) as voter_count,
                   SUM(CASE WHEN ve.has_voted THEN 1 ELSE 0 END) as votes_cast
            FROM elections e
            LEFT JOIN voter_eligibility ve ON e.id = ve.election_id
            WHERE e.created_by = ?
            GROUP BY e.id
            ORDER BY e.created_at DESC`, 
        [req.session.user.id], (err, elections) => {
        
        if (err) {
            console.error('Error fetching elections for voter management:', err);
            elections = [];
        }

        res.render('admin/voter-management', {
            user: req.session.user,
            elections: elections
        });
    });
});

// Election Voters List Route - FIXED
app.get('/admin/elections/:id/voters', requireAuth, requireAdmin, (req, res) => {
    const electionId = req.params.id;
    
    db.all(`SELECT ve.*, e.title as election_title 
            FROM voter_eligibility ve 
            JOIN elections e ON ve.election_id = e.id 
            WHERE ve.election_id = ? AND e.created_by = ?`, 
        [electionId, req.session.user.id], (err, voters) => {
        
        if (err) {
            console.error('Error fetching voters:', err);
            voters = [];
        }

        db.get(`SELECT * FROM elections WHERE id = ? AND created_by = ?`, 
            [electionId, req.session.user.id], (err, election) => {
            
            if (err || !election) {
                return res.render('error', {
                    message: 'Election not found or access denied.',
                    user: req.session.user
                });
            }

            res.render('admin/election-voters', {
                user: req.session.user,
                election: election,
                voters: voters
            });
        });
    });
});

// Election Results Route - FIXED
app.get('/admin/elections/:id/results', requireAuth, requireAdmin, (req, res) => {
    const electionId = req.params.id;
    
    // Get election details
    db.get(`SELECT * FROM elections WHERE id = ? AND created_by = ?`, 
        [electionId, req.session.user.id], (err, election) => {
        
        if (err || !election) {
            return res.render('error', {
                message: 'Election not found or access denied.',
                user: req.session.user
            });
        }

        // Get candidates with vote counts
        db.all(`SELECT c.*, 
                       COUNT(v.id) as total_votes,
                       (SELECT COUNT(*) FROM voter_eligibility WHERE election_id = ?) as total_voters,
                       (SELECT COUNT(*) FROM voter_eligibility WHERE election_id = ? AND has_voted = 1) as votes_cast
                FROM candidates c
                LEFT JOIN votes v ON c.id = v.candidate_id
                WHERE c.election_id = ?
                GROUP BY c.id
                ORDER BY total_votes DESC`, 
            [electionId, electionId, electionId], (err, candidates) => {
            
            if (err) {
                console.error('Error fetching results:', err);
                candidates = [];
            }

            // Calculate percentages
            const totalVotesCast = candidates.reduce((sum, candidate) => sum + (candidate.total_votes || 0), 0);
            candidates.forEach(candidate => {
                candidate.percentage = totalVotesCast > 0 ? 
                    Math.round((candidate.total_votes / totalVotesCast) * 100) : 0;
            });

            res.render('admin/election-results', {
                user: req.session.user,
                election: election,
                candidates: candidates,
                totalVoters: candidates[0]?.total_voters || 0,
                votesCast: candidates[0]?.votes_cast || 0,
                totalVotesCast: totalVotesCast
            });
        });
    });
});

// Add Voter Route
app.get('/admin/elections/:id/add-voter', requireAuth, requireAdmin, (req, res) => {
    const electionId = req.params.id;
    
    db.get(`SELECT * FROM elections WHERE id = ? AND created_by = ?`, 
        [electionId, req.session.user.id], (err, election) => {
        
        if (err || !election) {
            return res.render('error', {
                message: 'Election not found or access denied.',
                user: req.session.user
            });
        }

        res.render('admin/add-voter', {
            user: req.session.user,
            election: election
        });
    });
});

app.post('/admin/elections/:id/add-voter', requireAuth, requireAdmin, (req, res) => {
    const electionId = req.params.id;
    const { voter_id, voter_name } = req.body;
    
    db.run(`INSERT OR IGNORE INTO voter_eligibility (election_id, voter_id, voter_name) VALUES (?, ?, ?)`,
        [electionId, voter_id, voter_name], function(err) {
        
        if (err) {
            console.error('Error adding voter:', err);
            return res.render('admin/add-voter', {
                user: req.session.user,
                election: { id: electionId },
                error: 'Failed to add voter. Voter ID might already exist.'
            });
        }

        res.redirect('/admin/elections/' + electionId + '/voters');
    });
});

// Bulk Add Voters Route
app.get('/admin/elections/:id/bulk-add-voters', requireAuth, requireAdmin, (req, res) => {
    const electionId = req.params.id;
    
    db.get(`SELECT * FROM elections WHERE id = ? AND created_by = ?`, 
        [electionId, req.session.user.id], (err, election) => {
        
        if (err || !election) {
            return res.render('error', {
                message: 'Election not found or access denied.',
                user: req.session.user
            });
        }

        res.render('admin/bulk-add-voters', {
            user: req.session.user,
            election: election
        });
    });
});

app.post('/admin/elections/:id/bulk-add-voters', requireAuth, requireAdmin, (req, res) => {
    const electionId = req.params.id;
    const { voters_data } = req.body;
    
    if (!voters_data) {
        return res.render('admin/bulk-add-voters', {
            user: req.session.user,
            election: { id: electionId },
            error: 'Please enter voter data.'
        });
    }

    const voters = voters_data.split('\n')
        .map(line => line.trim())
        .filter(line => line)
        .map(line => {
            const [voter_id, ...nameParts] = line.split(',');
            return {
                voter_id: voter_id.trim(),
                voter_name: nameParts.join(',').trim() || `Voter ${voter_id.trim()}`
            };
        });

    let addedCount = 0;
    let errorCount = 0;

    voters.forEach((voter, index) => {
        db.run(`INSERT OR IGNORE INTO voter_eligibility (election_id, voter_id, voter_name) VALUES (?, ?, ?)`,
            [electionId, voter.voter_id, voter.voter_name], function(err) {
                
            if (err) {
                console.error('Error adding voter:', err);
                errorCount++;
            } else if (this.changes > 0) {
                addedCount++;
            }

            // Redirect when all voters are processed
            if (index === voters.length - 1) {
                res.redirect(`/admin/elections/${electionId}/voters?added=${addedCount}&errors=${errorCount}`);
            }
        });
    });
});

app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:3000`);
    console.log('📝 Demo accounts:');
    console.log('   Admin:  username: admin, password: admin123');
    console.log('   Voter:  username: voter, password: voter123');
    console.log('🐛 Debug info: http://localhost:3000/debug (admin only)');
    console.log('🔄 Database initialization in progress...');
});