// ==========================================================================
// js/views/maintenance-pm.js - คอนโทรลเลอร์ติดตามวันหมดประกัน & แผนบำรุงรักษา (PM)
// ==========================================================================

Object.assign(uiService, {
    _pmCalcDaysDiff: function (dateVal) {
        if (!dateVal) return null;
        const s = String(dateVal).trim().slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
        const todayStr = new Date().toISOString().slice(0, 10);
        const todayMs = new Date(todayStr + 'T00:00:00').getTime();
        const targetMs = new Date(s + 'T00:00:00').getTime();
        return Math.round((targetMs - todayMs) / 86400000);
    },

    _addMonthsToIso: function (isoDate, months) {
        const base = isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate) ? new Date(isoDate + 'T00:00:00') : new Date();
        base.setMonth(base.getMonth() + (parseInt(months, 10) || 6));
        const y = base.getFullYear();
        const m = String(base.getMonth() + 1).padStart(2, '0');
        const d = String(base.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    },

    renderMaintenancePmView: function () {
        const canEdit = currentUser && ['admin', 'staff'].includes(currentUser.role);
        $('#addPmPlanBtn, #checkWarrantyPmAlertBtn').toggleClass('hidden', !canEdit);

        const activeItems = (appData.items || []).filter(i => String(i.isDeleted).toLowerCase() !== 'true');
        const warrantyItems = activeItems
            .filter(i => i.warrantyEndDate && this._pmCalcDaysDiff(i.warrantyEndDate) !== null)
            .map(i => ({ item: i, daysLeft: this._pmCalcDaysDiff(i.warrantyEndDate) }))
            .sort((a, b) => a.daysLeft - b.daysLeft);

        const expiringCount = warrantyItems.filter(w => w.daysLeft >= 0 && w.daysLeft <= 30).length;
        const activeWarrantyCount = warrantyItems.filter(w => w.daysLeft >= 0).length;

        const plans = Array.isArray(appData.maintenancePlans) ? appData.maintenancePlans : [];
        const activePlans = plans
            .map((plan, idx) => ({ plan, idx, daysLeft: this._pmCalcDaysDiff(plan.nextDueDate) }))
            .filter(p => p.plan.status !== 'ยกเลิก');
        const duePlansCount = activePlans.filter(p => p.daysLeft !== null && p.daysLeft <= 15).length;

        $('#pmKpiExpiringWarranty').text(expiringCount.toLocaleString('th-TH'));
        $('#pmKpiActiveWarranty').text(activeWarrantyCount.toLocaleString('th-TH'));
        $('#pmKpiDuePlans').text(duePlansCount.toLocaleString('th-TH'));
        $('#pmKpiTotalPlans').text(activePlans.length.toLocaleString('th-TH'));

        // Render Tab 1: Warranty
        const wq = ($('#warrantySearchInput').val() || '').toLowerCase().trim();
        const wf = $('#warrantyStatusFilter').val() || '';
        const filteredW = warrantyItems.filter(({ item, daysLeft }) => {
            if (wf === 'expiring' && !(daysLeft >= 0 && daysLeft <= 30)) return false;
            if (wf === 'active' && daysLeft < 0) return false;
            if (wf === 'expired' && daysLeft >= 0) return false;
            if (wq) {
                const hay = `${item.assetCode} ${item.assetName} ${item.assetLocation} ${item.assetCustodian} ${item.sellerName} ${item.sellerPhone}`.toLowerCase();
                if (!hay.includes(wq)) return false;
            }
            return true;
        });

        const $wBody = $('#warrantyTableBody');
        $wBody.empty();
        if (filteredW.length === 0) {
            $wBody.html('<tr><td colspan="6" class="p-8 text-center text-slate-400 text-sm">ไม่พบครุภัณฑ์ที่ระบุวันหมดประกัน (สามารถระบุวันหมดประกันได้ในหน้าแก้ไขครุภัณฑ์)</td></tr>');
        } else {
            $wBody.html(filteredW.map(({ item, daysLeft }) => {
                let badge = `<span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">อยู่ในประกัน (เหลือ ${daysLeft} วัน)</span>`;
                let rowCls = 'hover:bg-slate-50/80';
                if (daysLeft < 0) {
                    badge = `<span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-500">หมดประกันแล้ว (${Math.abs(daysLeft)} วัน)</span>`;
                } else if (daysLeft <= 30) {
                    badge = `<span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">ใกล้หมดประกัน! (เหลือ ${daysLeft} วัน)</span>`;
                    rowCls = 'bg-amber-50/40 hover:bg-amber-50/70';
                }
                return `
                    <tr class="${rowCls} transition-colors">
                        <td class="p-3">
                            <div class="font-bold text-slate-800">${item.assetName || '-'}</div>
                            <div class="text-xs font-mono text-blue-600">${item.assetCode || '-'}</div>
                        </td>
                        <td class="p-3 text-xs">
                            <div class="font-semibold text-slate-700">${item.assetLocation || '-'}</div>
                            <div class="text-slate-500">${item.assetCustodian || '-'}</div>
                        </td>
                        <td class="p-3 text-xs">
                            <div class="text-slate-700">${item.sellerName || '-'}</div>
                            <div class="text-slate-500">${item.sellerPhone || ''}</div>
                        </td>
                        <td class="p-3 text-center text-xs whitespace-nowrap">${item.assetAcquisitionDate ? formatToThaiDate(item.assetAcquisitionDate) : '-'}</td>
                        <td class="p-3 text-center text-xs font-bold whitespace-nowrap">${formatToThaiDate(item.warrantyEndDate)}</td>
                        <td class="p-3 text-center whitespace-nowrap">${badge}</td>
                    </tr>
                `;
            }).join(''));
        }

        // Render Tab 2: PM Plans
        const pq = ($('#pmSearchInput').val() || '').toLowerCase().trim();
        const pf = $('#pmStatusFilter').val() || '';
        const filteredP = activePlans
            .filter(({ plan, daysLeft }) => {
                if (pf === 'due' && !(daysLeft !== null && daysLeft <= 15)) return false;
                if (pf === 'upcoming' && !(daysLeft !== null && daysLeft > 15)) return false;
                if (pq) {
                    const hay = `${plan.taskName} ${plan.assetCode} ${plan.assetName} ${plan.assetLocation} ${plan.responsible} ${plan.notes}`.toLowerCase();
                    if (!hay.includes(pq)) return false;
                }
                return true;
            })
            .sort((a, b) => (a.daysLeft === null ? 9999 : a.daysLeft) - (b.daysLeft === null ? 9999 : b.daysLeft));

        const $pBody = $('#pmPlansTableBody');
        $pBody.empty();
        if (filteredP.length === 0) {
            $pBody.html('<tr><td colspan="6" class="p-8 text-center text-slate-400 text-sm">ยังไม่มีแผนบำรุงรักษาเชิงป้องกัน (คลิกปุ่ม "เพิ่มรอบบำรุงรักษา (PM)" ด้านบน)</td></tr>');
        } else {
            $pBody.html(filteredP.map(({ plan, idx, daysLeft }) => {
                let dueHtml = formatToThaiDate(plan.nextDueDate);
                let rowCls = 'hover:bg-slate-50/80';
                if (daysLeft !== null && daysLeft < 0) {
                    dueHtml = `<div class="font-bold text-rose-600">${formatToThaiDate(plan.nextDueDate)}</div><div class="text-[11px] font-bold text-rose-600">เกินกำหนด ${Math.abs(daysLeft)} วัน</div>`;
                    rowCls = 'bg-rose-50/35 hover:bg-rose-50/60';
                } else if (daysLeft !== null && daysLeft <= 15) {
                    dueHtml = `<div class="font-bold text-amber-700">${formatToThaiDate(plan.nextDueDate)}</div><div class="text-[11px] font-semibold text-amber-700">${daysLeft === 0 ? 'ครบกำหนดวันนี้' : `อีก ${daysLeft} วัน`}</div>`;
                    rowCls = 'bg-amber-50/30 hover:bg-amber-50/60';
                } else if (daysLeft !== null) {
                    dueHtml = `<div class="font-semibold text-slate-700">${formatToThaiDate(plan.nextDueDate)}</div><div class="text-[11px] text-slate-400">อีก ${daysLeft} วัน</div>`;
                }
                return `
                    <tr class="${rowCls} transition-colors">
                        <td class="p-3">
                            <div class="font-bold text-slate-800">${plan.taskName || '-'}</div>
                            <div class="text-xs text-slate-500">ผู้รับผิดชอบ: ${plan.responsible || '-'}</div>
                        </td>
                        <td class="p-3 text-xs">
                            <div class="font-semibold text-slate-700">${plan.assetName || '-'} ${plan.assetCode && plan.assetCode !== '-' ? `<span class="font-mono text-teal-700">(${plan.assetCode})</span>` : ''}</div>
                            <div class="text-slate-500">${plan.assetLocation || '-'}</div>
                        </td>
                        <td class="p-3 text-center text-xs whitespace-nowrap font-semibold">ทุก ${plan.intervalMonths || 6} เดือน</td>
                        <td class="p-3 text-center text-xs whitespace-nowrap">${plan.lastServiceDate ? formatToThaiDate(plan.lastServiceDate) : '-'}</td>
                        <td class="p-3 text-center text-xs whitespace-nowrap">${dueHtml}</td>
                        <td class="p-3 text-center whitespace-nowrap">
                            ${canEdit ? `
                            <div class="inline-flex items-center gap-1.5">
                                <button type="button" class="pm-complete-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors" data-index="${idx}" title="บันทึกว่าบำรุงรักษาเสร็จแล้ว และเลื่อนรอบถัดไปอัตโนมัติ">
                                    <i data-lucide="check-circle-2" class="w-3.5 h-3.5"></i> ทำแล้ว
                                </button>
                                <button type="button" class="pm-delete-btn p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors" data-index="${idx}" title="ลบแผน PM">
                                    <i data-lucide="trash-2" class="w-4 h-4"></i>
                                </button>
                            </div>` : '<span class="text-xs text-slate-400">-</span>'}
                        </td>
                    </tr>
                `;
            }).join(''));
        }

        lucide.createIcons();
    },

    openAddPmModal: function () {
        const activeItems = (appData.items || []).filter(i => String(i.isDeleted).toLowerCase() !== 'true');
        const today = new Date().toISOString().slice(0, 10);
        const defaultNext = this._addMonthsToIso(today, 6);

        Swal.fire({
            title: 'เพิ่มแผนบำรุงรักษาเชิงป้องกัน (PM)',
            html: `
                <div class="text-left space-y-3 text-xs">
                    <div>
                        <label class="block font-semibold text-slate-700 mb-1">ชื่องานบำรุงรักษา <span class="text-red-500">*</span></label>
                        <input type="text" id="pmTaskNameInput" list="pmTaskPresets" class="form-input text-sm" placeholder="เช่น ล้างเครื่องปรับอากาศ, ตรวจถังดับเพลิง, เปลี่ยนไส้กรองน้ำ">
                        <datalist id="pmTaskPresets">
                            <option value="ล้างเครื่องปรับอากาศประจำรอบ">
                            <option value="ตรวจสอบถังดับเพลิงประจำปี">
                            <option value="เปลี่ยนไส้กรองน้ำดื่ม">
                            <option value="เป่าฝุ่นและตรวจเช็กคอมพิวเตอร์/โปรเจคเตอร์">
                            <option value="ตรวจเช็กเครื่องสำรองไฟ (UPS)">
                        </datalist>
                    </div>
                    <div>
                        <label class="block font-semibold text-slate-700 mb-1">ผูกกับครุภัณฑ์ในระบบ (เลือกหรือไม่เลือกก็ได้)</label>
                        <select id="pmAssetSelect" class="form-input text-sm">
                            <option value="">-- ไม่ผูกครุภัณฑ์เฉพาะเจาะจง (งานบำรุงรักษาทั่วไป/อาคารสถานที่) --</option>
                            ${activeItems.map(i => `<option value="${i.assetCode}" data-name="${i.assetName}" data-loc="${i.assetLocation || ''}">${i.assetCode} - ${i.assetName} (${i.assetLocation || '-'})</option>`).join('')}
                        </select>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                            <label class="block font-semibold text-slate-700 mb-1">สถานที่ตั้ง / อาคาร</label>
                            <input type="text" id="pmLocationInput" class="form-input text-sm" placeholder="เช่น อาคาร 1 ห้องเรียน ป.1-ป.6">
                        </div>
                        <div>
                            <label class="block font-semibold text-slate-700 mb-1">ผู้รับผิดชอบ</label>
                            <input type="text" id="pmResponsibleInput" class="form-input text-sm" value="${currentUser ? currentUser.name : ''}" placeholder="ชื่อครู/นักการภารโรง">
                        </div>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                            <label class="block font-semibold text-slate-700 mb-1">รอบทำทุก (เดือน)</label>
                            <select id="pmIntervalSelect" class="form-input text-sm">
                                <option value="1">ทุก 1 เดือน</option>
                                <option value="3">ทุก 3 เดือน</option>
                                <option value="6" selected>ทุก 6 เดือน</option>
                                <option value="12">ทุก 12 เดือน (รายปี)</option>
                            </select>
                        </div>
                        <div>
                            <label class="block font-semibold text-slate-700 mb-1">วันที่ทำครั้งล่าสุด</label>
                            <input type="date" id="pmLastDateInput" class="form-input text-sm" value="${today}">
                        </div>
                        <div>
                            <label class="block font-semibold text-slate-700 mb-1">กำหนดทำครั้งถัดไป</label>
                            <input type="date" id="pmNextDateInput" class="form-input text-sm" value="${defaultNext}">
                        </div>
                    </div>
                    <div>
                        <label class="block font-semibold text-slate-700 mb-1">หมายเหตุเพิ่มเติม</label>
                        <input type="text" id="pmNotesInput" class="form-input text-sm" placeholder="เช่น ร้านช่างประจำ / เบอร์ติดต่อช่าง">
                    </div>
                </div>
            `,
            width: '580px',
            showCancelButton: true,
            confirmButtonText: 'บันทึกแผนบำรุงรักษา',
            cancelButtonText: 'ยกเลิก',
            confirmButtonColor: '#0d9488',
            didOpen: () => {
                const recalcNext = () => {
                    const last = $('#pmLastDateInput').val();
                    const months = $('#pmIntervalSelect').val();
                    if (last) $('#pmNextDateInput').val(uiService._addMonthsToIso(last, months));
                };
                $('#pmLastDateInput, #pmIntervalSelect').on('change', recalcNext);
                $('#pmAssetSelect').on('change', function () {
                    const $opt = $(this).find('option:selected');
                    const loc = $opt.data('loc');
                    if (loc) $('#pmLocationInput').val(loc);
                });
            },
            preConfirm: () => {
                const taskName = ($('#pmTaskNameInput').val() || '').trim();
                if (!taskName) {
                    Swal.showValidationMessage('กรุณาระบุชื่องานบำรุงรักษา');
                    return false;
                }
                const $opt = $('#pmAssetSelect option:selected');
                const assetCode = $('#pmAssetSelect').val() || '-';
                const assetName = assetCode !== '-' ? ($opt.data('name') || assetCode) : 'งานบำรุงรักษาทั่วไป';
                return {
                    assetCode,
                    assetName,
                    assetLocation: ($('#pmLocationInput').val() || '').trim() || '-',
                    taskName,
                    intervalMonths: String($('#pmIntervalSelect').val() || '6'),
                    lastServiceDate: $('#pmLastDateInput').val() || today,
                    nextDueDate: $('#pmNextDateInput').val() || defaultNext,
                    responsible: ($('#pmResponsibleInput').val() || '').trim() || '-',
                    status: 'ใช้งาน',
                    notes: ($('#pmNotesInput').val() || '').trim()
                };
            }
        }).then(async (res) => {
            if (!res.isConfirmed || !res.value) return;
            $.LoadingOverlay("show", { text: "กำลังบันทึกแผนบำรุงรักษา..." });
            try {
                const result = await callGasApi('createRecord', { entity: 'maintenancePlans', data: res.value });
                if (!Array.isArray(appData.maintenancePlans)) appData.maintenancePlans = [];
                appData.maintenancePlans.push(result.data || res.value);
                uiService.renderMaintenancePmView();
                Swal.fire('บันทึกสำเร็จ!', 'เพิ่มแผนบำรุงรักษาเชิงป้องกันเรียบร้อยแล้ว', 'success');
            } catch (err) {
                dataService.handleError(err);
            } finally {
                $.LoadingOverlay("hide");
            }
        });
    },

    handleCompletePmPlan: function (index) {
        const plan = (appData.maintenancePlans || [])[index];
        if (!plan) return;
        const today = new Date().toISOString().slice(0, 10);
        const interval = parseInt(plan.intervalMonths, 10) || 6;
        const newNextDue = this._addMonthsToIso(today, interval);

        Swal.fire({
            title: 'บันทึกดำเนินการบำรุงรักษาแล้ว?',
            html: `<p class="text-sm text-slate-600">งาน: <strong>${plan.taskName}</strong></p>
                   <p class="text-xs text-teal-700 mt-1">ระบบจะอัปเดตวันที่ทำล่าสุดเป็นวันนี้ และเลื่อนรอบถัดไปเป็น <strong>${formatToThaiDate(newNextDue)}</strong> อัตโนมัติ</p>`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'ยืนยันทำแล้ว',
            cancelButtonText: 'ยกเลิก',
            confirmButtonColor: '#059669'
        }).then(async (res) => {
            if (!res.isConfirmed) return;
            $.LoadingOverlay("show", { text: "กำลังอัปเดตรอบบำรุงรักษา..." });
            try {
                const updated = { ...plan, lastServiceDate: today, nextDueDate: newNextDue };
                const result = await callGasApi('updateRecord', { entity: 'maintenancePlans', id: plan.id, data: updated });
                appData.maintenancePlans[index] = result.data || updated;
                uiService.renderMaintenancePmView();
                Swal.fire('อัปเดตสำเร็จ!', `เลื่อนรอบบำรุงรักษาครั้งถัดไปเป็น ${formatToThaiDate(newNextDue)} เรียบร้อยแล้ว`, 'success');
            } catch (err) {
                dataService.handleError(err);
            } finally {
                $.LoadingOverlay("hide");
            }
        });
    },

    triggerWarrantyPmAlertNow: async function () {
        $.LoadingOverlay("show", { text: "กำลังตรวจสอบและส่งแจ้งเตือน..." });
        try {
            const res = await callGasApi('checkWarrantyAndPm', {});
            if (res && !res.notified) {
                Swal.fire('ไม่มีรายการแจ้งเตือน', res.message || 'ไม่มีครุภัณฑ์ใกล้หมดประกันหรือรอบ PM ถึงกำหนดในขณะนี้', 'info');
            } else if (res && res.notified) {
                Swal.fire(
                    'ส่งแจ้งเตือนเรียบร้อย!',
                    `ใกล้หมดประกัน <strong>${res.warrantyCount || 0} รายการ</strong> • รอบบำรุงรักษา (PM) <strong>${res.pmCount || 0} รายการ</strong>`,
                    'success'
                );
            }
        } catch (err) {
            dataService.handleError(err);
        } finally {
            $.LoadingOverlay("hide");
        }
    }
});

