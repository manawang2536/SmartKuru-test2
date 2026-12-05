// ==========================================================================
// js/loader.js - โหลดไฟล์ HTML ย่อย (Components & Menu Views) มารวมใน index.html
// ==========================================================================

// แสดงคำเตือนด้านความปลอดภัยและ พ.ร.บ. คอมพิวเตอร์ฯ ใน Browser Console
(function showConsoleSecurityWarning() {
    try {
        console.log(
            '%c[!] หยุด! คำเตือนด้านความปลอดภัย (SECURITY WARNING)',
            'color: #ffffff; background: #dc2626; font-size: 20px; font-weight: bold; padding: 8px 16px; border-radius: 8px;'
        );
        console.log(
            '%cระบบทะเบียนและบริหารจัดการครุภัณฑ์ดิจิทัล SmartKuru\n' +
            'การเข้าถึงระบบ ข้อมูล หรือเรียกใช้งาน API โดยไม่ได้รับอนุญาต รวมถึงการแก้ไข ดัดแปลง หรือทำลายข้อมูล\n' +
            'มีความผิดตาม พระราชบัญญัติว่าด้วยการกระทำความผิดเกี่ยวกับคอมพิวเตอร์ พ.ศ. 2550 และที่แก้ไขเพิ่มเติม (ฉบับที่ 2) พ.ศ. 2560\n' +
            '(มาตรา 5, มาตรา 7 และมาตรา 9) มีโทษทั้งจำคุกและปรับ',
            'color: #991b1b; background: #fef2f2; font-size: 13px; font-weight: 600; padding: 10px 14px; border-left: 4px solid #dc2626; line-height: 1.7;'
        );
        console.log(
            '%c[*] คำเตือนสำหรับผู้ใช้งานทั่วไป: ห้ามคัดลอกและวางโค้ดใดๆ จากผู้อื่นลงในหน้าต่างนี้ เพื่อป้องกันการถูกขโมยสิทธิ์เข้าใช้งาน (Self-XSS)\n' +
            '[*] ระบบมีการบันทึกประวัติการเข้าถึงและการทำรายการ (Audit Logs) ทุกความเคลื่อนไหว',
            'color: #1e3a8a; font-size: 12px; font-weight: 500; line-height: 1.6;'
        );
    } catch (e) {}
})();

// กำหนดค่าหน้าตารูปแบบ Loading Status เป็นแท็บแคปซูลลอยมุมขวาล่าง (Bottom-Right Floating Pill)
const SMARTKURU_BOTTOM_LOADER_SVG = `
<svg class="smartkuru-bottom-spinner" viewBox="0 0 32 32" width="26" height="26" xmlns="http://www.w3.org/2000/svg">
  <circle cx="16" cy="16" r="13" fill="none" stroke="#e0e7ff" stroke-width="2.5" />
  <circle cx="16" cy="16" r="13" fill="none" stroke="#2563eb" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="25 80" class="smartkuru-mini-spin" />
  <path d="M16 9.5 L21.5 12.5 L16 15.5 L10.5 12.5 Z" fill="#60a5fa"/>
  <path d="M10.5 13 L16 16 L16 22 L10.5 19 Z" fill="#1d4ed8"/>
  <path d="M21.5 13 L16 16 L16 22 L21.5 19 Z" fill="#2563eb"/>
</svg>
`.trim();

if (typeof $.LoadingOverlaySetup === 'function') {
    $.LoadingOverlaySetup({
        background: "transparent",
        image: SMARTKURU_BOTTOM_LOADER_SVG,
        imageAnimation: "",
        size: 26,
        maxSize: 26,
        minSize: 26,
        textAutoResize: false,
        textColor: "#1e293b"
    });
}

const COMPONENT_FILES = [
    { target: '#public-login-container', path: 'components/public-login.html' },
    { target: '#sidebar-container', path: 'components/sidebar.html' },
    { target: '#modal-container', path: 'components/modal.html' }
];

const VIEW_FILES = [
    'views/dashboard.html',
    'views/profile.html',
    'views/asset-management.html',
    'views/transfer-history.html',
    'views/generic-management.html',
    'views/asset-inspection.html',
    'views/borrow-return.html',
    'views/maintenance-pm.html',
    'views/disposal-report.html',
    'views/depreciation.html',
    'views/qr-code-print.html',
    'views/reports.html',
    'views/audit-logs.html',
    'views/settings.html'
];

async function fetchHtmlFragment(path) {
    // ป้องกัน Browser แคชไฟล์ HTML ย่อย เพื่อให้การอัปเดตหน้าจอแสดงผลทันทีเสมอ
    const cacheBuster = (path.includes('?') ? '&' : '?') + 'v=' + Date.now();
    const response = await fetch(path + cacheBuster, { cache: 'no-store' });
    if (!response.ok) {
        throw new Error(`ไม่สามารถโหลดไฟล์ ${path} (${response.status})`);
    }
    return await response.text();
}

async function bootstrapApplication() {
    try {
        // 1. โหลด Components (Public/Login, Sidebar, Modal) แบบขนาน
        await Promise.all(
            COMPONENT_FILES.map(async (comp) => {
                const html = await fetchHtmlFragment(comp.path);
                $(comp.target).replaceWith(html);
            })
        );

        // 2. โหลดหน้าจอของแต่ละเมนู (Views) ทั้งหมดแบบขนานตามลำดับ
        const viewHtmlList = await Promise.all(VIEW_FILES.map(path => fetchHtmlFragment(path)));
        const $mainContent = $('#main-views-container');
        $mainContent.html(viewHtmlList.join('\n'));

        // 3. เริ่มต้นระบบไอคอน, ระบบสแกน QR Code และโหลดข้อมูลจาก Google Apps Script API
        lucide.createIcons();
        scannerService.init();
        await dataService.init();
    } catch (err) {
        console.error('Bootstrap Error:', err);
        Swal.fire(
            'ไม่สามารถโหลดส่วนประกอบของหน้าเว็บได้',
            `กรุณาเปิดใช้งานผ่าน Web Server (เช่น GitHub Pages หรือ http://localhost/SmartKuru/)<br><small class="text-red-500">${err.message}</small>`,
            'error'
        );
    }
}

$(document).ready(function () {
    bootstrapApplication();
});
