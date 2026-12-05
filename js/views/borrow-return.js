// ==========================================================================
// js/views/borrow-return.js - คอนโทรลเลอร์ระบบยืม-คืนครุภัณฑ์ส่วนกลาง
// ==========================================================================

Object.assign(uiService, {
    _isBorrowOverdue: function (rec) {
        if (!rec || rec.status === 'คืนแล้ว' || !rec.dueDate) return false;
        const today = new Date().toISOString().slice(0, 10);
        const due = String(rec.dueDate).slice(0, 10);
        return due < today;
    },

    renderBorrowReturnView: function () {
        const list = Array.isArray(appData.borrowRecords) ? appData.borrowRecords : [];
        let active = 0, overdue = 0, returned = 0;

        list.forEach(r => {
            if (r.status === 'คืนแล้ว') returned++;
            else if (this._isBorrowOverdue(r)) { active++; overdue++; }
            else active++;
        });

        $('#borrowKpiActive').text(active.toLocaleString('th-TH'));
        $('#borrowKpiOverdue').text(overdue.toLocaleString('th-TH'));
        $('#borrowKpiReturned').text(returned.toLocaleString('th-TH'));
        $('#borrowKpiTotal').text(list.length.toLocaleString('th-TH'));

        const q = ($('#borrowSearchInput').val() || '').toLowerCase().trim();
        const statusFilter = $('#borrowStatusFilter').val() || '';

        const filtered = list
            .map((rec, idx) => ({ rec, idx, isOverdue: this._isBorrowOverdue(rec) }))
            .filter(({ rec, isOverdue }) => {
                if (statusFilter === 'เกินกำหนด' && !isOverdue) return false;
                if (statusFilter === 'กำลังยืม' && (rec.status === 'คืนแล้ว')) return false;
                if (statusFilter === 'คืนแล้ว' && rec.status !== 'คืนแล้ว') return false;
                if (q) {
                    const hay = `${rec.assetCode} ${rec.assetName} ${rec.borrowerName} ${rec.borrowerDept} ${rec.purpose}`.toLowerCase();
                    if (!hay.includes(q)) return false;
                }
                return true;
            })
            .reverse();

        const $tbody = $('#borrowTableBody');
        $tbody.empty();

        if (filtered.length === 0) {
            $tbody.html('<tr><td colspan="6" class="p-8 text-center text-slate-400 text-sm">ไม่พบรายการยืม-คืนครุภัณฑ์</td></tr>');
        } else {
            const rowsHtml = filtered.map(({ rec, idx, isOverdue }) => {
                let badgeHtml = '<span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">กำลังยืม</span>';
                if (rec.status === 'คืนแล้ว') {
                    badgeHtml = `<span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">คืนแล้ว (${formatToThaiDate(rec.returnDate)})</span>`;
                } else if (isOverdue) {
                    badgeHtml = '<span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700 border border-rose-200">เกินกำหนดคืน</span>';
                }

                const canDelete = currentUser && ['admin', 'staff'].includes(currentUser.role);
                return `
                    <tr class="${isOverdue ? 'bg-rose-50/30' : 'hover:bg-slate-50/80'} transition-colors">
                        <td class="p-3">
                            <div class="font-bold text-slate-800">${rec.assetName || '-'}</div>
                            <div class="text-xs font-mono text-blue-600">${rec.assetCode || '-'}</div>
                        </td>
                        <td class="p-3">
                            <div class="font-semibold text-slate-700">${rec.borrowerName || '-'}</div>
                            <div class="text-xs text-slate-500">${rec.borrowerDept || '-'}${rec.borrowerPhone ? ' • ' + rec.borrowerPhone : ''}</div>
                        </td>
                        <td class="p-3 text-xs whitespace-nowrap">
                            <div>ยืม: <strong>${formatToThaiDate(rec.borrowDate)}</strong></div>
                            <div class="${isOverdue ? 'text-rose-600 font-bold' : 'text-slate-500'}">กำหนดคืน: ${formatToThaiDate(rec.dueDate)}</div>
                        </td>
                        <td class="p-3 text-xs text-slate-600 max-w-[200px] truncate" title="${rec.purpose || ''}">${rec.purpose || '-'}</td>
                        <td class="p-3 text-center whitespace-nowrap">${badgeHtml}</td>
                        <td class="p-3 text-center whitespace-nowrap">
                            <div class="inline-flex items-center gap-1.5">
                                <button type="button" class="borrow-print-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-semibold transition-colors" data-index="${idx}" title="พิมพ์ใบยืม-คืนครุภัณฑ์">
                                    <i data-lucide="printer" class="w-3.5 h-3.5"></i> พิมพ์
                                </button>
                                ${rec.status !== 'คืนแล้ว' ? `
                                <button type="button" class="borrow-return-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors" data-index="${idx}">
                                    <i data-lucide="check" class="w-3.5 h-3.5"></i> รับคืน
                                </button>` : ''}
                                ${canDelete ? `
                                <button type="button" class="borrow-delete-btn p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors" data-index="${idx}" title="ลบรายการ">
                                    <i data-lucide="trash-2" class="w-4 h-4"></i>
                                </button>` : ''}
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');
            $tbody.html(rowsHtml);
        }
        lucide.createIcons();
    },

    openBorrowModal: function () {
        const activeItems = (appData.items || []).filter(i => String(i.isDeleted).toLowerCase() !== 'true');
        const today = new Date().toISOString().slice(0, 10);
        const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
        let borrowQrScanner = null;

        Swal.fire({
            title: 'บันทึกการยืมครุภัณฑ์',
            html: `
                <div class="text-left space-y-3 text-xs">
                    <div>
                        <div class="flex items-center justify-between mb-1">
                            <label class="font-semibold text-slate-700">เลือกครุภัณฑ์ที่ยืม <span class="text-red-500">*</span></label>
                            <button type="button" id="scanQrBorrowBtn" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-semibold">
                                <i data-lucide="qr-code" class="w-3.5 h-3.5"></i> สแกน QR
                            </button>
                        </div>
                        <div id="borrowQrBox" class="hidden p-2.5 bg-slate-900 rounded-xl mb-2">
                            <div id="borrow-qr-reader" class="rounded-lg overflow-hidden"></div>
                            <button type="button" id="stopQrBorrowBtn" class="mt-2 w-full bg-slate-800 text-white py-1.5 rounded-lg text-xs">ปิดกล้อง</button>
                        </div>
                        <select id="borrowAssetSelect" class="form-input text-sm">
                            <option value="">-- เลือกรหัสครุภัณฑ์ --</option>
                            ${activeItems.map(i => `<option value="${i.assetCode}">${i.assetCode} - ${i.assetName} (${i.assetLocation || '-'})</option>`).join('')}
                        </select>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                            <label class="block font-semibold text-slate-700 mb-1">ชื่อ-สกุล ผู้ยืม <span class="text-red-500">*</span></label>
                            <input type="text" id="borrowerNameInput" class="form-input text-sm" placeholder="เช่น ครูสมชาย ใจดี">
                        </div>
                        <div>
                            <label class="block font-semibold text-slate-700 mb-1">กลุ่มสาระ / ห้อง / หน่วยงาน</label>
                            <input type="text" id="borrowerDeptInput" class="form-input text-sm" placeholder="เช่น กลุ่มสาระฯ วิทยาศาสตร์">
                        </div>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                            <label class="block font-semibold text-slate-700 mb-1">เบอร์ติดต่อ</label>
                            <input type="text" id="borrowerPhoneInput" class="form-input text-sm" placeholder="08x-xxx-xxxx">
                        </div>
                        <div>
                            <label class="block font-semibold text-slate-700 mb-1">วันที่ยืม</label>
                            <input type="date" id="borrowDateInput" class="form-input text-sm" value="${today}">
                        </div>
                        <div>
                            <label class="block font-semibold text-slate-700 mb-1">กำหนดคืน</label>
                            <input type="date" id="borrowDueDateInput" class="form-input text-sm" value="${nextWeek}">
                        </div>
                    </div>
                    <div>
                        <label class="block font-semibold text-slate-700 mb-1">วัตถุประสงค์ / กิจกรรมที่นำไปใช้</label>
                        <input type="text" id="borrowPurposeInput" class="form-input text-sm" placeholder="เช่น ใช้จัดกิจกรรมอบรมห้องประชุม">
                    </div>
                </div>
            `,
            width: '560px',
            showCancelButton: true,
            confirmButtonText: 'บันทึกการยืม',
            cancelButtonText: 'ยกเลิก',
            confirmButtonColor: '#4f46e5',
            didOpen: () => {
                lucide.createIcons();
                const stopScanner = () => {
                    if (borrowQrScanner && borrowQrScanner.getState() === 2) {
                        borrowQrScanner.stop().finally(() => $('#borrowQrBox').addClass('hidden'));
                    } else {
                        $('#borrowQrBox').addClass('hidden');
                    }
                };
                $('#scanQrBorrowBtn').on('click', () => {
                    $('#borrowQrBox').removeClass('hidden');
                    try {
                        borrowQrScanner = new Html5Qrcode('borrow-qr-reader');
                        borrowQrScanner.start(
                            { facingMode: 'environment' },
                            { fps: 30, qrbox: { width: 200, height: 140 } },
                            (decodedText) => {
                                const found = typeof findAssetByQrOrQuery === 'function' ? findAssetByQrOrQuery(decodedText, true) : null;
                                stopScanner();
                                if (found) {
                                    $('#borrowAssetSelect').val(found.assetCode);
                                } else {
                                    Swal.showValidationMessage('ไม่พบครุภัณฑ์จาก QR Code ที่สแกน');
                                }
                            },
                            () => {}
                        ).catch(() => $('#borrowQrBox').addClass('hidden'));
                    } catch (e) {}
                });
                $('#stopQrBorrowBtn').on('click', stopScanner);
            },
            willClose: () => {
                if (borrowQrScanner && borrowQrScanner.getState() === 2) {
                    borrowQrScanner.stop().catch(() => {});
                }
            },
            preConfirm: () => {
                const assetCode = $('#borrowAssetSelect').val();
                const borrowerName = ($('#borrowerNameInput').val() || '').trim();
                if (!assetCode) {
                    Swal.showValidationMessage('กรุณาเลือกหรือสแกนรหัสครุภัณฑ์');
                    return false;
                }
                if (!borrowerName) {
                    Swal.showValidationMessage('กรุณาระบุชื่อผู้ยืม');
                    return false;
                }
                const assetObj = activeItems.find(i => i.assetCode === assetCode);
                return {
                    assetCode,
                    assetName: assetObj ? assetObj.assetName : assetCode,
                    borrowerName,
                    borrowerDept: ($('#borrowerDeptInput').val() || '').trim(),
                    borrowerPhone: ($('#borrowerPhoneInput').val() || '').trim(),
                    borrowDate: $('#borrowDateInput').val() || today,
                    dueDate: $('#borrowDueDateInput').val() || nextWeek,
                    returnDate: '',
                    status: 'กำลังยืม',
                    purpose: ($('#borrowPurposeInput').val() || '').trim(),
                    notes: '',
                    recordedBy: currentUser ? currentUser.name : 'System'
                };
            }
        }).then(async (res) => {
            if (res.isConfirmed && res.value) {
                $.LoadingOverlay("show", { text: "กำลังบันทึกการยืม..." });
                try {
                    const result = await callGasApi('createRecord', { entity: 'borrowRecords', data: res.value });
                    if (!Array.isArray(appData.borrowRecords)) appData.borrowRecords = [];
                    appData.borrowRecords.push(result.data || res.value);
                    uiService.renderBorrowReturnView();
                    Swal.fire('บันทึกสำเร็จ!', 'บันทึกรายการยืมครุภัณฑ์เรียบร้อยแล้ว', 'success');
                } catch (err) {
                    dataService.handleError(err);
                } finally {
                    $.LoadingOverlay("hide");
                }
            }
        });
    },

    printBorrowSlip: function (index) {
        const rec = (appData.borrowRecords || [])[index];
        if (!rec) return;
        const assetObj = (appData.items || []).find(i => i.assetCode === rec.assetCode) || {};
        const s = appData.settings || {};
        const orgLine = [s.organizationName || 'สถานศึกษา', s.agencyName || ''].filter(Boolean).join(' • ');
        const rawLogo = s.logoUrl || '';
        const sanitizedLogos = (rawLogo && typeof sanitizeImageUrls === 'function') ? sanitizeImageUrls([rawLogo]) : [];
        const resolvedLogo = sanitizedLogos[0] || rawLogo || 'https://cdn-icons-png.flaticon.com/512/2897/2897785.png';
        const payload = {
            docNo: rec.id || `BR-${index + 1}`,
            orgLogo: resolvedLogo,
            orgLine,
            printDate: formatToThaiDate(new Date().toISOString().slice(0, 10)),
            status: rec.status || 'กำลังยืม',
            borrowerName: rec.borrowerName || '-',
            borrowerNameSign: rec.borrowerName || '............................................',
            officerNameSign: s.supplyOfficerName || (currentUser ? currentUser.name : '............................................'),
            borrowerDept: rec.borrowerDept || '-',
            borrowerPhone: rec.borrowerPhone || '-',
            recordedBy: rec.recordedBy || '-',
            borrowDateThai: formatToThaiDate(rec.borrowDate) || '-',
            dueDateThai: formatToThaiDate(rec.dueDate) || '-',
            returnDateThai: rec.returnDate ? formatToThaiDate(rec.returnDate) : '....................................................',
            purpose: rec.purpose || '-',
            assetCode: rec.assetCode || '-',
            assetName: rec.assetName || assetObj.assetName || '-',
            modelBrand: assetObj.modelBrand || '-',
            assetLocation: assetObj.assetLocation || '-'
        };

        try {
            localStorage.setItem('SMARTKURU_PRINT_BORROW_DATA', JSON.stringify(payload));
            window.open('views/print-borrow-slip.html?autoprint=1', '_blank');
            if (typeof callGasApi === 'function' && currentUser) {
                callGasApi('logAuditAction', {
                    actionType: 'พิมพ์ใบยืม-คืนครุภัณฑ์',
                    entity: 'borrowRecords',
                    recordId: rec.id || rec.assetCode,
                    details: `พิมพ์ใบยืม-คืนครุภัณฑ์ "${payload.assetName}" (${payload.assetCode}) ผู้ยืม: ${payload.borrowerName}`
                }).catch(() => {});
            }
        } catch (err) {
            Swal.fire('ไม่สามารถเปิดหน้าพิมพ์ได้', err.message, 'error');
        }
    },

    triggerOverdueAlertNow: async function () {
        if (!currentUser || !['admin', 'staff'].includes(currentUser.role)) {
            Swal.fire('ไม่มีสิทธิ์ดำเนินการ', 'เฉพาะผู้ดูแลระบบหรือเจ้าหน้าที่พัสดุเท่านั้นที่ส่งแจ้งเตือนได้', 'warning');
            return;
        }
        $.LoadingOverlay("show", { text: "กำลังตรวจสอบและส่งแจ้งเตือน..." });
        try {
            const res = await callGasApi('checkOverdueBorrows', {});
            if (res && res.overdueCount === 0) {
                Swal.fire('ไม่พบรายการเกินกำหนดคืน', 'ครุภัณฑ์ที่กำลังยืมทุกรายการยังไม่เกินกำหนดคืนครับ', 'info');
            } else if (res && res.notified) {
                Swal.fire(
                    'ส่งแจ้งเตือนเรียบร้อย!',
                    `พบครุภัณฑ์เกินกำหนดคืนทั้งหมด <strong>${res.overdueCount} รายการ</strong> และส่งแจ้งเตือนไปยังช่องทางที่ตั้งค่าไว้แล้วครับ`,
                    'success'
                );
            } else {
                Swal.fire('ตรวจสอบเสร็จสิ้น', res.message || 'ดำเนินการเรียบร้อย', 'info');
            }
        } catch (err) {
            dataService.handleError(err);
        } finally {
            $.LoadingOverlay("hide");
        }
    },

    handleReturnBorrowRecord: function (index) {
        const rec = (appData.borrowRecords || [])[index];
        if (!rec) return;

        Swal.fire({
            title: 'ยืนยันการรับคืนครุภัณฑ์?',
            text: `รับคืน "${rec.assetName}" (${rec.assetCode}) จาก ${rec.borrowerName}`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'ยืนยันรับคืน',
            cancelButtonText: 'ยกเลิก',
            confirmButtonColor: '#059669'
        }).then(async (res) => {
            if (!res.isConfirmed) return;
            $.LoadingOverlay("show", { text: "กำลังบันทึกการรับคืน..." });
            try {
                const updated = {
                    ...rec,
                    status: 'คืนแล้ว',
                    returnDate: new Date().toISOString().slice(0, 10)
                };
                const result = await callGasApi('updateRecord', { entity: 'borrowRecords', id: rec.id, data: updated });
                appData.borrowRecords[index] = result.data || updated;
                uiService.renderBorrowReturnView();
                Swal.fire('รับคืนสำเร็จ!', 'อัปเดตสถานะการคืนครุภัณฑ์เรียบร้อยแล้ว', 'success');
            } catch (err) {
                dataService.handleError(err);
            } finally {
                $.LoadingOverlay("hide");
            }
        });
    }
});

$(document).ready(function () {
    $('#app-view').on('click', '#addBorrowRecordBtn', () => uiService.openBorrowModal());
    $('#app-view').on('click', '#checkOverdueAlertBtn', () => uiService.triggerOverdueAlertNow());
    $('#app-view').on('input change', '#borrowSearchInput, #borrowStatusFilter', () => uiService.renderBorrowReturnView());
    $('#app-view').on('click', '.borrow-print-btn', function () {
        const idx = parseInt($(this).data('index'), 10);
        if (!isNaN(idx)) uiService.printBorrowSlip(idx);
    });
    $('#app-view').on('click', '.borrow-return-btn', function () {
        const idx = parseInt($(this).data('index'), 10);
        if (!isNaN(idx)) uiService.handleReturnBorrowRecord(idx);
    });
    $('#app-view').on('click', '.borrow-delete-btn', function () {
        const idx = parseInt($(this).data('index'), 10);
        if (isNaN(idx)) return;
        Swal.fire({
            title: 'ลบรายการยืมนี้?',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            confirmButtonText: 'ลบเลย',
            cancelButtonText: 'ยกเลิก'
        }).then(async (res) => {
            if (!res.isConfirmed) return;
            const rec = appData.borrowRecords[idx];
            if (!rec) return;
            $.LoadingOverlay("show", { text: "กำลังลบ..." });
            try {
                await callGasApi('deleteRecord', { entity: 'borrowRecords', id: rec.id, isPermanent: true });
                appData.borrowRecords.splice(idx, 1);
                uiService.renderBorrowReturnView();
                Swal.fire('ลบแล้ว', 'ลบรายการยืมเรียบร้อยแล้ว', 'success');
            } catch (err) {
                dataService.handleError(err);
            } finally {
                $.LoadingOverlay("hide");
            }
        });
    });
});
