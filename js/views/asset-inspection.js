// ==========================================================================
// js/views/asset-inspection.js - คอนโทรลเลอร์หน้าตรวจสอบครุภัณฑ์ (Asset Inspection)
// รองรับระบบคิวตรวจสอบแบบออฟไลน์ (Offline Inspection Sync)
// ==========================================================================

const OFFLINE_INSPECTIONS_KEY = 'SMARTKURU_OFFLINE_INSPECTIONS_QUEUE';

const offlineQueueService = {
    getQueue: function () {
        try {
            return JSON.parse(localStorage.getItem(OFFLINE_INSPECTIONS_KEY) || '[]');
        } catch (e) {
            return [];
        }
    },
    saveQueue: function (queue) {
        localStorage.setItem(OFFLINE_INSPECTIONS_KEY, JSON.stringify(queue));
        this.updateBanner();
    },
    enqueue: function (inspectionData) {
        const queue = this.getQueue();
        inspectionData._offlineId = 'OFF-' + Date.now();
        inspectionData._queuedAt = new Date().toISOString();
        queue.push(inspectionData);
        this.saveQueue(queue);
    },
    updateBanner: function () {
        const queue = this.getQueue();
        const $banner = $('#offlineSyncBanner');
        if (queue.length > 0) {
            $('#offlineQueueCountText').text(`มี ${queue.length} รายการที่รอบันทึกขึ้นระบบ Google Sheets`);
            $banner.removeClass('hidden');
        } else {
            $banner.addClass('hidden');
        }
        lucide.createIcons();
    },
    syncQueue: async function (triggerBtn = null) {
        const queue = this.getQueue();
        if (queue.length === 0) {
            Swal.fire('ไม่มีข้อมูลค้าง', 'ไม่มีข้อมูลผลตรวจที่รอบันทึก', 'info');
            return;
        }

        if (!navigator.onLine) {
            Swal.fire('ยังคงออฟไลน์', 'ไม่สามารถเชื่อมต่ออินเทอร์เน็ตได้ในขณะนี้ กรุณาลองใหม่อีกครั้งเมื่อมีสัญญาณอินเทอร์เน็ต', 'warning');
            return;
        }

        if (triggerBtn) setButtonLoading(triggerBtn, true, 'กำลังซิงค์...');
        else $.LoadingOverlay("show", { text: `กำลังซิงค์ผลตรวจ ${queue.length} รายการ...` });

        let successCount = 0;
        let failedItems = [];

        for (const item of queue) {
            try {
                const cleanItem = { ...item };
                delete cleanItem._offlineId;
                delete cleanItem._queuedAt;
                const result = await callGasApi('createRecord', { entity: 'inspections', data: cleanItem });
                if (!appData.inspections) appData.inspections = [];
                const resObj = typeof result === 'string' ? JSON.parse(result) : result;
                appData.inspections.push(resObj.data || cleanItem);
                successCount++;
            } catch (err) {
                console.error('Failed to sync offline inspection:', item, err);
                failedItems.push(item);
            }
        }

        this.saveQueue(failedItems);
        uiService.updateInspectionProgress();

        if (triggerBtn) setButtonLoading(triggerBtn, false);
        else $.LoadingOverlay("hide");

        if (failedItems.length === 0) {
            Swal.fire('ซิงค์ข้อมูลสำเร็จ!', `นำเข้าผลตรวจ ${successCount} รายการเข้าสู่ Google Sheets เรียบร้อยแล้ว`, 'success');
        } else {
            Swal.fire('ซิงค์สำเร็จบางส่วน', `บันทึกสำเร็จ ${successCount} รายการ, ล้มเหลว ${failedItems.length} รายการ (ถูกเก็บไว้ซิงค์ใหม่)`, 'warning');
        }
    }
};

