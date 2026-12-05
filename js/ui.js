// ==========================================================================
// js/ui.js - SmartKuru Core UI & Modal Controller
// จัดการโมดอลส่วนกลาง, การตรวจสอบฟอร์ม, การลบข้อมูล และประสานงานกับแต่ละ View
// ==========================================================================

const uiService = {
    _listenersInitialized: false,

    init: function () {
        menuService.renderSidebar();
        this.setupEventListeners();
    },

    /**
     * เรียก Render หน้าจอตาม View ID (เชื่อมต่อกับ js/views/*.js)
     */
    renderViewContent: function (viewId) {
        switch (viewId) {
            case 'dashboard-view': if (typeof this.renderDashboard === 'function') this.renderDashboard(); break;
            case 'profile-view': if (typeof this.renderProfile === 'function') this.renderProfile(); break;
            case 'asset-management-view': if (typeof this.renderAssetManagementView === 'function') this.renderAssetManagementView(); break;
            case 'transfer-history-view': if (typeof this.renderTransferHistoryView === 'function') this.renderTransferHistoryView(); break;
            case 'asset-inspection-view': if (typeof this.renderAssetInspectionView === 'function') this.renderAssetInspectionView(); break;
            case 'borrow-return-view': if (typeof this.renderBorrowReturnView === 'function') this.renderBorrowReturnView(); break;
            case 'maintenance-pm-view': if (typeof this.renderMaintenancePmView === 'function') this.renderMaintenancePmView(); break;
            case 'disposal-report-view': if (typeof this.renderDisposalReportView === 'function') this.renderDisposalReportView(); break;
            case 'qr-code-print-view': if (typeof this.renderQrCodePrintView === 'function') this.renderQrCodePrintView(); break;
            case 'reports-view': if (typeof this.renderReports === 'function') this.renderReports(); break;
            case 'audit-logs-view': if (typeof this.renderAuditLogsView === 'function') this.renderAuditLogsView(); break;
            case 'settings-view': if (typeof this.renderSettings === 'function') this.renderSettings(); break;
            case 'depreciation-view': if (typeof this.renderDepreciationView === 'function') this.renderDepreciationView(); break;
        }
    },

    // ======================================================================
    // Shared Modal & Dialog System (ระบบหน้าต่างแก้ไขและเพิ่มข้อมูลส่วนกลาง)
    // ======================================================================

    openModal: function (context, index = -1) {
        const { entity } = context;
        const entityConfig = config.entities[entity];
        const item = (index > -1) ? appData[entity][index] : {};
        $('#modalTitle').text((index > -1 ? 'แก้ไข' : 'เพิ่ม') + entityConfig.name);
        $('#modalFormFields').html(entityConfig.formFields(item));
        $('#modalForm').data('entity', entity);
        $('#editIndex').val(index);
        $('#modalContext').val('entity');

        const $form = $('#modalForm');
        if ($form.data('validator')) {
            $form.validate().destroy();
        }

        const rules = Object.assign({}, entityConfig.validationRules || {});
        if (entity === 'users') {
            rules.password = index === -1 ? { required: true, minlength: 6 } : { minlength: 6 };
        }

        $form.validate({ rules });

        if (entity === 'repairRequests') {
            $('#repairRequestAssetIdSelect').select2({
                placeholder: "ค้นหาหรือเลือกรหัสครุภัณฑ์",
                allowClear: true,
                dropdownParent: $('#genericModal'),
                width: '100%'
            });

            const updateSelectedAssetPreview = (codeVal) => {
                const $preview = $('#selectedRepairAssetPreviewCard');
                if (!codeVal) {
                    $preview.addClass('hidden').empty();
                    return;
                }
                const foundAsset = typeof findAssetByQrOrQuery === 'function'
                    ? findAssetByQrOrQuery(codeVal, true)
                    : (appData.items || []).find(i => i.assetCode === codeVal);
                if (!foundAsset) {
                    $preview.addClass('hidden').empty();
                    return;
                }
                const thumb = typeof getAssetThumbnailUrl === 'function' ? getAssetThumbnailUrl(foundAsset) : '';
                $preview.removeClass('hidden').html(`
                    <div class="flex items-center gap-3 p-2.5 bg-blue-50/70 border border-blue-200 rounded-xl text-xs">
                        <div class="w-11 h-11 rounded-lg bg-white border border-blue-100 overflow-hidden flex-shrink-0 flex items-center justify-center">
                            ${thumb ? `<img src="${thumb}" class="w-full h-full object-cover">` : `<i data-lucide="package" class="w-5 h-5 text-blue-400"></i>`}
                        </div>
                        <div class="min-w-0 flex-1">
                            <div class="font-bold text-slate-800 truncate">${foundAsset.assetName || '-'}</div>
                            <div class="text-slate-500 truncate">รหัส: <span class="font-mono font-semibold text-blue-700">${foundAsset.assetCode}</span> | ที่ตั้ง: ${foundAsset.assetLocation || '-'}</div>
                        </div>
                    </div>
                `);
                lucide.createIcons();
            };

            $('#repairRequestAssetIdSelect').off('change.preview').on('change.preview', function () {
                updateSelectedAssetPreview($(this).val());
            });
            if (item.assetId && item.assetId !== 'ไม่มีเลขครุภัณฑ์') {
                $('#repairRequestAssetIdSelect').val(String(item.assetId).trim()).trigger('change.select2');
                updateSelectedAssetPreview(item.assetId);
            }

            // ปุ่มเปิดกล้องสแกน QR Code ภายในฟอร์มแจ้งซ่อม (รองรับทั้งป้ายเก่าและป้ายใหม่)
            const stopRepairModalScanner = () => {
                if (this._repairModalQrScanner) {
                    try {
                        if (this._repairModalQrScanner.getState() === 2) {
                            this._repairModalQrScanner.stop().finally(() => {
                                $('#repairModalQrScannerBox').addClass('hidden');
                            });
                        } else {
                            $('#repairModalQrScannerBox').addClass('hidden');
                        }
                    } catch (e) {
                        $('#repairModalQrScannerBox').addClass('hidden');
                    }
                } else {
                    $('#repairModalQrScannerBox').addClass('hidden');
                }
            };

            $('#modalForm').off('click', '#scanQrInRepairModalBtn').on('click', '#scanQrInRepairModalBtn', () => {
                $('#repairModalQrScannerBox').removeClass('hidden');
                try {
                    this._repairModalQrScanner = new Html5Qrcode("repair-modal-qr-reader");
                    this._repairModalQrScanner.start(
                        { facingMode: "environment" },
                        { fps: 30, qrbox: { width: 220, height: 150 } },
                        (decodedText) => {
                            const matchedAsset = typeof findAssetByQrOrQuery === 'function'
                                ? findAssetByQrOrQuery(decodedText, true)
                                : (appData.items || []).find(i => i.assetCode === decodedText || i.id === decodedText);
                            stopRepairModalScanner();
                            if (matchedAsset) {
                                $('#repairRequestAssetIdSelect').val(matchedAsset.assetCode).trigger('change');
                                Swal.fire({
                                    toast: true,
                                    position: 'top-end',
                                    icon: 'success',
                                    title: `พบครุภัณฑ์: ${matchedAsset.assetName}`,
                                    showConfirmButton: false,
                                    timer: 2000
                                });
                            } else {
                                Swal.fire('ไม่พบรหัสครุภัณฑ์', `ไม่พบข้อมูลครุภัณฑ์จาก QR Code ที่สแกน (${extractAssetCodeFromQr(decodedText)})`, 'warning');
                            }
                        },
                        () => {}
                    ).catch(err => {
                        console.error('Repair form QR scanner error:', err);
                        $('#repairModalQrScannerBox').addClass('hidden');
                        Swal.fire('ไม่สามารถเปิดกล้องได้', 'กรุณาอนุญาตการเข้าถึงกล้องบนเบราว์เซอร์', 'warning');
                    });
                } catch (err) {
                    console.error(err);
                }
            });

            $('#modalForm').off('click', '#stopQrInRepairModalBtn').on('click', '#stopQrInRepairModalBtn', () => {
                stopRepairModalScanner();
            });

            // Toggle สลับระหว่าง "มีรหัสครุภัณฑ์" และ "ไม่มีเลขครุภัณฑ์"
            $('#modalForm').off('change', 'input[name="repairAssetType"]').on('change', 'input[name="repairAssetType"]', function () {
                const val = $(this).val();
                stopRepairModalScanner();
                if (val === 'unregistered') {
                    $('#registeredAssetGroup').addClass('hidden');
                    $('#unregisteredAssetGroup').removeClass('hidden');
                    $('#repairRequestAssetIdSelect').val('').trigger('change');
                    $('.repair-type-card').removeClass('bg-blue-50/80 border-blue-500 text-blue-700 shadow-sm').addClass('bg-white border-slate-200 text-slate-600');
                    $(this).closest('.repair-type-card').removeClass('bg-white border-slate-200 text-slate-600').addClass('bg-amber-50/80 border-amber-500 text-amber-800 shadow-sm');
                } else {
                    $('#registeredAssetGroup').removeClass('hidden');
                    $('#unregisteredAssetGroup').addClass('hidden');
                    $('.repair-type-card').removeClass('bg-amber-50/80 border-amber-500 text-amber-800 shadow-sm').addClass('bg-white border-slate-200 text-slate-600');
                    $(this).closest('.repair-type-card').removeClass('bg-white border-slate-200 text-slate-600').addClass('bg-blue-50/80 border-blue-500 text-blue-700 shadow-sm');
                }
                lucide.createIcons();
            });
        }

        const $previewContainer = $('#modalForm .image-preview-container');
        $previewContainer.empty();
        const validImages = sanitizeImageUrls(item.images);
        if (validImages.length > 0) {
            validImages.forEach(imageUrl => {
                $previewContainer.append(this.createImagePreview(imageUrl));
            });
            lucide.createIcons();
        }
        $('#genericModal').removeClass('hidden');
        setTimeout(() => $('#modalContent').removeClass('scale-95 opacity-0').addClass('scale-100 opacity-100'), 10);
    },

    openLogModal: function (assetIndex) {
        const item = appData.items[assetIndex];
        if (!item) return;

        $('#modalTitle').text('เพิ่มบันทึกการโอนย้าย');
        const formFieldsHtml = `
            <div>
                <label class="block text-sm font-medium text-gray-700 mb-1">
                    ครุภัณฑ์: <span class="font-normal">${item.assetCode} - ${item.assetName}</span>
                </label>
            </div>
            <div>
                <label for="logMessage" class="block text-sm font-medium text-gray-700 mb-1">
                    รายละเอียดการโอนย้าย <span class="text-red-500">*</span>
                </label>
                <textarea id="logMessage" name="logMessage" rows="3" class="form-input" required placeholder="เช่น โอนย้ายจาก... ไปยัง... เนื่องจาก..."></textarea>
            </div>
        `;
        $('#modalFormFields').html(formFieldsHtml);
        $('#modalForm').data('entity', 'items');
        $('#editIndex').val(assetIndex);
        $('#modalContext').val('log');

        const $form = $('#modalForm');
        if ($form.data('validator')) {
            $form.validate().destroy();
        }
        $form.validate({
            rules: { logMessage: { required: true } }
        });
        $('#genericModal').removeClass('hidden');
        setTimeout(() => $('#modalContent').removeClass('scale-95 opacity-0').addClass('scale-100 opacity-100'), 10);
    },

    closeModal: function () {
        if (this._repairModalQrScanner) {
            try {
                if (this._repairModalQrScanner.getState() === 2) {
                    this._repairModalQrScanner.stop().catch(() => {});
                }
            } catch (e) {}
            this._repairModalQrScanner = null;
        }
        $('#modalContent').removeClass('scale-100 opacity-100').addClass('scale-95 opacity-0');
        setTimeout(() => {
            $('#genericModal').addClass('hidden');
            const $form = $('#modalForm');
            if ($form.data('validator')) {
                $form.validate().resetForm();
            }
            if ($form[0]) $form[0].reset();
        }, 300);
    },

    createImagePreview: function (src) {
        return `<div class="image-preview"><img src="${src}"><div class="remove-image-btn"><i data-lucide="x" class="w-4 h-4"></i></div></div>`;
    },

    openQuickQrModal: function (index) {
        const asset = appData.items[index];
        if (!asset) return;

        const orgName = (appData.settings && appData.settings.organizationName) || 'SmartKuru';
        const qrTargetUrl = typeof buildAssetQrUrl === 'function' ? buildAssetQrUrl(asset) : (asset.id || asset.assetCode);
        Swal.fire({
            title: `QR Code ครุภัณฑ์`,
            html: `
                <div class="flex flex-col items-center p-4 bg-slate-50 rounded-2xl border border-slate-200">
                    <p class="text-xs font-semibold text-slate-500 mb-2">${orgName}</p>
                    <div id="quick-qr-box" class="p-3 bg-white rounded-xl shadow-sm border border-slate-100"></div>
                    <p class="text-base font-bold text-blue-700 font-mono mt-3">${asset.assetCode}</p>
                    <p class="text-sm text-slate-600">${asset.assetName}</p>
                    <span class="mt-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium">
                        สแกนได้ทุกแอป (LINE / กล้องมือถือ / ในระบบ)
                    </span>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'พิมพ์สติ๊กเกอร์นี้',
            cancelButtonText: 'ปิด',
            didOpen: () => {
                const qrBox = document.getElementById('quick-qr-box');
                new QRCode(qrBox, {
                    text: qrTargetUrl,
                    width: 160,
                    height: 160,
                    correctLevel: QRCode.CorrectLevel.M
                });
            }
        }).then((result) => {
            if (result.isConfirmed) {
                const img = document.querySelector('#quick-qr-box img') || document.querySelector('#quick-qr-box canvas');
                const imgSrc = img ? (img.src || (img.toDataURL && img.toDataURL('image/png'))) : '';
                if (imgSrc) {
                    this._openPrintWindow([{ imgSrc, assetCode: asset.assetCode, assetName: asset.assetName }]);
                }
            }
        });
    },

    // ======================================================================
    // Form & Data Operations (การบันทึกฟอร์มโมดอล และการลบข้อมูล)
    // ======================================================================

    handleFormSubmit: function (e) {
        e.preventDefault();
        const form = e.target;
        if (!$(form).valid()) return;
        const context = $('#modalContext').val();
        const index = parseInt($('#editIndex').val());
        const entity = $(form).data('entity');

        const $submitBtn = $(form).find('button[type="submit"]');

        if (context === 'log') {
            const logMessage = $(form).find('[name="logMessage"]').val();
            dataService.addLog(index, logMessage, $submitBtn);
        } else if (context === 'entity') {
            const data = Object.fromEntries(new FormData(form).entries());
            const images = [];
            $(form).find('.image-preview img').each(function () {
                images.push($(this).attr('src'));
            });
            data.images = images;

            // รวมข้อความช่อง "ประเภทเงินอื่น ๆ" หากเลือก "อื่น ๆ"
            if (entity === 'items') {
                if (data.purchaseFundType === 'อื่น ๆ') {
                    const otherTxt = String(data.purchaseFundTypeOther || '').trim();
                    data.purchaseFundType = otherTxt ? `อื่น ๆ ${otherTxt}` : 'อื่น ๆ';
                }
                delete data.purchaseFundTypeOther;
            }

            // ตรวจสอบรหัสครุภัณฑ์ซ้ำเมื่อสร้างใหม่
            if (entity === 'items' && index < 0) {
                const code = (data.assetCode || '').trim();
                const isDuplicate = appData.items.some(i => String(i.assetCode).trim().toLowerCase() === code.toLowerCase());
                if (isDuplicate) {
                    Swal.fire('รหัสครุภัณฑ์ซ้ำ', `รหัสครุภัณฑ์ "${code}" มีอยู่ในระบบแล้ว กรุณาใช้รหัสอื่น`, 'warning');
                    return;
                }
                data.assetCode = code;
                data.transferLogs = [`${new Date().toISOString().slice(0, 10)}: รับเข้าระบบโดย ${currentUser.name}`];
            }

            // ตรวจสอบชื่อผู้ใช้ซ้ำเมื่อสร้างผู้ใช้ใหม่
            if (entity === 'users' && index < 0) {
                const uname = (data.username || '').trim();
                const isDupUser = appData.users.some(u => String(u.username).trim().toLowerCase() === uname.toLowerCase());
                if (isDupUser) {
                    Swal.fire('ชื่อผู้ใช้ซ้ำ', `ชื่อผู้ใช้ "${uname}" มีอยู่ในระบบแล้ว กรุณาใช้ชื่ออื่น`, 'warning');
                    return;
                }
                data.username = uname;
            }

            if (entity === 'repairRequests') {
                const repairType = $(form).find('input[name="repairAssetType"]:checked').val();
                if (repairType === 'unregistered') {
                    const customName = ($('#customItemName').val() || '').trim();
                    const customLoc = ($('#customLocation').val() || '').trim();
                    if (!customName) {
                        Swal.fire('กรุณาระบุข้อมูล', 'กรุณาระบุชื่อรายการ/อุปกรณ์ที่ชำรุด', 'warning');
                        return;
                    }
                    data.assetId = 'ไม่มีเลขครุภัณฑ์';
                    data.customItemName = customName;
                    data.customLocation = customLoc;
                    // รวมชื่อและสถานที่ไว้ใน description เพื่อให้แสดงผลใน Google Sheets และตารางเดิมได้ 100%
                    data.description = `[รายการ: ${customName} | สถานที่: ${customLoc || 'ไม่ระบุ'}]\n${data.description || ''}`;
                } else {
                    if (!data.assetId) {
                        Swal.fire('กรุณาเลือกรหัสครุภัณฑ์', 'กรุณาเลือกรหัสครุภัณฑ์ที่ต้องการแจ้งซ่อม', 'warning');
                        return;
                    }
                }

                if (index < 0) {
                    data.reporter = (data.reporter || '').trim() || ((typeof currentUser !== 'undefined' && currentUser) ? currentUser.name : 'บุคคลทั่วไป');
                    data.dateReported = new Date().toISOString().split('T')[0];
                }
            }
            if (entity === 'users' && index > -1 && (!data.password || data.password.trim() === '')) {
                delete data.password;
            }

            if (index > -1) dataService.update(entity, index, data, $submitBtn);
            else dataService.create(entity, data, $submitBtn);
        }
    },

    handleDelete: function (entity, index, triggerBtn = null) {
        if (!['admin', 'staff'].includes(currentUser.role)) {
            Swal.fire('ไม่ได้รับอนุญาต', 'คุณไม่มีสิทธิ์ในการลบข้อมูล', 'error');
            return;
        }
        const entityConfig = config.entities[entity];
        Swal.fire({
            title: 'คุณแน่ใจหรือไม่?',
            text: `ต้องการลบ${entityConfig.name}นี้ใช่หรือไม่?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            confirmButtonText: 'ใช่, ลบเลย!',
            cancelButtonText: 'ยกเลิก'
        }).then((result) => {
            if (result.isConfirmed) {
                dataService.delete(entity, index, triggerBtn);
            }
        });
    },

    downloadCsv: function (filename, headers, data) {
        const escapeCsvField = (field) => {
            const str = String(field === null || field === undefined ? '' : field);
            return str.includes(',') || str.includes('"') || str.includes('\n') ? `"${str.replace(/"/g, '""')}"` : str;
        };
        const csvRows = [headers.join(',')];
        data.forEach(row => csvRows.push(row.map(escapeCsvField).join(',')));
        const csvString = csvRows.join('\n');
        const blob = new Blob([`\uFEFF${csvString}`], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    },

    // ======================================================================
    // Shared Global Event Delegations
    // ======================================================================

    setupEventListeners: function () {
        if (this._listenersInitialized) return;
        this._listenersInitialized = true;

        // Top Bar Sync Button
        $(document).on('click', '#syncDataBtn', () => dataService.refresh());

        // Sidebar Navigation
        $('#app-view').on('click', '.sidebar-link', (e) => {
            e.preventDefault();
            menuService.showView($(e.currentTarget).data('view'), $(e.currentTarget).data('entity'));
        });

        // Mobile Sidebar
        $('#app-view').on('click', '#mobile-menu-button', (e) => {
            e.stopPropagation();
            menuService.toggleMobileSidebar();
        });
        $('#app-view').on('click', '#sidebar-overlay', () => {
            menuService.toggleMobileSidebar(false);
        });

        // Table Row Actions: View, Quick QR, Edit, Delete
        $('#app-view').on('click', '#assetsTableBody .edit-btn, #generic-table-body .edit-btn', (e) => {
            const $button = $(e.currentTarget);
            const entity = $button.closest('.view-content').find('#generic-add-new-btn, #addNewAssetBtn').data('entity') || 'items';
            const index = $button.closest('tr').data('index');
            this.openModal({ entity }, index);
        });

        $('#app-view').on('click', '#assetsTableBody .view-btn, #generic-table-body .view-btn', (e) => {
            const $button = $(e.currentTarget);
            const entity = $button.closest('.view-content').find('#generic-add-new-btn, #addNewAssetBtn').data('entity') || 'items';
            const index = $button.closest('tr').data('index');
            if (entity === 'items') this.viewAssetDetails(index);
            else if (entity === 'inspectionPeriods') this.viewInspectionPeriodDetails(index);
            else if (entity === 'repairRequests') this.viewRepairRequestDetails(index);
        });

        $('#app-view').on('click', '#assetsTableBody .qr-btn', (e) => {
            const index = $(e.currentTarget).closest('tr').data('index');
            this.openQuickQrModal(index);
        });

        $('#app-view').on('click', '#assetsTableBody .delete-btn, #generic-table-body .delete-btn', (e) => {
            const $button = $(e.currentTarget);
            const entity = $button.closest('.view-content').find('#generic-add-new-btn, #addNewAssetBtn').data('entity') || 'items';
            const index = $button.closest('tr').data('index');
            this.handleDelete(entity, index, $button);
        });

        // ปุ่มกู้คืนจากถังขยะ และปุ่มลบถาวร
        $('#app-view').on('click', '#assetsTableBody .restore-btn', (e) => {
            const $button = $(e.currentTarget);
            const index = $button.closest('tr').data('index');
            Swal.fire({
                title: 'กู้คืนครุภัณฑ์?',
                text: 'รายการนี้จะถูกกู้คืนกลับสู่ทะเบียนครุภัณฑ์ปกติ',
                icon: 'question',
                showCancelButton: true,
                confirmButtonText: 'ใช่, กู้คืน',
                cancelButtonText: 'ยกเลิก'
            }).then((res) => {
                if (res.isConfirmed) {
                    dataService.restore('items', index, $button);
                }
            });
        });

        $('#app-view').on('click', '#assetsTableBody .delete-perm-btn', (e) => {
            const $button = $(e.currentTarget);
            const index = $button.closest('tr').data('index');
            Swal.fire({
                title: 'ยืนยันลบถาวร?',
                text: 'ข้อมูลนี้จะถูกลบออกจากฐานข้อมูลอย่างถาวรและไม่สามารถกู้คืนได้อีก!',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#dc2626',
                confirmButtonText: 'ใช่, ลบถาวร',
                cancelButtonText: 'ยกเลิก'
            }).then((res) => {
                if (res.isConfirmed) {
                    dataService.delete('items', index, $button, true);
                }
            });
        });

        // Modal Form Buttons
        $('.close-modal-btn, .cancel-modal-btn').on('click', () => this.closeModal());
        $('#modalForm').on('submit', (e) => this.handleFormSubmit(e));

        // Modal Image Upload with automatic Client-side Compression
        $(document).on('change', '#modalForm input[type="file"]', async function (e) {
            const files = e.target.files;
            const previewContainer = $(this).siblings('.image-preview-container');
            for (let i = 0; i < files.length; i++) {
                try {
                    const compressedDataUrl = await compressImageFile(files[i], 1200, 0.75);
                    previewContainer.append(uiService.createImagePreview(compressedDataUrl));
                    lucide.createIcons();
                } catch (err) {
                    console.error('Image compression error:', err);
                }
            }
        });

        $(document).on('click', '.remove-image-btn', function () {
            $(this).closest('.image-preview').remove();
        });

        // แสดง/ซ่อนช่องกรอกประเภทเงินอื่น ๆ ในฟอร์มเพิ่ม/แก้ไขครุภัณฑ์
        $(document).on('change', '#itemPurchaseFundTypeSelect', function () {
            const isOther = $(this).val() === 'อื่น ๆ';
            $('#itemPurchaseFundTypeOther').toggleClass('hidden', !isOther);
            if (isOther) $('#itemPurchaseFundTypeOther').focus();
        });

        // ==================================================================
        // Quick Tools Event Listeners (ปุ่มการ์ดเครื่องมือด่วน)
        // ==================================================================
        $(document).on('click', '#quickToolRepairBtn, #loginSideRepairBtn', (e) => {
            e.preventDefault();
            this.openPublicRepairModal();
        });

        $(document).on('click', '#quickToolCheckAssetBtn, #loginSideCheckAssetBtn', (e) => {
            e.preventDefault();
            this.openPublicAssetCheckModal();
        });

        $(document).on('click', '#quickToolTrackRepairBtn, #loginSideTrackRepairBtn', (e) => {
            e.preventDefault();
            this.openPublicTrackRepairModal();
        });

        $(document).on('click', '#quickToolAnnualInspectBtn, #loginSideAnnualInspectBtn', (e) => {
            e.preventDefault();
            this.openPublicAnnualInspectAction();
        });

        // พิมพ์ใบแจ้งซ่อม / ใบส่งมอบงานซ่อม (Work Order Print)
        $(document).on('click', '.print-work-order-btn, .print-work-order-from-modal-btn', (e) => {
            e.preventDefault();
            const $btn = $(e.currentTarget);
            const index = parseInt($btn.data('index') !== undefined ? $btn.data('index') : $btn.closest('tr').data('index'));
            this.openWorkOrderPrintModal(index);
        });

        // พิมพ์รายงานผลการตรวจนับประจำปี (แบบฟอร์ม สพฐ. / ระเบียบพัสดุ)
        $(document).on('click', '#printAnnualInspectionBtn, #printAnnualInspectionFromReportsBtn, .print-current-period-report-btn, .print-period-report-btn', (e) => {
            e.preventDefault();
            const $btn = $(e.currentTarget);
            let periodId = $btn.data('period-id');
            if (!periodId && $('#inspectionPeriodSelect').length) {
                periodId = $('#inspectionPeriodSelect').val();
            }
            this.openAnnualInspectionReportModal(periodId);
        });
    },

    // ======================================================================
    // Quick Service Tools (เครื่องมือบริการด่วนสำหรับบุคคลทั่วไป / ผู้ใช้งาน)
    // ======================================================================

    /**
     * เครื่องมือที่ 1: แจ้งซ่อมด่วน (เปิดแบบฟอร์มแจ้งซ่อมทันที ทั้งผู้ใช้ทั่วไปและแอดมิน)
     */
    openPublicRepairModal: function (prefilledAssetCode = '') {
        if (!appData.items) {
            Swal.fire('กรุณารอสักครู่', 'ระบบกำลังโหลดข้อมูล กรุณาลองใหม่อีกครั้งในไม่กี่วินาที', 'info');
            return;
        }
        this.openModal({ entity: 'repairRequests' });
        if (prefilledAssetCode) {
            const matchedAsset = typeof findAssetByQrOrQuery === 'function'
                ? findAssetByQrOrQuery(prefilledAssetCode, true)
                : (appData.items || []).find(i => i.assetCode === prefilledAssetCode || i.id === prefilledAssetCode);
            const targetCode = matchedAsset ? matchedAsset.assetCode : extractAssetCodeFromQr(prefilledAssetCode);
            setTimeout(() => {
                $('#repairRequestAssetIdSelect').val(targetCode).trigger('change');
                $('#modalForm textarea[name="description"]').focus();
            }, 120);
        }
    },

    /**
     * เครื่องมือที่ 2: ตรวจสถานะครุภัณฑ์ (ค้นหาหรือสแกน QR Code ดูสภาพ ผู้รับผิดชอบ ประวัติซ่อม และกดแจ้งซ่อมได้ทันที)
     * รองรับทั้งป้าย QR Code ชุดเก่า (เก็บ id / assetCode) และป้ายชุดใหม่ (Smart URL)
     */
    openPublicAssetCheckModal: function (prefilledCode = '', autoStartScanner = false) {
        if (!appData.items || appData.items.length === 0) {
            Swal.fire('กรุณารอสักครู่', 'ระบบกำลังโหลดข้อมูลทะเบียนครุภัณฑ์', 'info');
            return;
        }

        let html5QrScannerInstance = null;
        const cleanInitialCode = typeof extractAssetCodeFromQr === 'function' ? extractAssetCodeFromQr(prefilledCode) : prefilledCode;

        const renderAssetCard = (asset) => {
            if (!asset) {
                return `
                    <div class="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-400">
                        <i data-lucide="package-search" class="w-10 h-10 mx-auto mb-2 text-slate-300"></i>
                        <p class="text-sm font-medium">ไม่พบข้อมูลครุภัณฑ์ที่ค้นหา</p>
                        <p class="text-xs text-slate-400 mt-0.5">กรุณาตรวจสอบรหัสครุภัณฑ์ หรือกดเปิดกล้องสแกน QR Code</p>
                    </div>`;
            }

            const validImages = sanitizeImageUrls(asset.images);
            const thumbUrl = validImages.length > 0 ? validImages[0] : '';
            const statusBadge = renderStatusBadge(asset.assetStatus);

            // ค้นหาประวัติการแจ้งซ่อมของชิ้นนี้
            const repairs = (appData.repairRequests || []).filter(r => r.assetId === asset.assetCode);
            const repairSummary = repairs.length > 0
                ? `<span class="text-amber-600 font-semibold">${repairs.length} ครั้ง</span> (ล่าสุด: ${repairs[repairs.length - 1].status})`
                : '<span class="text-emerald-600 font-medium">ไม่มีประวัติการซ่อม</span>';

            const recentRepairsHtml = repairs.length > 0 ? `
                <div class="bg-slate-50/90 rounded-xl border border-slate-200/70 p-3 space-y-2">
                    <div class="flex items-center justify-between text-xs">
                        <span class="font-bold text-slate-700 flex items-center gap-1.5">
                            <i data-lucide="history" class="w-3.5 h-3.5 text-amber-500"></i>
                            ประวัติการแจ้งซ่อมล่าสุด (${repairs.length})
                        </span>
                        <button type="button" class="quick-track-this-asset-btn text-[11px] font-semibold text-blue-600 hover:underline" data-code="${asset.assetCode}">
                            ดูทั้งหมด →
                        </button>
                    </div>
                    <div class="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                        ${repairs.slice(-3).reverse().map(rep => {
                            const parsed = typeof parseRepairDescription === 'function' ? parseRepairDescription(rep.description) : { cleanDescription: rep.description || '-' };
                            return `
                                <div class="p-2 bg-white rounded-lg border border-slate-200/70 text-xs flex items-start justify-between gap-2">
                                    <div class="min-w-0">
                                        <p class="font-medium text-slate-700 truncate">${parsed.cleanDescription}</p>
                                        <p class="text-[10px] text-slate-400">ผู้แจ้ง: ${rep.reporter || '-'} • ${formatToThaiDate(rep.dateReported)}</p>
                                    </div>
                                    <div class="flex-shrink-0">${renderStatusBadge(rep.status, 'repair')}</div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            ` : '';

            return `
                <div class="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4 text-left">
                    <div class="flex items-start gap-4">
                        <div class="w-20 h-20 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden flex-shrink-0 flex items-center justify-center">
                            ${thumbUrl ? `<a href="${thumbUrl}" target="_blank" class="w-full h-full block" title="คลิกเพื่อดูภาพขนาดเต็ม"><img src="${thumbUrl}" class="w-full h-full object-cover" onerror="this.src=''; this.parentElement.innerHTML='<i data-lucide=\\'package\\' class=\\'w-8 h-8 text-slate-300\\'></i>'; lucide.createIcons();"></a>` : `<i data-lucide="package" class="w-8 h-8 text-slate-300"></i>`}
                        </div>
                        <div class="flex-1 min-w-0">
                            <div class="flex items-center justify-between gap-2">
                                <span class="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">${asset.assetCode}</span>
                                <div>${statusBadge}</div>
                            </div>
                            <h3 class="font-bold text-base text-slate-800 mt-1 leading-snug">${asset.assetName}</h3>
                            <p class="text-xs text-slate-500 mt-0.5">${asset.modelBrand ? `รุ่น/ยี่ห้อ: ${asset.modelBrand}` : ''} ${asset.assetType ? `• ประเภท: ${asset.assetType}` : ''}</p>
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-2.5 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                        <div>
                            <span class="text-slate-400 block">สถานที่ตั้ง:</span>
                            <span class="font-semibold text-slate-700 flex items-center gap-1 mt-0.5 truncate">
                                <i data-lucide="map-pin" class="w-3.5 h-3.5 text-blue-500 flex-shrink-0"></i>
                                ${asset.assetLocation || '-'}
                            </span>
                        </div>
                        <div>
                            <span class="text-slate-400 block">ผู้รับผิดชอบ:</span>
                            <span class="font-semibold text-slate-700 flex items-center gap-1 mt-0.5 truncate">
                                <i data-lucide="user" class="w-3.5 h-3.5 text-indigo-500 flex-shrink-0"></i>
                                ${asset.assetCustodian || '-'}
                            </span>
                        </div>
                        <div>
                            <span class="text-slate-400 block">วันที่ได้มา / อายุ:</span>
                            <span class="font-medium text-slate-700 mt-0.5 block">${formatToThaiDate(asset.assetAcquisitionDate)} (${calculateAssetAge(asset.assetAcquisitionDate)})</span>
                        </div>
                        <div>
                            <span class="text-slate-400 block">ประวัติการซ่อม:</span>
                            <span class="font-medium text-slate-700 mt-0.5 block">${repairSummary}</span>
                        </div>
                        ${asset.specifications ? `
                        <div class="col-span-2 pt-1.5 border-t border-slate-200/60">
                            <span class="text-slate-400 block">คุณลักษณะ / รายละเอียด:</span>
                            <span class="font-medium text-slate-700 mt-0.5 block">${asset.specifications}</span>
                        </div>` : ''}
                    </div>

                    ${recentRepairsHtml}

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        <button type="button" class="quick-repair-this-asset-btn bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-semibold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all hover:scale-[1.01]" data-code="${asset.assetCode}">
                            <i data-lucide="wrench" class="w-3.5 h-3.5"></i>
                            แจ้งซ่อมครุภัณฑ์ชิ้นนี้
                        </button>
                        <button type="button" class="quick-track-this-asset-btn bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all" data-code="${asset.assetCode}">
                            <i data-lucide="clipboard-list" class="w-3.5 h-3.5"></i>
                            ติดตามสถานะงานซ่อม
                        </button>
                    </div>
                    <div class="pt-1 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                        <span>สำหรับเจ้าหน้าที่ตรวจนับพัสดุประจำปี:</span>
                        <button type="button" class="quick-annual-inspect-this-asset-btn text-purple-600 hover:text-purple-800 font-semibold inline-flex items-center gap-1 hover:underline" data-code="${asset.assetCode}">
                            <i data-lucide="lock" class="w-3 h-3"></i> เข้าสู่ระบบเพื่อตรวจนับประจำปี
                        </button>
                    </div>
                </div>`;
        };

        Swal.fire({
            title: 'ข้อมูลและสถานะครุภัณฑ์',
            html: `
                <div class="space-y-4 text-left">
                    <p class="text-xs text-slate-500 -mt-2">สแกน QR Code (รองรับทั้งป้ายเก่าและป้ายใหม่) หรือพิมพ์รหัส/ชื่อครุภัณฑ์ เพื่อดูข้อมูลและแจ้งซ่อมทันที</p>

                    <!-- กล่องค้นหาและปุ่มสแกน -->
                    <div class="space-y-2">
                        <div class="relative">
                            <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
                            <input type="text" id="swalAssetSearchInput" value="${cleanInitialCode}" class="form-input pl-10 text-sm" placeholder="พิมพ์รหัสครุภัณฑ์ หรือชื่อครุภัณฑ์...">
                        </div>
                        <button type="button" id="swalStartQrScannerBtn" class="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-semibold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all hover:scale-[1.01]">
                            <i data-lucide="camera" class="w-4 h-4"></i>
                            เปิดกล้องสแกน QR Code บนตัวครุภัณฑ์
                        </button>
                    </div>

                    <!-- กล้องสำหรับสแกน -->
                    <div id="swalQrScannerBox" class="hidden p-3 bg-slate-900 rounded-2xl relative">
                        <div id="swal-qr-reader" class="rounded-xl overflow-hidden"></div>
                        <button type="button" id="swalStopQrScannerBtn" class="mt-2 w-full bg-slate-800 hover:bg-slate-700 text-slate-200 py-2 px-3 rounded-xl text-xs font-medium transition-colors">
                            ปิดกล้องสแกน
                        </button>
                    </div>

                    <!-- พื้นที่แสดงผลการค้นหา -->
                    <div id="swalAssetCardContainer" class="min-h-[160px]"></div>
                </div>
            `,
            width: '560px',
            showConfirmButton: false,
            showCloseButton: true,
            customClass: {
                popup: 'rounded-3xl shadow-2xl p-6 sm:p-7'
            },
            didOpen: () => {
                lucide.createIcons();
                const $input = $('#swalAssetSearchInput');
                const $container = $('#swalAssetCardContainer');

                const performSearch = (query) => {
                    const cleanQuery = typeof extractAssetCodeFromQr === 'function' ? extractAssetCodeFromQr(query) : (query || '').trim();
                    if (!cleanQuery) {
                        $container.html(`
                            <div class="p-8 text-center bg-slate-50 rounded-2xl border border-slate-100 text-slate-400">
                                <i data-lucide="qr-code" class="w-8 h-8 mx-auto mb-2 text-slate-300"></i>
                                <p class="text-xs">กรุณากรอกรหัสครุภัณฑ์ หรือกดปุ่มเปิดกล้องเพื่อสแกน QR Code</p>
                            </div>
                        `);
                        lucide.createIcons();
                        return;
                    }
                    const found = typeof findAssetByQrOrQuery === 'function'
                        ? findAssetByQrOrQuery(cleanQuery, false)
                        : appData.items.find(i =>
                            String(i.assetCode).toLowerCase() === cleanQuery.toLowerCase() ||
                            String(i.id).toLowerCase() === cleanQuery.toLowerCase() ||
                            String(i.assetName).toLowerCase().includes(cleanQuery.toLowerCase())
                        );
                    if (found && $input.val() !== found.assetCode && query === decodedLastScan) {
                        $input.val(found.assetCode);
                    }
                    $container.html(renderAssetCard(found));
                    lucide.createIcons();
                };

                let decodedLastScan = '';

                // ค้นหาตามค่าเริ่มต้น
                if (cleanInitialCode) performSearch(cleanInitialCode);
                else performSearch('');

                $input.on('input', function () {
                    performSearch($(this).val());
                });

                // การสแกนกล้องใน Swal
                $('#swalStartQrScannerBtn').on('click', () => {
                    $('#swalQrScannerBox').removeClass('hidden');
                    try {
                        html5QrScannerInstance = new Html5Qrcode("swal-qr-reader");
                        html5QrScannerInstance.start(
                            { facingMode: "environment" },
                            { fps: 30, qrbox: { width: 220, height: 160 } },
                            (decodedText) => {
                                decodedLastScan = decodedText;
                                const extracted = typeof extractAssetCodeFromQr === 'function' ? extractAssetCodeFromQr(decodedText) : decodedText;
                                $input.val(extracted);
                                performSearch(decodedText);
                                if (html5QrScannerInstance) {
                                    html5QrScannerInstance.stop().then(() => {
                                        $('#swalQrScannerBox').addClass('hidden');
                                    }).catch(() => $('#swalQrScannerBox').addClass('hidden'));
                                }
                            },
                            () => {}
                        ).catch(err => {
                            console.error("Camera scan error:", err);
                            Swal.showValidationMessage('ไม่สามารถเปิดกล้องได้: ' + err);
                            $('#swalQrScannerBox').addClass('hidden');
                        });
                    } catch (e) {
                        console.error(e);
                    }
                });

                $('#swalStopQrScannerBtn').on('click', () => {
                    if (html5QrScannerInstance && html5QrScannerInstance.getState() === 2) {
                        html5QrScannerInstance.stop().finally(() => {
                            $('#swalQrScannerBox').addClass('hidden');
                        });
                    } else {
                        $('#swalQrScannerBox').addClass('hidden');
                    }
                });

                // ปุ่มแจ้งซ่อมครุภัณฑ์ชิ้นนี้จากภายในการ์ด
                $(document).off('click.publicRepairAsset').on('click.publicRepairAsset', '.quick-repair-this-asset-btn', function () {
                    const code = $(this).data('code');
                    Swal.close();
                    setTimeout(() => uiService.openPublicRepairModal(code), 200);
                });

                // ปุ่มดูสถานะงานซ่อมของครุภัณฑ์ชิ้นนี้
                $(document).off('click.publicTrackAsset').on('click.publicTrackAsset', '.quick-track-this-asset-btn', function () {
                    const code = $(this).data('code');
                    Swal.close();
                    setTimeout(() => uiService.openPublicTrackRepairModal(code), 200);
                });

                // ปุ่มสำหรับเจ้าหน้าที่ต้องการตรวจนับครุภัณฑ์ประจำปี (บังคับ Login ก่อนเสมอ)
                $(document).off('click.publicInspectAsset').on('click.publicInspectAsset', '.quick-annual-inspect-this-asset-btn', function () {
                    const code = $(this).data('code');
                    Swal.close();
                    window._pendingInspectionAssetCode = code;
                    setTimeout(() => uiService.openPublicAnnualInspectAction(code), 200);
                });

                // หากเรียกจากลิงก์ ?scan=1 ให้เปิดกล้องสแกนอัตโนมัติ
                if (autoStartScanner) {
                    setTimeout(() => $('#swalStartQrScannerBtn').trigger('click'), 250);
                }
            },
            willClose: () => {
                if (html5QrScannerInstance && html5QrScannerInstance.getState() === 2) {
                    html5QrScannerInstance.stop().catch(() => {});
                }
            }
        });
    },

    /**
     * เครื่องมือที่ 3: ติดตามแจ้งซ่อม (ค้นหา กรองตามสถานะ และเช็กความคืบหน้าการซ่อมบำรุงโดยไม่ต้อง Login)
     */
    openPublicTrackRepairModal: function (initialSearchQuery = '') {
        const repairs = appData.repairRequests || [];
        const pendingCount = repairs.filter(r => r.status === 'รอดำเนินการ').length;
        const inProgressCount = repairs.filter(r => r.status === 'กำลังดำเนินการ').length;
        const doneCount = repairs.filter(r => r.status === 'ซ่อมเสร็จสิ้น').length;
        let currentStatusFilter = 'all';

        const renderRepairsList = (items) => {
            if (items.length === 0) {
                return `
                    <div class="py-10 text-center text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                        <i data-lucide="clipboard-x" class="w-10 h-10 mx-auto mb-2 text-slate-300"></i>
                        <p class="text-sm font-medium">ไม่พบรายการแจ้งซ่อมที่ตรงกับการค้นหา</p>
                    </div>`;
            }

            return items.map((r) => {
                const origIdx = repairs.indexOf(r);
                const isNoCode = r.assetId === 'ไม่มีเลขครุภัณฑ์' || r.assetId === 'UNTAGGED' || !r.assetId;
                let displayName = '';
                let displayLoc = '';
                const parsed = parseRepairDescription(r.description);
                let cleanDesc = parsed.cleanDescription;

                if (parsed.hasCustomHeader) {
                    displayName = parsed.itemName;
                    displayLoc = parsed.location;
                } else if (!isNoCode) {
                    const related = (appData.items || []).find(a => a.assetCode === r.assetId);
                    if (related) {
                        displayName = related.assetName;
                        displayLoc = related.assetLocation;
                    }
                }

                const badge = renderStatusBadge(r.status, 'repair');
                const validImgs = typeof sanitizeImageUrls === 'function' ? sanitizeImageUrls(r.images) : [];
                const thumbHtml = validImgs.length > 0
                    ? `<a href="${validImgs[0]}" target="_blank" title="ดูภาพประกอบ" class="w-12 h-12 rounded-xl overflow-hidden border border-slate-200 flex-shrink-0"><img src="${validImgs[0]}" class="w-full h-full object-cover"></a>`
                    : '';

                return `
                    <div class="p-4 bg-white hover:bg-slate-50/80 rounded-2xl border border-slate-200/80 shadow-xs transition-all space-y-2.5">
                        <div class="flex items-start justify-between gap-2">
                            <div class="flex flex-wrap items-center gap-1.5 min-w-0">
                                ${isNoCode
                                    ? `<span class="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">ไม่มีเลขครุภัณฑ์</span>`
                                    : `<span class="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">${r.assetId}</span>`
                                }
                                ${displayName ? `<span class="font-bold text-sm text-slate-800 truncate">${displayName}</span>` : ''}
                            </div>
                            <div class="flex-shrink-0">${badge}</div>
                        </div>

                        <div class="flex items-start gap-2.5">
                            ${thumbHtml}
                            <p class="flex-1 text-xs text-slate-600 line-clamp-2 bg-slate-50 p-2.5 rounded-xl border border-slate-100">${cleanDesc}</p>
                        </div>

                        <div class="flex items-center justify-between text-[11px] text-slate-400 pt-1.5 border-t border-slate-100">
                            <span>ผู้แจ้ง: <strong class="text-slate-600">${r.reporter || '-'}</strong> (${formatToThaiDate(r.dateReported)})</span>
                            <div class="flex items-center gap-2">
                                ${displayLoc ? `<span class="flex items-center gap-1"><i data-lucide="map-pin" class="w-3 h-3 text-slate-400"></i>${displayLoc}</span>` : ''}
                                ${origIdx > -1 ? `<button type="button" class="public-view-repair-detail-btn text-blue-600 hover:underline font-semibold" data-index="${origIdx}">รายละเอียด</button>` : ''}
                            </div>
                        </div>
                    </div>`;
            }).join('');
        };

        Swal.fire({
            title: 'ติดตามสถานะการแจ้งซ่อม',
            html: `
                <div class="space-y-4 text-left">
                    <div class="flex items-center justify-between gap-2 -mt-2">
                        <p class="text-xs text-slate-500">ตรวจสอบสถานะและความคืบหน้าของรายการแจ้งซ่อมทั้งหมด</p>
                        <button type="button" id="swalNewRepairFromTrackBtn" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-xs transition-colors flex-shrink-0">
                            <i data-lucide="plus" class="w-3.5 h-3.5"></i> แจ้งซ่อมใหม่
                        </button>
                    </div>

                    <!-- Summary Filter Badges (คลิกเพื่อกรองตามสถานะได้) -->
                    <div class="grid grid-cols-4 gap-2 text-center text-xs">
                        <button type="button" data-status="all" class="track-status-filter-btn p-2.5 rounded-xl bg-slate-800 text-white border border-slate-800 transition-all shadow-xs">
                            <span class="block text-[10px] opacity-80">ทั้งหมด</span>
                            <span class="font-bold text-sm">${repairs.length}</span>
                        </button>
                        <button type="button" data-status="รอดำเนินการ" class="track-status-filter-btn p-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition-all">
                            <span class="block text-amber-600 text-[10px]">รอดำเนินการ</span>
                            <span class="font-bold text-amber-700 text-sm">${pendingCount}</span>
                        </button>
                        <button type="button" data-status="กำลังดำเนินการ" class="track-status-filter-btn p-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 transition-all">
                            <span class="block text-blue-600 text-[10px]">กำลังซ่อม</span>
                            <span class="font-bold text-blue-700 text-sm">${inProgressCount}</span>
                        </button>
                        <button type="button" data-status="ซ่อมเสร็จสิ้น" class="track-status-filter-btn p-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition-all">
                            <span class="block text-emerald-600 text-[10px]">เสร็จสิ้น</span>
                            <span class="font-bold text-emerald-700 text-sm">${doneCount}</span>
                        </button>
                    </div>

                    <!-- Search Input -->
                    <div class="relative">
                        <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
                        <input type="text" id="swalTrackRepairSearchInput" value="${initialSearchQuery}" class="form-input pl-10 text-sm" placeholder="ค้นหาจากรหัสครุภัณฑ์, ชื่อรายการ, สถานที่ หรือชื่อผู้แจ้ง...">
                    </div>

                    <!-- List Container -->
                    <div id="swalTrackRepairListContainer" class="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                        ${renderRepairsList(repairs.slice().reverse())}
                    </div>
                </div>
            `,
            width: '600px',
            showConfirmButton: false,
            showCloseButton: true,
            customClass: {
                popup: 'rounded-3xl shadow-2xl p-6 sm:p-7'
            },
            didOpen: () => {
                lucide.createIcons();

                const applyTrackFilters = () => {
                    const q = ($('#swalTrackRepairSearchInput').val() || '').toLowerCase().trim();
                    const filtered = repairs.filter(r => {
                        if (currentStatusFilter !== 'all' && r.status !== currentStatusFilter) return false;
                        if (!q) return true;
                        const relatedAsset = (appData.items || []).find(a => a.assetCode === r.assetId);
                        const assetNameStr = relatedAsset ? `${relatedAsset.assetName} ${relatedAsset.assetLocation}` : '';
                        return Object.values(r).some(v => String(v || '').toLowerCase().includes(q)) ||
                            assetNameStr.toLowerCase().includes(q);
                    });
                    $('#swalTrackRepairListContainer').html(renderRepairsList(filtered.slice().reverse()));
                    lucide.createIcons();
                };

                if (initialSearchQuery) {
                    applyTrackFilters();
                }

                $('#swalTrackRepairSearchInput').on('input', applyTrackFilters);

                $('.track-status-filter-btn').on('click', function () {
                    currentStatusFilter = $(this).data('status');
                    $('.track-status-filter-btn').removeClass('ring-2 ring-offset-1 ring-blue-600 scale-[1.02]');
                    $(this).addClass('ring-2 ring-offset-1 ring-blue-600 scale-[1.02]');
                    applyTrackFilters();
                });

                $('#swalNewRepairFromTrackBtn').on('click', () => {
                    Swal.close();
                    setTimeout(() => uiService.openPublicRepairModal(), 200);
                });

                $(document).off('click.publicRepairDetail').on('click.publicRepairDetail', '.public-view-repair-detail-btn', function () {
                    const idx = parseInt($(this).data('index'), 10);
                    if (!isNaN(idx) && typeof uiService.viewRepairRequestDetails === 'function') {
                        uiService.viewRepairRequestDetails(idx);
                    }
                });
            }
        });
    },

    /**
     * เครื่องมือที่ 4: ตรวจครุภัณฑ์ประจำปี (บังคับให้เจ้าหน้าที่เข้าสู่ระบบก่อนสแกนตรวจนับเสมอ)
     */
    openPublicAnnualInspectAction: function (prefilledCode = '') {
        if (prefilledCode) {
            window._pendingInspectionAssetCode = prefilledCode;
        }
        if (typeof currentUser !== 'undefined' && currentUser) {
            menuService.showView('asset-inspection-view');
            if (window._pendingInspectionAssetCode) {
                const targetCode = window._pendingInspectionAssetCode;
                window._pendingInspectionAssetCode = null;
                setTimeout(() => {
                    $('#inspectionAssetCode').val(targetCode).trigger('blur');
                }, 200);
            }
        } else {
            Swal.fire({
                title: 'ตรวจครุภัณฑ์ประจำปี (เฉพาะเจ้าหน้าที่)',
                text: 'การตรวจนับครุภัณฑ์ประจำปีจำเป็นต้องเข้าสู่ระบบสำหรับเจ้าหน้าที่ เพื่อบันทึกชื่อผู้ตรวจสอบ วันที่ตรวจ และผลการประเมินสภาพลงในทะเบียน',
                icon: 'info',
                showCancelButton: true,
                confirmButtonText: 'เข้าสู่ระบบเจ้าหน้าที่',
                cancelButtonText: 'ยกเลิก',
                confirmButtonColor: '#2563eb',
                customClass: {
                    popup: 'rounded-3xl shadow-2xl p-6 sm:p-7'
                }
            }).then((res) => {
                if (res.isConfirmed) {
                    window._redirectAfterLogin = 'asset-inspection-view';
                    authService.showLoginView();
                }
            });
        }
    },

    // ======================================================================
    // Work Order Print & Technician Quick Update System (ระบบพิมพ์ใบแจ้งซ่อม)
    // ======================================================================

    /**
     * เจเนอเรตรหัส QR Code แบบออฟไลน์ คืนค่าเป็น DataURL (PNG Base64)
     */
    generateQrDataUrl: function (text, size = 180) {
        return new Promise((resolve) => {
            const tempDiv = document.createElement('div');
            tempDiv.style.position = 'absolute';
            tempDiv.style.left = '-9999px';
            tempDiv.style.top = '-9999px';
            document.body.appendChild(tempDiv);

            new QRCode(tempDiv, {
                text: text,
                width: size,
                height: size,
                correctLevel: QRCode.CorrectLevel.M
            });

            setTimeout(() => {
                const canvas = tempDiv.querySelector('canvas');
                let dataUrl = '';
                if (canvas) {
                    dataUrl = canvas.toDataURL('image/png');
                } else {
                    const img = tempDiv.querySelector('img');
                    dataUrl = img ? img.src : '';
                }
                tempDiv.remove();
                resolve(dataUrl);
            }, 80);
        });
    },

    /**
     * เปิดหน้าต่างตัวอย่างและตัวเลือกการพิมพ์ใบแจ้งซ่อม / ใบส่งมอบงาน
     */
    openWorkOrderPrintModal: async function (index) {
        const item = (appData.repairRequests || [])[index];
        if (!item) {
            Swal.fire('ข้อผิดพลาด', 'ไม่พบข้อมูลการแจ้งซ่อมที่ต้องการพิมพ์', 'error');
            return;
        }

        const isNoCode = item.assetId === 'ไม่มีเลขครุภัณฑ์' || item.assetId === 'UNTAGGED' || !item.assetId || item.assetId === '-';
        let assetName = '-';
        let assetLocation = '-';
        const parsed = parseRepairDescription(item.description);
        let cleanDescription = parsed.cleanDescription;

        if (parsed.hasCustomHeader) {
            assetName = parsed.itemName;
            assetLocation = parsed.location;
        } else if (!isNoCode) {
            const relatedAsset = (appData.items || []).find(a => a.assetCode === item.assetId);
            if (relatedAsset) {
                assetName = relatedAsset.assetName;
                assetLocation = relatedAsset.assetLocation || '-';
            }
        }

        const s = appData.settings || {};
        const orgName = s.organizationName || 'โรงเรียนบ้านประถมศึกษา';
        const orgSubtitle = s.agencyName || s.organizationSubtitle || 'สำนักงานเขตพื้นที่การศึกษาประถมศึกษา';
        let orgLogo = s.logoUrl || s.logo || s.organizationLogo || '';

        if (!orgLogo && $('#login-view-logo').length && $('#login-view-logo').attr('src')) {
            orgLogo = $('#login-view-logo').attr('src');
        }
        if (!orgLogo && $('#public-view-logo').length && $('#public-view-logo').attr('src')) {
            orgLogo = $('#public-view-logo').attr('src');
        }
        if (!orgLogo && $('#settingsLogoPreview').length && $('#settingsLogoPreview').attr('src')) {
            orgLogo = $('#settingsLogoPreview').attr('src');
        }
        if (!orgLogo) {
            orgLogo = 'https://cdn-icons-png.flaticon.com/512/2897/2897785.png';
        }

        if (typeof sanitizeImageUrls === 'function' && !orgLogo.startsWith('data:image')) {
            const sanitized = sanitizeImageUrls(orgLogo);
            if (sanitized && sanitized.length > 0) {
                orgLogo = sanitized[0];
            }
        }

        const dateObj = new Date(item.dateReported || Date.now());
        const docYear = !isNaN(dateObj.getTime()) ? (dateObj.getFullYear() + 543) : (new Date().getFullYear() + 543);
        const rawId = String(item.id || '').trim();
        const isLegacyRandomId = /^RE-[a-z0-9]{10,}$/i.test(rawId);
        const workOrderNo = (rawId && !isLegacyRandomId)
            ? rawId
            : `WO-${docYear}-${String(rawId || (index + 1)).padStart(4, '0')}`;

        // สร้าง URL ให้ช่างหน้างานสแกน QR Code แล้วเปิดมาอัปเดตงานซ่อมได้ทันที
        const scanUrl = `${window.location.origin}${window.location.pathname}#/views/generic-management.html?entity=repairRequests&repairId=${encodeURIComponent(item.id || item.assetId || index)}`;
        const qrDataUrl = await this.generateQrDataUrl(scanUrl, 200);

        Swal.fire({
            title: 'พิมพ์ใบแจ้งซ่อม / ใบส่งมอบงานซ่อม',
            html: `
                <div class="text-left space-y-4">
                    <p class="text-xs text-slate-500 -mt-2">เลือกขนาดใบงานที่ต้องการพิมพ์ เอกสารจะมี QR Code สำหรับติดไปกับเครื่องเพื่อให้ช่างสแกนอัปเดตงานได้ทันที</p>

                    <!-- School Header Preview -->
                    <div class="flex items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-2xl">
                        <img src="${orgLogo}" class="w-12 h-12 object-contain rounded-xl border border-slate-200 bg-white p-1 flex-shrink-0 shadow-xs" onerror="this.src='https://cdn-icons-png.flaticon.com/512/2897/2897785.png'">
                        <div class="min-w-0">
                            <h4 class="font-bold text-slate-800 text-sm truncate">${orgName}</h4>
                            <p class="text-xs text-slate-500 truncate">${orgSubtitle}</p>
                        </div>
                    </div>

                    <!-- Page Size Selector -->
                    <div class="p-3 bg-slate-50 border border-slate-200 rounded-2xl">
                        <label class="block text-xs font-bold text-slate-700 mb-2">เลือกขนาดเอกสาร</label>
                        <div class="grid grid-cols-2 gap-2.5">
                            <label class="wo-size-card p-3 rounded-xl border cursor-pointer flex flex-col items-center gap-1 transition-all bg-purple-50/80 border-purple-500 text-purple-800 shadow-sm">
                                <input type="radio" name="woPrintSize" value="a4" checked class="text-purple-600 focus:ring-purple-500">
                                <span class="text-xs font-bold mt-1">ขนาด A4 เต็มแผ่น</span>
                                <span class="text-[10px] text-slate-500 text-center">ส่งมอบงาน / แนบเบิกจ่าย</span>
                            </label>
                            <label class="wo-size-card p-3 rounded-xl border cursor-pointer flex flex-col items-center gap-1 transition-all bg-white border-slate-200 text-slate-600 hover:border-purple-300">
                                <input type="radio" name="woPrintSize" value="half" class="text-purple-600 focus:ring-purple-500">
                                <span class="text-xs font-bold mt-1">ขนาดครึ่ง A4 (A5)</span>
                                <span class="text-[10px] text-slate-500 text-center">ประหยัดกระดาษ / แปะติดเครื่อง</span>
                            </label>
                        </div>
                    </div>

                    <!-- Summary Info Box -->
                    <div class="p-3.5 bg-white border border-slate-200 rounded-2xl text-xs space-y-2">
                        <div class="flex items-center justify-between border-b pb-2">
                            <span class="text-slate-500">หมายเลขใบงาน:</span>
                            <span class="font-mono font-bold text-purple-700 text-sm">${workOrderNo}</span>
                        </div>
                        <div class="flex items-center justify-between">
                            <span class="text-slate-500">รหัส / รายการส่งซ่อม:</span>
                            <span class="font-bold text-slate-800">${item.assetId} - ${assetName}</span>
                        </div>
                        <div class="flex items-center justify-between">
                            <span class="text-slate-500">สถานที่ตั้ง:</span>
                            <span class="text-slate-700">${assetLocation}</span>
                        </div>
                        <div class="flex items-center justify-between">
                            <span class="text-slate-500">ผู้แจ้งซ่อม:</span>
                            <span class="text-slate-700 font-medium">${item.reporter || '-'} (${formatToThaiDate(item.dateReported)})</span>
                        </div>
                        <div class="flex items-center justify-between border-t pt-2">
                            <span class="text-slate-500">สถานะปัจจุบัน:</span>
                            <div>${renderStatusBadge(item.status, 'repair')}</div>
                        </div>
                    </div>

                    <!-- QR Code Preview Info -->
                    <div class="flex items-center gap-3 p-3 bg-purple-50/50 rounded-xl border border-purple-100 text-xs text-purple-900">
                        <img src="${qrDataUrl}" class="w-14 h-14 bg-white p-1 rounded-lg border border-purple-200 shadow-xs flex-shrink-0">
                        <div>
                            <span class="font-bold block">มี QR Code สแกนอัปเดตงานอัตโนมัติ</span>
                            <span class="text-[11px] text-purple-700/80">เมื่อช่างสแกน QR Code บนใบงาน ระบบจะเปิดหน้าอัปเดตสถานะงานซ่อมนี้ให้ทันที</span>
                        </div>
                    </div>
                </div>
            `,
            width: '520px',
            showCancelButton: true,
            confirmButtonText: '<i data-lucide="printer" class="w-4 h-4 mr-1.5 inline"></i> สั่งพิมพ์ใบงาน',
            cancelButtonText: 'ยกเลิก',
            confirmButtonColor: '#7c3aed',
            customClass: {
                popup: 'rounded-3xl shadow-2xl p-6 sm:p-7'
            },
            didOpen: () => {
                lucide.createIcons();
                $('input[name="woPrintSize"]').on('change', function () {
                    $('.wo-size-card').removeClass('bg-purple-50/80 border-purple-500 text-purple-800 shadow-sm').addClass('bg-white border-slate-200 text-slate-600');
                    $(this).closest('.wo-size-card').removeClass('bg-white border-slate-200 text-slate-600').addClass('bg-purple-50/80 border-purple-500 text-purple-800 shadow-sm');
                });
            }
        }).then((result) => {
            if (result.isConfirmed) {
                const selectedSize = $('input[name="woPrintSize"]:checked').val() || 'a4';
                this.executeWorkOrderPrint(index, selectedSize, qrDataUrl, workOrderNo);
            }
        });
    },

    /**
     * สร้างหน้าต่างการพิมพ์และสั่งพิมพ์ใบแจ้งซ่อมตามขนาดที่เลือก
     */
    executeWorkOrderPrint: function (index, size, qrDataUrl, workOrderNo) {
        const item = (appData.repairRequests || [])[index];
        if (!item) return;

        const isNoCode = item.assetId === 'ไม่มีเลขครุภัณฑ์' || item.assetId === 'UNTAGGED' || !item.assetId || item.assetId === '-';
        let assetName = '-';
        let assetLocation = '-';
        let modelBrand = '-';
        let assetCustodian = '-';
        let assetType = '-';
        const parsed = parseRepairDescription(item.description);
        let cleanDescription = parsed.cleanDescription;

        if (parsed.hasCustomHeader) {
            assetName = parsed.itemName;
            assetLocation = parsed.location;
        } else if (!isNoCode) {
            const relatedAsset = (appData.items || []).find(a => a.assetCode === item.assetId);
            if (relatedAsset) {
                assetName = relatedAsset.assetName || '-';
                assetLocation = relatedAsset.assetLocation || '-';
                modelBrand = relatedAsset.modelBrand || '-';
                assetCustodian = relatedAsset.assetCustodian || '-';
                assetType = relatedAsset.assetType || '-';
            }
        }

        const s = appData.settings || {};
        const orgName = s.organizationName || 'โรงเรียนบ้านประถมศึกษา';
        const orgSubtitle = s.agencyName || s.organizationSubtitle || 'สำนักงานเขตพื้นที่การศึกษาประถมศึกษา';
        let orgLogo = s.logoUrl || s.logo || s.organizationLogo || '';

        if (!orgLogo && $('#login-view-logo').length && $('#login-view-logo').attr('src')) {
            orgLogo = $('#login-view-logo').attr('src');
        }
        if (!orgLogo && $('#public-view-logo').length && $('#public-view-logo').attr('src')) {
            orgLogo = $('#public-view-logo').attr('src');
        }
        if (!orgLogo && $('#settingsLogoPreview').length && $('#settingsLogoPreview').attr('src')) {
            orgLogo = $('#settingsLogoPreview').attr('src');
        }
        if (!orgLogo) {
            orgLogo = 'https://cdn-icons-png.flaticon.com/512/2897/2897785.png';
        }

        if (typeof sanitizeImageUrls === 'function' && !orgLogo.startsWith('data:image')) {
            const sanitized = sanitizeImageUrls(orgLogo);
            if (sanitized && sanitized.length > 0) {
                orgLogo = sanitized[0];
            }
        }
        const thaiDate = formatToThaiDate(item.dateReported);

        // เตรียมชุดข้อมูลส่งไปยังไฟล์เทมเพลต views/print-work-order.html
        const workOrderPayload = {
            size: size || 'a4',
            workOrderNo,
            orgName,
            orgSubtitle,
            orgLogo,
            thaiDate,
            status: item.status || 'รอดำเนินการ',
            assetId: item.assetId || 'ไม่มีเลขครุภัณฑ์',
            assetName,
            assetLocation,
            modelBrand,
            reporter: item.reporter || '-',
            assetCustodian,
            cleanDescription,
            qrDataUrl
        };

        localStorage.setItem('SMARTKURU_PRINT_WORK_ORDER_DATA', JSON.stringify(workOrderPayload));
        if (typeof dataService !== 'undefined' && dataService.recordAuditLog) {
            dataService.recordAuditLog('พิมพ์ใบแจ้งซ่อม', 'repairRequests', item.id || workOrderNo, `พิมพ์ใบแจ้งซ่อม ${workOrderNo} (${item.assetId || 'ไม่มีเลขครุภัณฑ์'})`);
        }

        const printWindow = window.open('views/print-work-order.html?autoprint=1', '_blank');
        if (!printWindow) {
            Swal.fire('การเปิดหน้าต่างพิมพ์ถูกบล็อก', 'กรุณาอนุญาตป๊อปอัป (Pop-up) บนเบราว์เซอร์ของคุณเพื่อพิมพ์ใบงาน', 'warning');
        }
    },

    /**
     * เปิดหน้าต่างอัปเดตงานซ่อมสำหรับช่างเมื่อสแกน QR Code จากใบงาน
     */
    openRepairForUpdate: function (repairId) {
        const repairs = appData.repairRequests || [];
        const index = repairs.findIndex(r => String(r.id) === String(repairId) || String(r.assetId) === String(repairId));
        if (index === -1) {
            Swal.fire({
                icon: 'warning',
                title: 'ไม่พบใบงาน',
                text: `ไม่พบข้อมูลใบสั่งซ่อมรหัส "${repairId}" ในระบบ`,
                confirmButtonText: 'ตกลง'
            });
            return;
        }

        // หากผู้ใช้มีสิทธิ์เข้าถึงระบบอยู่แล้ว ให้เปิดฟอร์มแก้ไขทันที
        if (typeof currentUser !== 'undefined' && currentUser && ['admin', 'staff', 'worker'].includes(currentUser.role)) {
            this.openModal({ entity: 'repairRequests' }, index);
            Swal.fire({
                toast: true,
                position: 'top-end',
                icon: 'success',
                title: `เปิดใบงาน ${repairId} พร้อมอัปเดตแล้ว`,
                showConfirmButton: false,
                timer: 2500
            });
        } else {
            // หากเป็นช่างหน้างานบนมือถือที่ยังไม่ได้ล็อกอิน ให้เปิดหน้าอัปเดตด่วน
            this.viewRepairRequestDetails(index);
        }
    },

    /**
     * เปิดหน้าต่างตั้งค่าก่อนพิมพ์รายงานผลการตรวจนับประจำปี (แบบฟอร์ม สพฐ. / ระเบียบพัสดุ)
     */
    openAnnualInspectionReportModal: function (selectedPeriodId = null) {
        const periods = appData.inspectionPeriods || [];
        const s = appData.settings || {};
        const savedCommittee = JSON.parse(localStorage.getItem('SMARTKURU_ANNUAL_COMMITTEE') || '{}');

        // สร้างตัวเลือกช่วงเวลาตรวจสอบ
        let periodsOptionsHtml = '';
        if (periods.length === 0) {
            const currentYear = new Date().getFullYear() + 543;
            periodsOptionsHtml = `<option value="current">ปีงบประมาณ ${currentYear} (รอบปัจจุบัน)</option>`;
        } else {
            periodsOptionsHtml = periods.map(p => {
                const isSelected = selectedPeriodId && String(p.id) === String(selectedPeriodId) ? 'selected' : '';
                const dateText = p.startDate && p.endDate ? ` (${formatToThaiDate(p.startDate)} ถึง ${formatToThaiDate(p.endDate)})` : '';
                return `<option value="${p.id}" ${isSelected}>ปีงบประมาณ ${p.year}${dateText}</option>`;
            }).join('');
        }

        const chairmanName = savedCommittee.chairmanName || '';
        const chairmanPosition = savedCommittee.chairmanPosition || 'ครู วิทยฐานะชำนาญการพิเศษ';
        const member1Name = savedCommittee.member1Name || '';
        const member1Position = savedCommittee.member1Position || 'ครู';
        const member2Name = savedCommittee.member2Name || '';
        const member2Position = savedCommittee.member2Position || 'ครู';
        const member3Name = savedCommittee.member3Name || s.supplyOfficerName || '';
        const member3Position = savedCommittee.member3Position || 'เจ้าหน้าที่พัสดุ / ครู';
        const directorName = savedCommittee.directorName || s.directorName || '';
        const todayThai = formatToThaiDate(new Date().toISOString());

        Swal.fire({
            title: 'พิมพ์รายงานผลการตรวจนับประจำปี',
            html: `
                <div class="text-left space-y-4 max-h-[75vh] overflow-y-auto pr-1 text-xs">
                    <p class="text-slate-500 -mt-2">แบบรายงานผลการตรวจสอบพัสดุประจำปีตามระเบียบกระทรวงการคลังฯ พ.ศ. 2560 (ข้อ 213) สำหรับสถานศึกษาในสังกัด สพฐ.</p>

                    <!-- การตั้งค่ารอบและรูปแบบเอกสาร -->
                    <div class="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                        <h4 class="font-bold text-slate-800 text-sm flex items-center gap-2">
                            <span class="w-6 h-6 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center text-xs">
                                <i data-lucide="sliders" class="w-3.5 h-3.5"></i>
                            </span>
                            ข้อมูลรอบปีงบประมาณและรูปแบบเอกสาร
                        </h4>

                        <div class="space-y-1">
                            <label class="block font-semibold text-slate-700">เลือกรอบปีงบประมาณที่ตรวจนับ <span class="text-red-500">*</span></label>
                            <select id="modalReportPeriodId" class="form-input text-xs w-full font-medium">
                                ${periodsOptionsHtml}
                            </select>
                        </div>

                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                            <div>
                                <label class="block font-semibold text-slate-700 mb-1">การจัดวางหน้ากระดาษ</label>
                                <select id="modalReportOrientation" class="form-input text-xs w-full">
                                    <option value="landscape" selected>แนวนอน A4 (แนะนำ)</option>
                                    <option value="portrait">แนวตั้ง A4</option>
                                </select>
                            </div>
                            <div>
                                <label class="block font-semibold text-slate-700 mb-1">ขอบเขตรายการ</label>
                                <select id="modalReportScope" class="form-input text-xs w-full">
                                    <option value="all" selected>ครุภัณฑ์ทั้งหมดในทะเบียน</option>
                                    <option value="issues">เฉพาะรายการที่มีปัญหา</option>
                                    <option value="inspected">เฉพาะที่ตรวจนับแล้ว</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label class="block font-semibold text-slate-700 mb-1">วันที่ออกรายงาน</label>
                            <input type="text" id="modalReportDateText" class="form-input text-xs w-full" value="${todayThai}" placeholder="เช่น 30 กันยายน 2568">
                        </div>
                    </div>

                    <!-- คณะกรรมการตรวจนับประจำปี (ประธาน + กรรมการ 3 ท่าน) -->
                    <div class="p-4 bg-white border border-slate-200 rounded-2xl space-y-3">
                        <div class="flex items-center justify-between">
                            <h4 class="font-bold text-slate-800 text-sm flex items-center gap-2">
                                <span class="w-6 h-6 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs">
                                    <i data-lucide="users" class="w-3.5 h-3.5"></i>
                                </span>
                                คณะกรรมการตรวจนับพัสดุประจำปี (4 ท่าน)
                            </h4>
                            <span class="text-[11px] text-slate-400">บันทึกค่าจำไว้ให้อัตโนมัติ</span>
                        </div>

                        <!-- 1. ประธานกรรมการ -->
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 bg-slate-50/70 rounded-xl border border-slate-100">
                            <div>
                                <label class="block text-[11px] font-bold text-slate-700 mb-0.5">1. ประธานกรรมการ (ชื่อ-นามสกุล)</label>
                                <input type="text" id="commChairmanName" class="form-input text-xs w-full" value="${chairmanName}" placeholder="เช่น นายสมศักดิ์ สุขใจ">
                            </div>
                            <div>
                                <label class="block text-[11px] font-semibold text-slate-600 mb-0.5">ตำแหน่ง</label>
                                <input type="text" id="commChairmanPos" class="form-input text-xs w-full" value="${chairmanPosition}" placeholder="เช่น ครู วิทยฐานะชำนาญการพิเศษ">
                            </div>
                        </div>

                        <!-- 2. กรรมการท่านที่ 1 -->
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 bg-slate-50/70 rounded-xl border border-slate-100">
                            <div>
                                <label class="block text-[11px] font-bold text-slate-700 mb-0.5">2. กรรมการ (ชื่อ-นามสกุล)</label>
                                <input type="text" id="commMember1Name" class="form-input text-xs w-full" value="${member1Name}" placeholder="เช่น นางสาวมาลี รักเรียน">
                            </div>
                            <div>
                                <label class="block text-[11px] font-semibold text-slate-600 mb-0.5">ตำแหน่ง</label>
                                <input type="text" id="commMember1Pos" class="form-input text-xs w-full" value="${member1Position}" placeholder="เช่น ครู">
                            </div>
                        </div>

                        <!-- 3. กรรมการท่านที่ 2 -->
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 bg-slate-50/70 rounded-xl border border-slate-100">
                            <div>
                                <label class="block text-[11px] font-bold text-slate-700 mb-0.5">3. กรรมการ (ชื่อ-นามสกุล)</label>
                                <input type="text" id="commMember2Name" class="form-input text-xs w-full" value="${member2Name}" placeholder="เช่น นายวิชัย มั่นคง">
                            </div>
                            <div>
                                <label class="block text-[11px] font-semibold text-slate-600 mb-0.5">ตำแหน่ง</label>
                                <input type="text" id="commMember2Pos" class="form-input text-xs w-full" value="${member2Position}" placeholder="เช่น ครู">
                            </div>
                        </div>

                        <!-- 4. กรรมการและเลขานุการ -->
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 bg-slate-50/70 rounded-xl border border-slate-100">
                            <div>
                                <label class="block text-[11px] font-bold text-slate-700 mb-0.5">4. กรรมการและเลขานุการ (ชื่อ-นามสกุล)</label>
                                <input type="text" id="commMember3Name" class="form-input text-xs w-full" value="${member3Name}" placeholder="เช่น นางสาวสมศรี มีสุข">
                            </div>
                            <div>
                                <label class="block text-[11px] font-semibold text-slate-600 mb-0.5">ตำแหน่ง</label>
                                <input type="text" id="commMember3Pos" class="form-input text-xs w-full" value="${member3Position}" placeholder="เช่น เจ้าหน้าที่พัสดุ / ครู">
                            </div>
                        </div>
                    </div>

                    <!-- ผู้อำนวยการโรงเรียน -->
                    <div class="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                        <h4 class="font-bold text-slate-800 text-sm flex items-center gap-2">
                            <span class="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center text-xs">
                                <i data-lucide="award" class="w-3.5 h-3.5"></i>
                            </span>
                            ผู้อำนวยการสถานศึกษา (ผู้รับทราบและสั่งการ)
                        </h4>
                        <div>
                            <label class="block font-semibold text-slate-700 mb-1">ชื่อ-นามสกุล ผู้อำนวยการโรงเรียน</label>
                            <input type="text" id="commDirectorName" class="form-input text-xs w-full" value="${directorName}" placeholder="เช่น นายประเสริฐ ชูเกียรติ">
                        </div>
                    </div>
                </div>
            `,
            width: '680px',
            showCancelButton: true,
            confirmButtonText: '<i data-lucide="printer" class="w-4 h-4 mr-1.5 inline"></i> สร้างรายงานและพิมพ์ PDF',
            cancelButtonText: 'ยกเลิก',
            confirmButtonColor: '#2563eb',
            customClass: {
                popup: 'rounded-3xl shadow-2xl p-6 sm:p-7'
            },
            didOpen: () => {
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }
        }).then((result) => {
            if (result.isConfirmed) {
                const options = {
                    periodId: $('#modalReportPeriodId').val(),
                    emblem: 'school',
                    orientation: $('#modalReportOrientation').val(),
                    scope: $('#modalReportScope').val(),
                    reportDateText: $('#modalReportDateText').val().trim() || todayThai,
                    chairmanName: $('#commChairmanName').val().trim(),
                    chairmanPosition: $('#commChairmanPos').val().trim() || 'ประธานกรรมการ',
                    member1Name: $('#commMember1Name').val().trim(),
                    member1Position: $('#commMember1Pos').val().trim() || 'กรรมการ',
                    member2Name: $('#commMember2Name').val().trim(),
                    member2Position: $('#commMember2Pos').val().trim() || 'กรรมการ',
                    member3Name: $('#commMember3Name').val().trim(),
                    member3Position: $('#commMember3Pos').val().trim() || 'กรรมการและเลขานุการ',
                    directorName: $('#commDirectorName').val().trim() || 'ผู้อำนวยการโรงเรียน'
                };

                // บันทึกชื่อคณะกรรมการไว้ใน LocalStorage เพื่อความสะดวกในครั้งถัดไป
                localStorage.setItem('SMARTKURU_ANNUAL_COMMITTEE', JSON.stringify({
                    chairmanName: options.chairmanName,
                    chairmanPosition: options.chairmanPosition,
                    member1Name: options.member1Name,
                    member1Position: options.member1Position,
                    member2Name: options.member2Name,
                    member2Position: options.member2Position,
                    member3Name: options.member3Name,
                    member3Position: options.member3Position,
                    directorName: options.directorName
                }));

                this.executeAnnualInspectionReportPrint(options);
            }
        });
    },

    /**
     * สร้างหน้าต่างพิมพ์เอกสารรายงานผลการตรวจสอบพัสดุประจำปี (แบบฟอร์มทางการ สพฐ.)
     */
    executeAnnualInspectionReportPrint: function (options) {
        const s = appData.settings || {};
        const orgName = s.organizationName || 'โรงเรียนบ้านประถมศึกษา';
        const orgSubtitle = s.agencyName || 'สำนักงานเขตพื้นที่การศึกษาประถมศึกษา';
        let orgLogo = s.logoUrl || s.logo || s.organizationLogo || '';

        if (!orgLogo && $('#login-view-logo').length) orgLogo = $('#login-view-logo').attr('src');
        if (!orgLogo && $('#public-view-logo').length) orgLogo = $('#public-view-logo').attr('src');
        if (!orgLogo) orgLogo = 'https://cdn-icons-png.flaticon.com/512/2897/2897785.png';
        if (typeof sanitizeImageUrls === 'function' && !orgLogo.startsWith('data:image')) {
            const sanitized = sanitizeImageUrls(orgLogo);
            if (sanitized && sanitized.length > 0) orgLogo = sanitized[0];
        }

        // ค้นหาข้อมูลรอบการตรวจสอบ
        const period = (appData.inspectionPeriods || []).find(p => String(p.id) === String(options.periodId)) || {
            year: new Date().getFullYear() + 543,
            startDate: '',
            endDate: ''
        };
        const budgetYear = period.year || (new Date().getFullYear() + 543);
        const periodDateRange = (period.startDate && period.endDate)
            ? `ระหว่างวันที่ ${formatToThaiDate(period.startDate)} ถึงวันที่ ${formatToThaiDate(period.endDate)}`
            : `ประจำปีงบประมาณ พ.ศ. ${budgetYear}`;

        // จัดทำ Map รายการผลตรวจของรอบนี้
        const inspectionMap = new Map();
        (appData.inspections || []).forEach(ins => {
            if (!options.periodId || String(ins.periodId) === String(options.periodId) || options.periodId === 'current') {
                inspectionMap.set(String(ins.assetCode).trim(), ins);
            }
        });

        // คัดกรองและประมวลผลครุภัณฑ์ทั้งหมด
        const allItems = (appData.items || []).filter(item => !item.isDeleted);
        let normalCount = 0, normalValue = 0;
        let damagedCount = 0, damagedValue = 0;
        let deterioratedCount = 0, deterioratedValue = 0;
        let lostCount = 0, lostValue = 0;
        let uncheckedCount = 0, uncheckedValue = 0;

        const processedList = allItems.map(item => {
            const insp = inspectionMap.get(String(item.assetCode).trim());
            const price = (parseFloat(item.assetPrice) || 0) * (parseInt(item.amount) || 1);
            let category = 'unchecked';
            let statusText = 'ยังไม่ได้ตรวจนับ';
            let remarks = '-';

            if (insp) {
                const rawStatus = String(insp.status || '').trim();
                remarks = insp.damageDescription ? `${insp.damageDescription} ${insp.notes || ''}`.trim() : (insp.notes || '-');

                if (rawStatus.includes('ปกติ') || rawStatus.includes('ใช้อยู่') || rawStatus.includes('ดี')) {
                    category = 'normal';
                    statusText = 'ปกติ / ใช้การได้ดี';
                    normalCount++;
                    normalValue += price;
                } else if (rawStatus.includes('ชำรุด')) {
                    category = 'damaged';
                    statusText = 'ชำรุด (ซ่อมแซมได้)';
                    damagedCount++;
                    damagedValue += price;
                } else if (rawStatus.includes('เสื่อม')) {
                    category = 'deteriorated';
                    statusText = 'เสื่อมสภาพ (ควรจำหน่าย)';
                    deterioratedCount++;
                    deterioratedValue += price;
                } else if (rawStatus.includes('สูญหาย') || rawStatus.includes('ไม่พบ')) {
                    category = 'lost';
                    statusText = 'สูญหาย / ไม่พบตัว';
                    lostCount++;
                    lostValue += price;
                } else {
                    category = 'normal';
                    statusText = rawStatus;
                    normalCount++;
                    normalValue += price;
                }
            } else {
                uncheckedCount++;
                uncheckedValue += price;
            }

            return {
                ...item,
                inspectionCategory: category,
                inspectionStatusText: statusText,
                inspectionRemarks: remarks,
                totalPrice: price,
                inspector: insp ? insp.inspector : '-'
            };
        });

        const checkedCount = normalCount + damagedCount + deterioratedCount + lostCount;
        const checkedValue = normalValue + damagedValue + deterioratedValue + lostValue;
        const totalItemsCount = allItems.length;
        const totalItemsValue = checkedValue + uncheckedValue;

        // กรองรายการที่จะแสดงในตารางรายละเอียด
        let displayList = processedList;
        if (options.scope === 'issues') {
            displayList = processedList.filter(i => ['damaged', 'deteriorated', 'lost'].includes(i.inspectionCategory));
        } else if (options.scope === 'inspected') {
            displayList = processedList.filter(i => i.inspectionCategory !== 'unchecked');
        }

        // ฟังก์ชันฟอร์แมตตัวเลขเงิน
        const formatMoney = num => Number(num || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        const formatPct = num => (totalItemsCount > 0 ? ((num / totalItemsCount) * 100).toFixed(1) : '0.0') + '%';

        // สร้างแถว HTML สำหรับตารางรายละเอียดครุภัณฑ์ (แบบที่ 2 ทะเบียนครุภัณฑ์ ตามมาตรฐาน สพฐ.)
        const detailRowsHtml = displayList.length === 0
            ? `<tr><td colspan="15" class="text-center" style="padding: 16px; color: #64748b;">ไม่พบรายการครุภัณฑ์ตามเงื่อนไขที่เลือก</td></tr>`
            : displayList.map((item, idx) => {
                const thaiDateShort = typeof formatToThaiDateShort === 'function'
                    ? formatToThaiDateShort(item.assetAcquisitionDate)
                    : formatToThaiDate(item.assetAcquisitionDate);

                // รวมยี่ห้อ ชนิด แบบ และขนาด
                const brandAndSpecs = [item.modelBrand, item.specifications].filter(Boolean).join('<br>') || '-';

                // หมายเลขประจำเครื่อง (ถ้ามี)
                const serialNo = item.serialNumber || item.machineNo || '-';

                // วิธีการได้มา และประเภทเงิน
                const acqMethod = item.acquisitionMethod || 'เฉพาะเจาะจง';
                const fundType = item.purchaseFundType || 'เงินงบประมาณ';

                // เลขที่เอกสาร และหลักฐานการจ่าย
                const docNo = item.documentNo || item.docNo || '-';
                const disbursementRef = item.disbursementRef || item.disbursementNo || '-';

                // รายการเปลี่ยนแปลง: แสดงเครื่องหมายถูก ✓ หากปกติ หรือแสดงสภาพ
                let changeStatusHtml = '<span style="font-size: 13px; font-weight: bold; color: #15803d;">&#10003;</span>';
                if (item.inspectionCategory === 'damaged') {
                    changeStatusHtml = '<span style="color: #c2410c; font-weight: 600;">ชำรุด</span>';
                } else if (item.inspectionCategory === 'deteriorated') {
                    changeStatusHtml = '<span style="color: #7e22ce; font-weight: 600;">เสื่อมสภาพ</span>';
                } else if (item.inspectionCategory === 'lost') {
                    changeStatusHtml = '<span style="color: #b91c1c; font-weight: 700;">สูญหาย</span>';
                }

                // หมายเหตุ: เช่น ดี, ปกติ, หรือหมายเหตุของ กก.
                let noteText = 'ดี';
                if (item.inspectionCategory === 'damaged') noteText = 'ชำรุด (ซ่อมได้)';
                else if (item.inspectionCategory === 'deteriorated') noteText = 'เสื่อมสภาพ';
                else if (item.inspectionCategory === 'lost') noteText = 'สูญหาย';
                else if (item.inspectionRemarks && item.inspectionRemarks !== '-') noteText = item.inspectionRemarks;

                return `
                <tr>
                    <td class="text-center font-mono">${idx + 1}</td>
                    <td class="text-center" style="white-space: nowrap;">${thaiDateShort}</td>
                    <td class="font-mono" style="font-weight: 600; color: #1e3a8a;">${item.assetCode || '-'}</td>
                    <td>${item.assetType || '-'}</td>
                    <td style="font-weight: 600;">${item.assetName || '-'}</td>
                    <td style="font-size: 11px;">${brandAndSpecs}</td>
                    <td class="text-center font-mono">${serialNo}</td>
                    <td class="text-right font-mono" style="font-weight: 600;">${formatMoney(item.assetPrice || item.totalPrice)}</td>
                    <td class="text-center">${acqMethod}</td>
                    <td class="text-center">${fundType}</td>
                    <td class="text-center font-mono">${docNo}</td>
                    <td>${item.assetLocation || '-'}</td>
                    <td class="text-center font-mono">${disbursementRef}</td>
                    <td class="text-center">${changeStatusHtml}</td>
                    <td class="text-center" style="font-size: 11.5px;">${noteText}</td>
                </tr>`;
            }).join('');

        // เตรียมชุดข้อมูลส่งไปยังไฟล์เทมเพลต views/print-annual-inspection.html
        const reportPayload = {
            budgetYear: String(budgetYear),
            orgName,
            orgSubtitle,
            orgLogo,
            periodDateRange,
            reportDateText: options.reportDateText,
            orientation: options.orientation || 'landscape',
            normalCount,
            normalPct: formatPct(normalCount),
            normalValue: formatMoney(normalValue),
            damagedCount,
            damagedPct: formatPct(damagedCount),
            damagedValue: formatMoney(damagedValue),
            deterioratedCount,
            deterioratedPct: formatPct(deterioratedCount),
            deterioratedValue: formatMoney(deterioratedValue),
            lostCount,
            lostPct: formatPct(lostCount),
            lostValue: formatMoney(lostValue),
            checkedCount,
            checkedPct: formatPct(checkedCount),
            checkedValue: formatMoney(checkedValue),
            uncheckedCount,
            uncheckedPct: formatPct(uncheckedCount),
            uncheckedValue: formatMoney(uncheckedValue),
            totalItemsCount,
            totalItemsValue: formatMoney(totalItemsValue),
            displayListCount: displayList.length,
            detailRowsHtml,
            chairmanName: options.chairmanName || '........................................................',
            chairmanPosition: options.chairmanPosition,
            member1Name: options.member1Name || '........................................................',
            member1Position: options.member1Position,
            member2Name: options.member2Name || '........................................................',
            member2Position: options.member2Position,
            member3Name: options.member3Name || '........................................................',
            member3Position: options.member3Position,
            directorName: options.directorName || '.....................................................................................',
            printedAt: new Date().toLocaleString('th-TH')
        };

        localStorage.setItem('SMARTKURU_PRINT_ANNUAL_REPORT_DATA', JSON.stringify(reportPayload));
        if (typeof dataService !== 'undefined' && dataService.recordAuditLog) {
            dataService.recordAuditLog('พิมพ์รายงานตรวจนับ', 'inspections', String(budgetYear), `พิมพ์รายงานผลการตรวจสอบพัสดุประจำปี พ.ศ. ${budgetYear} (${displayList.length} รายการ)`);
        }

        const printWindow = window.open('views/print-annual-inspection.html?autoprint=1', '_blank');
        if (!printWindow) {
            Swal.fire('การเปิดหน้าต่างพิมพ์ถูกบล็อก', 'กรุณาอนุญาตป๊อปอัป (Pop-up) บนเบราว์เซอร์ของคุณเพื่อพิมพ์รายงาน', 'warning');
        }
    }
};
