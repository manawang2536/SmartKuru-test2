// ==========================================================================
// js/views/asset-management.js - คอนโทรลเลอร์หน้าทะเบียนครุภัณฑ์ (Asset Management)
// ==========================================================================

let currentAssetTab = 'normal'; // 'normal' | 'trash'

Object.assign(uiService, {
    renderAssetManagementView: function () {
        this.updateAssetTableHeader();
        populateSelect('#filterAssetType', appData.assetTypes.map(t => t.name), 'ทุกประเภท');
        populateSelect('#filterAssetStatus', ['ใช้งานปกติ', 'ชำรุด', 'อยู่ระหว่างซ่อม', 'สูญหาย', 'จำหน่ายแล้ว', 'พักการใช้งาน'], 'ทุกสถานะ');
        populateSelect('#filterAssetLocation', [...new Set(appData.items.map(i => i.assetLocation).filter(Boolean))], 'ทุกสถานที่');
        this.filterAndRenderAssets();
    },

    updateAssetTableHeader: function () {
        if (currentAssetTab === 'trash') {
            const trashHeaders = ['ครุภัณฑ์ที่ลบ', 'ประเภท', 'สถานที่เดิม', 'วันเวลาที่ลบ / โดย', 'ราคา', 'กู้คืน / ลบถาวร'];
            $('#asset-management-view thead').html(`<tr>${trashHeaders.map(h => `<th class="p-3 text-left text-xs font-semibold text-rose-700 bg-rose-50/80 uppercase">${h}</th>`).join('')}</tr>`);
            $('#tabAssetsNormal').removeClass('active text-blue-600 border-blue-600').addClass('text-slate-500 border-transparent');
            $('#tabAssetsTrash').addClass('active text-rose-600 border-rose-600').removeClass('text-slate-500 border-transparent');
        } else {
            const headers = config.entities.items.tableHeaders;
            $('#asset-management-view thead').html(`<tr>${headers.map(h => `<th class="p-3 text-left text-xs font-semibold text-slate-500 uppercase">${h}</th>`).join('')}</tr>`);
            $('#tabAssetsTrash').removeClass('active text-rose-600 border-rose-600').addClass('text-slate-500 border-transparent');
            $('#tabAssetsNormal').addClass('active text-blue-600 border-blue-600').removeClass('text-slate-500 border-transparent');
        }
    },

    getFilteredAssets: function () {
        const searchQuery = ($('#assetSearch').val() || '').toLowerCase();
        const filters = {
            assetType: $('#filterAssetType').val(),
            assetStatus: $('#filterAssetStatus').val(),
            assetLocation: $('#filterAssetLocation').val(),
        };
        return appData.items.filter(item => {
            const isItemDeleted = String(item.isDeleted) === 'true';
            if (currentAssetTab === 'trash') {
                if (!isItemDeleted) return false;
            } else {
                if (isItemDeleted) return false;
            }

            const searchableValues = [
                item.assetCode,
                item.assetName,
                item.modelBrand,
                item.assetType,
                item.assetLocation,
                item.assetCustodian
            ].map(val => String(val || '').toLowerCase());

            const matchesSearch = !searchQuery || searchableValues.some(val => val.includes(searchQuery));
            const matchesFilters = Object.keys(filters).every(key => !filters[key] || item[key] === filters[key]);

            return matchesSearch && matchesFilters;
        });
    },

    updatePaginationControls: function (totalItems) {
        const totalPages = Math.ceil(totalItems / itemsPerPage);
        $('#pageInfo').text(`หน้า ${currentPage} จาก ${totalPages > 0 ? totalPages : 1}`);
        $('#prevPageBtn').prop('disabled', currentPage === 1);
        $('#nextPageBtn').prop('disabled', currentPage === totalPages || totalPages === 0);
        $('#filteredCountBadge').text(`พบทั้งหมด ${totalItems.toLocaleString('th-TH')} รายการ`);
        if (totalItems > 0) {
            $('#pagination-controls').show();
        } else {
            $('#pagination-controls').hide();
        }

        // อัปเดตตัวเลข Badge บนแท็บ
        const normalCount = appData.items.filter(i => String(i.isDeleted) !== 'true').length;
        const trashCount = appData.items.filter(i => String(i.isDeleted) === 'true').length;
        $('#tabNormalCount').text(normalCount.toLocaleString('th-TH'));
        $('#tabTrashCount').text(trashCount.toLocaleString('th-TH'));

        lucide.createIcons();
    },

    renderTrashRow: function (item, originalIndex) {
        const thumbUrl = getAssetThumbnailUrl(item);
        const thumbHtml = thumbUrl
            ? `<img src="${thumbUrl}" alt="${item.assetName || ''}" class="w-10 h-10 rounded-lg object-cover border border-rose-200 flex-shrink-0 opacity-60" onerror="this.onerror=null;this.parentElement.innerHTML='<div class=\\'w-10 h-10 rounded-lg bg-rose-50 border border-rose-200 text-rose-400 flex items-center justify-center flex-shrink-0\\'><i data-lucide=\\'trash-2\\' class=\\'w-5 h-5\\'></i></div>';if(typeof lucide!=='undefined'&&lucide.createIcons)lucide.createIcons();">`
            : `<div class="w-10 h-10 rounded-lg bg-rose-50 border border-rose-200 text-rose-400 flex items-center justify-center flex-shrink-0"><i data-lucide="trash-2" class="w-5 h-5"></i></div>`;
        const deletedTimeStr = item.deletedAt ? formatToThaiDate(item.deletedAt) : '-';
        const deletedByStr = item.deletedBy || 'System';

        return `
            <tr data-id="${item.id}" data-index="${originalIndex}" class="bg-rose-50/20 hover:bg-rose-50/50 transition-colors">
                <td class="p-3 text-sm">
                    <div class="flex items-center gap-3">
                        ${thumbHtml}
                        <div class="min-w-0">
                            <div class="font-semibold text-slate-700 truncate line-through decoration-rose-400">${item.assetName || '-'}</div>
                            <div class="text-xs font-mono text-slate-400">${item.assetCode || '-'}</div>
                        </div>
                    </div>
                </td>
                <td class="p-3 text-xs text-slate-500">${item.assetType || '-'}</td>
                <td class="p-3 text-xs text-slate-500">${item.assetLocation || '-'}</td>
                <td class="p-3 text-xs text-rose-600 font-medium">
                    <div>${deletedTimeStr}</div>
                    <div class="text-[11px] text-slate-400 font-normal">โดย: ${deletedByStr}</div>
                </td>
                <td class="p-3 text-xs text-slate-500">${item.assetPrice ? parseFloat(item.assetPrice).toLocaleString('th-TH') + ' ฿' : '-'}</td>
                <td class="p-3 text-center text-sm">${renderActionButtons(originalIndex, ['restore', 'permDelete'])}</td>
            </tr>
        `;
    },

    filterAndRenderAssets: function () {
        this.updateAssetTableHeader();
        const entityConfig = config.entities['items'];
        const filteredItems = this.getFilteredAssets();

        const startIndex = (currentPage - 1) * itemsPerPage;
        const endIndex = startIndex + itemsPerPage;
        const paginatedItems = filteredItems.slice(startIndex, endIndex);

        const $body = $('#assetsTableBody');
        $body.empty();
        if (paginatedItems.length === 0) {
            const emptyText = currentAssetTab === 'trash' ? 'ไม่มีรายการในถังขยะ' : 'ไม่พบข้อมูลครุภัณฑ์ที่ตรงกับเงื่อนไข';
            $body.append(`<tr><td colspan="8" class="text-center p-8 text-slate-400 text-sm">${emptyText}</td></tr>`);
        } else {
            paginatedItems.forEach(item => {
                const originalIndex = appData.items.findIndex(i => i.id === item.id);
                if (currentAssetTab === 'trash') {
                    $body.append(this.renderTrashRow(item, originalIndex));
                } else {
                    $body.append(entityConfig.renderRow(item, originalIndex));
                }
            });
        }

        this.updatePaginationControls(filteredItems.length);
        lucide.createIcons();
    },

    viewAssetDetails: function (index) {
        const item = appData.items[index];
        if (!item) return;
        const repairHistory = appData.repairRequests.filter(req => req.assetId === item.assetCode).map(req => {
            const formattedDate = formatToThaiDate(req.dateReported);
            return `${formattedDate}: ${req.description} (สถานะ: ${req.status}) โดย ${req.reporter}`;
        });
        const renderLogs = (logs) => logs && Array.isArray(logs) && logs.length > 0 ?
            `<ul class="list-disc list-inside space-y-1 text-sm">${logs.map(log => `<li>${log}</li>`).join('')}</ul>` : `<p class="text-sm text-gray-500">- ไม่มีประวัติ -</p>`;
        const renderImages = (imageUrls) => {
            const validImages = sanitizeImageUrls(imageUrls);
            if (validImages.length > 0) {
                return `<div class="flex flex-wrap gap-2">${validImages.map(url => `<a href="${url}" target="_blank" title="คลิกเพื่อดูภาพขนาดเต็ม"><img src="${url}" class="w-24 h-24 object-cover rounded-md border p-1 cursor-pointer hover:shadow-lg transition-shadow"></a>`).join('')}</div>`;
            }
            return `<p class="text-sm text-gray-500">- ไม่มีรูปภาพ -</p>`;
        };
        const detailHtml = `
            <div class="text-left text-gray-700 space-y-4">
                <div>
                    <p><strong>รหัส:</strong> ${item.assetCode}</p>
                    <p><strong>ชื่อ:</strong> ${item.assetName}</p>
                    <p><strong>แบบ/รุ่น/ยี่ห้อ:</strong> ${item.modelBrand || '-'}</p>
                    <p><strong>ประเภท:</strong> ${item.assetType || '-'}</p>
                    <p><strong>ประเภทเงินจัดซื้อ:</strong> ${item.purchaseFundType || '-'}</p>
                    <p><strong>คุณสมบัติ:</strong> ${item.specifications || '-'}</p>
                    <p><strong>อายุการใช้งาน:</strong> ${item.usefulLife ? item.usefulLife + ' ปี' : '-'}</p>
                    <p><strong>สถานะ:</strong> ${renderStatusBadge(item.assetStatus)}</p>
                    <p><strong>วันที่ได้มา:</strong> ${formatToThaiDate(item.assetAcquisitionDate)}</p>
                    <p><strong>ราคา:</strong> ${item.assetPrice ? parseFloat(item.assetPrice).toLocaleString('th-TH', { style: 'currency', currency: 'THB' }) : '-'}</p>
                    <p><strong>สถานที่ตั้ง:</strong> ${item.assetLocation || '-'}</p>
                    <p><strong>ผู้รับผิดชอบ:</strong> ${item.assetCustodian || '-'}</p>
                </div>
                <div class="border-t pt-3"><h4 class="font-semibold text-gray-800 mb-2">รูปภาพ</h4>${renderImages(item.images)}</div>
                <div class="border-t pt-3">
                    <div class="flex justify-between items-center mb-1">
                        <h4 class="font-semibold text-gray-800">ประวัติการโอนย้าย</h4>
                        <button type="button" class="add-log-btn text-blue-600 hover:text-blue-800 text-sm" data-asset-index="${index}" data-log-type="transfer">+ เพิ่มบันทึก</button>
                    </div>
                    ${renderLogs(item.transferLogs ? item.transferLogs.map(log => formatLogDate(log)) : [])}
                </div>
                <div class="border-t pt-3">
                    <div class="flex justify-between items-center mb-1">
                        <h4 class="font-semibold text-gray-800">ประวัติการซ่อมบำรุง</h4>
                    </div>
                    ${renderLogs(repairHistory)}
                </div>
            </div>`;
        Swal.fire({
            title: 'รายละเอียดครุภัณฑ์',
            html: detailHtml,
            width: '600px',
            showCloseButton: true,
            confirmButtonText: 'ปิด',
            didOpen: () => {
                lucide.createIcons();
            }
        });
    },

    _initiateCsvDownload: function (itemsToExport, filename) {
        if (itemsToExport.length === 0) {
            Swal.fire('ไม่มีข้อมูล', 'ไม่พบข้อมูลครุภัณฑ์เพื่อส่งออก', 'info');
            return;
        }

        const headers = ["รหัสครุภัณฑ์", "ชื่อครุภัณฑ์", "คุณสมบัติ", "อายุการใช้งาน (ปี)", "ประเภท", "วันที่ได้มา", "อายุครุภัณฑ์", "ราคา", "ประเภทเงินจัดซื้อ", "สถานที่ตั้ง", "ผู้รับผิดชอบ", "สถานะ", "ประวัติการโอนย้าย"];
        const data = itemsToExport.map(item => [
            item.assetCode,
            item.assetName,
            item.specifications,
            item.usefulLife,
            item.assetType,
            item.assetAcquisitionDate,
            calculateAssetAge(item.assetAcquisitionDate),
            item.assetPrice,
            item.purchaseFundType,
            item.assetLocation,
            item.assetCustodian,
            item.assetStatus,
            (Array.isArray(item.transferLogs) ? item.transferLogs.join('; ') : '')
        ]);

        this.downloadCsv(filename, headers, data);
        Swal.fire({
            title: 'กำลังดาวน์โหลด',
            text: `กำลังเตรียมไฟล์ ${filename}`,
            icon: 'success',
            timer: 1500,
            showConfirmButton: false
        });
    },

    handleCsvExport: function () {
        Swal.fire({
            title: 'เลือกรูปแบบการส่งออก',
            text: 'คุณต้องการส่งออกข้อมูลทั้งหมด หรือเฉพาะข้อมูลที่กรองไว้?',
            icon: 'question',
            showCancelButton: true,
            showDenyButton: true,
            confirmButtonColor: '#3085d6',
            denyButtonColor: '#10B981',
            confirmButtonText: '<i data-lucide="filter" class="inline-block w-4 h-4 mr-1"></i> เฉพาะที่กรอง',
            denyButtonText: '<i data-lucide="archive" class="inline-block w-4 h-4 mr-1"></i> ส่งออกทั้งหมด',
            cancelButtonText: 'ยกเลิก',
            didOpen: () => {
                lucide.createIcons();
            }
        }).then((result) => {
            const timestamp = new Date().toISOString().slice(0, 10);
            if (result.isConfirmed) {
                const filteredItems = this.getFilteredAssets();
                this._initiateCsvDownload(filteredItems, `export_filtered_assets_${timestamp}.csv`);
            } else if (result.isDenied) {
                this._initiateCsvDownload(appData.items, `export_all_assets_${timestamp}.csv`);
            }
        });
    },

    /**
     * ตัวช่วยแยกบรรทัด CSV ที่รองรับเครื่องหมายคำพูดและเครื่องหมายจุลภาคภายในคอลัมน์
     */
    _parseCsvText: function (csvText) {
        const rows = [];
        let currentRow = [];
        let currentVal = '';
        let inQuotes = false;
        const text = String(csvText || '').replace(/^\uFEFF/, '');

        for (let i = 0; i < text.length; i++) {
            const ch = text[i];
            const next = text[i + 1];
            if (inQuotes) {
                if (ch === '"' && next === '"') {
                    currentVal += '"';
                    i++;
                } else if (ch === '"') {
                    inQuotes = false;
                } else {
                    currentVal += ch;
                }
            } else {
                if (ch === '"') {
                    inQuotes = true;
                } else if (ch === ',') {
                    currentRow.push(currentVal.trim());
                    currentVal = '';
                } else if (ch === '\r' && next === '\n') {
                    currentRow.push(currentVal.trim());
                    rows.push(currentRow);
                    currentRow = [];
                    currentVal = '';
                    i++;
                } else if (ch === '\n' || ch === '\r') {
                    currentRow.push(currentVal.trim());
                    rows.push(currentRow);
                    currentRow = [];
                    currentVal = '';
                } else {
                    currentVal += ch;
                }
            }
        }
        if (currentVal.length > 0 || currentRow.length > 0) {
            currentRow.push(currentVal.trim());
            rows.push(currentRow);
        }
        return rows.filter(r => r.some(cell => cell !== ''));
    },

    /**
     * นำเข้าครุภัณฑ์แบบกลุ่มจากไฟล์ CSV / Excel (Bulk Import)
     */
    openCsvImportModal: function () {
        if (!currentUser || !['admin', 'staff'].includes(currentUser.role)) {
            Swal.fire('ไม่ได้รับอนุญาต', 'เฉพาะผู้ดูแลระบบหรือเจ้าหน้าที่พัสดุเท่านั้นที่นำเข้าข้อมูลได้', 'error');
            return;
        }

        let parsedValidItems = [];
        let duplicateCount = 0;

        Swal.fire({
            title: 'นำเข้าครุภัณฑ์จากไฟล์ CSV / Excel',
            html: `
                <div class="text-left space-y-4 text-xs">
                    <p class="text-slate-500 -mt-2">อัปโหลดไฟล์ CSV (UTF-8) เพื่อเพิ่มครุภัณฑ์เข้าทะเบียนทีละหลายรายการ ระบบจะตรวจสอบรหัสซ้ำให้อัตโนมัติ</p>

                    <div class="flex flex-wrap items-center justify-between gap-2 p-3 bg-blue-50/70 border border-blue-200 rounded-xl">
                        <span class="text-blue-900 font-semibold">ยังไม่มีไฟล์ต้นแบบ? ดาวน์โหลดเทมเพลตตัวอย่าง</span>
                        <button type="button" id="downloadCsvTemplateBtn" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold transition-colors">
                            <i data-lucide="file-down" class="w-3.5 h-3.5"></i> ดาวน์โหลดเทมเพลต CSV
                        </button>
                    </div>

                    <div>
                        <label class="block font-semibold text-slate-700 mb-1.5">เลือกไฟล์ CSV จากเครื่อง (.csv)</label>
                        <input type="file" id="csvImportFileInput" accept=".csv,text/csv" class="form-input text-xs">
                    </div>

                    <div id="csvImportPreviewBox" class="hidden space-y-2">
                        <div id="csvImportSummaryBadge" class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold"></div>
                        <div class="max-h-48 overflow-y-auto border border-slate-200 rounded-xl">
                            <table class="min-w-full divide-y divide-slate-200 text-[11px]">
                                <thead class="bg-slate-50 sticky top-0">
                                    <tr>
                                        <th class="p-2 text-left">รหัสครุภัณฑ์</th>
                                        <th class="p-2 text-left">ชื่อครุภัณฑ์</th>
                                        <th class="p-2 text-left">สถานที่</th>
                                        <th class="p-2 text-right">ราคา</th>
                                        <th class="p-2 text-center">ผลตรวจ</th>
                                    </tr>
                                </thead>
                                <tbody id="csvImportPreviewBody" class="divide-y divide-slate-100 bg-white"></tbody>
                            </table>
                        </div>
                    </div>
                </div>
            `,
            width: '640px',
            showCancelButton: true,
            confirmButtonText: 'ยืนยันนำเข้าข้อมูล',
            cancelButtonText: 'ยกเลิก',
            confirmButtonColor: '#2563eb',
            didOpen: () => {
                lucide.createIcons();

                $('#downloadCsvTemplateBtn').on('click', () => {
                    const headers = ['รหัสครุภัณฑ์', 'ชื่อครุภัณฑ์', 'รุ่น/ยี่ห้อ', 'ประเภท', 'วันที่ได้มา', 'ราคา', 'จำนวน', 'อายุใช้งาน', 'ประเภทเงิน', 'สถานที่ตั้ง', 'ผู้รับผิดชอบ', 'สถานะ', 'คุณสมบัติ', 'วิธีการได้มา'];
                    const sample = [
                        ['ASSET-901', 'เครื่องคอมพิวเตอร์ตั้งโต๊ะ', 'Dell OptiPlex', 'ครุภัณฑ์คอมพิวเตอร์', '2025-05-15', '22000', '1', '5', 'เงินงบประมาณ', 'ห้องคอมพิวเตอร์ 1', 'ครูสมชาย ใจดี', 'ใช้งานปกติ', 'Core i5 RAM 16GB SSD 512GB', 'เฉพาะเจาะจง'],
                        ['ASSET-902', 'โต๊ะทำงานครู', 'ModernForm', 'ครุภัณฑ์สำนักงาน', '2025-05-20', '4500', '1', '10', 'เงินอุดหนุน', 'ห้องพักครู', 'ครูสมหญิง รักงาน', 'ใช้งานปกติ', 'ไม้ปาร์ติเกิล ขนาด 120 ซม.', 'เฉพาะเจาะจง']
                    ];
                    uiService.downloadCsv('smartkuru_import_template.csv', headers, sample);
                });

                $('#csvImportFileInput').on('change', function (e) {
                    const file = e.target.files && e.target.files[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = (ev) => {
                        const rows = uiService._parseCsvText(ev.target.result);
                        if (rows.length < 2) {
                            Swal.showValidationMessage('ไม่พบข้อมูลในไฟล์ CSV (ต้องมีแถวหัวตารางและข้อมูลอย่างน้อย 1 แถว)');
                            return;
                        }
                        Swal.resetValidationMessage();

                        const existingCodes = new Set((appData.items || []).map(i => String(i.assetCode || '').trim().toLowerCase()));
                        const seenInFile = new Set();
                        parsedValidItems = [];
                        duplicateCount = 0;

                        const previewRowsHtml = [];
                        rows.slice(1).forEach((cols) => {
                            const assetCode = (cols[0] || '').trim();
                            const assetName = (cols[1] || '').trim();
                            if (!assetCode || !assetName) return;

                            const codeKey = assetCode.toLowerCase();
                            const isDup = existingCodes.has(codeKey) || seenInFile.has(codeKey);
                            if (isDup) {
                                duplicateCount++;
                                previewRowsHtml.push(`
                                    <tr class="bg-rose-50/40 text-slate-400">
                                        <td class="p-2 font-mono">${assetCode}</td>
                                        <td class="p-2">${assetName}</td>
                                        <td class="p-2">${cols[9] || '-'}</td>
                                        <td class="p-2 text-right">${cols[5] || '0'}</td>
                                        <td class="p-2 text-center"><span class="px-2 py-0.5 rounded bg-rose-100 text-rose-700 font-semibold">รหัสซ้ำ (ข้าม)</span></td>
                                    </tr>
                                `);
                            } else {
                                seenInFile.add(codeKey);
                                const itemObj = {
                                    assetCode,
                                    assetName,
                                    modelBrand: cols[2] || '',
                                    assetType: cols[3] || 'ครุภัณฑ์ทั่วไป',
                                    assetAcquisitionDate: cols[4] || new Date().toISOString().slice(0, 10),
                                    assetPrice: parseFloat(String(cols[5] || '0').replace(/,/g, '')) || 0,
                                    amount: parseInt(cols[6], 10) || 1,
                                    usefulLife: parseInt(cols[7], 10) || 5,
                                    purchaseFundType: cols[8] || 'เงินงบประมาณ',
                                    assetLocation: cols[9] || '',
                                    assetCustodian: cols[10] || '',
                                    assetStatus: cols[11] || 'ใช้งานปกติ',
                                    specifications: cols[12] || '',
                                    acquisitionMethod: cols[13] || 'เฉพาะเจาะจง'
                                };
                                parsedValidItems.push(itemObj);
                                previewRowsHtml.push(`
                                    <tr>
                                        <td class="p-2 font-mono font-semibold text-blue-700">${assetCode}</td>
                                        <td class="p-2 font-medium text-slate-800">${assetName}</td>
                                        <td class="p-2">${itemObj.assetLocation || '-'}</td>
                                        <td class="p-2 text-right font-mono">${itemObj.assetPrice.toLocaleString('th-TH')}</td>
                                        <td class="p-2 text-center"><span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 font-semibold">พร้อมนำเข้า</span></td>
                                    </tr>
                                `);
                            }
                        });

                        $('#csvImportSummaryBadge').html(
                            `พร้อมนำเข้า <span class="text-emerald-700">${parsedValidItems.length} รายการ</span>` +
                            (duplicateCount > 0 ? ` &bull; ข้ามรหัสซ้ำ <span class="text-rose-600">${duplicateCount} รายการ</span>` : '')
                        );
                        $('#csvImportPreviewBody').html(previewRowsHtml.slice(0, 100).join(''));
                        $('#csvImportPreviewBox').removeClass('hidden');
                    };
                    reader.readAsText(file, 'UTF-8');
                });
            },
            preConfirm: () => {
                if (parsedValidItems.length === 0) {
                    Swal.showValidationMessage('กรุณาเลือกไฟล์ CSV ที่มีรายการพร้อมนำเข้าอย่างน้อย 1 รายการ');
                    return false;
                }
                return parsedValidItems;
            }
        }).then(async (res) => {
            if (res.isConfirmed && Array.isArray(res.value) && res.value.length > 0) {
                $.LoadingOverlay("show", { text: `กำลังนำเข้าครุภัณฑ์ ${res.value.length} รายการ...` });
                try {
                    const result = await callGasApi('bulkCreateRecords', { entity: 'items', items: res.value });
                    if (result && Array.isArray(result.items)) {
                        appData.items.push(...result.items);
                        uiService.renderAssetManagementView();
                        if ($('#dashboard-view').hasClass('active')) uiService.renderDashboard();
                    }
                    Swal.fire('นำเข้าสำเร็จ!', `เพิ่มครุภัณฑ์ใหม่ ${result.insertedCount || res.value.length} รายการเรียบร้อยแล้ว` + (result.skippedCount ? ` (ข้าม ${result.skippedCount} รายการ)` : ''), 'success');
                } catch (err) {
                    dataService.handleError(err);
                } finally {
                    $.LoadingOverlay("hide");
                }
            }
        });
    },

    /**
     * พิมพ์บัญชีครุภัณฑ์ประจำห้อง / ป้ายติดหน้าห้องเรียน (Room Inventory Sheet)
     */
    openRoomInventoryModal: function (preselectedLocation = '') {
        const activeItems = (appData.items || []).filter(i => String(i.isDeleted).toLowerCase() !== 'true');
        const locations = [...new Set(activeItems.map(i => i.assetLocation).filter(Boolean))].sort();
        if (locations.length === 0) {
            Swal.fire('ไม่พบข้อมูลสถานที่ตั้ง', 'ยังไม่มีครุภัณฑ์ที่ระบุสถานที่ตั้ง/ห้องในระบบ', 'info');
            return;
        }

        const optionsHtml = locations.map(loc => {
            const count = activeItems.filter(i => i.assetLocation === loc).length;
            const selected = loc === preselectedLocation ? 'selected' : '';
            return `<option value="${loc}" ${selected}>${loc} (${count} รายการ)</option>`;
        }).join('');

        const s = appData.settings || {};

        Swal.fire({
            title: 'พิมพ์บัญชีครุภัณฑ์ประจำห้อง',
            html: `
                <div class="text-left space-y-3.5 text-xs">
                    <p class="text-slate-500 -mt-2">สร้างใบรายการครุภัณฑ์ประจำห้องพร้อม QR Code สำหรับนำไปติดหน้าห้องเรียนหรือห้องปฏิบัติการ</p>
                    <div>
                        <label class="block font-semibold text-slate-700 mb-1">เลือกห้อง / อาคาร / สถานที่ตั้ง <span class="text-red-500">*</span></label>
                        <select id="roomInvLocationSelect" class="form-input text-sm">${optionsHtml}</select>
                    </div>
                    <div>
                        <label class="block font-semibold text-slate-700 mb-1">ครูประจำห้อง / ผู้รับผิดชอบห้อง</label>
                        <input type="text" id="roomInvCaretakerInput" class="form-input text-sm" placeholder="ระบบดึงจากชื่อผู้รับผิดชอบในห้องให้อัตโนมัติ">
                    </div>
                    <div class="grid grid-cols-2 gap-2.5">
                        <div>
                            <label class="block font-semibold text-slate-700 mb-1">หัวหน้างานพัสดุ</label>
                            <input type="text" id="roomInvSupplyOfficer" class="form-input text-sm" value="${s.supplyOfficerName || ''}" placeholder="ชื่อเจ้าหน้าที่พัสดุ">
                        </div>
                        <div>
                            <label class="block font-semibold text-slate-700 mb-1">ผู้อำนวยการสถานศึกษา</label>
                            <input type="text" id="roomInvDirector" class="form-input text-sm" value="${s.directorName || ''}" placeholder="ชื่อผู้อำนวยการ">
                        </div>
                    </div>
                </div>
            `,
            width: '520px',
            showCancelButton: true,
            confirmButtonText: 'สร้างและพิมพ์บัญชีประจำห้อง',
            cancelButtonText: 'ยกเลิก',
            confirmButtonColor: '#7c3aed',
            didOpen: () => {
                const autoFillCaretaker = () => {
                    const loc = $('#roomInvLocationSelect').val();
                    const inRoom = activeItems.filter(i => i.assetLocation === loc && i.assetCustodian);
                    if (inRoom.length > 0) {
                        $('#roomInvCaretakerInput').val(inRoom[0].assetCustodian);
                    }
                };
                autoFillCaretaker();
                $('#roomInvLocationSelect').on('change', autoFillCaretaker);
            }
        }).then(async (res) => {
            if (!res.isConfirmed) return;
            const roomName = $('#roomInvLocationSelect').val();
            const roomItems = activeItems.filter(i => i.assetLocation === roomName);
            const orgName = s.organizationName || 'โรงเรียนบ้านประถมศึกษา';
            const orgSubtitle = s.agencyName || 'สำนักงานเขตพื้นที่การศึกษาประถมศึกษา';
            const orgLogo = s.logoUrl || 'https://cdn-icons-png.flaticon.com/512/2897/2897785.png';
            const qrUrl = typeof getPublicBaseUrl === 'function' ? `${getPublicBaseUrl()}?scan=1` : window.location.origin;
            const qrDataUrl = typeof uiService.generateQrDataUrl === 'function' ? await uiService.generateQrDataUrl(qrUrl, 160) : '';

            const payload = {
                orgName,
                orgSubtitle,
                orgLogo,
                roomName,
                caretaker: ($('#roomInvCaretakerInput').val() || '').trim() || '-',
                supplyOfficer: ($('#roomInvSupplyOfficer').val() || '').trim() || '..............................................',
                directorName: ($('#roomInvDirector').val() || '').trim() || '..............................................',
                budgetYear: String(new Date().getFullYear() + 543),
                printedDate: formatToThaiDate(new Date().toISOString()),
                qrDataUrl,
                items: roomItems.map(i => ({
                    assetCode: i.assetCode || '-',
                    assetName: i.assetName || '-',
                    modelBrand: i.modelBrand || '-',
                    amount: i.amount || 1,
                    assetStatus: i.assetStatus || 'ใช้งานปกติ',
                    assetCustodian: i.assetCustodian || '-',
                    assetPrice: i.assetPrice || 0
                }))
            };
            localStorage.setItem('SMARTKURU_PRINT_ROOM_INVENTORY_DATA', JSON.stringify(payload));
            const win = window.open('views/print-room-inventory.html?autoprint=1', '_blank');
            if (!win) {
                Swal.fire('การเปิดหน้าต่างพิมพ์ถูกบล็อก', 'กรุณาอนุญาตป๊อปอัป (Pop-up) บนเบราว์เซอร์ของคุณ', 'warning');
            }
        });
    }
});

// Event Listeners ประจำหน้า ทะเบียนครุภัณฑ์
$(document).ready(function () {
    $('#app-view').on('click', '#addNewAssetBtn', () => uiService.openModal({ entity: 'items' }));
    $('#app-view').on('click', '#exportCsvBtn', () => uiService.handleCsvExport());
    $('#app-view').on('click', '#importCsvBtn', () => uiService.openCsvImportModal());
    $('#app-view').on('click', '#printRoomInventoryBtn', () => uiService.openRoomInventoryModal($('#filterAssetLocation').val() || ''));

    // สลับแท็บ ครุภัณฑ์ปกติ vs ถังขยะ
    $('#app-view').on('click', '#tabAssetsNormal', function () {
        currentAssetTab = 'normal';
        currentPage = 1;
        uiService.filterAndRenderAssets();
    });

    $('#app-view').on('click', '#tabAssetsTrash', function () {
        currentAssetTab = 'trash';
        currentPage = 1;
        uiService.filterAndRenderAssets();
    });

    // การค้นหา กรอง และแบ่งหน้า
    $('#app-view').on('input change', '#assetSearch, #filterAssetType, #filterAssetStatus, #filterAssetLocation', () => {
        currentPage = 1;
        uiService.filterAndRenderAssets();
    });

    $('#app-view').on('click', '#clearAssetFiltersBtn', () => {
        $('#assetSearch, #filterAssetType, #filterAssetStatus, #filterAssetLocation').val('').trigger('change');
        currentPage = 1;
    });

    $('#app-view').on('change', '#itemsPerPageSelect', function () {
        itemsPerPage = parseInt($(this).val());
        currentPage = 1;
        uiService.filterAndRenderAssets();
    });

    $('#app-view').on('click', '#prevPageBtn', function () {
        if (currentPage > 1) {
            currentPage--;
            uiService.filterAndRenderAssets();
        }
    });

    $('#app-view').on('click', '#nextPageBtn', function () {
        const totalItems = uiService.getFilteredAssets().length;
        const totalPages = Math.ceil(totalItems / itemsPerPage);
        if (currentPage < totalPages) {
            currentPage++;
            uiService.filterAndRenderAssets();
        }
    });

    // ปุ่มเพิ่มบันทึกการโอนย้าย
    $(document).on('click', '.add-log-btn', function () {
        const assetIndex = $(this).data('asset-index');
        Swal.close();
        setTimeout(() => {
            uiService.openLogModal(assetIndex);
        }, 250);
    });
});