Object.assign(uiService, {
    _auditGapFilter: 'unchecked',

    renderAssetInspectionView: function () {
        populateSelect(
            '#inspectionPeriodSelect',
            appData.inspectionPeriods.map(p => `ปีงบประมาณ ${parseInt(p.year)} (${formatToThaiDate(p.startDate)} ถึง ${formatToThaiDate(p.endDate)})`),
            'เลือกช่วงเวลา',
            appData.inspectionPeriods.map(p => p.id)
        );
        // เลือกรอบการตรวจล่าสุดให้อัตโนมัติเพื่อให้เห็นความคืบหน้ารายห้องทันที
        if (Array.isArray(appData.inspectionPeriods) && appData.inspectionPeriods.length > 0 && !$('#inspectionPeriodSelect').val()) {
            const latestPeriod = appData.inspectionPeriods[appData.inspectionPeriods.length - 1];
            if (latestPeriod && latestPeriod.id) {
                $('#inspectionPeriodSelect').val(latestPeriod.id);
            }
        }
        populateSelect('#inspectionStatus', ['ปกติ/ใช้อยู่', 'ชำรุด', 'สูญหาย', 'เสื่อม', 'ไม่ใช้'], 'เลือกสถานะ');
        $('#inspectionResult').addClass('hidden');
        $('#damageDescriptionContainer').addClass('hidden');
        this.updateInspectionProgress();
        offlineQueueService.updateBanner();
        lucide.createIcons();
    },

    /**
     * อัปเดตแถบความคืบหน้า (Progress Bar) และแดชบอร์ดติดตามความคืบหน้ารายห้อง/รายการตกหล่น
     */
    updateInspectionProgress: function () {
        const periodId = $('#inspectionPeriodSelect').val();
        const $card = $('#inspectionProgressCard');
        const $gapCard = $('#auditGapTrackerCard');
        if (!periodId) {
            $card.addClass('hidden');
            $gapCard.addClass('hidden');
            return;
        }
        const activeAssets = (appData.items || []).filter(i => String(i.isDeleted).toLowerCase() !== 'true');
        const totalAssets = activeAssets.length;

        const checkedMap = new Map();
        (appData.inspections || [])
            .filter(ins => String(ins.periodId) === String(periodId))
            .forEach(ins => {
                if (ins.assetCode) checkedMap.set(String(ins.assetCode).trim(), ins);
            });
        // รวมรายการที่บันทึกไว้ในคิวออฟไลน์ของรอบนี้ด้วย
        offlineQueueService.getQueue()
            .filter(ins => String(ins.periodId) === String(periodId))
            .forEach(ins => {
                if (ins.assetCode) checkedMap.set(String(ins.assetCode).trim(), { ...ins, _isOffline: true });
            });

        const checkedCount = activeAssets.filter(a => checkedMap.has(String(a.assetCode || '').trim())).length;
        const percent = totalAssets > 0 ? Math.min(100, Math.round((checkedCount / totalAssets) * 100)) : 0;

        $('#inspectionProgressText').text(`ตรวจแล้ว ${checkedCount} / ${totalAssets} ชิ้น (${percent}%)`);
        $('#inspectionProgressBar').css('width', `${percent}%`);
        $card.removeClass('hidden');
        this.renderAuditGapTracker(activeAssets, checkedMap);
        $gapCard.removeClass('hidden');
        lucide.createIcons();
    },

    renderAuditGapTracker: function (activeAssets, checkedMap) {
        const currentRoomFilter = $('#auditGapRoomFilter').val() || '';
        const q = ($('#auditGapSearchInput').val() || '').toLowerCase().trim();
        const filterMode = this._auditGapFilter || 'unchecked';

        // 1. สรุปความคืบหน้าแยกรายห้อง
        const roomStatsMap = new Map();
        activeAssets.forEach(item => {
            const room = (item.assetLocation || 'ไม่ระบุสถานที่ตั้ง').trim() || 'ไม่ระบุสถานที่ตั้ง';
            if (!roomStatsMap.has(room)) roomStatsMap.set(room, { room, total: 0, checked: 0 });
            const st = roomStatsMap.get(room);
            st.total++;
            if (checkedMap.has(String(item.assetCode || '').trim())) st.checked++;
        });

        const roomList = Array.from(roomStatsMap.values()).sort((a, b) => {
            const remA = a.total - a.checked;
            const remB = b.total - b.checked;
            if (remB !== remA) return remB - remA; // ห้องที่เหลือยังไม่ตรวจมากสุดอยู่บน
            return a.room.localeCompare(b.room, 'th');
        });

        // อัปเดต Dropdown รายชื่อห้อง (รักษาค่าที่เลือกไว้)
        const $roomSel = $('#auditGapRoomFilter');
        const prevRoom = $roomSel.val() || '';
        $roomSel.html('<option value="">-- ทุกห้อง / สถานที่ตั้ง --</option>' +
            roomList.map(r => `<option value="${r.room}">${r.room} (ตรวจแล้ว ${r.checked}/${r.total})</option>`).join('')
        );
        if (prevRoom && roomStatsMap.has(prevRoom)) $roomSel.val(prevRoom);
        const activeRoom = $roomSel.val() || '';
        $('#auditClearRoomFilterBtn').toggleClass('hidden', !activeRoom);

        // แสดงการ์ดความคืบหน้ารายห้อง
        const $grid = $('#auditRoomProgressGrid');
        if (roomList.length === 0) {
            $grid.html('<div class="col-span-full text-center text-xs text-slate-400 py-4">ไม่พบข้อมูลครุภัณฑ์ในระบบ</div>');
        } else {
            $grid.html(roomList.map(r => {
                const pct = r.total > 0 ? Math.round((r.checked / r.total) * 100) : 0;
                const remaining = r.total - r.checked;
                const isSelected = activeRoom === r.room;
                const barColor = pct === 100 ? 'bg-emerald-500' : (pct >= 50 ? 'bg-blue-500' : 'bg-amber-500');
                const badgeHtml = remaining === 0
                    ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">ครบแล้ว</span>'
                    : `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">เหลือ ${remaining}</span>`;

                return `
                    <button type="button" class="audit-room-card text-left p-3.5 rounded-xl border transition-all ${isSelected ? 'border-blue-500 bg-blue-50/70 ring-2 ring-blue-500/20' : 'border-slate-200 bg-slate-50/60 hover:bg-white hover:border-blue-300'}" data-room="${r.room}">
                        <div class="flex items-center justify-between gap-2 mb-1.5">
                            <span class="font-bold text-xs text-slate-800 truncate" title="${r.room}">${r.room}</span>
                            ${badgeHtml}
                        </div>
                        <div class="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                            <span>ตรวจแล้ว <strong>${r.checked}/${r.total}</strong> รายการ</span>
                            <span class="font-bold ${pct === 100 ? 'text-emerald-600' : 'text-slate-700'}">${pct}%</span>
                        </div>
                        <div class="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                            <div class="${barColor} h-full rounded-full transition-all duration-300" style="width:${pct}%"></div>
                        </div>
                    </button>
                `;
            }).join(''));
        }

        // 2. นับยอดรวมและกรองตารางรายการ
        const scopedAssets = activeAssets.filter(item => {
            const room = (item.assetLocation || 'ไม่ระบุสถานที่ตั้ง').trim() || 'ไม่ระบุสถานที่ตั้ง';
            if (activeRoom && room !== activeRoom) return false;
            return true;
        });
        const uncheckedTotal = scopedAssets.filter(i => !checkedMap.has(String(i.assetCode || '').trim())).length;
        const checkedTotal = scopedAssets.length - uncheckedTotal;
        $('#auditUncheckedCountBadge').text(uncheckedTotal.toLocaleString('th-TH'));
        $('#auditCheckedCountBadge').text(checkedTotal.toLocaleString('th-TH'));

        const filteredItems = scopedAssets.filter(item => {
            const isChecked = checkedMap.has(String(item.assetCode || '').trim());
            if (filterMode === 'unchecked' && isChecked) return false;
            if (filterMode === 'checked' && !isChecked) return false;
            if (q) {
                const hay = `${item.assetCode} ${item.assetName} ${item.assetLocation} ${item.assetCustodian}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        const $tbody = $('#auditGapTableBody');
        if (filteredItems.length === 0) {
            const emptyMsg = filterMode === 'unchecked'
                ? 'ยอดเยี่ยม! ตรวจนับครุภัณฑ์ครบทุกรายการแล้วในขอบเขตที่เลือก'
                : 'ไม่พบรายการครุภัณฑ์ตามเงื่อนไขที่กรอง';
            $tbody.html(`<tr><td colspan="4" class="p-6 text-center text-sm ${filterMode === 'unchecked' ? 'text-emerald-600 font-semibold' : 'text-slate-400'}">${emptyMsg}</td></tr>`);
        } else {
            $tbody.html(filteredItems.map(item => {
                const code = String(item.assetCode || '').trim();
                const ins = checkedMap.get(code);
                const statusBadge = ins
                    ? `<span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">${ins.status || 'ตรวจแล้ว'}${ins._isOffline ? ' (ออฟไลน์)' : ''}</span>`
                    : `<span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700 border border-rose-200">ยังไม่ถูกตรวจ</span>`;
                return `
                    <tr class="${ins ? 'hover:bg-slate-50/80' : 'bg-rose-50/20 hover:bg-rose-50/50'} transition-colors">
                        <td class="p-3">
                            <div class="font-bold text-slate-800">${item.assetName || '-'}</div>
                            <div class="text-xs font-mono text-blue-600">${code || '-'}</div>
                        </td>
                        <td class="p-3 text-xs">
                            <div class="font-semibold text-slate-700">${item.assetLocation || 'ไม่ระบุสถานที่ตั้ง'}</div>
                            <div class="text-slate-500">ผู้ดูแล: ${item.assetCustodian || '-'}</div>
                        </td>
                        <td class="p-3 text-center whitespace-nowrap">${statusBadge}</td>
                        <td class="p-3 text-center whitespace-nowrap">
                            <button type="button" class="audit-quick-inspect-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg ${ins ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-blue-600 hover:bg-blue-700 text-white'} text-xs font-semibold transition-colors" data-code="${code}">
                                <i data-lucide="scan-line" class="w-3.5 h-3.5"></i> ${ins ? 'ตรวจซ้ำ' : 'ตรวจเลย'}
                            </button>
                        </td>
                    </tr>
                `;
            }).join(''));
        }
    },

    fetchAndDisplayAssetDetails: function (searchTerm) {
        const $displayContainer = $('#assetDetailsDisplay');
        const asset = typeof findAssetByQrOrQuery === 'function'
            ? findAssetByQrOrQuery(searchTerm, true)
            : appData.items.find(item => item.assetCode === searchTerm || item.id === searchTerm);

        if (!asset) {
            $displayContainer.addClass('hidden');
            return;
        }

        const repairHistory = appData.repairRequests.filter(req => req.assetId === asset.assetCode);
        $('#inspectionAssetCode').val(asset.assetCode);

        $('#displayAssetName').text(asset.assetName || '-');
        $('#displayAssetType').text(asset.assetType || '-');
        $('#displayAssetLocation').text(asset.assetLocation || '-');
        $('#displayAssetCustodian').text(asset.assetCustodian || '-');
        $('#displayAssetStatus').html(renderStatusBadge(asset.assetStatus));

        const $imagesContainer = $('#displayImages');
        $imagesContainer.empty();
        const validImages = sanitizeImageUrls(asset.images);
        if (validImages.length > 0) {
            validImages.forEach(url => {
                const imgHtml = `<a href="${url}" target="_blank"><img src="${url}" class="w-20 h-20 object-cover border rounded-lg hover:shadow-lg transition-shadow"></a>`;
                $imagesContainer.append(imgHtml);
            });
        } else {
            $imagesContainer.html('<span class="text-slate-400 text-xs">ไม่มีรูปภาพ</span>');
        }

        const $transferBtn = $('#viewTransferLogsBtn');
        if (asset.transferLogs && asset.transferLogs.length > 0) {
            $transferBtn.data('logs', asset.transferLogs).prop('disabled', false);
        } else {
            $transferBtn.prop('disabled', true);
        }

        const $repairBtn = $('#viewRepairHistoryBtn');
        if (repairHistory.length > 0) {
            $repairBtn.data('history', repairHistory).prop('disabled', false);
        } else {
            $repairBtn.prop('disabled', true);
        }

        $displayContainer.removeClass('hidden');
        lucide.createIcons();
    },

    handleInspectionSubmit: function (form) {
        const $submitBtn = $(form).find('button[type="submit"]');
        const periodId = $('#inspectionPeriodSelect').val();
        const inspectionData = {
            assetCode: $('#inspectionAssetCode').val().trim(),
            periodId: periodId,
            status: $('#inspectionStatus').val(),
            inspector: currentUser.name,
            date: new Date().toISOString().slice(0, 10),
            damageDescription: $('#damageDescription').val() || '',
            notes: $('#inspectionNotes').val() || ''
        };
        const asset = appData.items.find(i => i.assetCode === inspectionData.assetCode);
        if (!asset) {
            Swal.fire('ผิดพลาด', 'ไม่พบรหัสครุภัณฑ์ในระบบ', 'error');
            return;
        }

        // ตรวจสอบสถานะการเชื่อมต่ออินเทอร์เน็ต
        if (!navigator.onLine) {
            offlineQueueService.enqueue(inspectionData);
            Swal.fire({
                title: 'บันทึกในโหมดออฟไลน์แล้ว!',
                html: `เนื่องจากไม่มีสัญญาณอินเทอร์เน็ต ผลตรวจของ <b>${asset.assetName}</b> ถูกบันทึกไว้ในเครื่องเรียบร้อย<br><span class="text-xs text-slate-500">ระบบจะทำการซิงค์ขึ้นระบบให้อัตโนมัติเมื่อมีสัญญาณอินเทอร์เน็ต</span>`,
                icon: 'info',
                confirmButtonText: 'ตกลง'
            });
            $('#inspectionResult')
                .html(`<strong>บันทึกผลตรวจ (ออฟไลน์):</strong> ${asset.assetName} (${asset.assetCode}) - ${renderStatusBadge(inspectionData.status)}`)
                .removeClass('hidden');
            form.reset();
            $('#inspectionPeriodSelect').val(periodId);
            $('#damageDescriptionContainer').addClass('hidden');
            $('#assetDetailsDisplay').addClass('hidden');
            return;
        }

        dataService.create('inspections', inspectionData, $submitBtn);
        $('#inspectionResult')
            .html(`<strong>บันทึกผลตรวจล่าสุด:</strong> ${asset.assetName} (${asset.assetCode}) - ${renderStatusBadge(inspectionData.status)}`)
            .removeClass('hidden');
        form.reset();
        $('#inspectionPeriodSelect').val(periodId);
        $('#damageDescriptionContainer').addClass('hidden');
        $('#assetDetailsDisplay').addClass('hidden');
    },

    handleInspectionListCsvExport: function (inspectionRows, period) {
        if (!inspectionRows || inspectionRows.length === 0) {
            Swal.fire('ไม่มีข้อมูล', 'ไม่พบข้อมูลครุภัณฑ์เพื่อส่งออก', 'info');
            return;
        }

        const headers = [
            'ประเภทครุภัณฑ์', 'รายการครุภัณฑ์', 'รหัสครุภัณฑ์', 'แบบ/รุ่น/ยี่ห้อ',
            'สถานะการตรวจ', 'ผู้ตรวจ / วันที่ตรวจ', 'วัน/เดือน/ปีที่ได้มา', 'ราคาตามทะเบียน', 'ผู้รับผิดชอบ', 'หมายเหตุ/การชำรุด'
        ];

        const data = inspectionRows.map(row => [
            row.assetType,
            row.assetName,
            row.assetCode,
            row.modelBrand,
            row.inspectionStatus,
            row.inspectorInfo,
            row.acquisitionDate,
            row.assetPrice,
            row.assetCustodian,
            row.remarks
        ]);

        const filename = `inspection_list_${period.year}_${new Date().toISOString().slice(0, 10)}.csv`;
        this.downloadCsv(filename, headers, data);

        Swal.fire({
            title: 'กำลังดาวน์โหลด',
            text: `กำลังเตรียมไฟล์ ${filename}`,
            icon: 'success',
            timer: 1500,
            showConfirmButton: false
        });
    }
});

