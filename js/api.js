// ==========================================================================
// js/api.js - จัดการการเชื่อมต่อกับ Google Apps Script Web App API และระบบ Login
// ==========================================================================

/**
 * ดึง URL ของ API (รองรับทั้ง Google Apps Script Web App URL และ Cloudflare Workers Proxy / Custom Proxy URL)
 */
function getGasApiUrl() {
    if (typeof DEFAULT_GAS_API_URL === 'string' && /^https?:\/\//i.test(DEFAULT_GAS_API_URL.trim())) {
        return DEFAULT_GAS_API_URL.trim();
    }
    const savedUrl = localStorage.getItem('SMARTKURU_GAS_API_URL');
    if (savedUrl && /^https?:\/\//i.test(savedUrl.trim())) {
        return savedUrl.trim();
    }
    return '';
}

/**
 * เปิดหน้าต่างตั้งค่า URL ของ API (รองรับทั้ง Google Apps Script และ Cloudflare Workers Proxy)
 */
async function promptForGasApiUrl() {
    const currentUrl = getGasApiUrl();
    const { value: url } = await Swal.fire({
        title: 'ตั้งค่าเชื่อมต่อ API (GAS / Cloudflare Proxy)',
        html: `
            <p class="text-sm text-gray-600 text-left mb-3">
                กรุณาวาง <strong>Web App URL</strong> ของ Google Apps Script หรือ <strong>Cloudflare Workers Proxy URL</strong><br>
                <span class="text-xs text-gray-400">(หรือแก้ไขถาวรได้ที่ตัวแปร <code>DEFAULT_GAS_API_URL</code> ในไฟล์ <code>js/config.js</code>)</span>
            </p>
        `,
        input: 'url',
        inputValue: currentUrl,
        inputPlaceholder: 'https://smartkuru-api.xxx.workers.dev หรือ https://script.google.com/macros/s/.../exec',
        showCancelButton: currentUrl !== '',
        confirmButtonText: 'บันทึกและเชื่อมต่อ',
        cancelButtonText: 'ยกเลิก',
        inputValidator: (value) => {
            if (!value || !/^https?:\/\//i.test(value.trim())) {
                return 'กรุณาระบุ URL ที่ถูกต้อง (เริ่มต้นด้วย https:// หรือ http://)';
            }
        }
    });

    if (url) {
        localStorage.setItem('SMARTKURU_GAS_API_URL', url.trim());
        dataService.init();
    }
}

const AUTH_TOKEN_STORAGE_KEY = 'SMARTKURU_AUTH_TOKEN';

function getAuthToken() {
    return sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY) || '';
}

function setAuthToken(token) {
    if (token) {
        sessionStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    }
}

function clearAuthToken() {
    sessionStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
}

/**
 * อัปเดตข้อความ Footer ทั้งหน้า Public Home และหน้าภายในระบบตามข้อมูลโรงเรียนที่ตั้งค่าไว้
 */
function renderSchoolFooters(settings) {
    const s = settings || (typeof appData !== 'undefined' && appData.settings) || {};
    const safeStr = (v) => (v === undefined || v === null) ? '' : String(v).trim();
    const thaiYear = new Date().getFullYear() + 543;
    const orgName = safeStr(s.organizationName) || 'สถานศึกษา';
    const agencyName = safeStr(s.agencyName);
    const address = safeStr(s.schoolAddress);
    const phone = safeStr(s.schoolPhone);
    const email = safeStr(s.schoolEmail);

    const line1 = agencyName ? `© ${thaiYear} ${orgName} • ${agencyName}` : `© ${thaiYear} ${orgName}`;
    const contactParts = [];
    if (address) contactParts.push(address);
    if (phone) contactParts.push(`โทร. ${phone}`);
    if (email) contactParts.push(`อีเมล: ${email}`);
    const line2 = contactParts.join(' | ');

    const creditHtml = `ระบบทะเบียนและบริหารจัดการครุภัณฑ์ดิจิทัล SmartKuru By <a href="https://www.facebook.com/Krunoiedu" target="_blank" rel="noopener noreferrer" class="text-blue-600 hover:underline font-semibold">ครูน้อยสร้างสื่อ</a>`;
    const footerHtml = `
        <div class="font-semibold text-slate-700">${line1}</div>
        ${line2 ? `<div class="text-[11px] text-slate-500">${line2}</div>` : ''}
        <div class="text-[10.5px] text-slate-400">${creditHtml}</div>
    `;

    try {
        localStorage.setItem('SMARTKURU_SCHOOL_FOOTER_DATA', JSON.stringify({ line1, line2 }));
    } catch (e) {}

    $('#publicSchoolFooter, #loginSchoolFooter').html(footerHtml);

    const $appFooter = $('#appSchoolFooter');
    if ($appFooter.length) {
        $appFooter.html(`
            <div class="w-full flex flex-col sm:flex-row items-center justify-between gap-1 text-center sm:text-left">
                <div class="flex flex-wrap items-center justify-center sm:justify-start gap-x-2">
                    <span class="font-semibold text-slate-600">${line1}</span>
                    ${line2 ? `<span class="text-slate-400">${line2}</span>` : ''}
                </div>
                <span class="text-slate-400 whitespace-nowrap">${creditHtml}</span>
            </div>
        `);
    }

    // แสดงโลโก้โรงเรียนบน Sidebar มุมซ้ายบน (หากมีการตั้งค่าโลโก้ไว้)
    const rawLogo = safeStr(s.logoUrl);
    const sanitizedLogos = (rawLogo && typeof sanitizeImageUrls === 'function') ? sanitizeImageUrls([rawLogo]) : [];
    const resolvedLogo = sanitizedLogos[0] || rawLogo;
    const $sbLogo = $('#sidebarSchoolLogo');
    const $sbIcon = $('#sidebarDefaultIcon');
    const $sbBox = $('#sidebarLogoBox');
    if ($sbLogo.length && resolvedLogo) {
        $sbLogo.attr('src', resolvedLogo).removeClass('hidden');
        $sbIcon.addClass('hidden');
        $sbBox.removeClass('bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/20')
              .addClass('bg-white border border-slate-200 p-1 shadow-xs');
    } else if ($sbLogo.length) {
        $sbLogo.addClass('hidden').attr('src', '');
        $sbIcon.removeClass('hidden');
        $sbBox.removeClass('bg-white border border-slate-200 p-1 shadow-xs')
              .addClass('bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/20');
    }
}

