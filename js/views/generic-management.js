// ==========================================================================
// js/views/generic-management.js - คอนโทรลเลอร์หน้าจัดการข้อมูลทั่วไป (Generic Entity Management)
// ใช้สำหรับ: ประเภทครุภัณฑ์, สถานที่ตั้ง, แจ้งซ่อม, กำหนดช่วงเวลา, จัดการผู้ใช้
// ==========================================================================

Object.assign(uiService, {
    prepareGenericView: function (entity) {
        const entityConfig = config.entities[entity];
        $('#generic-view-icon').attr('data-lucide', entityConfig.icon);
        $('#generic-view-title').text(`จัดการ${entityConfig.namePlural}`);
        $('#generic-view-breadcrumb').text(entityConfig.namePlural || entityConfig.name);
        $('#generic-view-desc').text(`จัดการ เพิ่ม ค้นหา และปรับปรุงข้อมูล${entityConfig.namePlural || entityConfig.name}ในระบบ`);
        $('#generic-add-new-btn-text').text(`เพิ่ม${entityConfig.name}ใหม่`);
        $('#generic-add-new-btn').data('entity', entity);
        $('#genericSearchInput').val('');
        $('#genericCountBadge').text(`ทั้งหมด ${(appData[entity] || []).length} รายการ`);
        $('#generic-table-head').html(`<tr>${entityConfig.tableHeaders.map(h => `<th class="p-3 text-left text-xs font-semibold text-slate-500 uppercase">${h}</th>`).join('')}</tr>`);
        this.renderGenericTable(entity);
    },

    renderGenericTable: function (entity, searchQuery = '') {
        const entityConfig = config.entities[entity];
        const data = appData[entity] || [];
        const $body = $('#generic-table-body');
        $body.empty();

        const q = (searchQuery || $('#genericSearchInput').val() || '').toLowerCase().trim();
        const filteredRows = data
            .map((item, originalIndex) => ({ item, originalIndex }))
            .filter(({ item }) => {
                if (!q) return true;
                return Object.values(item).some(val => String(val || '').toLowerCase().includes(q));
            });

        if (filteredRows.length === 0) {
            $body.append(`<tr><td colspan="${entityConfig.tableHeaders.length}" class="text-center p-6 text-slate-400 text-sm">ไม่พบข้อมูล</td></tr>`);
        } else {
            filteredRows.forEach(({ item, originalIndex }) => $body.append(entityConfig.renderRow(item, originalIndex)));
        }
        lucide.createIcons();
    },

    viewRepairRequestDetails: function (index) {
        const item = appData.repairRequests[index];
        if (!item) return;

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

        const assetBadge = isNoCode
            ? `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                 <i data-lucide="help-circle" class="w-3.5 h-3.5"></i> ไม่มีเลขครุภัณฑ์ / ป้ายหลุดหาย
               </span>`
            : `<span class="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">${item.assetId}</span>`;

        const renderImages = (imageUrls) => {
            const valid = sanitizeImageUrls(imageUrls);
            if (valid && valid.length > 0) {
                return `<div class="flex flex-wrap gap-2.5 mt-2">${valid.map(url => `<a href="${url}" target="_blank" title="คลิกเพื่อดูภาพขนาดเต็ม"><img src="${url}" class="w-24 h-24 object-cover rounded-xl border border-slate-200 p-1 cursor-pointer hover:shadow-md transition-shadow"></a>`).join('')}</div>`;
            }
            return `<p class="text-xs text-slate-400 italic bg-slate-50 p-2.5 rounded-lg border border-slate-100">- ไม่มีรูปภาพประกอบ -</p>`;
        };

        const detailHtml = `
            <div class="text-left text-slate-700 space-y-4">
                <div class="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2">
                    <div class="flex items-center justify-between">
                        <span class="text-xs font-semibold text-slate-500">รหัสครุภัณฑ์:</span>
                        <div>${assetBadge}</div>
                    </div>
                    <div class="flex items-center justify-between text-sm">
                        <span class="text-xs font-semibold text-slate-500">ชื่อรายการ / ครุภัณฑ์:</span>
                        <span class="font-bold text-slate-800">${assetName}</span>
                    </div>
                    <div class="flex items-center justify-between text-sm">
                        <span class="text-xs font-semibold text-slate-500">สถานที่ตั้ง:</span>
                        <span class="text-slate-700">${assetLocation}</span>
                    </div>
                    <div class="flex items-center justify-between text-sm">
                        <span class="text-xs font-semibold text-slate-500">ผู้แจ้งซ่อม:</span>
                        <span class="text-slate-700 font-medium">${item.reporter || '-'}</span>
                    </div>
                    <div class="flex items-center justify-between text-sm">
                        <span class="text-xs font-semibold text-slate-500">วันที่แจ้ง:</span>
                        <span class="text-slate-700">${formatToThaiDate(item.dateReported)}</span>
                    </div>
                    <div class="flex items-center justify-between text-sm pt-1.5 border-t border-slate-200/70">
                        <span class="text-xs font-semibold text-slate-500">สถานะ:</span>
                        <div>${renderStatusBadge(item.status, 'repair')}</div>
                    </div>
                </div>

                <div>
                    <h4 class="font-bold text-xs uppercase tracking-wider text-slate-500 mb-1.5">รายละเอียดอาการชำรุด</h4>
                    <div class="p-3 bg-white rounded-xl border border-slate-200 text-sm text-slate-700 whitespace-pre-wrap">${cleanDescription}</div>
                </div>

                <div>
                    <h4 class="font-bold text-xs uppercase tracking-wider text-slate-500 mb-1.5">รูปภาพประกอบการแจ้งซ่อม</h4>
                    ${renderImages(item.images)}
                </div>

                <div class="pt-2 border-t border-slate-100">
                    <button type="button" class="print-work-order-from-modal-btn w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-semibold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-2 shadow-sm transition-all hover:scale-[1.01]" data-index="${index}">
                        <i data-lucide="printer" class="w-4 h-4"></i>
                        พิมพ์ใบแจ้งซ่อม / ใบส่งมอบงานซ่อม (Work Order Print)
                    </button>
                </div>
            </div>`;

        Swal.fire({
            title: 'รายละเอียดการแจ้งซ่อม',
            html: detailHtml,
            width: '520px',
            showCloseButton: true,
            confirmButtonText: 'ปิด',
            customClass: {
                popup: 'rounded-2xl shadow-xl'
            },
            didOpen: () => lucide.createIcons()
        });
    },

    viewInspectionPeriodDetails: function (index) {
        const period = appData.inspectionPeriods[index];
        if (!period) return;

        const allAssets = appData.items;
        const periodInspections = (appData.inspections || []).filter(ins => String(ins.periodId) === String(period.id));

        let tableHtml = `<p class="text-center text-gray-500">ไม่มีข้อมูลครุภัณฑ์ในระบบ</p>`;
        const exportRows = [];

        if (allAssets.length > 0) {
            const headers = [
                'ประเภทครุภัณฑ์', 'รายการครุภัณฑ์', 'รหัสครุภัณฑ์', 'แบบ/รุ่น/ยี่ห้อ',
                'ผลการตรวจรอบนี้', 'ผู้ตรวจ / วันที่ตรวจ', 'วัน/เดือน/ปีที่ได้มา', 'ราคาตามทะเบียน', 'ผู้รับผิดชอบ', 'หมายเหตุ'
            ];

            tableHtml = `
                <div class="overflow-y-auto max-h-[70vh] border rounded-lg">
                    <table class="min-w-full divide-y divide-gray-200">
                        <thead class="bg-gray-50 sticky top-0">
                            <tr>${headers.map(h => `<th class="p-2 text-left text-xs font-medium text-gray-500 uppercase">${h}</th>`).join('')}</tr>
                        </thead>
                        <tbody class="bg-white divide-y divide-gray-200">`;

            allAssets.forEach(asset => {
                const matchingInspections = periodInspections.filter(ins => ins.assetCode === asset.assetCode);
                const latestInspection = matchingInspections.length > 0 ? matchingInspections[matchingInspections.length - 1] : null;

                const inspectionStatus = latestInspection ? latestInspection.status : 'ยังไม่ได้ตรวจสอบ';
                const inspectorInfo = latestInspection ? `${latestInspection.inspector || '-'} (${formatToThaiDate(latestInspection.date)})` : '-';
                const remarks = latestInspection
                    ? [latestInspection.damageDescription, latestInspection.notes].filter(Boolean).join(' | ') || '-'
                    : '-';

                const price = asset.assetPrice ? parseFloat(asset.assetPrice).toLocaleString('th-TH', { minimumFractionDigits: 2 }) : '-';
                const acqDate = asset.assetAcquisitionDate ? formatToThaiDate(asset.assetAcquisitionDate) : '-';

                exportRows.push({
                    assetType: asset.assetType || '',
                    assetName: asset.assetName || '',
                    assetCode: asset.assetCode || '',
                    modelBrand: asset.modelBrand || '',
                    inspectionStatus: inspectionStatus,
                    inspectorInfo: inspectorInfo,
                    acquisitionDate: acqDate,
                    assetPrice: asset.assetPrice || 0,
                    assetCustodian: asset.assetCustodian || '',
                    remarks: remarks
                });

                tableHtml += `
                    <tr>
                        <td class="p-2 text-sm text-gray-500">${asset.assetType || '-'}</td>
                        <td class="p-2 text-sm text-gray-500">${asset.assetName || '-'}</td>
                        <td class="p-2 text-sm font-medium text-gray-900">${asset.assetCode || '-'}</td>
                        <td class="p-2 text-sm text-gray-500">${asset.modelBrand || '-'}</td>
                        <td class="p-2 text-sm">${renderStatusBadge(inspectionStatus)}</td>
                        <td class="p-2 text-sm text-gray-500">${inspectorInfo}</td>
                        <td class="p-2 text-sm text-gray-500">${acqDate}</td>
                        <td class="p-2 text-sm text-right text-gray-500">${price}</td>
                        <td class="p-2 text-sm text-gray-500">${asset.assetCustodian || '-'}</td>
                        <td class="p-2 text-sm text-gray-500">${remarks}</td>
                    </tr>`;
            });

            tableHtml += `</tbody></table></div>`;
        }

        Swal.fire({
            title: `รายการตรวจสอบครุภัณฑ์ประจำปี ${parseInt(period.year)}`,
            html: `<div class="text-left">${tableHtml}</div>`,
            width: '92vw',
            showCloseButton: true,
            confirmButtonText: 'ปิด',
            showDenyButton: allAssets.length > 0,
            denyButtonText: '<i data-lucide="download" class="inline-block w-4 h-4 mr-1"></i> ดาวน์โหลด CSV',
            denyButtonColor: '#10B981',
            didOpen: () => {
                lucide.createIcons();
            }
        }).then((result) => {
            if (result.isDenied) {
                uiService.handleInspectionListCsvExport(exportRows, period);
            }
        });
    }
});

// Event Listeners ประจำหน้าจัดการข้อมูลทั่วไป
$(document).ready(function () {
    $('#app-view').on('click', '#generic-add-new-btn', function (e) {
        const entity = $(e.currentTarget).data('entity');
        uiService.openModal({ entity });
    });

    $('#app-view').on('input', '#genericSearchInput', function () {
        const entity = $('#generic-add-new-btn').data('entity');
        if (entity) {
            uiService.renderGenericTable(entity, $(this).val());
        }
    });
});