// Event Listeners ประจำหน้า ตรวจสอบครุภัณฑ์
$(document).ready(function () {
    $('#app-view').on('submit', '#inspectionForm', function (e) {
        e.preventDefault();
        if ($(this).valid()) uiService.handleInspectionSubmit(this);
    });

    $('#app-view').on('change', '#inspectionPeriodSelect', () => uiService.updateInspectionProgress());

    $('#app-view').on('change', '#inspectionStatus', function () {
        const isDamaged = $(this).val() === 'ชำรุด';
        const $damageContainer = $('#damageDescriptionContainer');
        const $damageTextarea = $('#damageDescription');
        if (isDamaged) {
            $damageContainer.removeClass('hidden');
            $damageTextarea.prop('required', true);
        } else {
            $damageContainer.addClass('hidden');
            $damageTextarea.prop('required', false);
            $damageTextarea.val('');
        }
    });

    $('#app-view').on('blur', '#inspectionAssetCode', function () {
        const inputValue = $(this).val().trim();
        if (inputValue) {
            const asset = typeof findAssetByQrOrQuery === 'function'
                ? findAssetByQrOrQuery(inputValue, true)
                : appData.items.find(item => item.assetCode === inputValue || item.id === inputValue);
            if (asset) {
                $(this).val(asset.assetCode);
                uiService.fetchAndDisplayAssetDetails(asset.assetCode);
            } else {
                $('#assetDetailsDisplay').addClass('hidden');
            }
        }
    });

    $('#app-view').on('click', '#viewTransferLogsBtn', function () {
        const logs = $(this).data('logs') || [];
        const logHtml = logs.map(log => `<li>${formatLogDate(log)}</li>`).join('');
        Swal.fire({
            title: 'ประวัติการโอนย้าย',
            html: `<ul class="list-disc list-inside text-left text-sm">${logHtml}</ul>`,
            confirmButtonText: 'ปิด'
        });
    });

    $('#app-view').on('click', '#viewRepairHistoryBtn', function () {
        const history = $(this).data('history') || [];
        const historyHtml = history.map(req => {
            const formattedDate = formatToThaiDate(req.dateReported);
            return `<li><strong>${formattedDate}:</strong> ${req.description} (สถานะ: ${req.status}) โดย ${req.reporter}</li>`;
        }).join('');
        Swal.fire({
            title: 'ประวัติการซ่อม',
            html: `<ul class="list-disc list-inside text-left text-sm">${historyHtml}</ul>`,
            confirmButtonText: 'ปิด'
        });
    });

    $('#app-view').on('click', '#syncOfflineInspectionsBtn', function () {
        offlineQueueService.syncQueue(this);
    });

    // Event Listeners สำหรับแดชบอร์ดติดตามครุภัณฑ์ยังไม่ถูกตรวจรายห้อง (Audit Gap Tracker)
    $('#app-view').on('click', '.audit-gap-filter-btn', function () {
        const mode = $(this).data('filter') || 'unchecked';
        uiService._auditGapFilter = mode;
        $('.audit-gap-filter-btn').removeClass('bg-rose-600 bg-emerald-600 bg-blue-600 text-white shadow-xs').addClass('bg-slate-100 text-slate-600');
        const activeCls = mode === 'unchecked' ? 'bg-rose-600 text-white shadow-xs' : (mode === 'checked' ? 'bg-emerald-600 text-white shadow-xs' : 'bg-blue-600 text-white shadow-xs');
        $(this).removeClass('bg-slate-100 text-slate-600').addClass(activeCls);
        uiService.updateInspectionProgress();
    });

    $('#app-view').on('click', '.audit-room-card', function () {
        const room = $(this).data('room') || '';
        const current = $('#auditGapRoomFilter').val() || '';
        $('#auditGapRoomFilter').val(current === room ? '' : room);
        uiService.updateInspectionProgress();
    });

    $('#app-view').on('click', '#auditClearRoomFilterBtn', function () {
        $('#auditGapRoomFilter').val('');
        uiService.updateInspectionProgress();
    });

    $('#app-view').on('input change', '#auditGapSearchInput, #auditGapRoomFilter', function () {
        uiService.updateInspectionProgress();
    });

    $('#app-view').on('click', '.audit-quick-inspect-btn', function () {
        const code = String($(this).data('code') || '').trim();
        if (!code) return;
        $('#inspectionAssetCode').val(code);
        uiService.fetchAndDisplayAssetDetails(code);
        const formEl = document.getElementById('inspectionForm');
        if (formEl) formEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => $('#inspectionStatus').focus(), 350);
    });

    // ตรวจสอบและแจ้งเตือนเมื่อสัญญาณเน็ตกลับมา
    window.addEventListener('online', () => {
        offlineQueueService.updateBanner();
        const queue = offlineQueueService.getQueue();
        if (queue.length > 0) {
            Swal.fire({
                title: 'สัญญาณอินเทอร์เน็ตกลับมาแล้ว!',
                text: `ตรวจพบข้อมูลผลตรวจที่บันทึกไว้ในโหมดออฟไลน์ ${queue.length} รายการ ต้องการซิงค์ขึ้น Google Sheets เลยหรือไม่?`,
                icon: 'question',
                showCancelButton: true,
                confirmButtonText: 'ซิงค์ข้อมูลเดี๋ยวนี้',
                cancelButtonText: 'ไว้ทีหลัง'
            }).then((res) => {
                if (res.isConfirmed) {
                    offlineQueueService.syncQueue();
                }
            });
        }
    });

    window.addEventListener('offline', () => {
        offlineQueueService.updateBanner();
    });
});