/**
 * ฟังก์ชันกลางสำหรับเรียก Google Apps Script API ด้วย fetch()
 * ใช้ Content-Type: text/plain;charset=utf-8 เพื่อหลีกเลี่ยง CORS Preflight บน GitHub Pages
 * แนบ Auth Token (HMAC-SHA256) อัตโนมัติทุกคำขอเพื่อยืนยันตัวตนฝั่ง Backend
 */
async function callGasApi(action, payload = {}) {
    // กรณีถ้ารันอยู่ในสภาพแวดล้อม Google Apps Script เดิม (เผื่อทดสอบใน GAS)
    if (typeof google !== 'undefined' && google.script && google.script.run) {
        return new Promise((resolve, reject) => {
            const runner = google.script.run
                .withSuccessHandler(res => resolve(typeof res === 'string' ? JSON.parse(res) : res))
                .withFailureHandler(err => reject(err));

            const payloadStr = JSON.stringify(payload);
            switch (action) {
                case 'getAllData': runner.getAllData(); break;
                case 'loginUser': runner.loginUser(payloadStr); break;
                case 'createRecord': runner.createRecord(payloadStr); break;
                case 'updateRecord': runner.updateRecord(payloadStr); break;
                case 'deleteRecord': runner.deleteRecord(payloadStr); break;
                case 'saveSettings': runner.saveSettings(payloadStr); break;
                case 'createDepreciationPdf': runner.createDepreciationPdf(payloadStr); break;
                default: reject(new Error(`ไม่รู้จัก action: ${action}`));
            }
        });
    }

    const apiUrl = getGasApiUrl();
    if (!apiUrl) {
        throw new Error('NO_API_URL_CONFIGURED');
    }

    // แนบข้อมูลผู้ใช้งานปัจจุบันและ Auth Token ไปยัง API Payload อัตโนมัติ
    const finalPayload = (payload && typeof payload === 'object') ? { ...payload } : {};
    if (currentUser && !finalPayload.user) {
        finalPayload.user = {
            id: currentUser.id,
            username: currentUser.username,
            name: currentUser.name,
            role: currentUser.role
        };
    }

    const authToken = getAuthToken();

    const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
            'Content-Type': 'text/plain;charset=utf-8'
        },
        body: JSON.stringify({ action, authToken, payload: finalPayload }),
        redirect: 'follow'
    });

    if (!response.ok) {
        throw new Error(`HTTP Error ${response.status}: ${response.statusText}`);
    }

    const result = await response.json();
    if (result && result.status === 'unauthorized') {
        // กรณี Token หมดอายุหรือไม่ถูกต้อง ให้ล้างเซสชันและแจ้งให้เข้าสู่ระบบใหม่
        currentUser = null;
        sessionStorage.removeItem('loggedInUser');
        clearAuthToken();
        const err = new Error(result.message || 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
        err.code = 'UNAUTHORIZED';
        throw err;
    }
    if (result && (result.status === 'error' || result.status === 'forbidden')) {
        const err = new Error(result.message || 'เกิดข้อผิดพลาดจาก Google Apps Script');
        err.code = result.status === 'forbidden' ? 'FORBIDDEN' : 'API_ERROR';
        throw err;
    }
    return result;
}

// --- ดักจับ URL Parameters ตั้งแต่โหลดหน้าเว็บ (ก่อนถูก replaceState) เพื่อรองรับการสแกน QR Code จาก LINE / กล้องมือถือ ---
function captureInitialDeepLinkParams() {
    const result = { asset: '', scan: false, repair: '', track: '', repairId: '' };
    try {
        const searchParams = new URLSearchParams(window.location.search || '');
        let hashParams = new URLSearchParams();
        if (window.location.hash && window.location.hash.includes('?')) {
            hashParams = new URLSearchParams(window.location.hash.split('?')[1]);
        }
        const getParam = (key) => searchParams.get(key) || hashParams.get(key) || '';

        result.asset = getParam('asset') || getParam('assetCode') || getParam('code') || '';
        result.scan = getParam('scan') === '1' || getParam('scan') === 'true';
        result.repair = getParam('repair') || '';
        result.track = getParam('track') || '';
        result.repairId = getParam('repairId') || '';
    } catch (e) {
        console.warn('DeepLink parse warning:', e);
    }
    return result;
}

window._initialDeepLinkParams = captureInitialDeepLinkParams();

// --- Helper: จัดการสถานะกำลังโหลดบนปุ่มกดหน้าแรก ---
const INLINE_SPINNER_SVG = `
<svg class="animate-spin w-5 h-5 text-white flex-shrink-0" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
    <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
</svg>`.trim();

