// ============================================
// Admin Dashboard Logic
// ============================================

(function () {
    'use strict';

    // --- Constants ---
    const SECRET_CODE = '9931647755';
    const SESSION_DURATION_MS = 12 * 60 * 60 * 1000; // 12 hours
    const SESSION_KEY = 'printpro_admin_session';
    const CLEANUP_INTERVAL_MS = 60 * 1000; // Run cleanup every 60 seconds

    // --- DOM Elements ---
    // Login
    const loginScreen = document.getElementById('loginScreen');
    const loginForm = document.getElementById('loginForm');
    const secretCodeInput = document.getElementById('secretCode');
    const loginError = document.getElementById('loginError');
    const loginBtn = document.getElementById('loginBtn');
    const loginSpinner = document.getElementById('loginSpinner');
    const togglePassword = document.getElementById('togglePassword');

    // Dashboard
    const dashboardScreen = document.getElementById('dashboardScreen');
    const sessionTimer = document.getElementById('sessionTimer');
    const btnLogout = document.getElementById('btnLogout');
    const btnRefresh = document.getElementById('btnRefresh');

    // Stats
    const statTotal = document.getElementById('statTotal');
    const statPending = document.getElementById('statPending');
    const statPrinted = document.getElementById('statPrinted');
    const statExpired = document.getElementById('statExpired');

    // Search
    const searchInput = document.getElementById('searchInput');
    const btnClearSearch = document.getElementById('btnClearSearch');

    // Table
    const jobsTableBody = document.getElementById('jobsTableBody');
    const tableLoading = document.getElementById('tableLoading');
    const tableEmpty = document.getElementById('tableEmpty');
    const tableError = document.getElementById('tableError');
    const tableErrorMsg = document.getElementById('tableErrorMsg');
    const btnRetry = document.getElementById('btnRetry');
    const jobCount = document.getElementById('jobCount');

    // Modals
    const viewModal = document.getElementById('viewModal');
    const modalBody = document.getElementById('modalBody');
    const btnCloseModal = document.getElementById('btnCloseModal');
    const btnModalDownload = document.getElementById('btnModalDownload');
    const btnModalPrint = document.getElementById('btnModalPrint');
    const deleteModal = document.getElementById('deleteModal');
    const deleteJobInfo = document.getElementById('deleteJobInfo');
    const btnConfirmDelete = document.getElementById('btnConfirmDelete');
    const btnCancelDelete = document.getElementById('btnCancelDelete');
    const btnCloseDeleteModal = document.getElementById('btnCloseDeleteModal');

    // Toast
    const toastContainer = document.getElementById('toastContainer');

    // --- State ---
    let allJobs = [];
    let currentViewJob = null;
    let currentDeleteJob = null;
    let sessionTimerInterval = null;
    let cleanupInterval = null;

    // --- Toast System (same as upload page) ---
    function showToast(message, type = 'info', duration = 4500) {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        const icons = {
            success: 'fa-circle-check',
            error: 'fa-circle-xmark',
            warning: 'fa-triangle-exclamation',
            info: 'fa-circle-info',
        };
        toast.innerHTML = `
                    <span class="toast-icon"><i class="fa-solid ${icons[type] || icons.info}"></i></span>
                    <span class="toast-message">${message}</span>
                    <button class="toast-close" aria-label="Close notification">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                `;
        toastContainer.appendChild(toast);
        const closeBtn = toast.querySelector('.toast-close');
        closeBtn.addEventListener('click', () => removeToast(toast));
        const timer = setTimeout(() => removeToast(toast), duration);
        toast._timer = timer;
        toast.addEventListener('mouseenter', () => clearTimeout(toast._timer));
        toast.addEventListener('mouseleave', () => {
            toast._timer = setTimeout(() => removeToast(toast), 2000);
        });
    }

    function removeToast(toast) {
        if (toast._removing) return;
        toast._removing = true;
        clearTimeout(toast._timer);
        toast.classList.add('removing');
        toast.addEventListener('animationend', () => {
            if (toast.parentNode) toast.parentNode.removeChild(toast);
        });
    }

    // --- Session Management ---
    function getSession() {
        try {
            const sessionData = localStorage.getItem(SESSION_KEY);
            if (!sessionData) return null;
            const session = JSON.parse(sessionData);
            if (Date.now() - session.loginTime > SESSION_DURATION_MS) {
                localStorage.removeItem(SESSION_KEY);
                return null;
            }
            return session;
        } catch {
            localStorage.removeItem(SESSION_KEY);
            return null;
        }
    }

    function createSession() {
        const session = {
            loginTime: Date.now(),
            code: SECRET_CODE,
        };
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }

    function destroySession() {
        localStorage.removeItem(SESSION_KEY);
        if (sessionTimerInterval) clearInterval(sessionTimerInterval);
        if (cleanupInterval) clearInterval(cleanupInterval);
    }

    function getRemainingTime() {
        const session = getSession();
        if (!session) return 0;
        const elapsed = Date.now() - session.loginTime;
        return Math.max(0, SESSION_DURATION_MS - elapsed);
    }

    function formatRemainingTime(ms) {
        if (ms <= 0) return 'Expired';
        const hours = Math.floor(ms / (1000 * 60 * 60));
        const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((ms % (1000 * 60)) / 1000);
        return `${hours}h ${minutes}m ${seconds}s`;
    }

    function updateSessionTimer() {
        const remaining = getRemainingTime();
        sessionTimer.textContent = formatRemainingTime(remaining);

        if (remaining <= 0) {
            showToast('Session expired. Please log in again.', 'warning', 5000);
            handleLogout();
        }
    }

    function startSessionTimer() {
        updateSessionTimer();
        sessionTimerInterval = setInterval(updateSessionTimer, 1000);
    }

    // --- Authentication ---
    function handleLogin(e) {
        e.preventDefault();
        const enteredCode = secretCodeInput.value.trim();
        loginError.textContent = '';

        if (!enteredCode) {
            loginError.textContent = 'Please enter the access code.';
            return;
        }

        // Show spinner
        loginBtn.disabled = true;
        loginSpinner.style.display = 'inline-flex';

        // Simulate brief verification delay for UX
        setTimeout(() => {
            if (enteredCode === SECRET_CODE) {
                createSession();
                loginSpinner.style.display = 'none';
                loginBtn.disabled = false;
                secretCodeInput.value = '';
                showDashboard();
                showToast('Access granted! Welcome to the admin dashboard.', 'success');
            } else {
                loginError.textContent = 'Invalid access code. Please try again.';
                loginSpinner.style.display = 'none';
                loginBtn.disabled = false;
                secretCodeInput.value = '';
                secretCodeInput.focus();
            }
        }, 600);
    }

    function handleLogout() {
        destroySession();
        allJobs = [];
        currentViewJob = null;
        currentDeleteJob = null;
        hideModals();
        showLoginScreen();
        showToast('You have been logged out.', 'info');
    }

    function showLoginScreen() {
        loginScreen.style.display = 'flex';
        dashboardScreen.style.display = 'none';
        if (sessionTimerInterval) clearInterval(sessionTimerInterval);
        if (cleanupInterval) clearInterval(cleanupInterval);
    }

    function showDashboard() {
        loginScreen.style.display = 'none';
        dashboardScreen.style.display = 'block';
        startSessionTimer();
        loadJobs();
        startCleanupInterval();
    }

    // --- Toggle Password Visibility ---
    togglePassword.addEventListener('click', () => {
        const type = secretCodeInput.getAttribute('type') === 'password' ? 'text' : 'password';
        secretCodeInput.setAttribute('type', type);
        const icon = togglePassword.querySelector('i');
        icon.classList.toggle('fa-eye');
        icon.classList.toggle('fa-eye-slash');
    });

    // --- Data Loading ---
    async function loadJobs() {
        tableLoading.style.display = 'block';
        tableEmpty.style.display = 'none';
        tableError.style.display = 'none';
        jobsTableBody.innerHTML = '';

        try {
            const { data, error } = await window.supabase
                .from(SUPABASE_CONFIG.tableName)
                .select('*')
                .order('upload_date', { ascending: false });

            if (error) throw error;

            allJobs = data || [];
            updateStats();
            renderTable(allJobs);
            tableLoading.style.display = 'none';

            if (allJobs.length === 0) {
                tableEmpty.style.display = 'block';
            }

            jobCount.textContent = `${allJobs.length} job${allJobs.length !== 1 ? 's' : ''}`;
        } catch (error) {
            console.error('Failed to load jobs:', error);
            tableLoading.style.display = 'none';
            tableError.style.display = 'block';
            tableErrorMsg.textContent = `Failed to load jobs: ${error.message}`;
            showToast('Failed to load print jobs.', 'error');
        }
    }

    // --- Statistics ---
    function updateStats() {
        const now = new Date();
        const oneHourFromNow = new Date(now.getTime() + 60 * 60 * 1000);

        const total = allJobs.length;
        const pending = allJobs.filter((j) => j.status === 'pending' && new Date(j.expires_at) > now).length;
        const printed = allJobs.filter((j) => j.status === 'printed').length;
        const expiringSoon = allJobs.filter((j) => {
            const expires = new Date(j.expires_at);
            return j.status === 'pending' && expires > now && expires <= oneHourFromNow;
        }).length;

        // Animate stat changes
        animateValue(statTotal, total);
        animateValue(statPending, pending);
        animateValue(statPrinted, printed);
        animateValue(statExpired, expiringSoon);
    }

    function animateValue(element, newValue) {
        const startValue = parseInt(element.textContent) || 0;
        if (startValue === newValue) {
            element.textContent = newValue;
            return;
        }
        const duration = 400;
        const startTime = performance.now();

        function update(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3); // Ease out cubic
            const current = Math.round(startValue + (newValue - startValue) * eased);
            element.textContent = current;
            if (progress < 1) {
                requestAnimationFrame(update);
            } else {
                element.textContent = newValue;
            }
        }
        requestAnimationFrame(update);
    }

    // --- Table Rendering ---
    function renderTable(jobs) {
        jobsTableBody.innerHTML = '';

        if (jobs.length === 0) {
            tableEmpty.style.display = 'block';
            jobCount.textContent = '0 jobs';
            return;
        }

        tableEmpty.style.display = 'none';
        const now = new Date();

        jobs.forEach((job, index) => {
            const expiresAt = new Date(job.expires_at);
            const isExpired = expiresAt <= now;
            const uploadDate = new Date(job.upload_date);

            const row = document.createElement('tr');
            if (isExpired && job.status !== 'printed') {
                row.classList.add('row-expired');
            }

            const statusClass = isExpired && job.status !== 'printed' ? 'expired' : job.status;
            const statusLabel =
                isExpired && job.status !== 'printed' ?
                    'Expired' :
                    job.status === 'printed' ?
                        'Printed' :
                        'Pending';

            row.innerHTML = `
                        <td>${index + 1}</td>
                        <td title="${escapeHtml(job.customer_name)}">${escapeHtml(truncate(job.customer_name, 20))}</td>
                        <td>${job.whatsapp ? escapeHtml(job.whatsapp) : '<span style="color: var(--text-muted);">—</span>'}</td>
                        <td title="${escapeHtml(job.file_name)}">${escapeHtml(truncate(job.file_name, 25))}</td>
                        <td>${formatDateTime(uploadDate)}</td>
                        <td>${formatDateTime(expiresAt)}</td>
                        <td><span class="job-status ${statusClass}">${statusLabel}</span></td>
                        <td>
                            <div class="action-btns">
                                <button class="btn-action view" data-id="${job.id}" title="View Details">
                                    <i class="fa-solid fa-eye"></i>
                                </button>
                                <button class="btn-action print" data-id="${job.id}" title="Print">
                                    <i class="fa-solid fa-print"></i>
                                </button>
                                <button class="btn-action download" data-id="${job.id}" title="Download">
                                    <i class="fa-solid fa-download"></i>
                                </button>
                                <button class="btn-action delete" data-id="${job.id}" title="Delete">
                                    <i class="fa-solid fa-trash"></i>
                                </button>
                            </div>
                        </td>
                    `;

            jobsTableBody.appendChild(row);
        });

        // Attach event listeners to action buttons
        jobsTableBody.querySelectorAll('.btn-action.view').forEach((btn) => {
            btn.addEventListener('click', () => handleView(btn.getAttribute('data-id')));
        });
        jobsTableBody.querySelectorAll('.btn-action.print').forEach((btn) => {
            btn.addEventListener('click', () => handlePrint(btn.getAttribute('data-id')));
        });
        jobsTableBody.querySelectorAll('.btn-action.download').forEach((btn) => {
            btn.addEventListener('click', () => handleDownload(btn.getAttribute('data-id')));
        });
        jobsTableBody.querySelectorAll('.btn-action.delete').forEach((btn) => {
            btn.addEventListener('click', () => handleDeleteClick(btn.getAttribute('data-id')));
        });

        jobCount.textContent = `${jobs.length} job${jobs.length !== 1 ? 's' : ''}`;
    }

    // --- Helper Functions ---
    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    function truncate(str, maxLen) {
        if (str.length <= maxLen) return str;
        return str.substring(0, maxLen - 3) + '...';
    }

    function formatDateTime(date) {
        if (!date || isNaN(date.getTime())) return '—';
        const options = {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        };
        return date.toLocaleDateString('en-US', options);
    }

    function findJobById(id) {
        return allJobs.find((job) => job.id === id) || null;
    }

    // --- Search ---
    function handleSearch() {
        const query = searchInput.value.trim().toLowerCase();

        if (query.length === 0) {
            btnClearSearch.style.display = 'none';
            renderTable(allJobs);
            updateStats();
            return;
        }

        btnClearSearch.style.display = 'flex';
        const filtered = allJobs.filter((job) => {
            return (
                (job.customer_name && job.customer_name.toLowerCase().includes(query)) ||
                (job.whatsapp && job.whatsapp.toLowerCase().includes(query)) ||
                (job.file_name && job.file_name.toLowerCase().includes(query))
            );
        });

        renderTable(filtered);
        // Update stats based on all jobs, not filtered
        updateStats();
    }

    // --- Actions ---
    function handleView(jobId) {
        const job = findJobById(jobId);
        if (!job) {
            showToast('Job not found.', 'error');
            return;
        }
        currentViewJob = job;

        const uploadDate = new Date(job.upload_date);
        const expiresAt = new Date(job.expires_at);

        modalBody.innerHTML = `
                    <div class="detail-row">
                        <span class="detail-label">Customer Name</span>
                        <span class="detail-value">${escapeHtml(job.customer_name)}</span>
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">WhatsApp</span>
                        <span class="detail-value">${job.whatsapp ? escapeHtml(job.whatsapp) : 'Not provided'}</span>
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">File Name</span>
                        <span class="detail-value">${escapeHtml(job.file_name)}</span>
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">Upload Date</span>
                        <span class="detail-value">${formatDateTime(uploadDate)}</span>
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">Expires At</span>
                        <span class="detail-value">${formatDateTime(expiresAt)}</span>
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">Status</span>
                        <span class="detail-value" style="text-transform: capitalize;">${job.status}</span>
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">File URL</span>
                        <span class="detail-value" style="font-size: 0.75rem;">
                            <a href="${escapeHtml(job.file_url)}" target="_blank" style="color: var(--accent); word-break: break-all;">
                                ${escapeHtml(truncate(job.file_url, 50))}
                            </a>
                        </span>
                    </div>
                `;

        viewModal.style.display = 'flex';
    }
// print function starrt from their
async function handlePrint(jobId) {
    const job = findJobById(jobId);
    if (!job) return;

    try {

        const response = await fetch(job.file_url);
        const blob = await response.blob();

        const blobUrl = URL.createObjectURL(blob);

        const win = window.open(blobUrl, "_blank");

        if (!win) {
            showToast("Please allow popups.", "warning");
            return;
        }

        win.onload = () => {
            setTimeout(() => {
                win.focus();
                win.print();

                updateJobStatus(jobId, "printed");

                setTimeout(() => {
                    URL.revokeObjectURL(blobUrl);
                }, 30000);

            }, 1000);
        };

    } catch (err) {
        console.error(err);
        showToast(err.message, "error");
    }
}
//download function start
    async function handleDownload(jobId) {
        const job = findJobById(jobId);
        if (!job) {
            showToast('Job not found.', 'error');
            return;
        }

        try {
            showToast('Preparing download...', 'info', 2000);

            // Fetch as blob → same‑origin URL → download attribute works
            const response = await fetch(job.file_url);
            if (!response.ok) throw new Error('File not accessible');
            const blob = await response.blob();
            const blobUrl = URL.createObjectURL(blob);

            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = job.file_name;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            // Clean up
            setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);

            showToast(`Download started: "${job.file_name}"`, 'success');
        } catch (error) {
            console.error('Download failed:', error);
            showToast(`Download failed: ${error.message}`, 'error');
        }
    }

    function handleDeleteClick(jobId) {
        const job = findJobById(jobId);
        if (!job) {
            showToast('Job not found.', 'error');
            return;
        }
        currentDeleteJob = job;
        deleteJobInfo.textContent = `File: ${job.file_name} | Customer: ${job.customer_name}`;
        deleteModal.style.display = 'flex';
    }

    async function handleDeleteConfirm() {
        if (!currentDeleteJob) return;

        const job = currentDeleteJob;
        deleteModal.style.display = 'none';

        try {
            // Delete from storage
            if (job.storage_path) {
                const { error: storageError } = await window.supabase.storage
                    .from(SUPABASE_CONFIG.bucketName)
                    .remove([job.storage_path]);

                if (storageError) {
                    console.warn('Storage deletion warning:', storageError.message);
                }
            }

            // Delete from database
            const { error: dbError } = await window.supabase
                .from(SUPABASE_CONFIG.tableName)
                .delete()
                .eq('id', job.id);

            if (dbError) throw dbError;

            // Remove from local state
            allJobs = allJobs.filter((j) => j.id !== job.id);
            updateStats();
            handleSearch(); // Re-render with current search filter
            showToast(`Job "${job.file_name}" deleted successfully.`, 'success');
        } catch (error) {
            console.error('Delete failed:', error);
            showToast(`Failed to delete job: ${error.message}`, 'error');
        }

        currentDeleteJob = null;
    }

    async function updateJobStatus(jobId, newStatus) {
        try {
            const { error } = await window.supabase
                .from(SUPABASE_CONFIG.tableName)
                .update({ status: newStatus })
                .eq('id', jobId);

            if (error) throw error;

            // Update local state
            const job = allJobs.find((j) => j.id === jobId);
            if (job) {
                job.status = newStatus;
                updateStats();
                handleSearch();
            }
        } catch (error) {
            console.warn('Status update failed:', error.message);
        }
    }

    // --- Modals ---
    function hideModals() {
        viewModal.style.display = 'none';
        deleteModal.style.display = 'none';
        currentViewJob = null;
        currentDeleteJob = null;
    }

    // --- Cleanup Expired Jobs ---
    async function cleanupExpiredJobs() {
        try {
            const now = new Date().toISOString();
            const { data: expiredJobs, error } = await window.supabase
                .from(SUPABASE_CONFIG.tableName)
                .select('id, storage_path')
                .lt('expires_at', now);

            if (error) {
                console.warn('Cleanup query failed:', error.message);
                return;
            }

            if (expiredJobs && expiredJobs.length > 0) {
                const storagePaths = expiredJobs.map((job) => job.storage_path).filter(Boolean);
                const jobIds = expiredJobs.map((job) => job.id);

                // Delete from storage
                if (storagePaths.length > 0) {
                    const { error: storageError } = await window.supabase.storage
                        .from(SUPABASE_CONFIG.bucketName)
                        .remove(storagePaths);

                    if (storageError) {
                        console.warn('Storage cleanup warning:', storageError.message);
                    }
                }

                // Delete from database
                const { error: dbError } = await window.supabase
                    .from(SUPABASE_CONFIG.tableName)
                    .delete()
                    .in('id', jobIds);

                if (dbError) {
                    console.warn('Database cleanup warning:', dbError.message);
                }

                // Remove from local state
                const deletedIds = new Set(jobIds);
                allJobs = allJobs.filter((j) => !deletedIds.has(j.id));
                updateStats();
                handleSearch();

                console.log(`Auto-cleaned ${expiredJobs.length} expired job(s).`);
            }
        } catch (err) {
            console.warn('Cleanup error:', err.message);
        }
    }

    function startCleanupInterval() {
        if (cleanupInterval) clearInterval(cleanupInterval);
        // Run immediately
        cleanupExpiredJobs();
        // Then run periodically
        cleanupInterval = setInterval(cleanupExpiredJobs, CLEANUP_INTERVAL_MS);
    }

    // --- Event Listeners ---

    // Login form
    loginForm.addEventListener('submit', handleLogin);

    // Logout
    btnLogout.addEventListener('click', handleLogout);

    // Refresh
    btnRefresh.addEventListener('click', () => {
        loadJobs().then(() => {
            showToast('Data refreshed.', 'info', 2000);
        });
    });

    // Search
    searchInput.addEventListener('input', handleSearch);
    btnClearSearch.addEventListener('click', () => {
        searchInput.value = '';
        btnClearSearch.style.display = 'none';
        renderTable(allJobs);
        updateStats();
        searchInput.focus();
    });

    // Retry button
    btnRetry.addEventListener('click', loadJobs);

    // Modal close buttons
    btnCloseModal.addEventListener('click', hideModals);
    viewModal.addEventListener('click', (e) => {
        if (e.target === viewModal) hideModals();
    });
    deleteModal.addEventListener('click', (e) => {
        if (e.target === deleteModal) hideModals();
    });
    btnCloseDeleteModal.addEventListener('click', () => {
        deleteModal.style.display = 'none';
        currentDeleteJob = null;
    });
    btnCancelDelete.addEventListener('click', () => {
        deleteModal.style.display = 'none';
        currentDeleteJob = null;
    });

    // Modal action buttons
    btnModalDownload.addEventListener('click', () => {
        if (currentViewJob) {
            handleDownload(currentViewJob.id);
            hideModals();
        }
    });
    btnModalPrint.addEventListener('click', () => {
        if (currentViewJob) {
            handlePrint(currentViewJob.id);
            hideModals();
        }
    });
    document.querySelectorAll('.btn-modal-close-action').forEach((btn) => {
        btn.addEventListener('click', hideModals);
    });

    // Delete confirmation
    btnConfirmDelete.addEventListener('click', handleDeleteConfirm);

    // Keyboard shortcut: Escape to close modals
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            hideModals();
        }
    });

    // --- Initialization ---
    function init() {
        const session = getSession();

        if (session) {
            showDashboard();
        } else {
            showLoginScreen();
        }
    }

    // Check if Supabase is available
    if (!window.supabase) {
        showToast('Supabase client not initialized. Check config.js.', 'error', 8000);
        console.error('Supabase client not found. Ensure js/config.js is loaded before js/admin.js');
    }

    init();
    console.log('Admin dashboard initialized.');
})();