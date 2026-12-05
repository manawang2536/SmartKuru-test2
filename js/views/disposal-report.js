// ==========================================================================
// js/views/disposal-report.js - คอนโทรลเลอร์หน้า รายงานจำหน่าย / สำรวจครุภัณฑ์ชำรุด
// จัดทำบันทึกข้อความตราครุฑ + บัญชีรายการพัสดุชำรุด เสื่อมสภาพ พร้อมรูปภาพ (A4 แนวนอน)
// ==========================================================================

const DISPOSAL_MEMO_STORAGE_KEY = 'SMARTKURU_DISPOSAL_MEMO_SETTINGS';

Object.assign(uiService, {
    _disposalRowState: {},
    _disposalCustomItems: [],
    _disposalInitializedOnce: false,

    renderDisposalReportView: function () {
        const s = appData.settings || {};
        const savedMemo = JSON.parse(localStorage.getItem(DISPOSAL_MEMO_STORAGE_KEY) || '{}');

        // เตรียมค่าเริ่มต้นของเดือน/ปี พ.ศ. ปัจจุบัน
        const thaiMonths = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
        const now = new Date();
        const defaultDateText = `${thaiMonths[now.getMonth()]} ${now.getFullYear() + 543}`;

        // เติมข้อมูลบันทึกข้อความ (ผู้ใช้แก้ไขได้อิสระทุกช่อง)
        $('#disposalOrgName').val(savedMemo.orgName || s.organizationName || 'โรงเรียนบ้านประถมศึกษา');
        $('#disposalDocNo').val(savedMemo.docNo || '');
        $('#disposalDateText').val(savedMemo.dateText || defaultDateText);
        $('#disposalDeptName').val(savedMemo.deptName || 'งานโสตทัศนศึกษา');
        $('#disposalReporterName').val(savedMemo.reporterName || (currentUser ? currentUser.name : '') || '');
        $('#disposalReporterPosition').val(savedMemo.reporterPosition || 'ครู');
        $('#disposalReporterJobTitle').val(savedMemo.reporterJobTitle || 'หัวหน้างานโสตทัศนศึกษา');

        // เติมตัวกรองสถานที่และประเภท
        const locations = [...new Set((appData.items || []).map(i => i.assetLocation).filter(Boolean))];
        const types = [...new Set((appData.items || []).map(i => i.assetType).filter(Boolean))];
        populateSelect('#disposalLocationFilter', locations, 'สถานที่ตั้งทั้งหมด');
        populateSelect('#disposalTypeFilter', types, 'ประเภทครุภัณฑ์ทั้งหมด');

        // ตั้งค่าเริ่มต้นสถานะของแต่ละครุภัณฑ์ (ทำครั้งแรกที่เปิดหน้า)
        const activeItems = (appData.items || []).filter(i => String(i.isDeleted).toLowerCase() !== 'true');
        activeItems.forEach(item => {
            const key = String(item.id || item.assetCode);
            if (!this._disposalRowState[key]) {
                const rawStatus = String(item.assetStatus || '');
                let defaultCondition = 'เสื่อมสภาพ';
                let autoSelect = false;

                if (rawStatus.includes('ชำรุด')) {
                    defaultCondition = 'ชำรุด';
                    autoSelect = true;
                } else if (rawStatus.includes('เสื่อม') || rawStatus.includes('พักการใช้งาน')) {
                    defaultCondition = 'เสื่อมสภาพ';
                    autoSelect = true;
                } else if (rawStatus.includes('ปกติ')) {
                    defaultCondition = 'ใช้ได้';
                }

                this._disposalRowState[key] = {
                    selected: !this._disposalInitializedOnce ? autoSelect : false,
                    condition: defaultCondition,
                    purpose: 'จำหน่าย',
                    transferLocation: '',
                    note: ''
                };
            }
        });
        this._disposalInitializedOnce = true;

        this.renderDisposalSelectionTable();
        lucide.createIcons();
    },

    getFilteredDisposalItems: function () {
        const q = ($('#disposalSearchInput').val() || '').toLowerCase().trim();
        const statusFilter = $('#disposalStatusFilter').val() || '';
        const locFilter = $('#disposalLocationFilter').val() || '';
        const typeFilter = $('#disposalTypeFilter').val() || '';

        const activeItems = (appData.items || []).filter(i => String(i.isDeleted).toLowerCase() !== 'true');
        const filteredRegistered = activeItems.filter(item => {
            if (statusFilter && !String(item.assetStatus || '').includes(statusFilter)) return false;
            if (locFilter && item.assetLocation !== locFilter) return false;
            if (typeFilter && item.assetType !== typeFilter) return false;
            if (q) {
                const hay = `${item.assetCode || ''} ${item.assetName || ''} ${item.modelBrand || ''} ${item.assetLocation || ''}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        const filteredCustom = this._disposalCustomItems.filter(c => {
            if (!q) return true;
            return `${c.assetName} ${c.assetCode}`.toLowerCase().includes(q);
        });

        return { filteredRegistered, filteredCustom };
    },

    renderDisposalSelectionTable: function () {
        const { filteredRegistered, filteredCustom } = this.getFilteredDisposalItems();
        const $tbody = $('#disposalSelectionTableBody');
        $tbody.empty();

        const rows = [];

        // 1. รายการที่เพิ่มเอง (ไม่มีเลขครุภัณฑ์)
        filteredCustom.forEach((c) => {
            const state = this._disposalRowState[c.key] || { selected: true, condition: 'เสื่อมสภาพ', purpose: 'จำหน่าย', transferLocation: '', note: '' };
            rows.push(this._buildDisposalRowHtml({
                key: c.key,
                isCustom: true,
                assetName: c.assetName,
                assetCode: c.assetCode || 'ไม่มี',
                assetLocation: c.assetLocation || '-',
                assetStatus: 'รายการเพิ่มเอง',
                thumbUrl: c.image || '',
                state
            }));
        });

        // 2. รายการจากทะเบียนครุภัณฑ์
        filteredRegistered.forEach((item) => {
            const key = String(item.id || item.assetCode);
            const state = this._disposalRowState[key] || { selected: false, condition: 'เสื่อมสภาพ', purpose: 'จำหน่าย', transferLocation: '', note: '' };
            const thumbUrl = typeof getAssetThumbnailUrl === 'function' ? getAssetThumbnailUrl(item) : '';
            rows.push(this._buildDisposalRowHtml({
                key,
                isCustom: false,
                assetName: item.assetName || '-',
                assetCode: item.assetCode || '-',
                assetLocation: item.assetLocation || '-',
                assetStatus: item.assetStatus || '-',
                thumbUrl: thumbUrl || '',
                state
            }));
        });

        if (rows.length === 0) {
            $tbody.html(`<tr><td colspan="7" class="p-8 text-center text-slate-400">ไม่พบรายการครุภัณฑ์ที่ตรงกับเงื่อนไข</td></tr>`);
        } else {
            $tbody.html(rows.join(''));
        }

        this.updateDisposalSelectedCount();
        lucide.createIcons();
    },

    _buildDisposalRowHtml: function ({ key, isCustom, assetName, assetCode, assetLocation, assetStatus, thumbUrl, state }) {
        const checkedAttr = state.selected ? 'checked' : '';
        const rowBg = state.selected ? 'bg-blue-50/40' : 'bg-white hover:bg-slate-50/80';
        const fallbackBox = `<div class="w-12 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto text-slate-400" title="ไม่มีรูปภาพ"><i data-lucide="image" class="w-4 h-4"></i></div>`;
        const thumbHtml = thumbUrl
            ? `<img src="${thumbUrl}" loading="lazy" referrerpolicy="no-referrer" class="w-12 h-10 rounded-lg object-cover border border-slate-200 mx-auto" onerror="this.onerror=null;this.outerHTML='<div class=\\'w-12 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto text-slate-400\\' title=\\'ไม่สามารถโหลดรูปภาพได้\\'><i data-lucide=\\'image\\' class=\\'w-4 h-4\\'></i></div>';if(typeof lucide!=='undefined'&&lucide.createIcons)lucide.createIcons();">`
            : fallbackBox;

        return `
            <tr class="${rowBg} transition-colors" data-key="${key}">
                <td class="p-2.5 text-center">
                    <input type="checkbox" class="disposal-row-checkbox w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer" data-key="${key}" ${checkedAttr}>
                </td>
                <td class="p-2 text-center">${thumbHtml}</td>
                <td class="p-2.5">
                    <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="font-bold text-slate-800">${assetName}</span>
                        ${isCustom ? `<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold">เพิ่มเอง</span>` : ''}
                    </div>
                    <div class="text-[11px] text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                        <span class="font-mono font-semibold text-blue-700">${assetCode}</span>
                        <span>• ${assetLocation}</span>
                        ${!isCustom ? renderStatusBadge(assetStatus) : ''}
                    </div>
                </td>
                <td class="p-2">
                    <select class="disposal-condition-select form-input text-xs py-1.5 px-2" data-key="${key}">
                        <option value="ใช้ได้" ${state.condition === 'ใช้ได้' ? 'selected' : ''}>ใช้ได้</option>
                        <option value="ชำรุด" ${state.condition === 'ชำรุด' ? 'selected' : ''}>ชำรุด</option>
                        <option value="เสื่อมสภาพ" ${state.condition === 'เสื่อมสภาพ' ? 'selected' : ''}>เสื่อมสภาพ</option>
                    </select>
                </td>
                <td class="p-2">
                    <select class="disposal-purpose-select form-input text-xs py-1.5 px-2" data-key="${key}">
                        <option value="จำหน่าย" ${state.purpose === 'จำหน่าย' ? 'selected' : ''}>จำหน่าย</option>
                        <option value="โอนย้ายครุภัณฑ์" ${state.purpose === 'โอนย้ายครุภัณฑ์' ? 'selected' : ''}>โอนย้ายครุภัณฑ์</option>
                    </select>
                </td>
                <td class="p-2">
                    <input type="text" class="disposal-transfer-input form-input text-xs py-1.5 px-2" data-key="${key}" value="${state.transferLocation || ''}" placeholder="ระบุถ้าโอนย้าย...">
                </td>
                <td class="p-2">
                    <div class="flex items-center gap-1">
                        <input type="text" class="disposal-note-input form-input text-xs py-1.5 px-2" data-key="${key}" value="${state.note || ''}" placeholder="หมายเหตุ...">
                        ${isCustom ? `<button type="button" class="remove-custom-disposal-btn p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg flex-shrink-0" data-key="${key}" title="ลบรายการนี้"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>` : ''}
                    </div>
                </td>
            </tr>
        `;
    },

    updateDisposalSelectedCount: function () {
        const selectedCount = Object.values(this._disposalRowState).filter(s => s && s.selected).length;
        $('#disposalSelectedCountBadge').text(`เลือกแล้ว ${selectedCount} รายการ`);
    },

    openAddCustomDisposalItemModal: function () {
        let uploadedImgBase64 = '';
        Swal.fire({
            title: 'เพิ่มรายการพัสดุที่ไม่มีรหัสครุภัณฑ์',
            html: `
                <div class="text-left space-y-3 text-xs">
                    <div>
                        <label class="block font-semibold text-slate-700 mb-1">ชื่อรายการครุภัณฑ์ <span class="text-red-500">*</span></label>
                        <input type="text" id="customDispName" class="form-input text-sm" placeholder="เช่น จอคอมพิวเตอร์แบบตู้ ยี่ห้อ HP, ปริ้นเตอร์ CANON">
                    </div>
                    <div class="grid grid-cols-2 gap-2.5">
                        <div>
                            <label class="block font-semibold text-slate-700 mb-1">รหัสหมายเลขครุภัณฑ์</label>
                            <input type="text" id="customDispCode" class="form-input text-sm" value="ไม่มี" placeholder="ไม่มี">
                        </div>
                        <div>
                            <label class="block font-semibold text-slate-700 mb-1">สถานภาพ</label>
                            <select id="customDispCondition" class="form-input text-sm">
                                <option value="เสื่อมสภาพ" selected>เสื่อมสภาพ</option>
                                <option value="ชำรุด">ชำรุด</option>
                                <option value="ใช้ได้">ใช้ได้</option>
                            </select>
                        </div>
                    </div>
                    <div class="grid grid-cols-2 gap-2.5">
                        <div>
                            <label class="block font-semibold text-slate-700 mb-1">จุดประสงค์ที่</label>
                            <select id="customDispPurpose" class="form-input text-sm">
                                <option value="จำหน่าย" selected>จำหน่าย</option>
                                <option value="โอนย้ายครุภัณฑ์">โอนย้ายครุภัณฑ์</option>
                            </select>
                        </div>
                        <div>
                            <label class="block font-semibold text-slate-700 mb-1">สถานที่โอนย้าย (ถ้ามี)</label>
                            <input type="text" id="customDispTransfer" class="form-input text-sm" placeholder="เว้นว่างได้">
                        </div>
                    </div>
                    <div>
                        <label class="block font-semibold text-slate-700 mb-1">หมายเหตุ</label>
                        <input type="text" id="customDispNote" class="form-input text-sm" placeholder="เช่น ชำรุดไม่สามารถซ่อมได้">
                    </div>
                    <div>
                        <label class="block font-semibold text-slate-700 mb-1">รูปภาพครุภัณฑ์ (ถ้ามี)</label>
                        <input type="file" id="customDispPhoto" accept="image/*" class="form-input text-xs">
                        <div id="customDispPhotoPreview" class="mt-2 hidden">
                            <img src="" class="w-24 h-20 object-cover rounded-xl border border-slate-200">
                        </div>
                    </div>
                </div>
            `,
            width: '500px',
            showCancelButton: true,
            confirmButtonText: 'เพิ่มรายการ',
            cancelButtonText: 'ยกเลิก',
            confirmButtonColor: '#2563eb',
            didOpen: () => {
                $('#customDispPhoto').on('change', async function (e) {
                    const file = e.target.files && e.target.files[0];
                    if (!file) return;
                    try {
                        uploadedImgBase64 = await compressImageFile(file, 800, 0.75);
                        $('#customDispPhotoPreview img').attr('src', uploadedImgBase64);
                        $('#customDispPhotoPreview').removeClass('hidden');
                    } catch (err) {
                        console.error(err);
                    }
                });
            },
            preConfirm: () => {
                const name = ($('#customDispName').val() || '').trim();
                if (!name) {
                    Swal.showValidationMessage('กรุณาระบุชื่อรายการครุภัณฑ์');
                    return false;
                }
                return {
                    assetName: name,
                    assetCode: ($('#customDispCode').val() || '').trim() || 'ไม่มี',
                    condition: $('#customDispCondition').val(),
                    purpose: $('#customDispPurpose').val(),
                    transferLocation: ($('#customDispTransfer').val() || '').trim(),
                    note: ($('#customDispNote').val() || '').trim(),
                    image: uploadedImgBase64
                };
            }
        }).then((res) => {
            if (res.isConfirmed && res.value) {
                const key = 'CUSTOM-' + Date.now();
                this._disposalCustomItems.push({
                    key,
                    assetName: res.value.assetName,
                    assetCode: res.value.assetCode,
                    assetLocation: '-',
                    image: res.value.image
                });
                this._disposalRowState[key] = {
                    selected: true,
                    condition: res.value.condition,
                    purpose: res.value.purpose,
                    transferLocation: res.value.transferLocation,
                    note: res.value.note
                };
                this.renderDisposalSelectionTable();
            }
        });
    },

    executeDisposalReportPrint: function () {
        const orgName = ($('#disposalOrgName').val() || '').trim() || (appData.settings && appData.settings.organizationName) || 'โรงเรียนบ้านประถมศึกษา';
        const docNo = ($('#disposalDocNo').val() || '').trim();
        const dateText = ($('#disposalDateText').val() || '').trim();
        const deptName = ($('#disposalDeptName').val() || '').trim() || 'งานพัสดุ';
        const reporterName = ($('#disposalReporterName').val() || '').trim() || (currentUser ? currentUser.name : '');
        const reporterPosition = ($('#disposalReporterPosition').val() || '').trim() || 'ครู';
        const reporterJobTitle = ($('#disposalReporterJobTitle').val() || '').trim() || `หัวหน้า${deptName}`;

        // บันทึกค่าที่ผู้ใช้แก้ไขไว้ใน localStorage เพื่อความสะดวกในครั้งถัดไป
        localStorage.setItem(DISPOSAL_MEMO_STORAGE_KEY, JSON.stringify({
            orgName,
            docNo,
            dateText,
            deptName,
            reporterName,
            reporterPosition,
            reporterJobTitle
        }));

        // รวบรวมรายการที่ติ๊กเลือกทั้งหมด
        const selectedList = [];
        const activeItems = (appData.items || []).filter(i => String(i.isDeleted).toLowerCase() !== 'true');

        // 1. จากทะเบียนครุภัณฑ์
        activeItems.forEach(item => {
            const key = String(item.id || item.assetCode);
            const state = this._disposalRowState[key];
            if (state && state.selected) {
                const thumbUrl = typeof getAssetThumbnailUrl === 'function' ? getAssetThumbnailUrl(item) : '';
                selectedList.push({
                    assetName: item.assetName || '-',
                    modelBrand: item.modelBrand || '',
                    assetCode: item.assetCode || 'ไม่มี',
                    imageUrl: thumbUrl || '',
                    condition: state.condition || 'เสื่อมสภาพ',
                    purpose: state.purpose || 'จำหน่าย',
                    transferLocation: state.transferLocation || '',
                    note: state.note || ''
                });
            }
        });

        // 2. จากรายการเพิ่มเอง (ไม่มีรหัสครุภัณฑ์)
        this._disposalCustomItems.forEach(c => {
            const state = this._disposalRowState[c.key];
            if (state && state.selected) {
                selectedList.push({
                    assetName: c.assetName || '-',
                    modelBrand: '',
                    assetCode: c.assetCode || 'ไม่มี',
                    imageUrl: c.image || '',
                    condition: state.condition || 'เสื่อมสภาพ',
                    purpose: state.purpose || 'จำหน่าย',
                    transferLocation: state.transferLocation || '',
                    note: state.note || ''
                });
            }
        });

        if (selectedList.length === 0) {
            Swal.fire('ยังไม่ได้เลือกรายการ', 'กรุณาติ๊กเลือกครุภัณฑ์อย่างน้อย 1 รายการก่อนสั่งพิมพ์รายงาน', 'warning');
            return;
        }

        const payload = {
            orgName,
            docNo,
            dateText,
            deptName,
            reporterName,
            reporterPosition,
            reporterJobTitle,
            items: selectedList,
            printedAt: new Date().toLocaleString('th-TH')
        };

        localStorage.setItem('SMARTKURU_PRINT_DISPOSAL_REPORT_DATA', JSON.stringify(payload));
        if (typeof dataService !== 'undefined' && dataService.recordAuditLog) {
            dataService.recordAuditLog('พิมพ์รายงานจำหน่ายครุภัณฑ์', 'items', deptName, `พิมพ์บันทึกข้อความและบัญชีรายการพัสดุชำรุด/เสื่อมสภาพ (${selectedList.length} รายการ)`);
        }

        const printWindow = window.open('views/print-disposal-report.html?autoprint=1', '_blank');
        if (!printWindow) {
            Swal.fire('การเปิดหน้าต่างพิมพ์ถูกบล็อก', 'กรุณาอนุญาตป๊อปอัป (Pop-up) บนเบราว์เซอร์ของคุณเพื่อพิมพ์รายงาน', 'warning');
        }
    }
});

// Event Listeners ประจำหน้า รายงานจำหน่าย / สำรวจครุภัณฑ์
$(document).ready(function () {
    $('#app-view').on('input', '#disposalSearchInput', () => uiService.renderDisposalSelectionTable());
    $('#app-view').on('change', '#disposalStatusFilter, #disposalLocationFilter, #disposalTypeFilter', () => uiService.renderDisposalSelectionTable());

    $('#app-view').on('change', '.disposal-row-checkbox', function () {
        const key = String($(this).data('key'));
        if (!uiService._disposalRowState[key]) {
            uiService._disposalRowState[key] = { selected: false, condition: 'เสื่อมสภาพ', purpose: 'จำหน่าย', transferLocation: '', note: '' };
        }
        uiService._disposalRowState[key].selected = $(this).is(':checked');
        $(this).closest('tr').toggleClass('bg-blue-50/40', uiService._disposalRowState[key].selected);
        uiService.updateDisposalSelectedCount();
    });

    $('#app-view').on('change', '.disposal-condition-select', function () {
        const key = String($(this).data('key'));
        if (uiService._disposalRowState[key]) uiService._disposalRowState[key].condition = $(this).val();
    });

    $('#app-view').on('change', '.disposal-purpose-select', function () {
        const key = String($(this).data('key'));
        if (uiService._disposalRowState[key]) uiService._disposalRowState[key].purpose = $(this).val();
    });

    $('#app-view').on('input', '.disposal-transfer-input', function () {
        const key = String($(this).data('key'));
        if (uiService._disposalRowState[key]) uiService._disposalRowState[key].transferLocation = $(this).val();
    });

    $('#app-view').on('input', '.disposal-note-input', function () {
        const key = String($(this).data('key'));
        if (uiService._disposalRowState[key]) uiService._disposalRowState[key].note = $(this).val();
    });

    $('#app-view').on('click', '.remove-custom-disposal-btn', function () {
        const key = String($(this).data('key'));
        uiService._disposalCustomItems = uiService._disposalCustomItems.filter(c => c.key !== key);
        delete uiService._disposalRowState[key];
        uiService.renderDisposalSelectionTable();
    });

    $('#app-view').on('click', '#disposalSelectDamagedBtn', function () {
        const activeItems = (appData.items || []).filter(i => String(i.isDeleted).toLowerCase() !== 'true');
        activeItems.forEach(item => {
            const key = String(item.id || item.assetCode);
            const raw = String(item.assetStatus || '');
            const isBad = raw.includes('ชำรุด') || raw.includes('เสื่อม') || raw.includes('พักการใช้งาน');
            if (uiService._disposalRowState[key]) {
                uiService._disposalRowState[key].selected = isBad;
            }
        });
        uiService.renderDisposalSelectionTable();
    });

    $('#app-view').on('click', '#disposalSelectAllVisibleBtn', function () {
        const { filteredRegistered, filteredCustom } = uiService.getFilteredDisposalItems();
        filteredRegistered.forEach(item => {
            const key = String(item.id || item.assetCode);
            if (uiService._disposalRowState[key]) uiService._disposalRowState[key].selected = true;
        });
        filteredCustom.forEach(c => {
            if (uiService._disposalRowState[c.key]) uiService._disposalRowState[c.key].selected = true;
        });
        uiService.renderDisposalSelectionTable();
    });

    $('#app-view').on('click', '#disposalClearSelectionBtn', function () {
        Object.keys(uiService._disposalRowState).forEach(k => {
            uiService._disposalRowState[k].selected = false;
        });
        uiService.renderDisposalSelectionTable();
    });

    $('#app-view').on('click', '#disposalAddCustomItemBtn', () => uiService.openAddCustomDisposalItemModal());
    $('#app-view').on('click', '#printDisposalReportBtn', () => uiService.executeDisposalReportPrint());
});
