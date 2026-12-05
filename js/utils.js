// ==========================================================================
// js/utils.js - ฟังก์ชันช่วยเหลือสำหรับแปลงวันที่, คำนวณอายุ, สร้างปุ่ม/ป้ายสถานะ และจัดการไฟล์
// ==========================================================================

/**
 * คำนวณอายุของครุภัณฑ์จากวันที่ได้มาจนถึงปัจจุบัน
 */
function calculateAssetAge(dateString) {
    if (!dateString || !new Date(dateString).getTime()) {
        return '-';
    }
    const startDate = new Date(dateString);
    const endDate = new Date();

    let years = endDate.getFullYear() - startDate.getFullYear();
    let months = endDate.getMonth() - startDate.getMonth();

    if (months < 0 || (months === 0 && endDate.getDate() < startDate.getDate())) {
        years--;
        months += 12;
    }

    if (endDate.getDate() < startDate.getDate()) {
        months--;
        if (months < 0) {
            years--;
            months += 12;
        }
    }

    let result = '';
    if (years > 0) {
        result += `${years} ปี `;
    }
    if (months > 0) {
        result += `${months} เดือน`;
    }

    return result.trim() || 'น้อยกว่า 1 เดือน';
}

/**
 * แปลงวันที่จาก String ให้อยู่ในรูปแบบ พ.ศ. (DD/MM/BBBB)
 */
function formatToThaiDate(dateString) {
    if (!dateString || !new Date(dateString).getTime()) {
        return '-';
    }
    const date = new Date(dateString);
    return date.toLocaleDateString('th-TH', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    });
}

/**
 * แปลงวันที่เป็นรูปแบบภาษาไทยแบบย่อ (เช่น 17 ก.พ. 2569) สำหรับตารางทะเบียนครุภัณฑ์ แบบที่ 2
 */
function formatToThaiDateShort(dateString) {
    if (!dateString || !new Date(dateString).getTime()) {
        return '-';
    }
    const date = new Date(dateString);
    const thaiMonthsShort = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    const day = date.getDate();
    const month = thaiMonthsShort[date.getMonth()];
    const year = date.getFullYear() + 543;
    return `${day} ${month} ${year}`;
}

/**
 * แปลงวัน-เวลา (ISO Timestamp) เป็นรูปแบบภาษาไทยเข้าใจง่าย (เวลาไทย เช่น 29 พ.ย. 2569 เวลา 06:41:36 น.)
 */
function formatToThaiDateTime(dateString, asHtml = false) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return String(dateString);

    const thaiMonthsShort = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    const day = date.getDate();
    const month = thaiMonthsShort[date.getMonth()];
    const year = date.getFullYear() + 543;
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    const ss = String(date.getSeconds()).padStart(2, '0');

    const datePart = `${day} ${month} ${year}`;
    const timePart = `${hh}:${mm}:${ss} น.`;

    if (asHtml) {
        return `<div class="font-semibold text-slate-700">${datePart}</div><div class="text-[11px] text-slate-400">เวลา ${timePart}</div>`;
    }
    return `${datePart} เวลา ${timePart}`;
}

/**
 * แปลงวันที่ที่อยู่ในข้อความ Log ให้เป็นรูปแบบ พ.ศ.
 */
function formatLogDate(logString) {
    if (!logString || typeof logString !== 'string') return '-';
    const parts = logString.split(':');
    if (parts.length < 2) return logString;

    const datePart = parts[0].trim();
    const messagePart = parts.slice(1).join(':').trim();

    if (isNaN(new Date(datePart).getTime()) || !/^\d{4}-\d{2}-\d{2}/.test(datePart)) {
        return logString;
    }

    return `${formatToThaiDate(datePart)}: ${messagePart}`;
}

/**
 * สร้างป้ายสีแสดงสถานะ (Badge)
 */
