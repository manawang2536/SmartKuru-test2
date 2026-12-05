// ==========================================================================
// js/config.js - ตั้งค่าการเชื่อมต่อ Google Apps Script API และโครงสร้างข้อมูล (Entities)
// ==========================================================================

/**
 * ใส่ Web App URL ที่ได้จากการ Deploy Google Apps Script (gas/code.gs) ที่นี่
 * ตัวอย่าง: 'https://script.google.com/macros/s/AKfycbxxxxxxxxxxxxxxxxxxxxxxxx/exec'	
 */
const DEFAULT_GAS_API_URL = 'https://smartkuru-api-school2.manachai027.workers.dev/'; // <--- วางลิงก์ Cloudflare Worker Proxy หรือ Google Apps Script Web App URL ของโรงเรียนที่นี่

// --- Global Application State ---
let appData = {
    items: [],
    users: [],
    assetTypes: [],
    locations: [],
    repairRequests: [],
    inspectionPeriods: [],
    inspections: [],
    borrowRecords: [],
    transferHistory: [],
    maintenancePlans: [],
    auditLogs: [],
    settings: { assetCodePrefix: 'ASSET-' }
};
let currentUser = null;
let chartInstances = {};
let currentPage = 1;
let itemsPerPage = 10;

// --- Entity & Form Configurations ---
const config = {
    entities: {
        'items': {
            name: 'ครุภัณฑ์',
            namePlural: 'ครุภัณฑ์',
            icon: 'package',
            tableHeaders: ['ครุภัณฑ์', 'คุณสมบัติ', 'อายุใช้งาน', 'ประเภท', 'สถานที่', 'อายุปัจจุบัน', 'สถานะ', 'ดำเนินการ'],
            renderRow: (item, index) => {
                const thumbUrl = getAssetThumbnailUrl(item);
                const thumbHtml = thumbUrl
                    ? `<img src="${thumbUrl}" alt="${item.assetName || ''}" class="w-10 h-10 rounded-lg object-cover border border-slate-200 flex-shrink-0" onerror="this.onerror=null;this.parentElement.innerHTML='<div class=\\'w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 text-slate-400 flex items-center justify-center flex-shrink-0\\'><i data-lucide=\\'package\\' class=\\'w-5 h-5\\'></i></div>';if(typeof lucide!=='undefined'&&lucide.createIcons)lucide.createIcons();">`
                    : `<div class="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 text-slate-400 flex items-center justify-center flex-shrink-0"><i data-lucide="package" class="w-5 h-5"></i></div>`;

                return `
                    <tr data-id="${item.id}" data-index="${index}" class="hover:bg-slate-50/80 transition-colors">
                        <td class="p-3 text-sm">
                            <div class="flex items-center gap-3">
                                ${thumbHtml}
                                <div class="min-w-0">
                                    <div class="font-semibold text-slate-800 truncate">${item.assetName || '-'}</div>
                                    <div class="text-xs font-mono text-blue-600">${item.assetCode || '-'}</div>
                                </div>
                            </div>
                        </td>
                        <td class="p-3 text-sm text-slate-500 max-w-[180px] truncate" title="${item.specifications || ''}">${item.specifications || '-'}</td>
                        <td class="p-3 text-sm text-slate-500 whitespace-nowrap">${item.usefulLife ? item.usefulLife + ' ปี' : '-'}</td>
                        <td class="p-3 text-sm text-slate-600 whitespace-nowrap">${item.assetType || '-'}</td>
                        <td class="p-3 text-sm text-slate-600 whitespace-nowrap">${item.assetLocation || '-'}</td>
                        <td class="p-3 text-sm text-slate-500 whitespace-nowrap">${calculateAssetAge(item.assetAcquisitionDate)}</td>
                        <td class="p-3 text-sm whitespace-nowrap">${renderStatusBadge(item.assetStatus)}</td>
                        <td class="p-3 text-center text-sm whitespace-nowrap">${renderActionButtons(index, ['view', 'qr', 'edit', 'delete'])}</td>
                    </tr>`;
            },
            formFields: (item = {}) => {
                let acquisitionDateValue = '';
                if (item.assetAcquisitionDate && !isNaN(new Date(item.assetAcquisitionDate).getTime())) {
                    acquisitionDateValue = new Date(item.assetAcquisitionDate).toISOString().slice(0, 10);
                }
                let warrantyEndDateValue = '';
                if (item.warrantyEndDate && !isNaN(new Date(item.warrantyEndDate).getTime())) {
                    warrantyEndDateValue = new Date(item.warrantyEndDate).toISOString().slice(0, 10);
                }
                const defaultCode = item.assetCode || generateNextAssetCode();
                const standardFundTypes = ['เงินงบประมาณ', 'เงินนอกงบประมาณ', 'เงินบริจาค/เงินช่วยเหลือ'];
                const rawFund = String(item.purchaseFundType || '').trim();
                let selectedFund = '';
                let otherFundText = '';
                if (rawFund) {
                    if (standardFundTypes.includes(rawFund)) {
                        selectedFund = rawFund;
                    } else if (/บริจาค|ช่วยเหลือ/.test(rawFund) && !/^อื่น/.test(rawFund)) {
                        selectedFund = 'เงินบริจาค/เงินช่วยเหลือ';
                    } else {
                        selectedFund = 'อื่น ๆ';
                        otherFundText = rawFund.replace(/^อื่น\s*ๆ\s*[:\-]?\s*/, '').trim();
                    }
                }
                const standardAcqMethods = [
                    'ตกลงราคา',
                    'สอบราคา',
                    'ประกวดราคา',
                    'วิธีพิเศษ',
                    'รับบริจาค',
                    'วิธีเฉพาะเจาะจง',
                    'วิธีคัดเลือก',
                    'ประกวดราคาอิเล็กทรอนิกส์ (e-bidding)'
                ];
                const rawAcq = String(item.acquisitionMethod || '').trim();
                const acqOptions = (rawAcq && !standardAcqMethods.includes(rawAcq))
                    ? [...standardAcqMethods, rawAcq]
                    : standardAcqMethods;

                return `
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div><label class="block text-sm font-medium text-gray-700 mb-1">รหัสครุภัณฑ์ <span class="text-red-500">*</span></label><input type="text" name="assetCode" value="${defaultCode}" class="form-input" required ${item.assetCode ? 'disabled' : ''}></div>
                        <div><label class="block text-sm font-medium text-gray-700 mb-1">ชื่อครุภัณฑ์ <span class="text-red-500">*</span></label><input type="text" name="assetName" value="${item.assetName || ''}" class="form-input" required></div>
                        <div><label class="block text-sm font-medium text-gray-700 mb-1">แบบ/รุ่น/ยี่ห้อ</label><input type="text" name="modelBrand" value="${item.modelBrand || ''}" class="form-input" placeholder="เช่น Dell, HP, Acer"></div>
                        <div class="md:col-span-2"><label class="block text-sm font-medium text-gray-700 mb-1">ลักษณะ/คุณสมบัติ</label><textarea name="specifications" rows="2" class="form-input">${item.specifications || ''}</textarea></div>
                        <div><label class="block text-sm font-medium text-gray-700 mb-1">ประเภท <span class="text-red-500">*</span></label><select name="assetType" class="form-input" required>${generateOptions(appData.assetTypes.map(t => t.name), item.assetType)}</select></div>
                        <div><label class="block text-sm font-medium text-gray-700 mb-1">วันที่ได้มา <span class="text-red-500">*</span></label><input type="date" name="assetAcquisitionDate" value="${acquisitionDateValue}" class="form-input" required></div>
                        <div><label class="block text-sm font-medium text-gray-700 mb-1">วันหมดประกัน <span class="text-xs text-slate-400 font-normal">(แจ้งเตือนล่วงหน้า 30 วัน)</span></label><input type="date" name="warrantyEndDate" value="${warrantyEndDateValue}" class="form-input"></div>
                        <div><label class="block text-sm font-medium text-gray-700 mb-1">ราคา (บาท) <span class="text-red-500">*</span></label><input type="number" name="assetPrice" value="${item.assetPrice || ''}" class="form-input" step="0.01" min="0" required></div>
                        <div><label class="block text-sm font-medium text-gray-700 mb-1">จำนวน</label><input type="number" name="amount" value="${item.amount || 1}" class="form-input" min="1" required></div>
                        <div><label class="block text-sm font-medium text-gray-700 mb-1">อายุการใช้งาน (ปี) <span class="text-red-500">*</span></label><input type="number" name="usefulLife" value="${item.usefulLife || ''}" class="form-input" min="0" required placeholder="เช่น 5"></div>
                        <div><label class="block text-sm font-medium text-gray-700 mb-1">หน่วยงาน</label><input type="text" name="unit" value="${item.unit || ''}" class="form-input" placeholder="เช่น กลุ่มสาระฯ วิทยาศาสตร์"></div>
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">ประเภทเงินจัดซื้อ</label>
                            <select name="purchaseFundType" id="itemPurchaseFundTypeSelect" class="form-input">
                                <option value="">-- เลือกประเภทเงิน --</option>
                                ${generateOptions([...standardFundTypes, 'อื่น ๆ'], selectedFund)}
                            </select>
                            <input type="text" id="itemPurchaseFundTypeOther" name="purchaseFundTypeOther" value="${otherFundText}" class="form-input mt-2 text-sm ${selectedFund === 'อื่น ๆ' ? '' : 'hidden'}" placeholder="ระบุประเภทเงินอื่น ๆ (เช่น โอนมาจาก อบจ.)">
                        </div>
                        <div><label class="block text-sm font-medium text-gray-700 mb-1">สถานที่ตั้ง <span class="text-red-500">*</span></label><select name="assetLocation" class="form-input" required>${generateOptions(appData.locations.map(l => l.name), item.assetLocation)}</select></div>
                        <div class="md:col-span-2"><label class="block text-sm font-medium text-gray-700 mb-1">ผู้รับผิดชอบ <span class="text-red-500">*</span></label><input type="text" name="assetCustodian" value="${item.assetCustodian || ''}" class="form-input" required></div>
                        <div class="md:col-span-2"><label class="block text-sm font-medium text-gray-700 mb-1">สถานะ <span class="text-red-500">*</span></label><select name="assetStatus" class="form-input" required>${generateOptions(['ใช้งานปกติ', 'ชำรุด', 'อยู่ระหว่างซ่อม', 'สูญหาย', 'จำหน่ายแล้ว', 'พักการใช้งาน'], item.assetStatus)}</select></div>

                        <div class="md:col-span-2"><label class="block text-sm font-medium text-gray-700 mb-1">ชื่อผู้ขาย/ผู้รับจ้าง/ผู้บริจาค</label><input type="text" name="sellerName" value="${item.sellerName || ''}" class="form-input"></div>
                        <div class="md:col-span-2"><label class="block text-sm font-medium text-gray-700 mb-1">ที่อยู่</label><textarea name="sellerAddress" rows="2" class="form-input">${item.sellerAddress || ''}</textarea></div>
                        <div><label class="block text-sm font-medium text-gray-700 mb-1">โทรศัพท์</label><input type="text" name="sellerPhone" value="${item.sellerPhone || ''}" class="form-input"></div>
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">วิธีการได้มา</label>
                            <select name="acquisitionMethod" class="form-input">
                                <option value="">-- เลือกวิธีการได้มา --</option>
                                ${generateOptions(acqOptions, rawAcq)}
                            </select>
                        </div>

                        <div class="md:col-span-2"><label class="block text-sm font-medium text-gray-700 mb-1">รูปภาพ</label><input type="file" name="images" class="form-input" multiple accept="image/*"><div class="image-preview-container"></div></div>
                    </div>`;
            },
            validationRules: {
                assetCode: { required: true },
                assetName: { required: true },
                assetType: { required: true },
                assetAcquisitionDate: { required: true, date: true },
                assetPrice: { required: true, number: true, min: 0 },
                amount: { required: true, number: true, min: 1 },
                usefulLife: { required: true, number: true, min: 0 },
                assetLocation: { required: true },
                assetCustodian: { required: true },
                assetStatus: { required: true }
            },
        },
        'assetTypes': {
            name: 'ประเภทครุภัณฑ์',
            namePlural: 'ประเภทครุภัณฑ์',
            icon: 'tag',
            tableHeaders: ['ชื่อประเภท', 'ดำเนินการ'],
            renderRow: (item, index) => `
                <tr data-id="${item.id}" data-index="${index}">
                    <td class="p-2 text-sm font-medium text-gray-900">${item.name}</td>
                    <td class="p-2 text-center text-sm">${renderActionButtons(index, ['edit', 'delete'])}</td>
                </tr>`,
            formFields: (item = {}) => `
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-1">ชื่อประเภท <span class="text-red-500">*</span></label>
                    <input type="text" name="name" value="${item.name || ''}" class="form-input" required>
                </div>`,
            validationRules: {
                name: { required: true }
            },
        },
        'locations': {
            name: 'อาคาร/ห้อง',
            namePlural: 'อาคาร/ห้อง',
            icon: 'map-pin',
            tableHeaders: ['ชื่อ', 'รายละเอียด', 'ดำเนินการ'],
            renderRow: (item, index) => `
                <tr data-id="${item.id}" data-index="${index}">
                    <td class="p-2 text-sm font-medium text-gray-900">${item.name}</td>
                    <td class="p-2 text-sm text-gray-500">${item.description || '-'}</td>
                    <td class="p-2 text-center text-sm">${renderActionButtons(index, ['edit', 'delete'])}</td>
                </tr>`,
            formFields: (item = {}) => `
                <div><label class="block text-sm font-medium text-gray-700 mb-1">ชื่อ <span class="text-red-500">*</span></label><input type="text" name="name" value="${item.name || ''}" class="form-input" required></div>
                <div><label class="block text-sm font-medium text-gray-700 mb-1">รายละเอียด</label><textarea name="description" rows="2" class="form-input">${item.description || ''}</textarea></div>`,
            validationRules: { name: { required: true } },
        },
        'users': {
            name: 'ผู้ใช้',
            namePlural: 'ผู้ใช้',
            icon: 'users',
            tableHeaders: ['ชื่อผู้ใช้', 'ชื่อ-สกุล', 'สิทธิ์', 'E-mail', 'ดำเนินการ'],
            renderRow: (item, index) => `
                <tr data-id="${item.id}" data-index="${index}">
                    <td class="p-2 text-sm font-medium text-gray-900">${item.username}</td>
                    <td class="p-2 text-sm text-gray-500">${item.name}</td>
                    <td class="p-2 text-sm text-gray-500">${item.role}</td>
                    <td class="p-2 text-sm text-gray-500">${item.email || '-'}</td>
                    <td class="p-2 text-center text-sm">${renderActionButtons(index, ['edit', 'delete'])}</td>
                </tr>`,
            formFields: (item = {}) => `
                <div><label class="block text-sm font-medium text-gray-700 mb-1">ชื่อผู้ใช้ <span class="text-red-500">*</span></label><input type="text" name="username" value="${item.username || ''}" class="form-input" required ${item.username ? 'disabled' : ''}></div>
                ${!item.username ? `<div><label class="block text-sm font-medium text-gray-700 mb-1">รหัสผ่าน <span class="text-red-500">*</span></label><input type="password" name="password" class="form-input" required></div>` : `<div><label class="block text-sm font-medium text-gray-700 mb-1">รหัสผ่านใหม่ (เว้นว่างไว้หากไม่ต้องการเปลี่ยน)</label><input type="password" name="password" class="form-input" placeholder="กรอกเฉพาะกรณีต้องการเปลี่ยนรหัสผ่าน"></div>`}
                <div><label class="block text-sm font-medium text-gray-700 mb-1">ชื่อ-สกุล <span class="text-red-500">*</span></label><input type="text" name="name" value="${item.name || ''}" class="form-input" required></div>
                <div><label class="block text-sm font-medium text-gray-700 mb-1">สิทธิ์ <span class="text-red-500">*</span></label><select name="role" class="form-input" required>${generateOptions(['admin', 'staff', 'worker', 'teacher'], item.role)}</select></div>
                <div><label class="block text-sm font-medium text-gray-700 mb-1">E-mail <span class="text-red-500">*</span></label><input type="email" name="email" value="${item.email || ''}" class="form-input" required></div>`,
            validationRules: {
                username: { required: true },
                name: { required: true },
                role: { required: true },
                email: { required: true, email: true }
            },
        },
        'repairRequests': {
            name: 'รายการแจ้งซ่อม',
            namePlural: 'รายการแจ้งซ่อม',
            icon: 'wrench',
            tableHeaders: ['รหัสครุภัณฑ์ / รายการ', 'ผู้แจ้ง', 'รายละเอียด', 'วันที่แจ้ง', 'สถานะ', 'ดำเนินการ'],
            renderRow: (item, index) => {
                const isNoCode = item.assetId === 'ไม่มีเลขครุภัณฑ์' || item.assetId === 'UNTAGGED' || !item.assetId || item.assetId === '-';
                let displayName = '';
                let displayLocation = '';
                const parsed = parseRepairDescription(item.description);
                let cleanDescription = parsed.cleanDescription;

                if (parsed.hasCustomHeader) {
                    displayName = parsed.itemName;
                    displayLocation = parsed.location;
                }

                if (!displayName && !isNoCode) {
                    const relatedAsset = (appData.items || []).find(a => a.assetCode === item.assetId);
                    if (relatedAsset) {
                        displayName = relatedAsset.assetName;
                        displayLocation = relatedAsset.assetLocation;
                    }
                }

                const assetBadge = isNoCode
                    ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                         <i data-lucide="help-circle" class="w-3 h-3"></i> ไม่มีเลขครุภัณฑ์
                       </span>`
                    : `<span class="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">${item.assetId}</span>`;

                return `
                    <tr data-id="${item.id}" data-index="${index}" class="hover:bg-slate-50/80 transition-colors">
                        <td class="p-3 text-sm">
                            <div class="flex flex-col gap-0.5">
                                <div>${assetBadge}</div>
                                ${displayName ? `<span class="text-xs font-medium text-slate-800 mt-1">${displayName}</span>` : ''}
                                ${displayLocation ? `<span class="text-[11px] text-slate-400 flex items-center gap-1"><i data-lucide="map-pin" class="w-3 h-3 text-slate-400"></i>${displayLocation}</span>` : ''}
                            </div>
                        </td>
                        <td class="p-3 text-sm text-slate-600">${item.reporter || '-'}</td>
                        <td class="p-3 text-sm text-slate-700 max-w-xs truncate" title="${cleanDescription}">${cleanDescription}</td>
                        <td class="p-3 text-sm font-medium">${formatToThaiDate(item.dateReported)}</td>
                        <td class="p-3 text-sm">${renderStatusBadge(item.status, 'repair')}</td>
                        <td class="p-3 text-center text-sm">${renderActionButtons(index, ['view', 'print', 'edit', 'delete'])}</td>
                    </tr>`;
            },
            formFields: (item = {}) => {
                const isNoCode = item.assetId === 'ไม่มีเลขครุภัณฑ์' || item.assetId === 'UNTAGGED';
                let customNameVal = item.customItemName || '';
                let customLocVal = item.customLocation || '';
                const parsed = parseRepairDescription(item.description);
                let cleanDescVal = parsed.cleanDescription === '-' ? '' : parsed.cleanDescription;

                if (parsed.hasCustomHeader) {
                    if (!customNameVal) customNameVal = parsed.itemName;
                    if (!customLocVal) customLocVal = parsed.location;
                }

                return `
                <div class="space-y-4">
                    <!-- ตัวเลือก: มีรหัสครุภัณฑ์ หรือ ไม่มีเลขครุภัณฑ์ -->
                    <div class="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                        <label class="block text-xs font-bold text-slate-700 mb-2">
                            หมวดหมู่รายการแจ้งซ่อม <span class="text-red-500">*</span>
                        </label>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <label class="repair-type-card flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-all ${isNoCode ? 'bg-white border-slate-200 text-slate-600' : 'bg-blue-50/80 border-blue-500 text-blue-700 shadow-sm'}">
                                <input type="radio" name="repairAssetType" value="registered" ${!isNoCode ? 'checked' : ''} class="text-blue-600 focus:ring-blue-500" ${item.id ? 'disabled' : ''}>
                                <div>
                                    <div class="text-xs font-semibold">มีรหัสครุภัณฑ์ในระบบ</div>
                                    <div class="text-[11px] text-slate-500">เลือกจากทะเบียนครุภัณฑ์</div>
                                </div>
                            </label>
                            <label class="repair-type-card flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-all ${isNoCode ? 'bg-amber-50/80 border-amber-500 text-amber-800 shadow-sm' : 'bg-white border-slate-200 text-slate-600'}">
                                <input type="radio" name="repairAssetType" value="unregistered" ${isNoCode ? 'checked' : ''} class="text-amber-600 focus:ring-amber-500" ${item.id ? 'disabled' : ''}>
                                <div>
                                    <div class="text-xs font-semibold">ไม่มีเลขครุภัณฑ์ / ป้ายหลุดหาย</div>
                                    <div class="text-[11px] text-slate-500">อาคาร สถานที่ หรือของทั่วไป</div>
                                </div>
                            </label>
                        </div>
                    </div>

                    <!-- ส่วนที่ 1: เลือกรหัสครุภัณฑ์จากระบบ (แสดงเมื่อเลือกมีรหัส) -->
                    <div id="registeredAssetGroup" class="space-y-2.5 ${isNoCode ? 'hidden' : ''}">
                        <div class="flex items-center justify-between gap-2">
                            <label class="block text-sm font-medium text-slate-700">
                                เลือกรหัสครุภัณฑ์ <span class="text-red-500">*</span>
                            </label>
                            ${!item.id ? `
                            <button type="button" id="scanQrInRepairModalBtn" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-semibold transition-colors">
                                <i data-lucide="qr-code" class="w-3.5 h-3.5"></i>
                                <span>สแกน QR ครุภัณฑ์</span>
                            </button>` : ''}
                        </div>
                        <div id="repairModalQrScannerBox" class="hidden p-3 bg-slate-900 rounded-2xl">
                            <div id="repair-modal-qr-reader" class="rounded-xl overflow-hidden"></div>
                            <button type="button" id="stopQrInRepairModalBtn" class="mt-2 w-full bg-slate-800 hover:bg-slate-700 text-slate-200 py-1.5 px-3 rounded-xl text-xs font-medium transition-colors">
                                ปิดกล้องสแกน
                            </button>
                        </div>
                        <select id="repairRequestAssetIdSelect" name="assetId" class="form-input" ${item.assetId && !isNoCode ? 'disabled' : ''}>
                            <option value="">-- ค้นหาหรือเลือกรหัสครุภัณฑ์ --</option>
                            ${(() => {
                                const activeAssets = (appData.items || []).filter(i => String(i.isDeleted).toLowerCase() !== 'true');
                                const labels = activeAssets.map(i => `${i.assetCode} - ${i.assetName} (${i.assetLocation || 'ไม่ระบุที่ตั้ง'})`);
                                const values = activeAssets.map(i => i.assetCode);
                                const targetCode = String(item.assetId || '').trim();
                                if (targetCode && !isNoCode && !values.includes(targetCode)) {
                                    const deletedMatch = (appData.items || []).find(i => String(i.assetCode || '').trim() === targetCode);
                                    const fallbackLabel = deletedMatch
                                        ? `${deletedMatch.assetCode} - ${deletedMatch.assetName} (อยู่ในถังขยะ)`
                                        : `${targetCode} (ไม่พบในทะเบียนปัจจุบัน)`;
                                    labels.unshift(fallbackLabel);
                                    values.unshift(targetCode);
                                }
                                return generateOptions(labels, targetCode, values);
                            })()}
                        </select>
                        ${item.assetId && !isNoCode ? `<input type="hidden" name="assetId" value="${item.assetId}">` : ''}
                        <div id="selectedRepairAssetPreviewCard" class="hidden"></div>
                    </div>

                    <!-- ส่วนที่ 2: ระบุข้อมูลเมื่อไม่มีรหัสครุภัณฑ์ (แสดงเมื่อเลือกไม่มีเลข) -->
                    <div id="unregisteredAssetGroup" class="space-y-3 ${isNoCode ? '' : 'hidden'} bg-amber-50/50 p-3.5 rounded-xl border border-amber-200">
                        <div class="flex items-center gap-2 text-amber-800 text-xs font-semibold pb-1 border-b border-amber-200/60">
                            <i data-lucide="info" class="w-4 h-4"></i>
                            <span>ระบุข้อมูลสิ่งของหรือสถานที่ที่ชำรุด (เนื่องจากไม่มีรหัสครุภัณฑ์)</span>
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-slate-700 mb-1">
                                ชื่อรายการ / สิ่งของ / อุปกรณ์ที่ชำรุด <span class="text-red-500">*</span>
                            </label>
                            <input type="text" id="customItemName" name="customItemName" value="${customNameVal}" class="form-input text-sm" placeholder="เช่น พัดลมเพดาน, หลอดไฟส่องสว่าง, โต๊ะทำงาน, ประตูหน้าต่าง">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-slate-700 mb-1">
                                สถานที่ตั้ง / บริเวณที่พบปัญหา <span class="text-red-500">*</span>
                            </label>
                            <input type="text" id="customLocation" name="customLocation" value="${customLocVal}" list="locationListOptions" class="form-input text-sm" placeholder="เช่น อาคาร 1 ห้อง ป.2, ห้องสมุด, โรงอาหาร, ห้องน้ำครู">
                            <datalist id="locationListOptions">
                                ${(appData.locations || []).map(l => `<option value="${l.name}">`).join('')}
                            </datalist>
                        </div>
                    </div>

                    ${(typeof currentUser === 'undefined' || !currentUser) ? `
                    <!-- ชื่อผู้แจ้งซ่อม (แสดงเมื่อยังไม่ได้เข้าสู่ระบบ) -->
                    <div>
                        <label class="block text-sm font-medium text-slate-700 mb-1">
                            ชื่อผู้แจ้งซ่อม (ครู / นักเรียน / บุคลากร) <span class="text-red-500">*</span>
                        </label>
                        <input type="text" name="reporter" value="${item.reporter || localStorage.getItem('SMARTKURU_LAST_REPORTER_NAME') || ''}" class="form-input text-sm" required placeholder="เช่น นายสมชาย ใจดี (ครูประจำชั้น ป.2)">
                    </div>` : ''}

                    <!-- รายละเอียดอาการชำรุด -->
                    <div>
                        <label class="block text-sm font-medium text-slate-700 mb-1">
                            รายละเอียดอาการชำรุด / ปัญหาที่พบ <span class="text-red-500">*</span>
                        </label>
                        <textarea name="description" rows="3" class="form-input text-sm" required placeholder="อธิบายอาการเสีย เช่น ใบพัดไม่หมุน, น้ำรั่วซึม, ไม่ติดไฟ...">${cleanDescVal}</textarea>
                    </div>

                    ${(typeof currentUser !== 'undefined' && currentUser) ? `
                    <!-- สถานะการซ่อม -->
                    <div>
                        <label class="block text-sm font-medium text-slate-700 mb-1">สถานะ</label>
                        <select name="status" class="form-input text-sm" required>
                            ${generateOptions(['รอดำเนินการ', 'กำลังดำเนินการ', 'ซ่อมเสร็จสิ้น', 'ซ่อมไม่ได้'], item.status || 'รอดำเนินการ')}
                        </select>
                    </div>` : `<input type="hidden" name="status" value="${item.status || 'รอดำเนินการ'}">`}

                    <!-- แนบรูปภาพ -->
                    <div>
                        <label class="block text-sm font-medium text-slate-700 mb-1">รูปภาพประกอบ (ถ้ามี)</label>
                        <input type="file" name="images" class="form-input text-sm" multiple accept="image/*">
                        <div class="image-preview-container mt-2"></div>
                    </div>
                </div>`;
            },
            validationRules: { description: { required: true }, status: { required: true } },
        },
        'inspectionPeriods': {
            name: 'ช่วงเวลาตรวจสอบ',
            namePlural: 'ช่วงเวลาตรวจสอบ',
            icon: 'calendar-check',
            tableHeaders: ['ปีงบประมาณ', 'เริ่มต้น', 'สิ้นสุด', 'ดำเนินการ'],
            renderRow: (item, index) => {
                const startVal = item.startDate ? new Date(item.startDate).toISOString().slice(0, 10) : '';
                const endVal = item.endDate ? new Date(item.endDate).toISOString().slice(0, 10) : '';
                return `
                    <tr data-id="${item.id}" data-index="${index}">
                        <td class="p-2 text-sm font-medium text-gray-900">${item.year}</td>
                        <td class="p-2 text-sm text-gray-500">${formatToThaiDate(startVal || item.startDate)}</td>
                        <td class="p-2 text-sm text-gray-500">${formatToThaiDate(endVal || item.endDate)}</td>
                        <td class="p-2 text-center text-sm">
                            <div class="flex items-center justify-center gap-1">
                                <button type="button" class="print-period-report-btn p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors" data-period-id="${item.id}" title="พิมพ์รายงานผลการตรวจนับรอบนี้ (สพฐ.)">
                                    <i data-lucide="printer" class="w-4 h-4"></i>
                                </button>
                                ${renderActionButtons(index, ['view', 'edit', 'delete'])}
                            </div>
                        </td>
                    </tr>`;
            },
            formFields: (item = {}) => {
                const startDateVal = item.startDate && !isNaN(new Date(item.startDate).getTime()) ? new Date(item.startDate).toISOString().slice(0, 10) : (item.startDate || '');
                const endDateVal = item.endDate && !isNaN(new Date(item.endDate).getTime()) ? new Date(item.endDate).toISOString().slice(0, 10) : (item.endDate || '');
                return `
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">ปีงบประมาณ <span class="text-red-500">*</span></label>
                        <input type="number" name="year" value="${item.year || ''}" class="form-input" required>
                    </div>
                    <div><label class="block text-sm font-medium text-gray-700 mb-1">วันที่เริ่มต้น <span class="text-red-500">*</span></label><input type="date" name="startDate" value="${startDateVal}" class="form-input" required></div>
                    <div><label class="block text-sm font-medium text-gray-700 mb-1">วันที่สิ้นสุด <span class="text-red-500">*</span></label><input type="date" name="endDate" value="${endDateVal}" class="form-input" required></div>`;
            },
            validationRules: { year: { required: true, digits: true }, startDate: { required: true, date: true }, endDate: { required: true, date: true } },
        },
        'inspections': {
            name: 'การตรวจสอบ',
            namePlural: 'การตรวจสอบ',
            icon: 'check-square'
        }
    }
};