function setPublicBtnState(state) {
    const $btn = $('#goToLoginBtn');
    const $serviceBtns = $('.public-service-btn');

    if (state === 'loading') {
        $serviceBtns.prop('disabled', true).addClass('cursor-wait opacity-75').removeClass('cursor-pointer');
        if ($btn.length) {
            $btn.prop('disabled', true)
                .data('state', 'loading')
                .attr('class', 'bg-slate-400 text-white font-semibold py-3.5 px-10 rounded-xl shadow-md transition-all duration-300 flex items-center gap-2.5 text-base cursor-wait opacity-90')
                .html(`${INLINE_SPINNER_SVG}<span>กำลังโหลดข้อมูลระบบ...</span>`);
        }
    } else if (state === 'ready') {
        $serviceBtns.prop('disabled', false).removeClass('cursor-wait opacity-75').addClass('cursor-pointer');
        const repairs = (typeof appData !== 'undefined' && Array.isArray(appData.repairRequests)) ? appData.repairRequests : [];
        const activeCount = repairs.filter(r => r.status === 'รอดำเนินการ' || r.status === 'กำลังดำเนินการ').length;
        if ($('#publicPendingRepairBadge').length) {
            $('#publicPendingRepairBadge').text(activeCount > 0 ? `กำลังดำเนินการ ${activeCount} รายการ` : `ทั้งหมด ${repairs.length} รายการ`);
        }
        if ($btn.length) {
            $btn.prop('disabled', false)
                .data('state', 'ready')
                .attr('class', 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold py-3.5 px-10 rounded-xl shadow-lg shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/30 transition-all duration-200 transform hover:-translate-y-0.5 flex items-center gap-2.5 text-base cursor-pointer')
                .html(`<i data-lucide="log-in" class="w-5 h-5"></i><span>เข้าสู่ระบบสำหรับเจ้าหน้าที่</span>`);
        }
        lucide.createIcons();
    } else if (state === 'error') {
        $serviceBtns.prop('disabled', true).addClass('cursor-not-allowed opacity-60');
        if ($btn.length) {
            $btn.prop('disabled', false)
                .data('state', 'error')
                .attr('class', 'bg-amber-600 hover:bg-amber-700 text-white font-semibold py-3.5 px-10 rounded-xl shadow-lg transition-all duration-200 flex items-center gap-2.5 text-base cursor-pointer')
                .html(`<i data-lucide="refresh-cw" class="w-5 h-5"></i><span>เชื่อมต่อไม่สำเร็จ — กดเพื่อลองใหม่</span>`);
        }
        lucide.createIcons();
    }
}

// --- Data Service (CRUD & Sync) ---
const dataService = {
    init: async function () {
        if (!getGasApiUrl() && !(typeof google !== 'undefined' && google.script)) {
            $('#configApiUrlBtn').removeClass('hidden');
            setPublicBtnState('error');
            authService.init();
            await promptForGasApiUrl();
            return;
        }

        setPublicBtnState('loading');
        const hasSession = Boolean(sessionStorage.getItem('loggedInUser'));
        if (hasSession) {
            $.LoadingOverlay("show", { text: "กำลังโหลดข้อมูล..." });
        }
        try {
            const data = await callGasApi('getAllData');
            this.onDataLoaded(data);
        } catch (e) {
            setPublicBtnState('error');
            this.handleError(e);
        } finally {
            if (hasSession) {
                $.LoadingOverlay("hide");
            }
        }
    },

    onDataLoaded: function (rawData, isRefresh = false) {
        try {
            appData = typeof rawData === 'string' ? JSON.parse(rawData) : rawData;
            const requiredEntities = ['items', 'users', 'assetTypes', 'locations', 'repairRequests', 'inspectionPeriods', 'inspections', 'borrowRecords', 'transferHistory', 'maintenancePlans'];
            requiredEntities.forEach(key => {
                if (!Array.isArray(appData[key])) appData[key] = [];
            });
            if (!appData.settings) appData.settings = { assetCodePrefix: 'ASSET-' };
            if (appData.settings.numberFormat) {
                localStorage.setItem('SMARTKURU_NUMBER_FORMAT', appData.settings.numberFormat);
            }
            if (typeof renderSchoolFooters === 'function') renderSchoolFooters(appData.settings);
            // เปิดใช้งาน Event Listeners ของ UI ทันทีแม้ยังไม่ Login เพื่อให้ปุ่มแจ้งซ่อม สแกน QR และติดตามสถานะบนหน้าแรกทำงานได้ 100%
            if (typeof uiService !== 'undefined' && typeof uiService.setupEventListeners === 'function') {
                uiService.setupEventListeners();
            }
            setPublicBtnState('ready');

            if (isRefresh) {
                const orgName = (appData.settings && appData.settings.organizationName) || 'โรงเรียนประถมศึกษา';
                $('#top-bar-org').text(orgName);

                // อัปเดตหน้าปัจจุบันทันที
                const $activeLink = $('.sidebar-link.active');
                if ($activeLink.length) {
                    menuService.showView($activeLink.data('view'), $activeLink.data('entity') || null);
                } else {
                    uiService.renderDashboard();
                }

                Swal.fire({
                    toast: true,
                    position: 'top-end',
                    icon: 'success',
                    title: 'ซิงค์ข้อมูลล่าสุดเรียบร้อยแล้ว',
                    showConfirmButton: false,
                    timer: 2000
                });
            } else {
                authService.init();
                authService.handlePendingDeepLinks();
            }
        } catch (e) {
            this.handleError(e);
        }
    },

    refresh: async function () {
        setButtonLoading('#syncDataBtn', true, 'กำลังซิงค์...');
        try {
            const data = await callGasApi('getAllData');
            this.onDataLoaded(data, true);
        } catch (e) {
            this.handleError(e);
        } finally {
            setButtonLoading('#syncDataBtn', false);
        }
    },

    create: async function (entity, data, triggerBtn = null) {
        if (triggerBtn) setButtonLoading(triggerBtn, true, 'กำลังบันทึก...');
        else $.LoadingOverlay("show", { text: "กำลังบันทึก..." });
        try {
            const result = await callGasApi('createRecord', { entity, data });
            this.onRecordCreated(result);
        } catch (e) {
            this.handleError(e);
        } finally {
            if (triggerBtn) setButtonLoading(triggerBtn, false);
            else $.LoadingOverlay("hide");
        }
    },

    onRecordCreated: function (rawResult) {
        const result = typeof rawResult === 'string' ? JSON.parse(rawResult) : rawResult;
        if (!appData[result.entity]) appData[result.entity] = [];
        appData[result.entity].push(result.data);
        const entityConfig = config.entities[result.entity];
        const recName = result.data ? (result.data.assetName || result.data.name || result.data.assetCode || result.data.id) : '';
        this.recordAuditLog('เพิ่มข้อมูลใหม่', result.entity, result.data ? result.data.id : '-', `เพิ่มข้อมูล ${result.entity}: ${recName}`, false);

        if (result.entity !== 'inspections') {
            uiService.closeModal();
        }

        if (result.entity === 'items') {
            uiService.filterAndRenderAssets();
            if ($('#dashboard-view').hasClass('active')) uiService.renderDashboard();
        } else if (result.entity === 'inspections') {
            uiService.updateInspectionProgress();
        } else if (currentUser) {
            uiService.renderGenericTable(result.entity);
            if ($('#dashboard-view').hasClass('active')) uiService.renderDashboard();
        }

        // อัปเดตตัวเลขงานซ่อมบนปุ่มหน้าแรก
        setPublicBtnState('ready');

        // กรณีผู้ใช้งานทั่วไปแจ้งซ่อมโดยไม่ได้ Login
        if (result.entity === 'repairRequests' && !currentUser) {
            const repData = result.data || {};
            if (repData.reporter && repData.reporter !== 'บุคคลทั่วไป') {
                localStorage.setItem('SMARTKURU_LAST_REPORTER_NAME', repData.reporter);
            }
            const isNoCode = repData.assetId === 'ไม่มีเลขครุภัณฑ์' || !repData.assetId;
            const parsed = typeof parseRepairDescription === 'function' ? parseRepairDescription(repData.description) : { cleanDescription: repData.description || '-' };
            const assetObj = !isNoCode ? (appData.items || []).find(i => i.assetCode === repData.assetId) : null;
            const itemTitle = isNoCode
                ? (parsed.itemName || 'รายการไม่มีเลขครุภัณฑ์')
                : `${repData.assetId}${assetObj ? ' - ' + assetObj.assetName : ''}`;

            Swal.fire({
                icon: 'success',
                title: 'ส่งเรื่องแจ้งซ่อมเรียบร้อยแล้ว!',
                html: `
                    <div class="text-left text-xs bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-1.5 mt-2">
                        <div class="flex justify-between gap-2"><span class="text-slate-500">รายการ:</span><strong class="text-slate-800 text-right">${itemTitle}</strong></div>
                        <div class="flex justify-between gap-2"><span class="text-slate-500">ผู้แจ้งซ่อม:</span><strong class="text-slate-700">${repData.reporter || '-'}</strong></div>
                        <div class="flex justify-between gap-2"><span class="text-slate-500">สถานะ:</span><span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold">รอดำเนินการ</span></div>
                    </div>
                `,
                showCancelButton: true,
                confirmButtonText: 'ติดตามสถานะการแจ้งซ่อม',
                cancelButtonText: 'เสร็จสิ้น',
                confirmButtonColor: '#059669'
            }).then((res) => {
                if (res.isConfirmed && typeof uiService !== 'undefined') {
                    const searchKey = !isNoCode ? repData.assetId : (parsed.itemName || repData.reporter || '');
                    uiService.openPublicTrackRepairModal(searchKey);
                }
            });
            return;
        }

        // เชื่อมโยงสถานะแจ้งซ่อม -> สถานะครุภัณฑ์อัตโนมัติ (สำหรับเจ้าหน้าที่ที่เข้าสู่ระบบ)
        if (result.entity === 'repairRequests' && result.data && result.data.assetId) {
            const assetIdx = appData.items.findIndex(i => i.assetCode === result.data.assetId);
            if (assetIdx > -1 && appData.items[assetIdx].assetStatus !== 'อยู่ระหว่างซ่อม') {
                Swal.fire({
                    title: 'บันทึกรายการแจ้งซ่อมแล้ว!',
                    text: `ต้องการอัปเดตสถานะของครุภัณฑ์ "${appData.items[assetIdx].assetName}" เป็น "อยู่ระหว่างซ่อม" ด้วยหรือไม่?`,
                    icon: 'question',
                    showCancelButton: true,
                    confirmButtonText: 'ใช่, อัปเดตสถานะ',
                    cancelButtonText: 'ไม่ต้อง'
                }).then((res) => {
                    if (res.isConfirmed) {
                        this.update('items', assetIdx, { assetStatus: 'อยู่ระหว่างซ่อม' });
                    }
                });
                return;
            }
        }

        Swal.fire('สำเร็จ!', `บันทึกข้อมูล${entityConfig.name}เรียบร้อยแล้ว`, 'success');
    },

    update: async function (entity, index, data, triggerBtn = null) {
        if (triggerBtn) setButtonLoading(triggerBtn, true, 'กำลังอัปเดต...');
        else $.LoadingOverlay("show", { text: "กำลังอัปเดต..." });
        try {
            const id = appData[entity][index].id;
            const originalItem = appData[entity][index];
            const updatedData = { ...originalItem, ...data };
            const result = await callGasApi('updateRecord', { entity, id, data: updatedData });
            this.onRecordUpdated(result);
        } catch (e) {
            this.handleError(e);
        } finally {
            if (triggerBtn) setButtonLoading(triggerBtn, false);
            else $.LoadingOverlay("hide");
        }
    },

    onRecordUpdated: function (rawResult) {
        const result = typeof rawResult === 'string' ? JSON.parse(rawResult) : rawResult;
        const index = appData[result.entity].findIndex(item => item.id === result.data.id);
        if (index > -1) appData[result.entity][index] = result.data;
        const entityConfig = config.entities[result.entity];
        const recName = result.data ? (result.data.assetName || result.data.name || result.data.assetCode || result.data.id) : '';
        this.recordAuditLog('แก้ไขข้อมูล', result.entity, result.data ? result.data.id : '-', `แก้ไขข้อมูล ${result.entity}: ${recName}`, false);

        uiService.closeModal();

        if (result.entity === 'items') {
            uiService.filterAndRenderAssets();
            if ($('#dashboard-view').hasClass('active')) uiService.renderDashboard();
        } else if (result.entity === 'users' && $('#generic-management-view').hasClass('active')) {
            uiService.renderGenericTable('users');
        } else if (result.entity !== 'users') {
            uiService.renderGenericTable(result.entity);
            if ($('#dashboard-view').hasClass('active')) uiService.renderDashboard();
        }

        // เชื่อมโยงสถานะแจ้งซ่อม "ซ่อมเสร็จสิ้น" -> อัปเดตสถานะครุภัณฑ์กลับเป็น "ใช้งานปกติ"
        if (result.entity === 'repairRequests' && result.data && result.data.status === 'ซ่อมเสร็จสิ้น') {
            const assetIdx = appData.items.findIndex(i => i.assetCode === result.data.assetId);
            if (assetIdx > -1 && appData.items[assetIdx].assetStatus !== 'ใช้งานปกติ') {
                Swal.fire({
                    title: 'อัปเดตงานซ่อมเสร็จสิ้นแล้ว!',
                    text: `ต้องการเปลี่ยนสถานะครุภัณฑ์ "${appData.items[assetIdx].assetName}" กลับเป็น "ใช้งานปกติ" หรือไม่?`,
                    icon: 'question',
                    showCancelButton: true,
                    confirmButtonText: 'ใช่, ใช้งานปกติ',
                    cancelButtonText: 'คงสถานะเดิม'
                }).then((res) => {
                    if (res.isConfirmed) {
                        this.update('items', assetIdx, { assetStatus: 'ใช้งานปกติ' });
                    }
                });
                return;
            }
        }

        Swal.fire('สำเร็จ!', `อัปเดตข้อมูล${entityConfig.name}เรียบร้อยแล้ว`, 'success');
    },

    delete: async function (entity, index, triggerBtn = null, isPermanent = false) {
        if (triggerBtn) setButtonLoading(triggerBtn, true, '');
        else $.LoadingOverlay("show", { text: isPermanent ? "กำลังลบถาวร..." : "กำลังย้ายไปถังขยะ..." });
        try {
            const id = appData[entity][index].id;
            const result = await callGasApi('deleteRecord', { entity, id, isPermanent, user: currentUser });
            this.onRecordDeleted(result);
        } catch (e) {
            this.handleError(e);
        } finally {
            if (triggerBtn) setButtonLoading(triggerBtn, false);
            else $.LoadingOverlay("hide");
        }
    },

    restore: async function (entity, index, triggerBtn = null) {
        if (triggerBtn) setButtonLoading(triggerBtn, true, 'กำลังกู้คืน...');
        else $.LoadingOverlay("show", { text: "กำลังกู้คืนข้อมูล..." });
        try {
            const id = appData[entity][index].id;
            const result = await callGasApi('restoreRecord', { entity, id, user: currentUser });
            this.onRecordRestored(result);
        } catch (e) {
            this.handleError(e);
        } finally {
            if (triggerBtn) setButtonLoading(triggerBtn, false);
            else $.LoadingOverlay("hide");
        }
    },

    onRecordDeleted: function (rawResult) {
        const result = typeof rawResult === 'string' ? JSON.parse(rawResult) : rawResult;
        const index = appData[result.entity].findIndex(item => item.id === result.id);
        const entityConfig = config.entities[result.entity];

        if (result.isSoftDeleted) {
            if (index > -1) {
                appData[result.entity][index].isDeleted = 'true';
                appData[result.entity][index].deletedAt = new Date().toISOString();
                appData[result.entity][index].deletedBy = currentUser ? currentUser.name : 'System';
            }
            Swal.fire('ย้ายไปถังขยะแล้ว', `ข้อมูลถูกย้ายไปยังถังขยะเรียบร้อย (สามารถกู้คืนได้)`, 'success');
        } else {
            if (index > -1) appData[result.entity].splice(index, 1);
            Swal.fire('ลบถาวรแล้ว!', `${entityConfig ? entityConfig.name : 'ข้อมูล'}ถูกลบออกจากระบบเรียบร้อยแล้ว`, 'success');
        }

        if (result.entity === 'items') {
            uiService.filterAndRenderAssets();
            if ($('#dashboard-view').hasClass('active')) uiService.renderDashboard();
        } else {
            uiService.renderGenericTable(result.entity);
            if ($('#dashboard-view').hasClass('active')) uiService.renderDashboard();
        }
    },

    onRecordRestored: function (rawResult) {
        const result = typeof rawResult === 'string' ? JSON.parse(rawResult) : rawResult;
        const index = appData[result.entity].findIndex(item => item.id === result.id);
        if (index > -1) {
            appData[result.entity][index].isDeleted = 'false';
            delete appData[result.entity][index].deletedAt;
            delete appData[result.entity][index].deletedBy;
        }
        Swal.fire('กู้คืนสำเร็จ!', `กู้คืนรายการกลับสู่ทะเบียนเรียบร้อยแล้ว`, 'success');
        if (result.entity === 'items') {
            uiService.filterAndRenderAssets();
            if ($('#dashboard-view').hasClass('active')) uiService.renderDashboard();
        } else {
            uiService.renderGenericTable(result.entity);
        }
    },

    recordAuditLog: function (action, entity, recordId, details, dispatchToServer = true) {
        const entry = {
            id: 'LOG-' + Date.now().toString(36) + Math.random().toString(36).substr(2, 4),
            timestamp: new Date().toISOString(),
            username: currentUser ? (currentUser.username || currentUser.name || 'System') : 'System',
            userFullName: currentUser ? (currentUser.name || currentUser.username) : 'System',
            role: currentUser ? (currentUser.role || '-') : '-',
            action: action,
            entity: entity || '-',
            recordId: recordId || '-',
            details: details || ''
        };
        if (!Array.isArray(appData.auditLogs)) appData.auditLogs = [];
        appData.auditLogs.unshift(entry);
        if (dispatchToServer) {
            callGasApi('logAuditAction', entry).catch(e => console.warn('Audit log dispatch error', e));
        }
    },

    addLog: function (assetIndex, logMessage, triggerBtn = null) {
        const asset = appData.items[assetIndex];
        if (asset) {
            const logEntry = `${new Date().toISOString().slice(0, 10)} โดย ${currentUser.name}: ${logMessage}`;
            if (!Array.isArray(asset.transferLogs)) asset.transferLogs = [];
            const updatedLogs = [...asset.transferLogs, logEntry];
            this.update('items', assetIndex, { transferLogs: updatedLogs }, triggerBtn);
        }
    },

    saveSettings: async function (settingsData, triggerBtn = null) {
        if (triggerBtn) setButtonLoading(triggerBtn, true, 'กำลังบันทึกการตั้งค่า...');
        else $.LoadingOverlay("show", { text: "กำลังบันทึกการตั้งค่าและอัปโหลดโลโก้..." });
        try {
            const rawRes = await callGasApi('saveSettings', settingsData);
            const res = typeof rawRes === 'string' ? JSON.parse(rawRes) : rawRes;
            const savedSettings = (res && res.settings) ? res.settings : settingsData;
            appData.settings = savedSettings;

            // อัปเดตชื่อโรงเรียนและโลโก้บนหน้าจอทันที
            const orgName = savedSettings.organizationName || 'โรงเรียนประถมศึกษา';
            $('#top-bar-org').text(orgName);
            $('#public-view-subtitle').text(`สำหรับทะเบียนครุภัณฑ์ใน ${orgName}`);
            if (savedSettings.logoUrl) {
                $('#public-view-logo').attr('src', savedSettings.logoUrl);
                $('#settingsLogoPreview').attr('src', savedSettings.logoUrl);
                $('#logoUrl').val(savedSettings.logoUrl);
            }
            $('#logoFileInput').val('');
            $('#logoFileName').text('อัปโหลดและบันทึกเรียบร้อยแล้ว');

            Swal.fire('สำเร็จ!', 'บันทึกการตั้งค่าและข้อมูลโรงเรียนเรียบร้อยแล้ว', 'success');
            this.recordAuditLog('แก้ไขการตั้งค่า', 'settings', 'system', `อัปเดตการตั้งค่าระบบและข้อมูลสถานศึกษา (${savedSettings.organizationName || '-'})`, false);
        } catch (e) {
            this.handleError(e);
        } finally {
            if (triggerBtn) setButtonLoading(triggerBtn, false);
            else $.LoadingOverlay("hide");
        }
    },

    handleError: function (error) {
        $.LoadingOverlay("hide");
        console.error('เกิดข้อผิดพลาดจาก Server:', error);
        if (error && error.message === 'NO_API_URL_CONFIGURED') {
            promptForGasApiUrl();
            return;
        }
        if (error && error.code === 'UNAUTHORIZED') {
            Swal.fire({
                title: 'เซสชันหมดอายุ',
                text: error.message || 'กรุณาเข้าสู่ระบบใหม่อีกครั้งเพื่อดำเนินการต่อ',
                icon: 'warning',
                confirmButtonText: 'เข้าสู่ระบบใหม่'
            }).then(() => {
                authService.showLoginView();
            });
            return;
        }
        if (error && error.code === 'FORBIDDEN') {
            Swal.fire('ไม่ได้รับอนุญาต', error.message || 'คุณไม่มีสิทธิ์ในการดำเนินการนี้', 'error');
            return;
        }
        Swal.fire({
            title: 'ข้อผิดพลาดในการเชื่อมต่อ',
            text: `เกิดข้อผิดพลาดในการสื่อสารกับเซิร์ฟเวอร์: ${error.message || error}`,
            icon: 'error',
            showCancelButton: true,
            confirmButtonText: 'ตกลง',
            cancelButtonText: 'ตั้งค่า API URL ใหม่'
        }).then((res) => {
            if (res.dismiss === Swal.DismissReason.cancel) {
                promptForGasApiUrl();
            }
        });
    }
};

// --- Authentication Service ---
const authService = {
    _listenersInitialized: false,

    init: function () {
        // อ่านค่า Deep Link ล่าสุดอีกครั้งเผื่อมีการเปลี่ยน URL ก่อน init
        const latestParams = captureInitialDeepLinkParams();
        if (latestParams.asset || latestParams.scan || latestParams.repair || latestParams.track || latestParams.repairId) {
            window._initialDeepLinkParams = latestParams;
        }
        if (window.location.search) {
            window.history.replaceState({}, document.title, window.location.pathname + (window.location.hash || ''));
        }
        this.setupEventListeners();
        const storedUser = sessionStorage.getItem('loggedInUser');
        if (storedUser) {
            currentUser = JSON.parse(storedUser);
            this.showAppView();
        } else {
            this.showPublicView();
        }
    },

    /**
     * เปิดหน้าต่างข้อมูลครุภัณฑ์ / แจ้งซ่อม / ติดตามงานซ่อม อัตโนมัติเมื่อสแกน QR Code จาก LINE หรือกล้องมือถือ
     */
    handlePendingDeepLinks: function () {
        const params = window._initialDeepLinkParams;
        if (!params) return;
        window._initialDeepLinkParams = null;

        if (params.asset) {
            setTimeout(() => {
                if (typeof uiService !== 'undefined' && typeof uiService.openPublicAssetCheckModal === 'function') {
                    uiService.openPublicAssetCheckModal(params.asset, false);
                }
            }, 250);
        } else if (params.scan) {
            setTimeout(() => {
                if (typeof uiService !== 'undefined' && typeof uiService.openPublicAssetCheckModal === 'function') {
                    uiService.openPublicAssetCheckModal('', true);
                }
            }, 250);
        } else if (params.repair) {
            setTimeout(() => {
                if (typeof uiService !== 'undefined' && typeof uiService.openPublicRepairModal === 'function') {
                    const prefill = (params.repair === '1' || params.repair === 'true') ? '' : params.repair;
                    uiService.openPublicRepairModal(prefill);
                }
            }, 250);
        } else if (params.track) {
            setTimeout(() => {
                if (typeof uiService !== 'undefined' && typeof uiService.openPublicTrackRepairModal === 'function') {
                    const prefill = (params.track === '1' || params.track === 'true') ? '' : params.track;
                    uiService.openPublicTrackRepairModal(prefill);
                }
            }, 250);
        } else if (params.repairId) {
            setTimeout(() => {
                if (typeof uiService !== 'undefined' && typeof uiService.openRepairForUpdate === 'function') {
                    uiService.openRepairForUpdate(params.repairId);
                }
            }, 350);
        }
    },

    // ฟังก์ชันอัปเดต Footer ข้อมูลโรงเรียนทั้งหน้า Public และหน้าภายในระบบ
    renderSchoolFooters: function (s) {
        if (typeof renderSchoolFooters === 'function') renderSchoolFooters(s);
    },

    login: async function (username, password) {
        const $submitBtn = $('#loginSubmitBtn');
        $submitBtn.prop('disabled', true).html(`${INLINE_SPINNER_SVG}<span>กำลังตรวจสอบข้อมูล...</span>`);
        try {
            const user = await callGasApi('loginUser', { username, password });
            this.onLoginSuccess(user);
        } catch (e) {
            dataService.handleError(e);
        } finally {
            $submitBtn.prop('disabled', false).html(`<span>เข้าสู่ระบบ</span><i data-lucide="arrow-right" class="w-4 h-4"></i>`);
            lucide.createIcons();
        }
    },

    onLoginSuccess: async function (rawUser) {
        let user = rawUser;
        if (typeof rawUser === 'string') {
            try {
                user = JSON.parse(rawUser);
            } catch (e) {
                user = null;
            }
        }
        if (user && user.id) {
            if (user.authToken) {
                setAuthToken(user.authToken);
                delete user.authToken;
            }
            currentUser = user;
            sessionStorage.setItem('loggedInUser', JSON.stringify(currentUser));

            // เข้าหน้า Dashboard ทันทีโดยไม่ต้องรอโหลดข้อมูลทั้งระบบซ้ำ (ลดเวลารอลง 3-6 วินาที)
            this.showAppView();

            Swal.fire({
                toast: true,
                position: 'top-end',
                icon: 'success',
                title: `ยินดีต้อนรับ ${currentUser.name || currentUser.username}`,
                showConfirmButton: false,
                timer: 2000,
                timerProgressBar: true
            });

            // ซิงค์ข้อมูลสิทธิ์เฉพาะผู้ใช้ (users และ auditLogs) แบบเบื้องหลัง (Non-blocking)
            callGasApi('getAllData')
                .then(securedData => {
                    const parsed = typeof securedData === 'string' ? JSON.parse(securedData) : securedData;
                    if (parsed && typeof parsed === 'object') {
                        appData = parsed;
                        ['items', 'users', 'assetTypes', 'locations', 'repairRequests', 'inspectionPeriods', 'inspections', 'borrowRecords', 'transferHistory', 'maintenancePlans', 'auditLogs'].forEach(key => {
                            if (!Array.isArray(appData[key])) appData[key] = [];
                        });
                        if (!appData.settings) appData.settings = { assetCodePrefix: 'ASSET-' };
                        // อัปเดตหน้าปัจจุบันทันทีหากผู้ใช้กดเข้าไปที่หน้า users หรือ auditLogs ระหว่างรอ
                        const activeHash = window.location.hash || '';
                        if (activeHash.includes('entity=users') && typeof uiService.prepareGenericView === 'function') {
                            uiService.prepareGenericView('users');
                        } else if (activeHash.includes('audit-logs') && typeof uiService.renderAuditLogsView === 'function') {
                            uiService.renderAuditLogsView();
                        }
                    }
                })
                .catch(syncErr => {
                    console.warn('Background post-login sync warning:', syncErr);
                });
        } else {
            Swal.fire('เข้าระบบไม่สำเร็จ', 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', 'error');
        }
    },

    logout: function () {
        Swal.fire({
            title: 'ออกจากระบบ?',
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'ใช่',
            cancelButtonText: 'ยกเลิก'
        }).then((result) => {
            if (result.isConfirmed) {
                currentUser = null;
                sessionStorage.removeItem('loggedInUser');
                clearAuthToken();
                // ล้างข้อมูลอ่อนไหวออกจากหน่วยความจำฝั่ง Client
                if (appData) {
                    appData.users = [];
                    appData.auditLogs = [];
                }
                this.showPublicView();
                Swal.fire('ออกจากระบบแล้ว', '', 'success');
            }
        });
    },

    showPublicView: function () {
        $('#public-view').removeClass('hidden').addClass('flex');
        $('#login-view').addClass('hidden').removeClass('flex');
        $('#app-view').addClass('hidden').removeClass('flex');

        if (window.location.hash !== '#/components/public-login.html') {
            window.history.replaceState({}, document.title, window.location.pathname + '#/components/public-login.html');
        }

        const orgName = (appData.settings && appData.settings.organizationName) || 'โรงเรียนประถมศึกษา';
        $('#public-view-subtitle').text(`สำหรับทะเบียนครุภัณฑ์ใน ${orgName}`);

        const logoUrl = (appData.settings && appData.settings.logoUrl) || 'https://cdn-icons-png.flaticon.com/512/2897/2897785.png';
        $('#public-view-logo').attr('src', logoUrl);
    },

    showLoginView: function () {
        $('#login-view').removeClass('hidden').addClass('flex');
        $('#public-view').addClass('hidden').removeClass('flex');
        $('#app-view').addClass('hidden').removeClass('flex');
        window.history.replaceState({}, document.title, window.location.pathname + '#/components/public-login.html?mode=login');

        // อัปเดตโลโก้ ชื่อโรงเรียน และสังกัดในหน้า Login จาก settings
        const s = appData.settings || {};
        $('#login-view-logo').attr('src', s.logoUrl || 'https://cdn-icons-png.flaticon.com/512/2897/2897785.png');
        $('#login-view-org').text(s.organizationName || 'โรงเรียนประถมศึกษา');
        $('#login-view-agency').text(s.agencyName || 'ระบบบริหารจัดการทะเบียนครุภัณฑ์');

        if ($('#login-form')[0]) $('#login-form')[0].reset();

        // โหลดชื่อผู้ใช้ที่เคยกด "จำชื่อผู้ใช้" ไว้
        const remembered = localStorage.getItem('SMARTKURU_REMEMBERED_USERNAME');
        if (remembered) {
            $('#username').val(remembered);
            $('#rememberUsername').prop('checked', true);
            setTimeout(() => $('#password').focus(), 100);
        } else {
            setTimeout(() => $('#username').focus(), 100);
        }

        // รีเซ็ตช่องรหัสผ่านเป็นแบบซ่อน
        $('#password').attr('type', 'password');
        $('#togglePasswordBtn').html('<i data-lucide="eye" class="w-4 h-4"></i>');
        lucide.createIcons();
    },

    showAppView: function () {
        if (window.location.search) {
            window.history.replaceState({}, document.title, window.location.pathname + (window.location.hash || ''));
        }
        $('#app-view').removeClass('hidden').addClass('flex');
        $('#public-view, #login-view').addClass('hidden').removeClass('flex');
        $('#loggedInUserDisplay').text(`${currentUser.name} (${currentUser.role})`);

        // แสดงชื่อองค์กรและวันที่ภาษาไทยใน Top Bar
        const orgName = (appData.settings && appData.settings.organizationName) || 'โรงเรียนประถมศึกษา';
        $('#top-bar-org').text(orgName);
        const thaiDate = new Date().toLocaleDateString('th-TH', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        $('#top-bar-date span').text(thaiDate);

        uiService.init();
        if (window._redirectAfterLogin) {
            const redirectTarget = window._redirectAfterLogin;
            window._redirectAfterLogin = null;
            menuService.showView(redirectTarget);
            if (redirectTarget === 'asset-inspection-view' && window._pendingInspectionAssetCode) {
                const targetCode = window._pendingInspectionAssetCode;
                window._pendingInspectionAssetCode = null;
                setTimeout(() => {
                    $('#inspectionAssetCode').val(targetCode).trigger('blur');
                }, 300);
            }
        } else {
            menuService.handleHashRoute();
        }
        lucide.createIcons();
    },

    setupEventListeners: function () {
        if (this._listenersInitialized) return;
        this._listenersInitialized = true;

        $(document).on('click', '#goToLoginBtn', (e) => {
            e.preventDefault();
            if ($('#goToLoginBtn').data('state') === 'error') {
                dataService.init();
                return;
            }
            this.showLoginView();
        });
        $(document).on('click', '#configApiUrlBtn', (e) => {
            e.preventDefault();
            promptForGasApiUrl();
        });
        $(document).on('click', '#back-to-public-link', (e) => {
            e.preventDefault();
            this.showPublicView();
        });
        $(document).on('click', '#logout-btn', (e) => {
            e.preventDefault();
            this.logout();
        });

        // ปุ่มแสดง/ซ่อนรหัสผ่าน
        $(document).on('click', '#togglePasswordBtn', function () {
            const $pwd = $('#password');
            const isHidden = $pwd.attr('type') === 'password';
            $pwd.attr('type', isHidden ? 'text' : 'password');
            $(this).html(`<i data-lucide="${isHidden ? 'eye-off' : 'eye'}" class="w-4 h-4"></i>`);
            lucide.createIcons();
        });

        // จัดการการส่งฟอร์ม Login ทั้งกดปุ่มและกด Enter ป้องกันการรีเฟรชหน้า
        // ปุ่มลืมรหัสผ่าน (ส่งรหัสผ่านชั่วคราวทางอีเมลที่ลงทะเบียนไว้)
    $(document).on('click', '#forgotPasswordBtn', async function () {
        const s = (appData && appData.settings) ? appData.settings : {};
        const contactParts = [];
        if (s.schoolPhone) contactParts.push(`โทร: ${s.schoolPhone}`);
        if (s.schoolEmail) contactParts.push(`อีเมล: ${s.schoolEmail}`);
        const contactHint = contactParts.length > 0
            ? `หากไม่ได้ลงทะเบียนอีเมลไว้ กรุณาติดต่อผู้ดูแลระบบของโรงเรียน (${contactParts.join(' • ')})`
            : 'หากไม่ได้ลงทะเบียนอีเมลไว้ กรุณาติดต่อผู้ดูแลระบบหรือเจ้าหน้าที่พัสดุของโรงเรียน';

        const { isConfirmed, value } = await Swal.fire({
            title: 'ลืมรหัสผ่าน?',
            html: `
                <div class="text-left space-y-3 text-xs">
                    <p class="text-slate-600">กรอกอีเมลที่ลงทะเบียนไว้ในระบบ เพื่อรับชื่อผู้ใช้และรหัสผ่านชั่วคราวทางอีเมลทันที</p>
                    <div>
                        <label class="block font-semibold text-slate-700 mb-1">อีเมลที่ลงทะเบียนไว้ <span class="text-red-500">*</span></label>
                        <input type="email" id="resetEmailInput" class="form-input text-sm" placeholder="example@school.ac.th">
                    </div>
                    <p class="text-[11px] text-slate-400 pt-1 border-t border-slate-100">${contactHint}</p>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'ส่งรหัสผ่านชั่วคราวทางอีเมล',
            cancelButtonText: 'ยกเลิก',
            confirmButtonColor: '#2563eb',
            preConfirm: () => {
                const email = ($('#resetEmailInput').val() || '').trim();
                if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                    Swal.showValidationMessage('กรุณาระบุอีเมลที่ถูกต้อง');
                    return false;
                }
                return { email };
            }
        });

        if (!isConfirmed || !value) return;
        $.LoadingOverlay("show", { text: "กำลังส่งรหัสผ่านชั่วคราวไปยังอีเมล..." });
        try {
            const res = await callGasApi('requestPasswordReset', value);
            Swal.fire('ส่งรหัสผ่านชั่วคราวสำเร็จ!', (res && res.message) || 'กรุณาตรวจสอบอีเมลของคุณ', 'success');
        } catch (err) {
            Swal.fire('ไม่สามารถรีเซ็ตรหัสผ่านได้', err.message || 'กรุณาตรวจสอบข้อมูลหรือติดต่อผู้ดูแลระบบ', 'error');
        } finally {
            $.LoadingOverlay("hide");
        }
    });

    $(document).on('submit', '#login-form', (e) => {
            e.preventDefault();
            const username = ($('#username').val() || '').trim();
            const password = ($('#password').val() || '').trim();

            if (!username || !password) {
                Swal.fire('กรุณากรอกข้อมูล', 'กรุณาระบุชื่อผู้ใช้และรหัสผ่านให้ครบถ้วน', 'warning');
                return;
            }

            if ($('#rememberUsername').is(':checked')) {
                localStorage.setItem('SMARTKURU_REMEMBERED_USERNAME', username);
            } else {
                localStorage.removeItem('SMARTKURU_REMEMBERED_USERNAME');
            }

            this.login(username, password);
        });
    }
};
