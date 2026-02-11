class PrisonManagementSystem {
    constructor() {
        this.apiBaseUrl = 'http://localhost:3000/api';
        this.currentUser = null;
        this.currentToken = null;
        this.currentPage = 'dashboard';
        
        this.initializeEventListeners();
        this.checkAuth();
    }
    
    // Initialize all event listeners
    initializeEventListeners() {
        // Login form
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            loginForm.addEventListener('submit', (e) => this.handleLogin(e));
            
            // Add real-time validation for login form
            const usernameInput = document.getElementById('username');
            const passwordInput = document.getElementById('password');
            
            if (usernameInput) {
                usernameInput.addEventListener('blur', () => this.validateUsername());
                usernameInput.addEventListener('input', () => this.clearValidationError('username'));
            }
            
            if (passwordInput) {
                passwordInput.addEventListener('blur', () => this.validatePassword());
                passwordInput.addEventListener('input', () => this.clearValidationError('password'));
            }
        }
        
        // Logout button
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.handleLogout());
        }
        
        // Navigation
        document.addEventListener('click', (e) => {
            if (e.target.matches('.nav-menu a') || e.target.closest('.nav-menu a')) {
                e.preventDefault();
                const link = e.target.closest('a');
                const page = link.dataset.page;
                this.navigateToPage(page);
            }
            
            if (e.target.matches('.quick-action-btn')) {
                e.preventDefault();
                const page = e.target.dataset.page;
                this.navigateToPage(page);
            }
        });
        
        // Notification panel
        const notificationsBtn = document.getElementById('notificationsBtn');
        if (notificationsBtn) {
            notificationsBtn.addEventListener('click', () => this.toggleNotifications());
        }
        
        const closeNotifications = document.getElementById('closeNotifications');
        if (closeNotifications) {
            closeNotifications.addEventListener('click', () => this.toggleNotifications());
        }
        
        // Menu sections toggle
        document.addEventListener('click', (e) => {
            if (e.target.matches('.menu-section > span')) {
                const submenu = e.target.parentElement.querySelector('.submenu');
                if (submenu) {
                    submenu.classList.toggle('active');
                }
            }
        });
    }
    
    // ============ VALIDATION METHODS ============
    
    // Validate username
    validateUsername() {
        const username = document.getElementById('username');
        const errorElement = document.getElementById('usernameError');
        
        if (!username) return true;
        
        const value = username.value.trim();
        
        if (!value) {
            this.showValidationError('username', 'Username is required');
            return false;
        }
        
        if (value.length < 3) {
            this.showValidationError('username', 'Username must be at least 3 characters');
            return false;
        }
        
        if (value.length > 50) {
            this.showValidationError('username', 'Username must be less than 50 characters');
            return false;
        }
        
        if (!/^[a-zA-Z0-9_]+$/.test(value)) {
            this.showValidationError('username', 'Username can only contain letters, numbers, and underscores');
            return false;
        }
        
        this.clearValidationError('username');
        return true;
    }
    
    // Validate password
    validatePassword() {
        const password = document.getElementById('password');
        const errorElement = document.getElementById('passwordError');
        
        if (!password) return true;
        
        const value = password.value;
        
        if (!value) {
            this.showValidationError('password', 'Password is required');
            return false;
        }
        
        if (value.length < 6) {
            this.showValidationError('password', 'Password must be at least 6 characters');
            return false;
        }
        
        if (value.length > 100) {
            this.showValidationError('password', 'Password must be less than 100 characters');
            return false;
        }
        
        this.clearValidationError('password');
        return true;
    }
    
    // Show validation error
    showValidationError(fieldId, message) {
        const errorElement = document.getElementById(`${fieldId}Error`);
        if (errorElement) {
            errorElement.textContent = message;
            errorElement.style.display = 'block';
            
            // Add error class to input
            const inputElement = document.getElementById(fieldId);
            if (inputElement) {
                inputElement.classList.add('error');
            }
        }
    }
    
    // Clear validation error
    clearValidationError(fieldId) {
        const errorElement = document.getElementById(`${fieldId}Error`);
        if (errorElement) {
            errorElement.textContent = '';
            errorElement.style.display = 'none';
            
            // Remove error class from input
            const inputElement = document.getElementById(fieldId);
            if (inputElement) {
                inputElement.classList.remove('error');
            }
        }
    }
    
    // Validate login form
    validateLoginForm() {
        let isValid = true;
        
        // Validate username
        if (!this.validateUsername()) {
            isValid = false;
        }
        
        // Validate password
        if (!this.validatePassword()) {
            isValid = false;
        }
        
        return isValid;
    }
    
    // Validate required fields in any form
    validateRequiredFields(formId) {
        const form = document.getElementById(formId);
        if (!form) return true;
        
        let isValid = true;
        const requiredInputs = form.querySelectorAll('input[required], select[required], textarea[required]');
        
        requiredInputs.forEach(input => {
            const value = input.type === 'checkbox' ? input.checked : input.value.trim();
            const fieldName = input.name || input.id || 'field';
            
            if (!value) {
                this.showFieldError(input, `${this.formatFieldName(fieldName)} is required`);
                isValid = false;
            } else {
                this.clearFieldError(input);
            }
        });
        
        return isValid;
    }
    
    // Format field name for error messages
    formatFieldName(fieldName) {
        return fieldName
            .replace(/([A-Z])/g, ' $1')
            .replace(/^./, str => str.toUpperCase())
            .replace(/_/g, ' ');
    }
    
    // Show field-specific error
    showFieldError(input, message) {
        // Remove any existing error
        this.clearFieldError(input);
        
        // Add error class
        input.classList.add('error');
        
        // Create error message element
        const errorElement = document.createElement('div');
        errorElement.className = 'validation-error';
        errorElement.textContent = message;
        errorElement.style.color = 'var(--accent-color)';
        errorElement.style.fontSize = '12px';
        errorElement.style.marginTop = '5px';
        
        // Insert after input
        input.parentNode.insertBefore(errorElement, input.nextSibling);
        
        // Store reference to error element
        input.errorElement = errorElement;
    }
    
    // Clear field-specific error
    clearFieldError(input) {
        input.classList.remove('error');
        
        if (input.errorElement && input.errorElement.parentNode) {
            input.errorElement.parentNode.removeChild(input.errorElement);
            input.errorElement = null;
        }
    }
    
    // Show loading overlay
    showLoading() {
        // Remove existing loading overlay
        this.hideLoading();
        
        const loadingOverlay = document.createElement('div');
        loadingOverlay.className = 'loading-overlay';
        loadingOverlay.id = 'loadingOverlay';
        
        loadingOverlay.innerHTML = `
            <div class="loading-content">
                <i class="fas fa-spinner fa-spin loading-spinner"></i>
                <p>Processing...</p>
            </div>
        `;
        
        document.body.appendChild(loadingOverlay);
    }
    
    // Hide loading overlay
    hideLoading() {
        const loadingOverlay = document.getElementById('loadingOverlay');
        if (loadingOverlay && loadingOverlay.parentNode) {
            loadingOverlay.parentNode.removeChild(loadingOverlay);
        }
    }
    
    // Check authentication status
    checkAuth() {
        const token = localStorage.getItem('pms_token');
        if (token) {
            this.currentToken = token;
            this.validateToken();
        } else {
            this.showLoginPage();
        }
    }
    
    // Validate JWT token
    async validateToken() {
        try {
            const response = await fetch(`${this.apiBaseUrl}/dashboard`, {
                headers: {
                    'Authorization': `Bearer ${this.currentToken}`
                }
            });
            
            if (response.ok) {
                const data = await response.json();
                this.currentUser = data.userInfo;
                this.showDashboard();
                this.updateUserInfo();
                this.loadDashboardData();
                this.loadNotifications();
                this.setupMenuVisibility();
            } else {
                this.showLoginPage();
            }
        } catch (error) {
            console.error('Token validation failed:', error);
            this.showLoginPage();
        }
    }
    
    // Handle login - UPDATED WITH VALIDATION
    async handleLogin(e) {
        e.preventDefault();
        
        // Validate form before submission
        if (!this.validateLoginForm()) {
            this.showError('Please fill in all required fields correctly');
            return;
        }
        
        const username = document.getElementById('username').value.trim();
        const password = document.getElementById('password').value;
        
        // Show loading
        this.showLoading();
        
        try {
            const response = await fetch(`${this.apiBaseUrl}/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ username, password })
            });
            
            const data = await response.json();
            
            this.hideLoading();
            
            if (response.ok) {
                this.currentToken = data.token;
                this.currentUser = data.user;
                localStorage.setItem('pms_token', this.currentToken);
                this.showDashboard();
                this.updateUserInfo();
                this.loadDashboardData();
                this.setupMenuVisibility();
            } else {
                this.showError('Login failed: ' + (data.error || 'Invalid credentials'));
            }
        } catch (error) {
            this.hideLoading();
            this.showError('Network error: ' + error.message);
        }
    }
    
    // Handle logout
    async handleLogout() {
        try {
            await fetch(`${this.apiBaseUrl}/logout`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.currentToken}`
                }
            });
        } catch (error) {
            console.error('Logout error:', error);
        }
        
        localStorage.removeItem('pms_token');
        this.currentToken = null;
        this.currentUser = null;
        this.showLoginPage();
    }
    
    // Show login page
    showLoginPage() {
        document.getElementById('loginPage').classList.remove('hidden');
        document.getElementById('dashboardPage').classList.add('hidden');
        
        // Clear any validation errors
        this.clearValidationError('username');
        this.clearValidationError('password');
        
        // Reset form
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            loginForm.reset();
        }
    }
    
    // Show dashboard
    showDashboard() {
        document.getElementById('loginPage').classList.add('hidden');
        document.getElementById('dashboardPage').classList.remove('hidden');
    }
    
    // Update user information display
    updateUserInfo() {
        if (this.currentUser) {
            document.getElementById('currentUser').textContent = 
                `${this.currentUser.firstName} (${this.currentUser.username})`;
            document.getElementById('currentRole').textContent = 
                this.currentUser.role.replace('_', ' ').toUpperCase();
        }
    }
    
    // Set up menu visibility based on user role
    setupMenuVisibility() {
        const role = this.currentUser?.role;
        if (!role) return;
        
        // Hide all role-specific sections first
        document.querySelectorAll('.admin-only, .police-only, .prisoner-only, .registrar-only').forEach(el => {
            el.style.display = 'none';
        });
        
        // Show sections based on role
        if (role === 'admin') {
            document.querySelectorAll('.admin-only').forEach(el => {
                el.style.display = 'block';
            });
        } else if (role === 'police_officer') {
            document.querySelectorAll('.police-only').forEach(el => {
                el.style.display = 'block';
            });
        } else if (role === 'prisoner') {
            document.querySelectorAll('.prisoner-only').forEach(el => {
                el.style.display = 'block';
            });
        } else if (role === 'registrar_officer') {
            document.querySelectorAll('.registrar-only').forEach(el => {
                el.style.display = 'block';
            });
        }
        
        // Show general sections for all roles
        document.querySelectorAll('.menu-section:not(.admin-only):not(.police-only):not(.prisoner-only):not(.registrar-only)').forEach(el => {
            el.style.display = 'block';
        });
    }
    
    // Navigate to different pages
    navigateToPage(page) {
        this.currentPage = page;
        this.updatePageTitle(page);
        this.loadPageContent(page);
        this.closeAllSubmenus();
    }
    
    // Update page title
    updatePageTitle(page) {
        const titles = {
            'dashboard': 'Dashboard',
            'users': 'User Management',
            'create-account': 'Create Account',
            'change-account': 'Change Account',
            'register-prisoner': 'Register Prisoner',
            'prisoners': 'View Prisoners',
            'search-prisoner': 'Search Prisoner',
            'inactive-prisoner': 'Inactivate Prisoner',
            'record-appointment': 'Record Court Appointment',
            'view-appointments': 'View Appointments',
            'request-transfer': 'Request Transfer',
            'approve-transfer': 'Approve Transfers',
            'view-transfers': 'View Transfers',
            'reserve-visit': 'Reserve Visit',
            'view-visits': 'View Visits',
            'generate-report': 'Generate Report',
            'view-reports': 'View Reports',
            'assign-work': 'Assign Work',
            'view-work': 'View Work Assignments',
            'personal-info': 'Personal Information',
            'introduce-work': 'Introduce Work',
            'activity-logs': 'Activity Logs',
            'backup': 'Backup & Recovery'
        };
        
        document.getElementById('pageTitle').textContent = titles[page] || 'Page';
    }
    
    // Load page content dynamically
    async loadPageContent(page) {
        // Hide all page contents
        document.querySelectorAll('.page-content').forEach(el => {
            el.classList.remove('active');
            el.style.display = 'none';
        });
        
        // Show loading state
        const contentArea = document.getElementById('mainContent');
        const loadingHtml = `
            <div class="loading">
                <i class="fas fa-spinner fa-spin"></i>
                <p>Loading...</p>
            </div>
        `;
        
        let targetElement;
        if (page === 'dashboard') {
            targetElement = document.getElementById('dashboardContent');
            targetElement.style.display = 'block';
            this.loadDashboardData();
        } else {
            // Create or get page container
            let pageContainer = document.getElementById(`${page}Content`);
            if (!pageContainer) {
                pageContainer = document.createElement('div');
                pageContainer.id = `${page}Content`;
                pageContainer.className = 'page-content';
                contentArea.appendChild(pageContainer);
            }
            
            pageContainer.style.display = 'block';
            pageContainer.innerHTML = loadingHtml;
            
            // Load specific page content
            await this.loadPageData(page, pageContainer);
        }
        
        if (targetElement) {
            targetElement.classList.add('active');
        }
    }
    
    // Load dashboard data
    async loadDashboardData() {
        try {
            const response = await fetch(`${this.apiBaseUrl}/dashboard`, {
                headers: {
                    'Authorization': `Bearer ${this.currentToken}`
                }
            });
            
            if (response.ok) {
                const data = await response.json();
                
                // Update stats
                if (data.quickStats) {
                    document.getElementById('activePrisoners').textContent = 
                        data.quickStats.activePrisoners || 0;
                    document.getElementById('todaysAppointments').textContent = 
                        data.quickStats.todaysAppointments || 0;
                    document.getElementById('pendingTransfers').textContent = 
                        data.quickStats.pendingTransfers || 0;
                    document.getElementById('activeUsers').textContent = 
                        data.quickStats.activeUsers || 0;
                }
                
                // Update recent activities
                if (data.recentActivities) {
                    const activitiesContainer = document.getElementById('recentActivities');
                    activitiesContainer.innerHTML = data.recentActivities.map(activity => `
                        <div class="activity-item">
                            <div class="activity-icon">
                                <i class="fas fa-history"></i>
                            </div>
                            <div class="activity-details">
                                <p>${activity.description}</p>
                                <div class="activity-time">
                                    ${new Date(activity.timestamp).toLocaleString()}
                                </div>
                            </div>
                        </div>
                    `).join('');
                }
                
                // Update notifications
                if (data.notifications) {
                    this.updateNotifications(data.notifications);
                }
            }
        } catch (error) {
            console.error('Failed to load dashboard data:', error);
        }
    }
    
    // Load specific page data
    async loadPageData(page, container) {
        switch (page) {
            case 'prisoners':
                await this.loadPrisonersList(container);
                break;
            case 'register-prisoner':
                this.loadRegisterPrisonerForm(container);
                break;
            case 'search-prisoner':
                this.loadSearchPrisonerForm(container);
                break;
            case 'record-appointment':
                this.loadRecordAppointmentForm(container);
                break;
            case 'request-transfer':
                this.loadRequestTransferForm(container);
                break;
            case 'reserve-visit':
                this.loadReserveVisitForm(container);
                break;
            case 'create-account':
                this.loadCreateAccountForm(container);
                break;
            case 'change-account':
                this.loadChangeAccountForm(container);
                break;
            // Add other pages as needed
            default:
                container.innerHTML = '<p>Page under construction</p>';
        }
    }
    
    // Load register prisoner form - UPDATED WITH VALIDATION
    loadRegisterPrisonerForm(container) {
        container.innerHTML = `
            <div class="form-container">
                <h3>Register New Prisoner</h3>
                <form id="registerPrisonerForm">
                    <div class="form-grid">
                        <div class="form-group">
                            <label for="prisonerId" class="required">Prisoner ID</label>
                            <input type="text" id="prisonerId" required 
                                   placeholder="Enter unique prisoner ID">
                            <div class="validation-error" id="prisonerIdError"></div>
                        </div>
                        <div class="form-group">
                            <label for="firstName" class="required">First Name</label>
                            <input type="text" id="firstName" required 
                                   placeholder="Enter first name">
                            <div class="validation-error" id="firstNameError"></div>
                        </div>
                        <div class="form-group">
                            <label for="fatherName" class="required">Father's Name</label>
                            <input type="text" id="fatherName" required 
                                   placeholder="Enter father's name">
                            <div class="validation-error" id="fatherNameError"></div>
                        </div>
                        <div class="form-group">
                            <label for="age">Age</label>
                            <input type="number" id="age" min="18" max="100" 
                                   placeholder="Enter age">
                            <div class="validation-error" id="ageError"></div>
                        </div>
                        <div class="form-group">
                            <label for="sex">Sex</label>
                            <select id="sex">
                                <option value="">Select sex</option>
                                <option value="Male">Male</option>
                                <option value="Female">Female</option>
                            </select>
                            <div class="validation-error" id="sexError"></div>
                        </div>
                        <div class="form-group">
                            <label for="faceColor">Face Color</label>
                            <input type="text" id="faceColor" 
                                   placeholder="Enter face color">
                        </div>
                        <div class="form-group full-width">
                            <label for="crimeCase" class="required">Crime Case</label>
                            <textarea id="crimeCase" rows="3" required 
                                      placeholder="Describe the crime case"></textarea>
                            <div class="validation-error" id="crimeCaseError"></div>
                        </div>
                        <div class="form-group">
                            <label for="judgedCourt">Judged Court</label>
                            <input type="text" id="judgedCourt" 
                                   placeholder="Enter court name">
                        </div>
                        <div class="form-group">
                            <label for="yearOfPunishment">Year of Punishment</label>
                            <input type="number" id="yearOfPunishment" min="2000" max="2099" 
                                   placeholder="YYYY">
                        </div>
                        <div class="form-group">
                            <label for="punishmentDurationYears">Punishment Duration (Years)</label>
                            <input type="number" id="punishmentDurationYears" min="1" max="99" 
                                   placeholder="Enter years">
                        </div>
                        <div class="form-group">
                            <label for="height">Height (cm)</label>
                            <input type="number" id="height" step="0.1" 
                                   placeholder="Enter height">
                        </div>
                        <div class="form-group">
                            <label for="weight">Weight (kg)</label>
                            <input type="number" id="weight" step="0.1" 
                                   placeholder="Enter weight">
                        </div>
                        <div class="form-group">
                            <label for="nationality">Nationality</label>
                            <input type="text" id="nationality" 
                                   placeholder="Enter nationality">
                        </div>
                        <div class="form-group">
                            <label for="cellNumber">Cell Number</label>
                            <input type="text" id="cellNumber" 
                                   placeholder="Enter cell number">
                        </div>
                        <div class="form-group">
                            <label for="releaseDate">Expected Release Date</label>
                            <input type="date" id="releaseDate">
                        </div>
                        <div class="form-actions">
                            <button type="reset" class="btn btn-secondary">Clear All</button>
                            <button type="submit" class="btn btn-primary">
                                <i class="fas fa-user-plus"></i> Register Prisoner
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        `;
        
        // Add form submit handler
        const form = document.getElementById('registerPrisonerForm');
        form.addEventListener('submit', (e) => this.handleRegisterPrisoner(e));
        
        // Add real-time validation for required fields
        const requiredFields = ['prisonerId', 'firstName', 'fatherName', 'crimeCase'];
        requiredFields.forEach(fieldId => {
            const input = document.getElementById(fieldId);
            if (input) {
                input.addEventListener('blur', () => this.validateRequiredField(fieldId));
                input.addEventListener('input', () => this.clearFieldError(input));
            }
        });
    }
    
    // Validate a specific required field
    validateRequiredField(fieldId) {
        const input = document.getElementById(fieldId);
        if (!input) return true;
        
        const value = input.value.trim();
        const fieldName = this.formatFieldName(fieldId);
        
        if (!value) {
            this.showFieldError(input, `${fieldName} is required`);
            return false;
        }
        
        this.clearFieldError(input);
        return true;
    }
    
    // Handle register prisoner form submission - UPDATED WITH VALIDATION
    async handleRegisterPrisoner(e) {
        e.preventDefault();
        
        // Validate required fields
        if (!this.validateRequiredFields('registerPrisonerForm')) {
            this.showError('Please fill in all required fields');
            return;
        }
        
        const formData = {
            prisonerId: document.getElementById('prisonerId').value.trim(),
            firstName: document.getElementById('firstName').value.trim(),
            fatherName: document.getElementById('fatherName').value.trim(),
            age: document.getElementById('age').value || null,
            sex: document.getElementById('sex').value || null,
            faceColor: document.getElementById('faceColor').value.trim() || null,
            crimeCase: document.getElementById('crimeCase').value.trim(),
            judgedCourt: document.getElementById('judgedCourt').value.trim() || null,
            yearOfPunishment: document.getElementById('yearOfPunishment').value || null,
            punishmentDurationYears: document.getElementById('punishmentDurationYears').value || null,
            height: document.getElementById('height').value || null,
            weight: document.getElementById('weight').value || null,
            nationality: document.getElementById('nationality').value.trim() || null,
            cellNumber: document.getElementById('cellNumber').value.trim() || null,
            releaseDate: document.getElementById('releaseDate').value || null
        };
        
        // Additional validation
        if (formData.age && (formData.age < 18 || formData.age > 100)) {
            this.showFieldError(document.getElementById('age'), 'Age must be between 18 and 100');
            return;
        }
        
        if (formData.punishmentDurationYears && (formData.punishmentDurationYears < 1 || formData.punishmentDurationYears > 99)) {
            this.showFieldError(document.getElementById('punishmentDurationYears'), 'Punishment duration must be between 1 and 99 years');
            return;
        }
        
        // Show loading
        this.showLoading();
        
        try {
            const response = await fetch(`${this.apiBaseUrl}/prisoners/register`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.currentToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(formData)
            });
            
            const data = await response.json();
            
            this.hideLoading();
            
            if (response.ok) {
                this.showSuccess('Prisoner registered successfully!');
                e.target.reset();
            } else {
                this.showError('Registration failed: ' + data.error);
            }
        } catch (error) {
            this.hideLoading();
            this.showError('Network error: ' + error.message);
        }
    }
    
    // Load create account form - UPDATED WITH VALIDATION
    loadCreateAccountForm(container) {
        container.innerHTML = `
            <div class="form-container">
                <h3>Create User Account</h3>
                <form id="createAccountForm">
                    <div class="form-grid">
                        <div class="form-group">
                            <label for="newUsername" class="required">Username</label>
                            <input type="text" id="newUsername" required 
                                   placeholder="Enter username (min 3 characters)">
                            <div class="validation-error" id="newUsernameError"></div>
                        </div>
                        <div class="form-group">
                            <label for="newPassword" class="required">Password</label>
                            <input type="password" id="newPassword" required 
                                   placeholder="Enter password (min 6 characters)">
                            <div class="validation-error" id="newPasswordError"></div>
                        </div>
                        <div class="form-group">
                            <label for="confirmPassword" class="required">Confirm Password</label>
                            <input type="password" id="confirmPassword" required 
                                   placeholder="Confirm password">
                            <div class="validation-error" id="confirmPasswordError"></div>
                        </div>
                        <div class="form-group">
                            <label for="newEmail">Email</label>
                            <input type="email" id="newEmail" 
                                   placeholder="user@example.com">
                            <div class="validation-error" id="newEmailError"></div>
                        </div>
                        <div class="form-group">
                            <label for="newRole" class="required">Role</label>
                            <select id="newRole" required>
                                <option value="">Select role</option>
                                <option value="admin">Administrator</option>
                                <option value="police_officer">Police Officer</option>
                                <option value="registrar_officer">Registrar Officer</option>
                                <option value="prisoner">Prisoner</option>
                                <option value="external_user">External User</option>
                            </select>
                            <div class="validation-error" id="newRoleError"></div>
                        </div>
                        <div class="form-group">
                            <label for="newFirstName">First Name</label>
                            <input type="text" id="newFirstName" 
                                   placeholder="Enter first name">
                        </div>
                        <div class="form-group">
                            <label for="newFatherName">Father's Name</label>
                            <input type="text" id="newFatherName" 
                                   placeholder="Enter father's name">
                        </div>
                        <div class="form-actions">
                            <button type="reset" class="btn btn-secondary">Clear</button>
                            <button type="submit" class="btn btn-primary">
                                <i class="fas fa-user-plus"></i> Create Account
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        `;
        
        const form = document.getElementById('createAccountForm');
        form.addEventListener('submit', (e) => this.handleCreateAccount(e));
        
        // Add real-time validation
        const usernameInput = document.getElementById('newUsername');
        const passwordInput = document.getElementById('newPassword');
        const confirmPasswordInput = document.getElementById('confirmPassword');
        const roleInput = document.getElementById('newRole');
        
        if (usernameInput) {
            usernameInput.addEventListener('blur', () => this.validateNewUsername());
            usernameInput.addEventListener('input', () => this.clearFieldError(usernameInput));
        }
        
        if (passwordInput) {
            passwordInput.addEventListener('blur', () => this.validateNewPassword());
            passwordInput.addEventListener('input', () => this.clearFieldError(passwordInput));
        }
        
        if (confirmPasswordInput) {
            confirmPasswordInput.addEventListener('blur', () => this.validatePasswordMatch());
            confirmPasswordInput.addEventListener('input', () => this.clearFieldError(confirmPasswordInput));
        }
        
        if (roleInput) {
            roleInput.addEventListener('change', () => this.clearFieldError(roleInput));
        }
    }
    
    // Validate new username
    validateNewUsername() {
        const usernameInput = document.getElementById('newUsername');
        const value = usernameInput.value.trim();
        
        if (!value) {
            this.showFieldError(usernameInput, 'Username is required');
            return false;
        }
        
        if (value.length < 3) {
            this.showFieldError(usernameInput, 'Username must be at least 3 characters');
            return false;
        }
        
        if (!/^[a-zA-Z0-9_]+$/.test(value)) {
            this.showFieldError(usernameInput, 'Username can only contain letters, numbers, and underscores');
            return false;
        }
        
        this.clearFieldError(usernameInput);
        return true;
    }
    
    // Validate new password
    validateNewPassword() {
        const passwordInput = document.getElementById('newPassword');
        const value = passwordInput.value;
        
        if (!value) {
            this.showFieldError(passwordInput, 'Password is required');
            return false;
        }
        
        if (value.length < 6) {
            this.showFieldError(passwordInput, 'Password must be at least 6 characters');
            return false;
        }
        
        this.clearFieldError(passwordInput);
        return true;
    }
    
    // Validate password match
    validatePasswordMatch() {
        const password = document.getElementById('newPassword').value;
        const confirmPassword = document.getElementById('confirmPassword').value;
        const confirmPasswordInput = document.getElementById('confirmPassword');
        
        if (!confirmPassword) {
            this.showFieldError(confirmPasswordInput, 'Please confirm your password');
            return false;
        }
        
        if (password !== confirmPassword) {
            this.showFieldError(confirmPasswordInput, 'Passwords do not match');
            return false;
        }
        
        this.clearFieldError(confirmPasswordInput);
        return true;
    }
    
    // Handle create account - UPDATED WITH VALIDATION
    async handleCreateAccount(e) {
        e.preventDefault();
        
        // Validate all fields
        let isValid = true;
        
        if (!this.validateNewUsername()) isValid = false;
        if (!this.validateNewPassword()) isValid = false;
        if (!this.validatePasswordMatch()) isValid = false;
        
        // Validate role
        const roleInput = document.getElementById('newRole');
        if (!roleInput.value) {
            this.showFieldError(roleInput, 'Role is required');
            isValid = false;
        }
        
        if (!isValid) {
            this.showError('Please fill in all required fields correctly');
            return;
        }
        
        const password = document.getElementById('newPassword').value;
        const confirmPassword = document.getElementById('confirmPassword').value;
        
        if (password !== confirmPassword) {
            this.showError('Passwords do not match');
            return;
        }
        
        const formData = {
            username: document.getElementById('newUsername').value.trim(),
            password: password,
            email: document.getElementById('newEmail').value.trim() || null,
            role: document.getElementById('newRole').value,
            firstName: document.getElementById('newFirstName').value.trim() || null,
            fatherName: document.getElementById('newFatherName').value.trim() || null
        };
        
        // Show loading
        this.showLoading();
        
        try {
            const response = await fetch(`${this.apiBaseUrl}/users/create`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.currentToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(formData)
            });
            
            const data = await response.json();
            
            this.hideLoading();
            
            if (response.ok) {
                this.showSuccess('Account created successfully!');
                e.target.reset();
            } else {
                this.showError('Failed to create account: ' + data.error);
            }
        } catch (error) {
            this.hideLoading();
            this.showError('Network error: ' + error.message);
        }
    }
    
    // Load change account form - UPDATED WITH VALIDATION
    loadChangeAccountForm(container) {
        container.innerHTML = `
            <div class="form-container">
                <h3>Change Account Credentials</h3>
                <form id="changeAccountForm">
                    <div class="form-grid">
                        <div class="form-group">
                            <label for="currentUsername" class="required">Current Username</label>
                            <input type="text" id="currentUsername" required 
                                   placeholder="Enter current username">
                            <div class="validation-error" id="currentUsernameError"></div>
                        </div>
                        <div class="form-group">
                            <label for="currentPassword" class="required">Current Password</label>
                            <input type="password" id="currentPassword" required 
                                   placeholder="Enter current password">
                            <div class="validation-error" id="currentPasswordError"></div>
                        </div>
                        <div class="form-group">
                            <label for="newUsername2" class="required">New Username</label>
                            <input type="text" id="newUsername2" required 
                                   placeholder="Enter new username">
                            <div class="validation-error" id="newUsername2Error"></div>
                        </div>
                        <div class="form-group">
                            <label for="newPassword2" class="required">New Password</label>
                            <input type="password" id="newPassword2" required 
                                   placeholder="Enter new password">
                            <div class="validation-error" id="newPassword2Error"></div>
                        </div>
                        <div class="form-group">
                            <label for="confirmNewPassword" class="required">Confirm New Password</label>
                            <input type="password" id="confirmNewPassword" required 
                                   placeholder="Confirm new password">
                            <div class="validation-error" id="confirmNewPasswordError"></div>
                        </div>
                        <div class="form-actions">
                            <button type="reset" class="btn btn-secondary">Clear</button>
                            <button type="submit" class="btn btn-primary">
                                <i class="fas fa-user-edit"></i> Change Account
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        `;
        
        const form = document.getElementById('changeAccountForm');
        form.addEventListener('submit', (e) => this.handleChangeAccount(e));
        
        // Add real-time validation
        const inputs = ['currentUsername', 'currentPassword', 'newUsername2', 'newPassword2', 'confirmNewPassword'];
        inputs.forEach(fieldId => {
            const input = document.getElementById(fieldId);
            if (input) {
                input.addEventListener('blur', () => this.validateChangeAccountField(fieldId));
                input.addEventListener('input', () => this.clearFieldError(input));
            }
        });
    }
    
    // Validate change account field
    validateChangeAccountField(fieldId) {
        const input = document.getElementById(fieldId);
        const value = input.value.trim();
        const fieldName = this.formatFieldName(fieldId);
        
        if (!value) {
            this.showFieldError(input, `${fieldName} is required`);
            return false;
        }
        
        // Specific validations
        if (fieldId.includes('Username') && value.length < 3) {
            this.showFieldError(input, 'Username must be at least 3 characters');
            return false;
        }
        
        if (fieldId.includes('Password') && value.length < 6) {
            this.showFieldError(input, 'Password must be at least 6 characters');
            return false;
        }
        
        this.clearFieldError(input);
        return true;
    }
    
    // Handle change account - UPDATED WITH VALIDATION
    async handleChangeAccount(e) {
        e.preventDefault();
        
        // Validate all fields
        let isValid = true;
        const fields = ['currentUsername', 'currentPassword', 'newUsername2', 'newPassword2', 'confirmNewPassword'];
        
        fields.forEach(fieldId => {
            if (!this.validateChangeAccountField(fieldId)) {
                isValid = false;
            }
        });
        
        if (!isValid) {
            this.showError('Please fill in all required fields correctly');
            return;
        }
        
        const newPassword = document.getElementById('newPassword2').value;
        const confirmNewPassword = document.getElementById('confirmNewPassword').value;
        
        if (newPassword !== confirmNewPassword) {
            this.showError('New passwords do not match');
            return;
        }
        
        const formData = {
            currentUsername: document.getElementById('currentUsername').value.trim(),
            currentPassword: document.getElementById('currentPassword').value,
            newUsername: document.getElementById('newUsername2').value.trim(),
            newPassword: newPassword
        };
        
        // Show loading
        this.showLoading();
        
        try {
            const response = await fetch(`${this.apiBaseUrl}/users/change-account`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${this.currentToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(formData)
            });
            
            const data = await response.json();
            
            this.hideLoading();
            
            if (response.ok) {
                this.showSuccess('Account updated successfully! Please login again.');
                setTimeout(() => {
                    this.handleLogout();
                }, 2000);
            } else {
                this.showError('Failed to update account: ' + data.error);
            }
        } catch (error) {
            this.hideLoading();
            this.showError('Network error: ' + error.message);
        }
    }
    
    // ... [Rest of the methods remain the same, just add validation to other forms as needed]
    
    // Handle search prisoner - UPDATED WITH VALIDATION
    async handleSearchPrisoner(e) {
        e.preventDefault();
        
        const firstName = document.getElementById('searchFirstName').value.trim();
        const fatherName = document.getElementById('searchFatherName').value.trim();
        const prisonerId = document.getElementById('searchPrisonerId').value.trim();
        const status = document.getElementById('searchStatus').value;
        
        // At least one search criteria should be provided
        if (!firstName && !fatherName && !prisonerId) {
            this.showError('Please enter at least one search criteria');
            return;
        }
        
        // Show loading
        this.showLoading();
        
        let queryParams = [];
        if (firstName) queryParams.push(`search=${encodeURIComponent(firstName)}`);
        if (status) queryParams.push(`status=${status}`);
        
        const queryString = queryParams.length > 0 ? `?${queryParams.join('&')}` : '';
        
        try {
            const response = await fetch(`${this.apiBaseUrl}/prisoners${queryString}`, {
                headers: {
                    'Authorization': `Bearer ${this.currentToken}`
                }
            });
            
            this.hideLoading();
            
            if (response.ok) {
                const prisoners = await response.json();
                this.displaySearchResults(prisoners);
            } else {
                this.showError('Search failed');
            }
        } catch (error) {
            this.hideLoading();
            console.error('Search failed:', error);
            this.showError('Search failed due to network error');
        }
    }
    
    // Display search results
    displaySearchResults(prisoners) {
        const resultsContainer = document.getElementById('searchResults');
        
        if (prisoners.length === 0) {
            resultsContainer.innerHTML = '<p class="no-results">No prisoners found</p>';
            return;
        }
        
        resultsContainer.innerHTML = `
            <div class="table-container">
                <div class="search-summary">
                    <p>Found ${prisoners.length} prisoner(s)</p>
                </div>
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Prisoner ID</th>
                            <th>Name</th>
                            <th>Age</th>
                            <th>Crime Case</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${prisoners.map(prisoner => `
                            <tr>
                                <td>${prisoner.prisoner_id}</td>
                                <td>${prisoner.first_name} ${prisoner.father_name}</td>
                                <td>${prisoner.age || 'N/A'}</td>
                                <td>${prisoner.crime_case ? prisoner.crime_case.substring(0, 50) + (prisoner.crime_case.length > 50 ? '...' : '') : 'N/A'}</td>
                                <td><span class="status-badge ${prisoner.status}">${prisoner.status}</span></td>
                                <td class="table-actions">
                                    <button class="btn btn-sm btn-primary view-prisoner" data-id="${prisoner.prisoner_id}">
                                        <i class="fas fa-eye"></i> View
                                    </button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
        
        // Add event listeners for view buttons
        resultsContainer.querySelectorAll('.view-prisoner').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const prisonerId = e.target.closest('button').dataset.id;
                this.viewPrisonerDetails(prisonerId);
            });
        });
    }
    
    // Load record appointment form - UPDATED WITH VALIDATION
    loadRecordAppointmentForm(container) {
        container.innerHTML = `
            <div class="form-container">
                <h3>Record Court Appointment</h3>
                <form id="recordAppointmentForm">
                    <div class="form-grid">
                        <div class="form-group">
                            <label for="appointmentPrisonerId" class="required">Prisoner ID</label>
                            <input type="text" id="appointmentPrisonerId" required 
                                   placeholder="Enter prisoner ID">
                            <div class="validation-error" id="appointmentPrisonerIdError"></div>
                        </div>
                        <div class="form-group">
                            <label for="appointmentDate" class="required">Appointment Date</label>
                            <input type="date" id="appointmentDate" required>
                            <div class="validation-error" id="appointmentDateError"></div>
                        </div>
                        <div class="form-group">
                            <label for="appointmentTime" class="required">Appointment Time</label>
                            <input type="time" id="appointmentTime" required>
                            <div class="validation-error" id="appointmentTimeError"></div>
                        </div>
                        <div class="form-group">
                            <label for="courtName">Court Name</label>
                            <input type="text" id="courtName" 
                                   placeholder="Enter court name">
                        </div>
                        <div class="form-group">
                            <label for="caseType">Case Type</label>
                            <input type="text" id="caseType" 
                                   placeholder="Enter case type">
                        </div>
                        <div class="form-group full-width">
                            <label for="appointmentRemarks">Remarks</label>
                            <textarea id="appointmentRemarks" rows="3" 
                                      placeholder="Enter any remarks"></textarea>
                        </div>
                        <div class="form-actions">
                            <button type="reset" class="btn btn-secondary">Clear</button>
                            <button type="submit" class="btn btn-primary">
                                <i class="fas fa-calendar-plus"></i> Record Appointment
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        `;
        
        const form = document.getElementById('recordAppointmentForm');
        form.addEventListener('submit', (e) => this.handleRecordAppointment(e));
        
        // Set minimum date to today
        const dateInput = document.getElementById('appointmentDate');
        if (dateInput) {
            const today = new Date().toISOString().split('T')[0];
            dateInput.min = today;
        }
        
        // Add validation for required fields
        const requiredFields = ['appointmentPrisonerId', 'appointmentDate', 'appointmentTime'];
        requiredFields.forEach(fieldId => {
            const input = document.getElementById(fieldId);
            if (input) {
                input.addEventListener('blur', () => this.validateRequiredField(fieldId));
                input.addEventListener('input', () => this.clearFieldError(input));
            }
        });
    }
    
    // Handle record appointment - UPDATED WITH VALIDATION
    async handleRecordAppointment(e) {
        e.preventDefault();
        
        // Validate required fields
        if (!this.validateRequiredFields('recordAppointmentForm')) {
            this.showError('Please fill in all required fields');
            return;
        }
        
        const formData = {
            prisonerId: document.getElementById('appointmentPrisonerId').value.trim(),
            appointmentDate: document.getElementById('appointmentDate').value,
            appointmentTime: document.getElementById('appointmentTime').value,
            courtName: document.getElementById('courtName').value.trim() || null,
            caseType: document.getElementById('caseType').value.trim() || null,
            remarks: document.getElementById('appointmentRemarks').value.trim() || null
        };
        
        // Validate date is not in the past
        const appointmentDate = new Date(formData.appointmentDate);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        if (appointmentDate < today) {
            this.showFieldError(document.getElementById('appointmentDate'), 'Appointment date cannot be in the past');
            return;
        }
        
        // Show loading
        this.showLoading();
        
        try {
            const response = await fetch(`${this.apiBaseUrl}/court-appointments`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.currentToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(formData)
            });
            
            const data = await response.json();
            
            this.hideLoading();
            
            if (response.ok) {
                this.showSuccess('Appointment recorded successfully!');
                e.target.reset();
                
                // Reset min date
                const dateInput = document.getElementById('appointmentDate');
                if (dateInput) {
                    const today = new Date().toISOString().split('T')[0];
                    dateInput.min = today;
                }
            } else {
                this.showError('Failed to record appointment: ' + data.error);
            }
        } catch (error) {
            this.hideLoading();
            this.showError('Network error: ' + error.message);
        }
    }
    
    // ... [Add similar validation to other form handlers: handleRequestTransfer, handleReserveVisit, etc.]
    
    // Load notifications
    async loadNotifications() {
        try {
            const response = await fetch(`${this.apiBaseUrl}/dashboard`, {
                headers: {
                    'Authorization': `Bearer ${this.currentToken}`
                }
            });
            
            if (response.ok) {
                const data = await response.json();
                if (data.notifications) {
                    this.updateNotifications(data.notifications);
                }
            }
        } catch (error) {
            console.error('Failed to load notifications:', error);
        }
    }
    
    // Update notifications
    updateNotifications(notifications) {
        const notificationCount = document.getElementById('notificationCount');
        const notificationList = document.getElementById('notificationList');
        
        if (!notificationCount || !notificationList) return;
        
        const count = notifications.length;
        notificationCount.textContent = count;
        
        if (count === 0) {
            notificationList.innerHTML = '<p class="no-notifications">No notifications</p>';
            return;
        }
        
        notificationList.innerHTML = notifications.map(notification => `
            <div class="notification-item">
                <div class="notification-icon">
                    <i class="fas fa-bell"></i>
                </div>
                <div class="notification-content">
                    <p>${notification.message}</p>
                    <div class="notification-time">
                        ${new Date(notification.date).toLocaleDateString()}
                    </div>
                </div>
            </div>
        `).join('');
    }
    
    // Toggle notifications panel
    toggleNotifications() {
        const panel = document.getElementById('notificationPanel');
        panel.classList.toggle('hidden');
    }
    
    // Close all submenus
    closeAllSubmenus() {
        document.querySelectorAll('.submenu').forEach(submenu => {
            submenu.classList.remove('active');
        });
    }
    
    // View prisoner details
    async viewPrisonerDetails(prisonerId) {
        try {
            const response = await fetch(`${this.apiBaseUrl}/prisoners/${prisonerId}`, {
                headers: {
                    'Authorization': `Bearer ${this.currentToken}`
                }
            });
            
            if (response.ok) {
                const prisoner = await response.json();
                this.showModal('Prisoner Details', this.formatPrisonerDetails(prisoner));
            }
        } catch (error) {
            console.error('Failed to load prisoner details:', error);
        }
    }
    
    // Format prisoner details for display
    formatPrisonerDetails(prisoner) {
        return `
            <div class="prisoner-details">
                <div class="detail-row">
                    <strong>Prisoner ID:</strong> ${prisoner.prisoner_id}
                </div>
                <div class="detail-row">
                    <strong>Name:</strong> ${prisoner.first_name} ${prisoner.father_name}
                </div>
                <div class="detail-row">
                    <strong>Age:</strong> ${prisoner.age || 'N/A'}
                </div>
                <div class="detail-row">
                    <strong>Sex:</strong> ${prisoner.sex || 'N/A'}
                </div>
                <div class="detail-row">
                    <strong>Crime Case:</strong> ${prisoner.crime_case || 'N/A'}
                </div>
                <div class="detail-row">
                    <strong>Judged Court:</strong> ${prisoner.judged_court || 'N/A'}
                </div>
                <div class="detail-row">
                    <strong>Year of Punishment:</strong> ${prisoner.year_of_punishment || 'N/A'}
                </div>
                <div class="detail-row">
                    <strong>Punishment Duration:</strong> ${prisoner.punishment_duration_years || 'N/A'} years
                </div>
                <div class="detail-row">
                    <strong>Status:</strong> <span class="status-badge ${prisoner.status}">${prisoner.status}</span>
                </div>
                <div class="detail-row">
                    <strong>Cell Number:</strong> ${prisoner.cell_number || 'N/A'}
                </div>
                <div class="detail-row">
                    <strong>Registration Date:</strong> ${prisoner.registration_date ? new Date(prisoner.registration_date).toLocaleDateString() : 'N/A'}
                </div>
                <div class="detail-row">
                    <strong>Expected Release:</strong> ${prisoner.release_date ? new Date(prisoner.release_date).toLocaleDateString() : 'N/A'}
                </div>
                <div class="detail-row">
                    <strong>Days Remaining:</strong> ${this.calculateDaysRemaining(prisoner.release_date)}
                </div>
            </div>
        `;
    }
    
    // Calculate days remaining until release
    calculateDaysRemaining(releaseDate) {
        if (!releaseDate) return 'N/A';
        
        const today = new Date();
        const release = new Date(releaseDate);
        const diffTime = release - today;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        if (diffDays < 0) {
            return 'Released';
        } else if (diffDays === 0) {
            return 'Today';
        } else {
            return `${diffDays} days`;
        }
    }
    
    // Edit prisoner information
    editPrisoner(prisonerId) {
        this.showModal('Edit Prisoner', 'Edit functionality to be implemented');
    }
    
    // Show modal dialog
    showModal(title, content) {
        // Create modal elements
        const modalOverlay = document.createElement('div');
        modalOverlay.className = 'modal-overlay';
        
        const modal = document.createElement('div');
        modal.className = 'modal';
        
        modal.innerHTML = `
            <div class="modal-header">
                <h3>${title}</h3>
                <button class="modal-close">&times;</button>
            </div>
            <div class="modal-body">
                ${content}
            </div>
            <div class="modal-footer">
                <button class="btn btn-primary modal-close-btn">Close</button>
            </div>
        `;
        
        modalOverlay.appendChild(modal);
        document.body.appendChild(modalOverlay);
        
        // Add close event listeners
        const closeBtns = modalOverlay.querySelectorAll('.modal-close, .modal-close-btn');
        closeBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                document.body.removeChild(modalOverlay);
            });
        });
        
        // Close on overlay click
        modalOverlay.addEventListener('click', (e) => {
            if (e.target === modalOverlay) {
                document.body.removeChild(modalOverlay);
            }
        });
    }
    
    // Show success message
    showSuccess(message) {
        this.showMessage(message, 'success');
    }
    
    // Show error message
    showError(message) {
        this.showMessage(message, 'error');
    }
    
    // Show message
    showMessage(message, type) {
        // Remove existing messages of same type
        const existingMessages = document.querySelectorAll(`.message.${type}`);
        existingMessages.forEach(msg => {
            if (msg.parentNode) {
                msg.parentNode.removeChild(msg);
            }
        });
        
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${type}`;
        messageDiv.innerHTML = `
            <div class="message-content">
                <i class="fas fa-${type === 'success' ? 'check-circle' : 'exclamation-circle'}"></i>
                <span>${message}</span>
            </div>
            <button class="message-close">&times;</button>
        `;
        
        document.body.appendChild(messageDiv);
        
        // Auto remove after 5 seconds
        setTimeout(() => {
            if (document.body.contains(messageDiv)) {
                document.body.removeChild(messageDiv);
            }
        }, 5000);
        
        // Close button
        messageDiv.querySelector('.message-close').addEventListener('click', () => {
            document.body.removeChild(messageDiv);
        });
    }
}

// Initialize the application
document.addEventListener('DOMContentLoaded', () => {
    window.app = new PrisonManagementSystem();
});

// Add some additional CSS for modal and messages
const additionalStyles = `
    .modal-overlay {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0, 0, 0, 0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 2000;
    }
    
    .modal {
        background: white;
        border-radius: 10px;
        width: 90%;
        max-width: 600px;
        max-height: 90vh;
        overflow: hidden;
        display: flex;
        flex-direction: column;
    }
    
    .modal-header {
        padding: 20px;
        background: var(--primary-color);
        color: white;
        display: flex;
        justify-content: space-between;
        align-items: center;
    }
    
    .modal-header h3 {
        margin: 0;
    }
    
    .modal-close {
        background: none;
        border: none;
        color: white;
        font-size: 24px;
        cursor: pointer;
        line-height: 1;
    }
    
    .modal-body {
        padding: 20px;
        flex: 1;
        overflow-y: auto;
    }
    
    .modal-footer {
        padding: 15px 20px;
        border-top: 1px solid var(--light-color);
        display: flex;
        justify-content: flex-end;
    }
    
    .prisoner-details .detail-row {
        padding: 10px 0;
        border-bottom: 1px solid var(--light-color);
    }
    
    .prisoner-details .detail-row:last-child {
        border-bottom: none;
    }
    
    .status-badge {
        display: inline-block;
        padding: 3px 10px;
        border-radius: 15px;
        font-size: 12px;
        font-weight: bold;
        text-transform: uppercase;
    }
    
    .status-badge.active {
        background: #d4edda;
        color: #155724;
    }
    
    .status-badge.released {
        background: #cce5ff;
        color: #004085;
    }
    
    .status-badge.transferred {
        background: #fff3cd;
        color: #856404;
    }
    
    .status-badge.inactive {
        background: #f8d7da;
        color: #721c24;
    }
    
    .message {
        position: fixed;
        top: 20px;
        right: 20px;
        min-width: 300px;
        padding: 15px 20px;
        border-radius: 5px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        z-index: 3000;
        animation: slideIn 0.3s ease-out;
    }
    
    .message.success {
        background: #d4edda;
        color: #155724;
        border: 1px solid #c3e6cb;
    }
    
    .message.error {
        background: #f8d7da;
        color: #721c24;
        border: 1px solid #f5c6cb;
    }
    
    .message-content {
        display: flex;
        align-items: center;
        gap: 10px;
    }
    
    .message-close {
        background: none;
        border: none;
        font-size: 20px;
        cursor: pointer;
        line-height: 1;
        color: inherit;
    }
    
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    .search-results {
        margin-top: 30px;
    }
    
    .search-summary {
        padding: 10px 15px;
        background: var(--light-color);
        border-radius: 5px 5px 0 0;
        font-weight: 600;
        color: var(--dark-color);
    }
    
    .no-results, .no-notifications {
        text-align: center;
        padding: 40px;
        color: #666;
        font-style: italic;
    }
    
    /* Form input error state */
    input.error,
    select.error,
    textarea.error {
        border-color: var(--accent-color) !important;
        background-color: #fff5f5;
    }
    
    /* Placeholder styling */
    ::placeholder {
        color: #999;
        opacity: 1;
    }
    
    :-ms-input-placeholder {
        color: #999;
    }
    
    ::-ms-input-placeholder {
        color: #999;
    }
    
    /* Loading content */
    .loading-content {
        text-align: center;
        background: white;
        padding: 30px;
        border-radius: 10px;
        box-shadow: 0 5px 15px rgba(0, 0, 0, 0.2);
    }
    
    .loading-content p {
        margin-top: 15px;
        color: var(--dark-color);
    }
`;

// Add the additional styles to the document
const styleSheet = document.createElement('style');
styleSheet.textContent = additionalStyles;
document.head.appendChild(styleSheet);