function renderStatusBadge(status, type = 'asset') {
    const colors = {
        asset: {
            'ใช้งานปกติ': 'bg-green-100 text-green-800',
            'ปกติ/ใช้อยู่': 'bg-green-100 text-green-800',
            'ปกติ': 'bg-green-100 text-green-800',
            'ชำรุด': 'bg-red-100 text-red-800',
            'เสื่อม': 'bg-orange-100 text-orange-800',
            'อยู่ระหว่างซ่อม': 'bg-yellow-100 text-yellow-800',
            'สูญหาย': 'bg-gray-100 text-gray-800',
            'จำหน่ายแล้ว': 'bg-gray-100 text-gray-800',
            'พักการใช้งาน': 'bg-indigo-100 text-indigo-800',
            'ไม่ใช้': 'bg-indigo-100 text-indigo-800',
            'ยังไม่ได้ตรวจสอบ': 'bg-gray-100 text-gray-500',
            'default': 'bg-gray-100 text-gray-800'
        },
        repair: {
            'รอดำเนินการ': 'bg-yellow-100 text-yellow-800',
            'กำลังดำเนินการ': 'bg-blue-100 text-blue-800',
            'ซ่อมเสร็จสิ้น': 'bg-green-100 text-green-800',
            'ซ่อมไม่ได้': 'bg-red-100 text-red-800',
            'default': 'bg-gray-100 text-gray-800'
        }
    };
    const safeStatus = status || '-';
    const colorClass = (colors[type] && colors[type][safeStatus]) || colors['asset'][safeStatus] || colors['asset']['default'];
    return `<span class="px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${colorClass}">${safeStatus}</span>`;
}

/**
 * สร้างปุ่มดำเนินการในตาราง (ดู / QR / แก้ไข / ลบ) ตามสิทธิ์ผู้ใช้
 */
function renderActionButtons(index, actions = ['edit', 'delete']) {
    const buttons = {
        view: `<button type="button" class="view-btn p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors" title="ดูรายละเอียด"><i data-lucide="eye" class="w-4 h-4"></i></button>`,
        print: `<button type="button" class="print-work-order-btn p-1.5 rounded-lg text-purple-600 hover:bg-purple-50 transition-colors" title="พิมพ์ใบแจ้งซ่อม / ใบส่งมอบงาน (Work Order)"><i data-lucide="printer" class="w-4 h-4"></i></button>`,
        qr: `<button type="button" class="qr-btn p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 transition-colors" title="ดู / พิมพ์ QR Code"><i data-lucide="qr-code" class="w-4 h-4"></i></button>`,
        edit: `<button type="button" class="edit-btn p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 transition-colors" title="แก้ไข"><i data-lucide="pencil" class="w-4 h-4"></i></button>`,
        delete: `<button type="button" class="delete-btn p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition-colors" title="ย้ายไปถังขยะ"><i data-lucide="trash-2" class="w-4 h-4"></i></button>`,
        restore: `<button type="button" class="restore-btn p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-colors" title="กู้คืนข้อมูล"><i data-lucide="rotate-ccw" class="w-4 h-4"></i></button>`,
        permDelete: `<button type="button" class="delete-perm-btn p-1.5 rounded-lg text-rose-700 hover:bg-rose-50 transition-colors" title="ลบถาวรออกจากระบบ"><i data-lucide="trash" class="w-4 h-4"></i></button>`
    };
    const allowedActions = actions.filter(action => {
        if (action === 'delete' || action === 'restore' || action === 'permDelete') {
            return currentUser && ['admin', 'staff'].includes(currentUser.role);
        }
        return true;
    });
    return `<div class="flex justify-center items-center space-x-1">${allowedActions.map(action => buttons[action] || '').join('')}</div>`;
}

/**
 * กรองและตรวจสอบความถูกต้องของ URL รูปภาพ (ป้องกันสตริง '[]' หรือ relative paths ผิดพลาด)
 */
