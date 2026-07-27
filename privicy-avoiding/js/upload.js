// ============================================
// Customer Upload Page Logic
// ============================================

(function () {
    'use strict';

    // --- DOM Elements ---
    const uploadForm = document.getElementById('uploadForm');
    const customerNameInput = document.getElementById('customerName');
    const whatsappNumberInput = document.getElementById('whatsappNumber');
    const dropZone = document.getElementById('dropZone');
    const fileInput = document.getElementById('fileInput');
    const fileListContainer = document.getElementById('fileList');
    const progressContainer = document.getElementById('progressContainer');
    const progressFill = document.getElementById('progressFill');
    const progressPercent = document.getElementById('progressPercent');
    const progressStatus = document.getElementById('progressStatus');
    const submitBtn = document.getElementById('submitBtn');
    const btnSpinner = document.getElementById('btnSpinner');
    const nameError = document.getElementById('nameError');
    const whatsappError = document.getElementById('whatsappError');
    const toastContainer = document.getElementById('toastContainer');

    // --- State ---
    let selectedFiles = [];
    const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
    const ALLOWED_EXTENSIONS = [
        'pdf',
        'doc',
        'docx',
        'xls',
        'xlsx',
        'ppt',
        'pptx',
        'txt',
        'jpg',
        'jpeg',
        'png',
        'webp',
    ];

    // --- Toast System ---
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

        // Close button handler
        const closeBtn = toast.querySelector('.toast-close');
        closeBtn.addEventListener('click', () => removeToast(toast));

        // Auto-remove
        const timer = setTimeout(() => removeToast(toast), duration);
        toast._timer = timer;

        // Pause timer on hover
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
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        });
    }

    // --- Utility Functions ---
    function formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    function getFileExtension(filename) {
        return filename.split('.').pop().toLowerCase();
    }

    function getFileIconClass(extension) {
        const iconMap = {
            pdf: 'pdf',
            jpg: 'image',
            jpeg: 'image',
            png: 'image',
            webp: 'image',
            doc: 'doc',
            docx: 'doc',
            txt: 'doc',
            xls: 'sheet',
            xlsx: 'sheet',
            ppt: 'presentation',
            pptx: 'presentation',
        };
        return iconMap[extension] || 'doc';
    }

    function getFileTypeIcon(extension) {
        const iconMap = {
            pdf: 'fa-file-pdf',
            jpg: 'fa-file-image',
            jpeg: 'fa-file-image',
            png: 'fa-file-image',
            webp: 'fa-file-image',
            doc: 'fa-file-word',
            docx: 'fa-file-word',
            txt: 'fa-file-lines',
            xls: 'fa-file-excel',
            xlsx: 'fa-file-excel',
            ppt: 'fa-file-powerpoint',
            pptx: 'fa-file-powerpoint',
        };
        return iconMap[extension] || 'fa-file';
    }

    function sanitizeFileName(filename) {
        // Replace spaces and special characters for safe storage
        const name = filename.replace(/\.[^.]+$/, '');
        const ext = getFileExtension(filename);
        const sanitized = name
            .replace(/[^a-zA-Z0-9_-]/g, '_')
            .replace(/_+/g, '_')
            .replace(/^_|_$/g, '')
            .substring(0, 80);
        return `${sanitized}.${ext}`;
    }

    // --- File Validation ---
    function validateFiles(files) {
        const errors = [];
        const validFiles = [];

        for (const file of files) {
            const ext = getFileExtension(file.name);

            if (!ALLOWED_EXTENSIONS.includes(ext)) {
                errors.push(`"${file.name}" - Unsupported file type (.${ext})`);
                continue;
            }

            if (file.size > MAX_FILE_SIZE) {
                errors.push(`"${file.name}" - File too large (${formatFileSize(file.size)})`);
                continue;
            }

            if (file.size === 0) {
                errors.push(`"${file.name}" - File is empty`);
                continue;
            }

            // Check for duplicates
            const isDuplicate = selectedFiles.some(
                (f) => f.name === file.name && f.size === file.size
            );
            if (isDuplicate) {
                errors.push(`"${file.name}" - Already added`);
                continue;
            }

            validFiles.push(file);
        }

        return { validFiles, errors };
    }

    // --- File List Rendering ---
    function renderFileList() {
        fileListContainer.innerHTML = '';

        if (selectedFiles.length === 0) {
            fileListContainer.style.display = 'none';
            updateSubmitButton();
            return;
        }

        fileListContainer.style.display = 'flex';

        selectedFiles.forEach((file, index) => {
            const ext = getFileExtension(file.name);
            const iconClass = getFileIconClass(ext);
            const iconType = getFileTypeIcon(ext);

            const fileItem = document.createElement('div');
            fileItem.className = 'file-item';
            fileItem.innerHTML = `
                        <div class="file-item-icon ${iconClass}">
                            <i class="fa-solid ${iconType}"></i>
                        </div>
                        <div class="file-item-info">
                            <span class="file-item-name" title="${file.name}">${file.name}</span>
                            <span class="file-item-size">${formatFileSize(file.size)}</span>
                        </div>
                        <button class="file-item-remove" data-index="${index}" title="Remove file" type="button">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>
                    `;

            fileListContainer.appendChild(fileItem);
        });

        // Add remove handlers
        fileListContainer.querySelectorAll('.file-item-remove').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const index = parseInt(btn.getAttribute('data-index'));
                removeFile(index);
            });
        });

        updateSubmitButton();
    }

    function removeFile(index) {
        selectedFiles.splice(index, 1);
        renderFileList();
        // Reset file input so the same file can be re-selected if needed
        fileInput.value = '';
    }

    function addFiles(files) {
        const { validFiles, errors } = validateFiles(files);

        // Show errors
        errors.forEach((err) => showToast(err, 'warning', 4000));

        if (validFiles.length > 0) {
            selectedFiles = [...selectedFiles, ...validFiles];
            renderFileList();
            showToast(`${validFiles.length} file(s) added successfully`, 'success', 2500);
        }

        // Reset file input
        fileInput.value = '';
    }

    function updateSubmitButton() {
        const hasName = customerNameInput.value.trim().length > 0;
        const hasFiles = selectedFiles.length > 0;

        if (hasName && hasFiles) {
            submitBtn.disabled = false;
        } else {
            submitBtn.disabled = true;
        }
    }

    // --- Form Validation ---
    function validateName() {
        const name = customerNameInput.value.trim();
        if (!name) {
            nameError.textContent = 'Please enter your name.';
            return false;
        }
        if (name.length < 2) {
            nameError.textContent = 'Name must be at least 2 characters.';
            return false;
        }
        nameError.textContent = '';
        return true;
    }

    function validateWhatsApp() {
        const number = whatsappNumberInput.value.trim();
        if (number && !/^[\d\s\-+()]{7,20}$/.test(number)) {
            whatsappError.textContent = 'Please enter a valid phone number.';
            return false;
        }
        whatsappError.textContent = '';
        return true;
    }

    // --- Upload Logic ---
    async function uploadFiles() {
        const customerName = customerNameInput.value.trim();
        const whatsapp = whatsappNumberInput.value.trim() || null;

        if (!validateName()) return;
        if (!validateWhatsApp()) return;
        if (selectedFiles.length === 0) {
            showToast('Please select at least one file.', 'warning');
            return;
        }

        // Show progress
        progressContainer.style.display = 'block';
        submitBtn.disabled = true;
        btnSpinner.style.display = 'inline-flex';
        progressFill.style.width = '0%';
        progressPercent.textContent = '0%';
        progressStatus.textContent = 'Preparing files...';

        const totalFiles = selectedFiles.length;
        let uploadedCount = 0;
        let failedCount = 0;
        const uploadedRecords = [];

        for (let i = 0; i < selectedFiles.length; i++) {
            const file = selectedFiles[i];
            const timestamp = Date.now();
            const sanitizedName = sanitizeFileName(file.name);
            const storagePath = `${timestamp}_${sanitizedName}`;

            progressStatus.textContent = `Uploading ${file.name}... (${i + 1} of ${totalFiles})`;

            try {
                // Upload file to Supabase Storage
                const { data: uploadData, error: uploadError } = await window.supabase.storage
                    .from(SUPABASE_CONFIG.bucketName)
                    .upload(storagePath, file, {
                        cacheControl: '3600',
                        upsert: false,
                    });

                if (uploadError) throw uploadError;

                // Get public URL
                const { data: urlData } = window.supabase.storage
                    .from(SUPABASE_CONFIG.bucketName)
                    .getPublicUrl(storagePath);

                const fileUrl = urlData?.publicUrl || '';

                // Calculate expiry (12 hours from now)
                const now = new Date();
                const expiresAt = new Date(now.getTime() + 12 * 60 * 60 * 1000);

                // Insert record into print_jobs table
                const { data: insertData, error: insertError } = await window.supabase
                    .from(SUPABASE_CONFIG.tableName)
                    .insert([
                        {
                            customer_name: customerName,
                            whatsapp: whatsapp,
                            file_name: file.name,
                            file_url: fileUrl,
                            storage_path: storagePath,
                            upload_date: now.toISOString(),
                            expires_at: expiresAt.toISOString(),
                            status: 'pending',
                        },
                    ])
                    .select();

                if (insertError) throw insertError;

                uploadedRecords.push(insertData?.[0] || {});
                uploadedCount++;
            } catch (error) {
                console.error(`Failed to upload "${file.name}":`, error);
                failedCount++;
                showToast(`Failed to upload "${file.name}": ${error.message}`, 'error', 5000);
            }

            // Update progress
            const percent = Math.round(((i + 1) / totalFiles) * 100);
            progressFill.style.width = `${percent}%`;
            progressPercent.textContent = `${percent}%`;
        }

        // Final progress update
        progressFill.style.width = '100%';
        progressPercent.textContent = '100%';
        progressStatus.textContent =
            failedCount === 0 ?
            `All ${uploadedCount} file(s) uploaded successfully!` :
            `${uploadedCount} uploaded, ${failedCount} failed.`;

        // Reset UI
        btnSpinner.style.display = 'none';
        submitBtn.disabled = false;

        if (uploadedCount > 0) {
            showToast(
                `Successfully uploaded ${uploadedCount} file(s)! Your documents will be available for 12 hours.`,
                'success',
                6000
            );
            // Clear form
            customerNameInput.value = '';
            whatsappNumberInput.value = '';
            selectedFiles = [];
            renderFileList();
            fileInput.value = '';
            updateSubmitButton();
        }

        // Hide progress after a delay
        setTimeout(() => {
            progressContainer.style.display = 'none';
            progressFill.style.width = '0%';
            progressPercent.textContent = '0%';
        }, 4000);
    }

    // --- Event Listeners ---

    // Form submission
    uploadForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        await uploadFiles();
    });

    // Name input
    customerNameInput.addEventListener('input', () => {
        validateName();
        updateSubmitButton();
    });
    customerNameInput.addEventListener('blur', validateName);

    // WhatsApp input
    whatsappNumberInput.addEventListener('input', validateWhatsApp);
    whatsappNumberInput.addEventListener('blur', validateWhatsApp);

    // Drop zone click
    dropZone.addEventListener('click', () => {
        fileInput.click();
    });

    // File input change
    fileInput.addEventListener('change', () => {
        if (fileInput.files && fileInput.files.length > 0) {
            addFiles(Array.from(fileInput.files));
        }
    });

    // Drag and drop events
    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropZone.classList.add('drag-over');
    });

    dropZone.addEventListener('dragleave', (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropZone.classList.remove('drag-over');
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropZone.classList.remove('drag-over');

        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            addFiles(Array.from(e.dataTransfer.files));
        }
    });

    // Global paste support (Ctrl+V for files)
    document.addEventListener('paste', (e) => {
        const items = e.clipboardData?.items;
        if (!items) return;

        const files = [];
        for (const item of items) {
            if (item.kind === 'file') {
                const file = item.getAsFile();
                if (file) files.push(file);
            }
        }

        if (files.length > 0) {
            e.preventDefault();
            addFiles(files);
            showToast(`${files.length} file(s) pasted from clipboard`, 'info', 2500);
        }
    });

    // --- Initial Setup ---
    updateSubmitButton();
    renderFileList();

    // --- Cleanup expired files on page load (background task) ---
    async function cleanupExpiredJobs() {
        try {
            const now = new Date().toISOString();
            const { data: expiredJobs, error } = await window.supabase
                .from(SUPABASE_CONFIG.tableName)
                .select('id, storage_path')
                .lt('expires_at', now);

            if (error) {
                console.warn('Background cleanup check failed:', error.message);
                return;
            }

            if (expiredJobs && expiredJobs.length > 0) {
                const storagePaths = expiredJobs
                    .map((job) => job.storage_path)
                    .filter(Boolean);
                const jobIds = expiredJobs.map((job) => job.id);

                // Delete from storage
                if (storagePaths.length > 0) {
                    await window.supabase.storage
                        .from(SUPABASE_CONFIG.bucketName)
                        .remove(storagePaths);
                }

                // Delete from database
                await window.supabase
                    .from(SUPABASE_CONFIG.tableName)
                    .delete()
                    .in('id', jobIds);

                console.log(`Cleaned up ${expiredJobs.length} expired job(s) on page load.`);
            }
        } catch (err) {
            console.warn('Background cleanup error:', err.message);
        }
    }

    // Run cleanup on load
    if (window.supabase) {
        cleanupExpiredJobs();
    }

    console.log('Upload page initialized.');
})();