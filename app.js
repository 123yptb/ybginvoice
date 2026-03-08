document.addEventListener('DOMContentLoaded', () => {
    lucide.createIcons();

    const state = {
        items: [{ id: generateId(), desc: '', qty: 1, unit: 'pcs', price: 0 }],
        currency: '₹',
        documentType: 'Invoice'
    };

    const syncInputs = document.querySelectorAll('[data-sync]');
    const itemsContainer = document.getElementById('items-container');
    const addItemBtn = document.getElementById('add-item-btn');
    const taxRateInput = document.getElementById('taxRate');
    const discountRateInput = document.getElementById('discountRate');
    const discountTypeSelect = document.getElementById('discountType');
    const currencySelect = document.getElementById('currencySymbol');
    const documentTypeSelect = document.getElementById('documentType');
    const previewDocumentType = document.getElementById('preview-document-type');
    const printBtn = document.getElementById('print-btn');
    const invoicePreview = document.getElementById('invoice-preview');
    const appLayout = document.getElementById('app-layout');

    const previewItemsBody = document.getElementById('preview-items-body');
    const previewSubtotal = document.getElementById('preview-subtotal');
    const previewTaxRow = document.getElementById('preview-tax-row');
    const previewTaxLabel = document.getElementById('preview-tax-label');
    const previewTaxAmount = document.getElementById('preview-tax-amount');
    const previewDiscountRow = document.getElementById('preview-discount-row');
    const previewDiscountLabel = document.getElementById('preview-discount-label');
    const previewDiscountAmount = document.getElementById('preview-discount-amount');
    const previewSubtotalRow = document.getElementById('preview-subtotal-row');
    const previewTotalRow = document.getElementById('preview-total-row');
    const previewTotal = document.getElementById('preview-total');
    const previewInvoiceTime = document.getElementById('preview-invoice-time');
    const cashReceivedInput = document.getElementById('cashReceived');
    const changeDueInput = document.getElementById('changeDue');
    const previewCashAmount = document.getElementById('preview-cash-amount');
    const previewChangeAmount = document.getElementById('preview-change-amount');
    const transactionIdInput = document.getElementById('transactionId');

    const regLogoInput = document.getElementById('reg-company-logo');
    const regLogoPreview = document.getElementById('reg-logo-preview');
    const editorLogoInput = document.getElementById('company-logo-input');
    const editorLogoPreview = document.getElementById('editor-logo-preview');
    const previewLogoContainer = document.getElementById('preview-logo-container');
    const previewLogo = document.getElementById('preview-logo');

    const itemEditorTemplate = document.getElementById('item-editor-template');
    const itemPreviewTemplate = document.getElementById('item-preview-template');

    const today = new Date().toISOString().split('T')[0];
    document.getElementById('invoiceDate').value = today;

    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    document.getElementById('dueDate').value = nextWeek.toISOString().split('T')[0];

    function generateId() { return Math.random().toString(36).substr(2, 9); }
    function formatMoney(amount) { return `${state.currency}${amount.toFixed(2)}`; }

    function setupInputSync() {
        syncInputs.forEach(input => {
            const previewId = input.dataset.sync;
            const standardPreviewEl = document.getElementById(`preview-${previewId}`);

            if (standardPreviewEl) {
                syncText(input, standardPreviewEl);
                input.addEventListener('input', () => syncText(input, standardPreviewEl));
            }
        });
    }

    // Current Drive File ID if we are editing an existing Google Drive saved invoice
    let currentDriveFileId = null;

    async function saveData() {
        const data = {
            state: state,
            inputs: {}
        };
        syncInputs.forEach(input => {
            data.inputs[input.id] = input.value;
        });
        data.inputs['taxRate'] = taxRateInput.value;
        data.inputs['discountRate'] = discountRateInput.value;
        data.inputs['discountType'] = discountTypeSelect ? discountTypeSelect.value : 'percent';
        data.inputs['currencySymbol'] = currencySelect.value;
        data.inputs['documentType'] = documentTypeSelect.value;
        data.inputs['invoiceTime'] = previewInvoiceTime ? previewInvoiceTime.textContent : '';
        data.inputs['cashReceived'] = cashReceivedInput ? cashReceivedInput.value : '0';

        // Save to local storage as backup / unauthenticated user
        localStorage.setItem('invoiceData', JSON.stringify(data));

        // If authenticated with Google, save to Drive
        if (typeof gapi !== 'undefined' && gapi.client && gapi.client.getToken() !== null) {
            const fileIdOrFalse = await saveInvoiceToDrive(currentDriveFileId || Date.now().toString(), data);
            if (fileIdOrFalse) {
                currentDriveFileId = fileIdOrFalse; // Keep tracking the same file
            }
        }
    }

    function loadData() {
        const stored = localStorage.getItem('invoiceData');
        if (stored) {
            try {
                const data = JSON.parse(stored);
                if (data.state) {
                    state.items = data.state.items;
                    state.currency = data.state.currency;
                    if (data.state.userProfile) {
                        state.userProfile = data.state.userProfile;
                        if (state.userProfile.logo) {
                            updateLogoPreview(state.userProfile.logo);
                        }
                    }
                }
                if (data.inputs) {
                    syncInputs.forEach(input => {
                        if (data.inputs[input.id] !== undefined) {
                            input.value = data.inputs[input.id];
                        }
                    });
                    if (data.inputs['taxRate'] !== undefined) taxRateInput.value = data.inputs['taxRate'];
                    if (data.inputs['discountRate'] !== undefined) discountRateInput.value = data.inputs['discountRate'];
                    if (data.inputs['discountType'] !== undefined && discountTypeSelect) {
                        discountTypeSelect.value = data.inputs['discountType'];
                    }
                    if (data.inputs['cashReceived'] !== undefined) {
                        cashReceivedInput.value = data.inputs['cashReceived'];
                    }
                    if (data.inputs['taxRate'] !== undefined) taxRateInput.value = data.inputs['taxRate'];
                    if (data.inputs['discountRate'] !== undefined) discountRateInput.value = data.inputs['discountRate'];
                    if (data.inputs['currencySymbol'] !== undefined) currencySelect.value = data.inputs['currencySymbol'];
                    // Default to Invoice on load, intentionally ignoring saved documentType
                    documentTypeSelect.value = 'Invoice';
                    state.documentType = 'Invoice';

                    if (previewDocumentType) previewDocumentType.textContent = 'INVOICE';
                    if (invoicePreview) invoicePreview.classList.remove('layout-receipt');
                    if (appLayout) appLayout.classList.remove('layout-receipt');
                }
            } catch (e) {
                console.error("Failed to parse stored data", e);
            }
        }
    }

    // --- Registration Logic ---
    const registrationModal = document.getElementById('registration-modal');
    const registrationForm = document.getElementById('registration-form');
    const editProfileBtn = document.getElementById('edit-profile-btn');
    const closeProfileBtn = document.getElementById('close-profile-btn');
    const profileModalTitle = document.getElementById('profile-modal-title');
    const profileModalDesc = document.getElementById('profile-modal-desc');
    const profileSubmitBtn = document.getElementById('profile-submit-btn');

    // Check if profile exists and prompt if not
    function checkRegistration() {
        if (!state.userProfile) {
            if (profileModalTitle) profileModalTitle.textContent = 'Welcome to Invoice Creator';
            if (profileModalDesc) profileModalDesc.textContent = "Let's set up your company profile to get started.";
            if (closeProfileBtn) closeProfileBtn.style.display = 'block';
            if (profileSubmitBtn) profileSubmitBtn.innerHTML = 'Complete Registration <i data-lucide="arrow-right"></i>';
            registrationModal.classList.remove('hidden');
            lucide.createIcons();
        } else {
            registrationModal.classList.add('hidden');
        }
    }

    if (editProfileBtn) {
        editProfileBtn.addEventListener('click', () => {
            if (state.userProfile) {
                document.getElementById('reg-company-name').value = state.userProfile.companyName || '';
                document.getElementById('reg-email').value = state.userProfile.email || '';
                document.getElementById('reg-phone').value = state.userProfile.phone || '';
                document.getElementById('reg-address').value = state.userProfile.address || '';
                document.getElementById('reg-username').value = state.userProfile.username || '';
                if (state.userProfile.logo) {
                    updateLogoPreview(state.userProfile.logo);
                }
            }
            if (profileModalTitle) profileModalTitle.textContent = 'Edit Profile';
            if (profileModalDesc) profileModalDesc.textContent = 'Update your company details.';
            if (closeProfileBtn) closeProfileBtn.style.display = 'block';
            if (profileSubmitBtn) profileSubmitBtn.innerHTML = 'Save Profile <i data-lucide="check"></i>';
            registrationModal.classList.remove('hidden');
            lucide.createIcons();
        });
    }

    if (closeProfileBtn) {
        closeProfileBtn.addEventListener('click', () => {
            registrationModal.classList.add('hidden');
        });
    }

    if (registrationForm) {
        registrationForm.addEventListener('submit', (e) => {
            e.preventDefault();

            const profile = {
                companyName: document.getElementById('reg-company-name').value,
                email: document.getElementById('reg-email').value,
                phone: document.getElementById('reg-phone').value,
                address: document.getElementById('reg-address').value,
                username: document.getElementById('reg-username').value
            };

            state.userProfile = profile;
            registrationModal.classList.add('hidden');

            // Handle logo sync if registration had a logo
            if (profile.logo) {
                updateLogoPreview(profile.logo);
            }

            // Auto fill these details into the current active invoice if it's empty
            const compNameInput = document.getElementById('companyName');
            const compDetailsInput = document.getElementById('companyDetails');

            if (!compNameInput.value) {
                compNameInput.value = profile.companyName;
                compNameInput.dispatchEvent(new Event('input')); // trigger sync
            }
            if (!compDetailsInput.value) {
                compDetailsInput.value = `${profile.address}\n${profile.email} | ${profile.phone}`;
                compDetailsInput.dispatchEvent(new Event('input')); // trigger sync
            }

            saveData();
        });
    }

    // --- Logo Handling Logic ---
    function handleLogoUpload(input, previewBox) {
        const file = input.files[0];
        if (!file) return;

        // Check file size (recommend < 1MB for Base64 storage)
        if (file.size > 1024 * 1024) {
            alert('Logo is quite large! For best performance, please use an image under 1MB.');
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            const base64 = e.target.result;
            updateLogoPreview(base64);

            // Update state
            if (!state.userProfile) state.userProfile = {};
            state.userProfile.logo = base64;
            saveData();
        };
        reader.readAsDataURL(file);
    }

    function updateLogoPreview(base64) {
        const html = `<img src="${base64}" alt="Logo preview">`;
        if (regLogoPreview) regLogoPreview.innerHTML = html;
        if (editorLogoPreview) editorLogoPreview.innerHTML = html;

        if (previewLogo && previewLogoContainer) {
            previewLogo.src = base64;
            previewLogoContainer.classList.remove('hidden');
        }
    }

    if (regLogoPreview) {
        regLogoPreview.addEventListener('click', () => regLogoInput.click());
    }
    if (editorLogoPreview) {
        editorLogoPreview.addEventListener('click', () => editorLogoInput.click());
    }

    if (regLogoInput) {
        regLogoInput.addEventListener('change', () => handleLogoUpload(regLogoInput, regLogoPreview));
    }
    if (editorLogoInput) {
        editorLogoInput.addEventListener('change', () => handleLogoUpload(editorLogoInput, editorLogoPreview));
    }

    function syncText(sourceEl, targetEl) {
        let val = sourceEl.value;
        if (sourceEl.type === 'date' && val) {
            const d = new Date(val);
            val = d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
        }

        if (sourceEl.tagName.toLowerCase() === 'textarea') {
            targetEl.innerHTML = val.replace(/\n/g, '<br>') || '';
        } else {
            targetEl.textContent = val || '';
        }

        saveData(); // Save on any sync text change
    }

    function renderItems() {
        itemsContainer.innerHTML = '';
        previewItemsBody.innerHTML = '';

        state.items.forEach((item, index) => {
            const editorClone = itemEditorTemplate.content.cloneNode(true);
            const editorEl = editorClone.querySelector('.item-editor-row');

            const descInput = editorEl.querySelector('.item-desc');
            const qtyInput = editorEl.querySelector('.item-qty');
            const unitInput = editorEl.querySelector('.item-unit');
            const priceInput = editorEl.querySelector('.item-price');
            const totalSpan = editorEl.querySelector('.calc-total');
            const removeBtn = editorEl.querySelector('.remove-item-btn');

            descInput.value = item.desc;
            qtyInput.value = item.qty;
            unitInput.value = item.unit || '';
            priceInput.value = item.price.toFixed(2);
            totalSpan.textContent = formatMoney(item.qty * item.price);

            descInput.addEventListener('input', (e) => {
                item.desc = e.target.value;
                updatePreviewRow(index, item);
            });
            qtyInput.addEventListener('input', (e) => {
                item.qty = parseFloat(e.target.value) || 0;
                updateItemTotal(item, totalSpan);
                updatePreviewRow(index, item);
                calculateTotals();
            });
            unitInput.addEventListener('input', (e) => {
                item.unit = e.target.value;
                updatePreviewRow(index, item);
            });
            priceInput.addEventListener('input', (e) => {
                item.price = parseFloat(e.target.value) || 0;
                updateItemTotal(item, totalSpan);
                updatePreviewRow(index, item);
                calculateTotals();
            });
            removeBtn.addEventListener('click', () => {
                state.items = state.items.filter(i => i.id !== item.id);
                renderItems();
                calculateTotals();
            });

            itemsContainer.appendChild(editorEl);

            const previewClone = itemPreviewTemplate.content.cloneNode(true);
            const previewTr = previewClone.querySelector('tr');
            previewTr.id = `prev-row-${index}`;

            updatePreviewRowElements(previewTr, item);
            previewItemsBody.appendChild(previewTr);
        });

        lucide.createIcons();
    }

    function updateItemTotal(item, totalSpan) {
        totalSpan.textContent = formatMoney(item.qty * item.price);
    }

    function updatePreviewRow(index, item) {
        const previewTr = document.getElementById(`prev-row-${index}`);
        if (previewTr) updatePreviewRowElements(previewTr, item);
    }

    function updatePreviewRowElements(previewTr, item) {
        previewTr.querySelector('.prev-desc').textContent = item.desc || 'Item details';
        previewTr.querySelector('.prev-qty').textContent = item.unit ? `${item.qty} ${item.unit}` : item.qty;
        previewTr.querySelector('.prev-price').textContent = formatMoney(item.price);
        previewTr.querySelector('.prev-total').textContent = formatMoney(item.qty * item.price);
    }

    function addItem() {
        state.items.push({ id: generateId(), desc: '', qty: 1, unit: 'pcs', price: 0 });
        renderItems();
        calculateTotals();
    }

    function calculateTotals() {
        const subtotal = state.items.reduce((sum, item) => sum + (item.qty * item.price), 0);
        const discountRate = parseFloat(discountRateInput.value) || 0;
        const discountType = discountTypeSelect ? discountTypeSelect.value : 'percent';

        let discountAmount = 0;
        if (discountType === 'percent') {
            discountAmount = subtotal * (discountRate / 100);
        } else {
            discountAmount = discountRate;
        }

        const discountedSubtotal = subtotal - discountAmount;

        const taxRate = parseFloat(taxRateInput.value) || 0;
        const taxAmount = discountedSubtotal * (taxRate / 100);
        const total = discountedSubtotal + taxAmount;

        previewSubtotal.textContent = formatMoney(subtotal);

        if (discountRate > 0) {
            previewDiscountRow.style.display = 'flex';
            previewDiscountLabel.textContent = discountType === 'percent' ? `${discountRate}%` : 'Fixed';
            previewDiscountAmount.textContent = `-${formatMoney(discountAmount)}`;
        } else {
            previewDiscountRow.style.display = 'none';
        }

        if (taxRate > 0) {
            previewTaxRow.style.display = 'flex';
            previewTaxLabel.textContent = taxRate;
            previewTaxAmount.textContent = formatMoney(taxAmount);
        } else {
            previewTaxRow.style.display = 'none';
        }

        if (previewTotal) previewTotal.textContent = formatMoney(total);

        // Subtotal & Total visibility for Receipts
        const hasExtra = discountRate > 0 || taxRate > 0;
        if (state.documentType === 'Receipt') {
            if (previewSubtotalRow) previewSubtotalRow.style.display = hasExtra ? 'flex' : 'none';
            if (previewTotalRow) previewTotalRow.style.display = hasExtra ? 'flex' : 'none';
        } else {
            if (previewSubtotalRow) previewSubtotalRow.style.display = 'flex';
            if (previewTotalRow) previewTotalRow.style.display = 'flex';
        }

        // Cash & Change calculation for Receipts
        if (state.documentType === 'Receipt') {
            const cashReceived = parseFloat(cashReceivedInput.value) || 0;
            const changeDue = cashReceived - total;

            if (changeDueInput) changeDueInput.value = Math.max(0, changeDue).toFixed(2);
            if (previewCashAmount) previewCashAmount.textContent = formatMoney(cashReceived);
            if (previewChangeAmount) previewChangeAmount.textContent = formatMoney(changeDue);
        }

        // Sync to GPay preview
        const gpayTotal = document.getElementById('gpay-preview-total');
        if (gpayTotal) gpayTotal.textContent = state.currency + total.toFixed(2);

        const gpayTime = document.getElementById('gpay-preview-time');
        if (gpayTime) {
            const now = new Date();
            gpayTime.textContent = now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) +
                ' ' + now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        }

        saveData(); // Save whenever totals are recalculated (which is often)
    }

    taxRateInput.addEventListener('input', calculateTotals);
    discountRateInput.addEventListener('input', calculateTotals);
    if (discountTypeSelect) discountTypeSelect.addEventListener('change', calculateTotals);

    currencySelect.addEventListener('change', (e) => {
        state.currency = e.target.value;
        renderItems();
        calculateTotals();
    });

    cashReceivedInput.addEventListener('input', calculateTotals);

    documentTypeSelect.addEventListener('change', (e) => {
        state.documentType = e.target.value;
        previewDocumentType.textContent = state.documentType.toUpperCase();

        if (state.documentType === 'Receipt') {
            invoicePreview.classList.add('layout-receipt');
            if (appLayout) appLayout.classList.add('layout-receipt');

            // Set random transaction ID if empty
            if (transactionIdInput && !transactionIdInput.value) {
                const randomId = 'CICAg' + Math.random().toString(36).substring(2, 10).toUpperCase();
                transactionIdInput.value = randomId;
                transactionIdInput.dispatchEvent(new Event('input'));
            }

            const now = new Date();
            previewInvoiceTime.textContent = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        } else {
            invoicePreview.classList.remove('layout-receipt');
            if (appLayout) appLayout.classList.remove('layout-receipt');
        }

        saveData();
    });

    addItemBtn.addEventListener('click', addItem);

    printBtn.addEventListener('click', () => {
        console.log("Print button clicked, triggering window.print()...");
        window.print();
    });

    loadData(); // Load any previously saved data
    setupInputSync();
    renderItems();
    calculateTotals();

    syncInputs.forEach(input => { input.dispatchEvent(new Event('input')); });

    // Check registration after loading data
    checkRegistration();

    // Initial logo display check
    if (state.userProfile && state.userProfile.logo) {
        updateLogoPreview(state.userProfile.logo);
    }

    // --- Device Selector Logic ---

    function applyDeviceMode() {
        const width = window.innerWidth;
        let device = 'desktop';
        if (width <= 768) {
            device = 'mobile';
        } else if (width <= 1024) {
            device = 'tablet';
        }

        document.body.className = '';
        document.body.classList.add(`view-${device}`);

        if (device === 'mobile') {
            document.body.classList.add('mobile-layout-active');
        } else {
            // Clear mobile-specific layout classes if we resize to desktop/tablet
            appLayout.classList.remove('show-editor', 'show-preview');
        }
    }

    applyDeviceMode();
    window.addEventListener('resize', applyDeviceMode);

    // --- Mobile Nav Logic ---
    const navBtns = document.querySelectorAll('.nav-btn');
    if (appLayout && navBtns.length > 0) {
        appLayout.classList.add('show-editor');

        navBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const view = btn.dataset.view;

                navBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                appLayout.classList.remove('show-editor', 'show-preview');
                appLayout.classList.add(`show-${view}`);
            });
        });
    }

    // --- Google Drive Integration Logic ---
    const driveInvoicesPanel = document.getElementById('drive-invoices-panel');
    const driveInvoicesList = document.getElementById('drive-invoices-list');
    const newInvoiceBtn = document.getElementById('new-invoice-btn');

    window.addEventListener('google-auth-success', async () => {
        if (driveInvoicesPanel) driveInvoicesPanel.style.display = 'block';
        await refreshDriveInvoicesList();
    });

    window.addEventListener('google-auth-signout', () => {
        if (driveInvoicesPanel) driveInvoicesPanel.style.display = 'none';
        currentDriveFileId = null;
        loadData(); // Fallback to local storage
    });

    if (newInvoiceBtn) {
        newInvoiceBtn.addEventListener('click', () => {
            // Reset to defaults
            currentDriveFileId = null;
            state.items = [{ id: generateId(), desc: '', qty: 1, unit: 'pcs', price: 0 }];

            // clear form (mostly handled by re-triggering save which clears because inputs aren't cleared)
            // safer to just clear inputs manually here for a true "new"
            syncInputs.forEach(input => {
                if (input.id !== 'invoiceDate' && input.id !== 'dueDate' && input.id !== 'invoiceNumber' && input.type !== 'date') {
                    input.value = '';
                }
            });
            document.getElementById('invoiceNumber').value = 'INV-' + Math.floor(Math.random() * 1000);

            // Auto fill company details if profile exists
            if (state.userProfile) {
                document.getElementById('companyName').value = state.userProfile.companyName;
                document.getElementById('companyDetails').value = `${state.userProfile.address}\n${state.userProfile.email} | ${state.userProfile.phone}`;
            }

            renderItems();
            calculateTotals();
            syncInputs.forEach(input => { input.dispatchEvent(new Event('input')); });
        });
    }

    async function refreshDriveInvoicesList() {
        if (!driveInvoicesList) return;
        driveInvoicesList.innerHTML = '<div style="font-size: 12px; color: var(--text-muted);">Loading invoices...</div>';

        const files = await listInvoicesFromDrive();
        driveInvoicesList.innerHTML = '';

        if (files.length === 0) {
            driveInvoicesList.innerHTML = '<div style="font-size: 12px; color: var(--text-muted);">No invoices found in Drive.</div>';
            return;
        }

        files.forEach(file => {
            const fileRow = document.createElement('div');
            fileRow.style.cssText = 'background: white; padding: 8px 12px; border-radius: 6px; font-size: 12px; cursor: pointer; border: 1px solid var(--border); display: flex; justify-content: space-between; align-items: center; transition: all 0.2s;';

            // nice hover effect
            fileRow.onmouseover = () => fileRow.style.borderColor = 'var(--primary)';
            fileRow.onmouseout = () => fileRow.style.borderColor = 'var(--border)';

            const nameSpan = document.createElement('span');
            nameSpan.textContent = file.name.replace('.json', '');
            nameSpan.style.fontWeight = '500';

            const dateSpan = document.createElement('span');
            const modDate = new Date(file.modifiedTime);
            dateSpan.textContent = modDate.toLocaleDateString();
            dateSpan.style.color = 'var(--text-muted)';
            dateSpan.style.fontSize = '11px';

            fileRow.appendChild(nameSpan);
            fileRow.appendChild(dateSpan);

            fileRow.addEventListener('click', async () => {
                fileRow.style.opacity = '0.5';
                const fileData = await loadInvoiceFromDrive(file.id);
                fileRow.style.opacity = '1';
                if (fileData) {
                    currentDriveFileId = file.id;
                    loadDataFromObject(fileData);
                }
            });

            driveInvoicesList.appendChild(fileRow);
        });
    }

    // Extracted from loadData to reuse for drive loading
    function loadDataFromObject(data) {
        if (!data) return;
        if (data.state) {
            state.items = data.state.items;
            state.currency = data.state.currency || '₹';
            if (data.state.userProfile) {
                state.userProfile = data.state.userProfile;
                if (state.userProfile.logo) {
                    updateLogoPreview(state.userProfile.logo);
                }
            }
        }
        if (data.inputs) {
            syncInputs.forEach(input => {
                if (data.inputs[input.id] !== undefined) {
                    input.value = data.inputs[input.id];
                }
            });
            if (data.inputs['taxRate'] !== undefined) taxRateInput.value = data.inputs['taxRate'];
            if (data.inputs['discountRate'] !== undefined) discountRateInput.value = data.inputs['discountRate'];
            if (data.inputs['discountType'] !== undefined && discountTypeSelect) {
                discountTypeSelect.value = data.inputs['discountType'];
            }
            if (data.inputs['currencySymbol'] !== undefined) currencySelect.value = data.inputs['currencySymbol'];
            if (data.inputs['documentType'] !== undefined) {
                documentTypeSelect.value = data.inputs['documentType'];
                state.documentType = data.inputs['documentType'];
                previewDocumentType.textContent = state.documentType.toUpperCase();

                if (state.documentType === 'Receipt') {
                    invoicePreview.classList.add('layout-receipt');
                    if (appLayout) appLayout.classList.add('layout-receipt');
                    if (data.inputs['invoiceTime']) {
                        previewInvoiceTime.textContent = data.inputs['invoiceTime'];
                    } else {
                        const now = new Date();
                        previewInvoiceTime.textContent = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
                    }
                } else {
                    invoicePreview.classList.remove('layout-receipt');
                    if (appLayout) appLayout.classList.remove('layout-receipt');
                }
            }
        }
        renderItems();
        calculateTotals();
        syncInputs.forEach(input => { input.dispatchEvent(new Event('input')); });
    }
});