$(document).ready(function () {
    $('#app-view').on('click', '.pm-tab-btn', function () {
        const tab = $(this).data('tab');
        $('.pm-tab-btn').removeClass('bg-teal-600 text-white shadow-xs').addClass('bg-slate-100 text-slate-600');
        $(this).removeClass('bg-slate-100 text-slate-600').addClass('bg-teal-600 text-white shadow-xs');
        $('#pmTabWarranty').toggleClass('hidden', tab !== 'warranty');
        $('#pmTabPlans').toggleClass('hidden', tab !== 'pm');
    });
    $('#app-view').on('input change', '#warrantySearchInput, #warrantyStatusFilter, #pmSearchInput, #pmStatusFilter', () => uiService.renderMaintenancePmView());
    $('#app-view').on('click', '#addPmPlanBtn', () => uiService.openAddPmModal());
    $('#app-view').on('click', '#checkWarrantyPmAlertBtn', () => uiService.triggerWarrantyPmAlertNow());
    $('#app-view').on('click', '.pm-complete-btn', function () {
        const idx = parseInt($(this).data('index'), 10);
        if (!isNaN(idx)) uiService.handleCompletePmPlan(idx);
    });
    $('#app-view').on('click', '.pm-delete-btn', function () {
        const idx = parseInt($(this).data('index'), 10);
        if (isNaN(idx)) return;
        Swal.fire({
            title: 'ลบแผนบำรุงรักษานี้?',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            confirmButtonText: 'ลบเลย',
            cancelButtonText: 'ยกเลิก'
        }).then(async (res) => {
            if (!res.isConfirmed) return;
            const plan = (appData.maintenancePlans || [])[idx];
            if (!plan) return;
            $.LoadingOverlay("show", { text: "กำลังลบ..." });
            try {
                await callGasApi('deleteRecord', { entity: 'maintenancePlans', id: plan.id, isPermanent: true });
                appData.maintenancePlans.splice(idx, 1);
                uiService.renderMaintenancePmView();
                Swal.fire('ลบแล้ว', 'ลบแผนบำรุงรักษาเรียบร้อยแล้ว', 'success');
            } catch (err) {
                dataService.handleError(err);
            } finally {
                $.LoadingOverlay("hide");
            }
        });
    });
});