function sanitizeImageUrls(images) {
    if (!images) return [];
    let list = images;
    if (typeof list === 'string') {
        const trimmed = list.trim();
        if (trimmed === '[]' || trimmed === '""' || trimmed === '') return [];
        if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
            try { list = JSON.parse(trimmed); } catch (e) { }
        }
        if (typeof list === 'string') {
            list = list.split(',').map(s => s.trim());
        }
    }
    if (!Array.isArray(list)) return [];
    return list
        .map(url => {
            if (typeof url !== 'string') return '';
            let clean = url.trim().replace(/^[\["'\s]+|[\]"'\s]+$/g, '');
            // แปลงลิงก์ Google Drive / lh3.googleusercontent.com ให้ใช้ขนาดที่เหมาะสม ลดโอกาสเกิด 429 Too Many Requests
            if (clean.includes('drive.google.com') || clean.includes('lh3.googleusercontent.com/d/')) {
                const idMatch = clean.match(/[?&]id=([a-zA-Z0-9_-]+)/)
                    || clean.match(/\/file\/d\/([a-zA-Z0-9_-]+)/)
                    || clean.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/);
                if (idMatch && idMatch[1]) {
                    clean = `https://drive.google.com/thumbnail?id=${idMatch[1]}&sz=w600`;
                }
            }
            return clean;
        })
        .filter(url => url && (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:image/')));
}

/**
 * ดึง URL ภาพตัวอย่างแรกของครุภัณฑ์ที่ถูกต้อง (หากไม่มีหรือไม่ถูกต้องจะส่งคืน null)
 */
function getAssetThumbnailUrl(item) {
    const validImages = sanitizeImageUrls(item ? item.images : null);
    return validImages.length > 0 ? validImages[0] : null;
}

/**
 * สร้างรหัสครุภัณฑ์อัตโนมัติ (ต่อจากเลขรหัสล่าสุดที่มีอยู่ในระบบ)
 */
function generateNextAssetCode() {
    const prefix = (appData.settings && appData.settings.assetCodePrefix) || 'ASSET-';
    let maxNum = 0;
    const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`^${escapedPrefix}(\\d+)$`, 'i');

    (appData.items || []).forEach(item => {
        if (item.assetCode) {
            const match = String(item.assetCode).trim().match(regex);
            if (match) {
                const num = parseInt(match[1], 10);
                if (num > maxNum) maxNum = num;
            }
        }
    });

    const nextNum = String(maxNum + 1).padStart(3, '0');
    return `${prefix}${nextNum}`;
}

/**
 * บีบอัดและย่อขนาดรูปภาพฝั่ง Client ด้วย HTML5 Canvas ก่อนอัปโหลดขึ้น Google Drive
 * ช่วยลดขนาดไฟล์ภาพถ่ายจากมือถือ (3-8 MB) เหลือ ~100-250 KB (กว้าง/สูงไม่เกิน 1200px คุณภาพ 75%)
 * ทำให้บันทึกเร็วขึ้น 5-10 เท่า และประหยัดพื้นที่ Google Drive ของโรงเรียน
 */
function compressImageFile(file, maxWidth = 1200, quality = 0.75, options = {}) {
    return new Promise((resolve, reject) => {
        if (!file || !String(file.type || '').startsWith('image/')) {
            return reject(new Error('ไฟล์ที่เลือกไม่ใช่รูปภาพ'));
        }
        const maxHeight = options.maxHeight || maxWidth;
        const preservePng = options.preservePng === true;

        const reader = new FileReader();
        reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
        reader.onload = (event) => {
            const img = new Image();
            img.onerror = () => resolve(event.target.result); // fallback ส่งไฟล์เดิม
            img.onload = () => {
                let width = img.width;
                let height = img.height;

                // ย่อสัดส่วนตามทั้งความกว้างและความสูง (รองรับภาพแนวตั้งจากมือถือ)
                const ratio = Math.min(1, maxWidth / width, maxHeight / height);
                width = Math.max(1, Math.round(width * ratio));
                height = Math.max(1, Math.round(height * ratio));

                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');

                // คงฟอร์แมต PNG เฉพาะกรณีต้องการพื้นหลังโปร่งใส (เช่น โลโก้) หรือไฟล์ PNG ขนาดเล็ก
                const keepPng = file.type === 'image/png' && (preservePng || file.size < 250 * 1024);
                if (!keepPng) {
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(0, 0, width, height);
                }
                ctx.drawImage(img, 0, 0, width, height);

                const compressedDataUrl = keepPng
                    ? canvas.toDataURL('image/png')
                    : canvas.toDataURL('image/jpeg', quality);
                resolve(compressedDataUrl);
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);
    });
}

/**
 * สร้าง HTML `<option>` สำหรับ `<select>`
 */
function generateOptions(optionsArray, selectedValue = '', valuesArray = null) {
    return optionsArray.map((opt, i) => {
        const val = valuesArray ? valuesArray[i] : opt;
        const isSelected = String(val) === String(selectedValue) ? ' selected' : '';
        return `<option value="${val}"${isSelected}>${opt}</option>`;
    }).join('');
}

/**
 * เติมรายการ `<option>` ลงใน Element `<select>`
 */
function populateSelect(selector, options, placeholder = '', values = null) {
    const $select = $(selector);
    $select.empty();
    if (placeholder) $select.append(`<option value="">-- ${placeholder} --</option>`);
    options.forEach((opt, i) => $select.append(`<option value="${values ? values[i] : opt}">${opt}</option>`));
}

/**
 * สร้างและดาวน์โหลดไฟล์ PDF จากข้อมูล Base64
 */
function downloadPdfFromBase64(base64, filename) {
    const byteCharacters = atob(base64);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: 'application/pdf' });
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

/**
 * แสดงสถานะกำลังโหลด (Spinner + ล็อกปุ่ม) ภายในปุ่มกดโดยตรง และคืนค่าปุ่มเดิมเมื่อโหลดเสร็จ
 * @param {string|HTMLElement|jQuery} btn - Selector หรือ Element ของปุ่ม
 * @param {boolean} isLoading - true = แสดงสถานะกำลังโหลด, false = คืนค่าปกติ
 * @param {string} loadingText - ข้อความระหว่างโหลด (เว้นว่างสำหรับปุ่มที่มีแต่ไอคอน)
 */
function setButtonLoading(btn, isLoading, loadingText = 'กำลังดำเนินการ...') {
    if (!btn) return;
    const $btn = $(btn);
    if (!$btn.length) return;

    if (isLoading) {
        if (!$btn.data('orig-html')) {
            $btn.data('orig-html', $btn.html());
        }
        const spinnerSvg = `
            <svg class="animate-spin w-4 h-4 flex-shrink-0 inline-block" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>`;
        const innerHtml = loadingText
            ? `<span class="inline-flex items-center justify-center gap-2">${spinnerSvg}<span>${loadingText}</span></span>`
            : spinnerSvg;

        $btn.prop('disabled', true)
            .addClass('opacity-75 cursor-wait')
            .html(innerHtml);
    } else {
        const origHtml = $btn.data('orig-html');
        if (origHtml !== undefined) {
            $btn.html(origHtml).removeData('orig-html');
        }
        $btn.prop('disabled', false).removeClass('opacity-75 cursor-wait');
        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }
    }
}

/**
 * แยกข้อมูลจาก description กรณีเป็นรายการไม่มีเลขครุภัณฑ์ ปลอดภัยต่อทุกชนิดข้อมูล (Null-safe & String-safe)
 * รูปแบบ: [รายการ: ... | สถานที่: ...] รายละเอียดอาการ
 */
function parseRepairDescription(description) {
    const text = (description != null && description !== '') ? String(description).trim() : '';
    const match = text.match(/^\[รายการ:\s*(.*?)\s*\|\s*สถานที่:\s*(.*?)\]\s*\n?([\s\S]*)$/);
    if (match) {
        return {
            hasCustomHeader: true,
            itemName: match[1].trim(),
            location: match[2].trim(),
            cleanDescription: match[3].trim() || text
        };
    }
    return {
        hasCustomHeader: false,
        itemName: '',
        location: '',
        cleanDescription: text || '-'
    };
}

/**
 * สกัดรหัสครุภัณฑ์หรือ ID จากข้อมูลที่สแกนได้จาก QR Code
 * รองรับทั้ง:
 * 1) ป้าย QR Code ชุดใหม่ที่เป็น URL เต็ม (เช่น https://.../?asset=ASSET-001 หรือ #/?asset=ASSET-001)
 * 2) ป้าย QR Code ชุดเก่าที่เป็นรหัสครุภัณฑ์หรือ ID ล้วน (เช่น ASSET-001 หรือ 1732512345)
 */
function extractAssetCodeFromQr(rawText) {
    if (rawText === null || rawText === undefined) return '';
    const text = String(rawText).trim();
    if (!text) return '';

    // ตรวจสอบกรณีเป็น URL หรือมีพารามิเตอร์ ?asset=...
    if (text.includes('asset=') || text.includes('code=') || text.includes('id=') || /^https?:\/\//i.test(text)) {
        try {
            // ลองแปลงด้วย URL Object
            const urlObj = new URL(text, window.location.origin);
            const fromSearch = urlObj.searchParams.get('asset') || urlObj.searchParams.get('assetCode') || urlObj.searchParams.get('code') || urlObj.searchParams.get('id');
            if (fromSearch) return decodeURIComponent(fromSearch).trim();

            // ตรวจสอบใน Hash (เช่น #/?asset=ASSET-001)
            if (urlObj.hash && urlObj.hash.includes('?')) {
                const hashQuery = urlObj.hash.split('?')[1];
                const hashParams = new URLSearchParams(hashQuery);
                const fromHash = hashParams.get('asset') || hashParams.get('assetCode') || hashParams.get('code') || hashParams.get('id');
                if (fromHash) return decodeURIComponent(fromHash).trim();
            }
        } catch (e) {
            // Fallback ใช้ Regex ดึงค่าพารามิเตอร์
        }
        const match = text.match(/[?&#](?:asset|assetCode|code|id)=([^&#\s]+)/i);
        if (match && match[1]) {
            try {
                return decodeURIComponent(match[1]).trim();
            } catch (err) {
                return match[1].trim();
            }
        }
    }

    return text;
}

/**
 * ค้นหาครุภัณฑ์จากข้อความที่สแกนได้จาก QR Code (ทั้งป้ายชุดเก่าที่เป็น ID/รหัส และป้ายชุดใหม่ที่เป็น URL) หรือคำค้นหา
 */
function findAssetByQrOrQuery(rawInput, exactOnly = false) {
    const extracted = extractAssetCodeFromQr(rawInput);
    const q = String(extracted || '').trim().toLowerCase();
    if (!q || !appData || !Array.isArray(appData.items)) return null;

    const activeItems = appData.items.filter(i => String(i.isDeleted).toLowerCase() !== 'true');

    // 1. ค้นหาแบบตรงตัวจาก assetCode หรือ id ก่อน (สำคัญมากสำหรับป้าย QR ชุดเก่าที่เก็บ id หรือ assetCode)
    const exactMatch = activeItems.find(i =>
        String(i.assetCode || '').trim().toLowerCase() === q ||
        String(i.id || '').trim().toLowerCase() === q
    );
    if (exactMatch) return exactMatch;

    if (exactOnly) return null;

    // 2. ค้นหาแบบบางส่วนจากรหัสครุภัณฑ์หรือชื่อครุภัณฑ์
    return activeItems.find(i =>
        String(i.assetCode || '').toLowerCase().includes(q) ||
        String(i.assetName || '').toLowerCase().includes(q)
    ) || null;
}

/**
 * ดึง Base URL ของเว็บไซต์สำหรับนำไปสร้าง QR Code สติกเกอร์ให้สแกนได้จากทุกแอป (LINE, กล้องมือถือ ฯลฯ)
 */
function getPublicBaseUrl(customOverride = '') {
    let base = (customOverride || '').trim();
    if (!base && typeof appData !== 'undefined' && appData.settings && appData.settings.publicBaseUrl) {
        base = String(appData.settings.publicBaseUrl).trim();
    }
    if (!base) {
        base = (localStorage.getItem('SMARTKURU_PUBLIC_BASE_URL') || '').trim();
    }
    if (!base) {
        base = `${window.location.origin}${window.location.pathname}`;
    }
    // ลบ query string หรือ hash ที่อาจติดมาด้วย
    base = base.split('?')[0].split('#')[0];
    return base;
}

/**
 * สร้างลิงก์ URL เต็มสำหรับฝังลงใน QR Code ครุภัณฑ์ เพื่อให้ใช้แอป LINE หรือกล้องมือถือสแกนเปิดดูข้อมูลและแจ้งซ่อมได้ทันที
 */
function buildAssetQrUrl(assetOrCode, customBaseUrl = '') {
    let code = '';
    if (assetOrCode && typeof assetOrCode === 'object') {
        code = assetOrCode.assetCode || assetOrCode.id || '';
    } else {
        code = String(assetOrCode || '').trim();
    }
    const baseUrl = getPublicBaseUrl(customBaseUrl);
    if (!code) return baseUrl;
    return `${baseUrl}?asset=${encodeURIComponent(code)}`;
}
