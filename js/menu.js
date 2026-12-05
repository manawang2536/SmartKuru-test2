// ==========================================================================
// js/menu.js - จัดการหมวดหมู่เมนู Sidebar, สิทธิ์การเข้าถึง และ Hash Routing
// รองรับระบบ Sub-menu พับเก็บ/สไลด์เปิดได้ (Collapsible Accordion Navigation)
// ==========================================================================

/**
 * โครงสร้างเมนูของระบบ (รองรับทั้ง Single Link และ Collapsible Accordion Sub-menu)
 */
const MENU_STRUCTURE = [
    {
        type: 'link',
        id: 'dashboard',
        label: 'หน้าหลัก',
        icon: 'layout-dashboard',
        roles: ['admin', 'staff', 'worker', 'teacher'],
        path: 'views/dashboard.html'
    },
    {
        type: 'accordion',
        id: 'group-assets',
        label: 'งานทะเบียนครุภัณฑ์',
        icon: 'package',
        roles: ['admin', 'staff', 'worker', 'teacher'],
        items: [
            { id: 'asset-management', label: 'ทะเบียนครุภัณฑ์', icon: 'package-check', roles: ['admin', 'staff', 'worker', 'teacher'], path: 'views/asset-management.html' },
            { id: 'transfer-history', label: 'โอนย้ายครุภัณฑ์', icon: 'repeat', roles: ['admin', 'staff', 'worker', 'teacher'], path: 'views/transfer-history.html' },
            { id: 'qr-code-print', label: 'พิมพ์รหัส QR Code', icon: 'qr-code', roles: ['admin', 'staff'], path: 'views/qr-code-print.html' },
            { id: 'asset-type-management', label: 'ประเภทครุภัณฑ์', icon: 'tag', roles: ['admin', 'staff'], entity: 'assetTypes', path: 'views/generic-management.html?entity=assetTypes' },
            { id: 'location-management', label: 'สถานที่ตั้งครุภัณฑ์', icon: 'map-pin', roles: ['admin', 'staff'], entity: 'locations', path: 'views/generic-management.html?entity=locations' }
        ]
    },
    {
        type: 'accordion',
        id: 'group-services',
        label: 'บริการและตรวจสอบ',
        icon: 'scan-line',
        roles: ['admin', 'staff', 'worker', 'teacher'],
        items: [
            { id: 'repair-requests', label: 'รายการแจ้งซ่อม', icon: 'wrench', roles: ['admin', 'staff', 'worker', 'teacher'], entity: 'repairRequests', path: 'views/generic-management.html?entity=repairRequests' },
            { id: 'borrow-return', label: 'ยืม-คืนครุภัณฑ์', icon: 'arrow-left-right', roles: ['admin', 'staff', 'worker', 'teacher'], path: 'views/borrow-return.html' },
            { id: 'maintenance-pm', label: 'ประกัน & บำรุงรักษา', icon: 'shield-alert', roles: ['admin', 'staff', 'worker', 'teacher'], path: 'views/maintenance-pm.html' },
            { id: 'asset-inspection', label: 'ตรวจสอบครุภัณฑ์', icon: 'scan', roles: ['admin', 'staff', 'worker', 'teacher'], path: 'views/asset-inspection.html' },
            { id: 'inspection-period-management', label: 'กำหนดช่วงเวลาตรวจ', icon: 'calendar-check', roles: ['admin', 'staff'], entity: 'inspectionPeriods', path: 'views/generic-management.html?entity=inspectionPeriods' },
            { id: 'disposal-report', label: 'รายงานจำหน่าย/สำรวจ', icon: 'file-warning', roles: ['admin', 'staff', 'worker', 'teacher'], path: 'views/disposal-report.html' },
            { id: 'depreciation', label: 'คำนวณค่าเสื่อมราคา', icon: 'trending-down', roles: ['admin', 'staff'], path: 'views/depreciation.html' }
        ]
    },
    {
        type: 'accordion',
        id: 'group-system',
        label: 'รายงานและการจัดการ',
        icon: 'sliders-horizontal',
        roles: ['admin', 'staff'],
        items: [
            { id: 'reports', label: 'รายงานและสถิติ', icon: 'bar-chart-2', roles: ['admin', 'staff'], path: 'views/reports.html' },
            { id: 'user-management', label: 'จัดการผู้ใช้งาน', icon: 'users', roles: ['admin', 'staff'], entity: 'users', path: 'views/generic-management.html?entity=users' },
            { id: 'audit-logs', label: 'ประวัติการใช้งาน (Audit)', icon: 'history', roles: ['admin'], path: 'views/audit-logs.html' },
            { id: 'settings', label: 'ตั้งค่าระบบ', icon: 'settings', roles: ['admin'], path: 'views/settings.html' }
        ]
    }
];

// หน้าพิเศษที่ไม่ได้อยู่ในรายการเมนูหลัก แต่รองรับ Hash Routing (เช่น โปรไฟล์ที่กดจากกล่องด้านล่างของ Sidebar)
const EXTRA_ROUTES = [
    {
        id: 'profile',
        label: 'ข้อมูลส่วนตัว',
        icon: 'user-cog',
        roles: ['admin', 'staff', 'worker', 'teacher'],
        path: 'views/profile.html'
    }
];

// รวมรายการ Route ทั้งหมดเพื่อใช้ค้นหาและทำ URL Hash Routing 100%
const MENU_ITEMS = [
    ...MENU_STRUCTURE.flatMap(entry => entry.type === 'link' ? [entry] : entry.items),
    ...EXTRA_ROUTES
];

const menuService = {
    _hashListenerBound: false,
    _accordionBound: false,

    /**
     * สร้างรายการเมนูในแถบด้านซ้าย พร้อมระบบ Sub-menu สไลด์เปิด-ปิด
     */
    renderSidebar: function () {
        const $nav = $('#sidebar-nav');
        $nav.empty();

        if (!currentUser || !currentUser.role) return;

        // คำนวณจำนวนแจ้งซ่อมค้างเพื่อแสดง Badge แจ้งเตือน
        const pendingRepairsCount = (appData.repairRequests || []).filter(
            r => r.status === 'รอดำเนินการ' || r.status === 'กำลังดำเนินการ'
        ).length;

        MENU_STRUCTURE.forEach(entry => {
            if (entry.type === 'link') {
                if (entry.roles.includes(currentUser.role)) {
                    $nav.append(`
                        <div class="mb-1">
                            <a href="#/${entry.path}" class="sidebar-link" data-view="${entry.id}-view" data-entity="">
                                <div class="sidebar-icon-wrapper">
                                    <i data-lucide="${entry.icon}" class="w-4 h-4"></i>
                                </div>
                                <span class="truncate">${entry.label}</span>
                            </a>
                        </div>
                    `);
                }
            } else if (entry.type === 'accordion') {
                const accessibleItems = entry.items.filter(item => item.roles.includes(currentUser.role));
                if (accessibleItems.length === 0) return;

                // เช็คว่ามี Badge ในหมวดนี้หรือไม่
                let groupBadgeHtml = '';
                const hasPendingInGroup = entry.id === 'group-services' && pendingRepairsCount > 0;
                if (hasPendingInGroup) {
                    groupBadgeHtml = `<span class="sidebar-badge bg-amber-100 text-amber-700 border border-amber-200/60 mr-2">${pendingRepairsCount}</span>`;
                }

                let subItemsHtml = '';
                accessibleItems.forEach(item => {
                    let itemBadgeHtml = '';
                    if (item.id === 'repair-requests' && pendingRepairsCount > 0) {
                        itemBadgeHtml = `<span class="sidebar-badge bg-amber-100 text-amber-700 ml-auto border border-amber-200/60">${pendingRepairsCount}</span>`;
                    }

                    subItemsHtml += `
                        <a href="#/${item.path}" class="sidebar-link sidebar-sublink" data-view="${item.id}-view" data-entity="${item.entity || ''}">
                            <div class="sidebar-icon-wrapper">
                                <i data-lucide="${item.icon}" class="w-3.5 h-3.5"></i>
                            </div>
                            <span class="truncate">${item.label}</span>
                            ${itemBadgeHtml}
                        </a>
                    `;
                });

                $nav.append(`
                    <div class="sidebar-accordion-group mb-1.5" data-accordion-id="${entry.id}">
                        <button type="button" class="sidebar-accordion-btn" aria-expanded="false">
                            <div class="flex items-center gap-2.5 truncate">
                                <div class="sidebar-icon-wrapper text-slate-500">
                                    <i data-lucide="${entry.icon}" class="w-4 h-4"></i>
                                </div>
                                <span class="truncate">${entry.label}</span>
                            </div>
                            <div class="flex items-center flex-shrink-0">
                                ${groupBadgeHtml}
                                <i data-lucide="chevron-down" class="sidebar-chevron w-4 h-4"></i>
                            </div>
                        </button>
                        <div class="sidebar-submenu space-y-0.5">
                            ${subItemsHtml}
                        </div>
                    </div>
                `);
            }
        });

        lucide.createIcons();
        this.bindAccordionEvents();
        this.bindHashChangeListener();
        // คืนค่าสถานะย่อ/ขยาย Sidebar บน Desktop จาก localStorage
        if (window.innerWidth >= 769 && localStorage.getItem('SMARTKURU_SIDEBAR_COLLAPSED') === 'true') {
            $('#sidebar').addClass('desktop-collapsed');
        }
    },

    /**
     * ผูกเหตุการณ์คลิกเปิด-ปิด Sub-menu แบบ Accordion Slide Toggle
     */
    bindAccordionEvents: function () {
        if (this._accordionBound) return;
        this._accordionBound = true;

        $('#sidebar').on('click', '.sidebar-accordion-btn', function (e) {
            e.preventDefault();
            const $btn = $(this);
            const $targetSubmenu = $btn.next('.sidebar-submenu');
            const isCurrentlyExpanded = $btn.attr('aria-expanded') === 'true';

            if (isCurrentlyExpanded) {
                // พับเก็บ (Slide Up)
                $targetSubmenu.slideUp(200);
                $btn.attr('aria-expanded', 'false');
                $btn.find('.sidebar-chevron').removeClass('rotate-180');
            } else {
                // ขยายเปิด (Slide Down)
                $targetSubmenu.slideDown(200);
                $btn.attr('aria-expanded', 'true');
                $btn.find('.sidebar-chevron').addClass('rotate-180');
            }
        });
    },

    /**
     * ฟังเหตุการณ์เปลี่ยน URL Hash เพื่อให้ปุ่ม Back / Forward ของเบราว์เซอร์ทำงานได้จริง
     */
    bindHashChangeListener: function () {
        if (this._hashListenerBound) return;
        this._hashListenerBound = true;

        window.addEventListener('hashchange', () => {
            if (!currentUser) return;
            this.handleHashRoute();
        });
    },

    /**
     * อ่านพาร์ทไฟล์จาก URL Hash แล้วเปิดหน้าเมนูที่ตรงกัน
     */
    handleHashRoute: function () {
        const rawHash = window.location.hash || '';
        const cleanPath = rawHash.replace(/^#\/?/, '');

        if (cleanPath) {
            const [basePath, queryString] = cleanPath.split('?');
            const searchParams = new URLSearchParams(queryString || '');
            const targetEntity = searchParams.get('entity') || null;
            const targetRepairId = searchParams.get('repairId') || null;

            if (currentUser) {
                const matched = MENU_ITEMS.find(m => {
                    if (m.path === cleanPath) return true;
                    if (targetEntity && m.entity === targetEntity) return true;
                    if (m.path === basePath) return true;
                    return false;
                });

                if (matched && matched.roles.includes(currentUser.role)) {
                    this.showView(`${matched.id}-view`, matched.entity || targetEntity || null, false);
                    if (targetRepairId) {
                        setTimeout(() => {
                            if (typeof uiService.openRepairForUpdate === 'function') {
                                uiService.openRepairForUpdate(targetRepairId);
                            }
                        }, 500);
                    }
                    return;
                }
            } else if (targetRepairId) {
                // หากช่างหน้างานสแกน QR Code เข้ามาโดยยังไม่ได้ล็อกอิน
                setTimeout(() => {
                    if (typeof uiService.openRepairForUpdate === 'function') {
                        uiService.openRepairForUpdate(targetRepairId);
                    }
                }, 800);
                return;
            }
        }
        // ค่าเริ่มต้นหากไม่มี Hash หรือไม่มีสิทธิ์เข้าถึง
        this.showView('dashboard-view', null, true);
    },

    /**
     * สลับหน้าจอไปยังเมนูที่เลือก และขยาย Accordion Sub-menu ที่หน้านั้นสังกัดอยู่โดยอัตโนมัติ
     */
    showView: function (viewId, entity = null, updateHash = true) {
        $('.view-content').removeClass('active');
        $('.sidebar-link').removeClass('active');

        const targetViewId = entity ? 'generic-management-view' : viewId;
        $(`#${targetViewId}`).addClass('active');

        const $activeLink = $(`a[data-view='${viewId}']`);
        $activeLink.addClass('active');

        // หากเมนูที่เลือกอยู่ใน Sub-menu ให้สไลด์ขยายเปิดหมวดหมู่นั้นอัตโนมัติ
        const $parentSubmenu = $activeLink.closest('.sidebar-submenu');
        if ($parentSubmenu.length > 0) {
            $parentSubmenu.slideDown(150);
            const $parentBtn = $parentSubmenu.prev('.sidebar-accordion-btn');
            $parentBtn.attr('aria-expanded', 'true');
            $parentBtn.find('.sidebar-chevron').addClass('rotate-180');
        }

        // อัปเดตชื่อหัวข้อหน้าใน Top Bar และอัปเดตพาร์ทไฟล์บน URL
        const menuId = viewId.replace('-view', '');
        const menuItem = MENU_ITEMS.find(m => m.id === menuId);
        if (menuItem) {
            $('#top-bar-title').text(menuItem.label);
            if (updateHash) {
                const targetHash = `#/${menuItem.path}`;
                if (window.location.hash !== targetHash) {
                    window.location.hash = targetHash;
                }
            }
        }

        // ปิด Sidebar อัตโนมัติบนหน้าจอมือถือเมื่อเลือกเมนู
        if ($('#sidebar').hasClass('open')) {
            this.toggleMobileSidebar(false);
        }

        if (entity) {
            uiService.prepareGenericView(entity);
        } else {
            uiService.renderViewContent(viewId);
        }
        lucide.createIcons();
    },

    /**
     * สไลด์เปิด/ปิดแถบเมนูด้านซ้าย (รองรับทั้ง Desktop และหน้าจอมือถือ)
     */
    toggleMobileSidebar: function (forceState) {
        const $sidebar = $('#sidebar');
        const $overlay = $('#sidebar-overlay');

        // โหมด Desktop: สไลด์ซ่อน/แสดง Sidebar เพื่อให้พื้นที่เนื้อหาขยายเต็มจอ
        if (window.innerWidth >= 769) {
            const shouldCollapse = typeof forceState === 'boolean' ? !forceState : !$sidebar.hasClass('desktop-collapsed');
            $sidebar.toggleClass('desktop-collapsed', shouldCollapse);
            try {
                localStorage.setItem('SMARTKURU_SIDEBAR_COLLAPSED', shouldCollapse ? 'true' : 'false');
            } catch (e) {}
            return;
        }

        // โหมดมือถือ: สไลด์ Drawer ทับหน้าจอพร้อม Overlay
        const shouldOpen = typeof forceState === 'boolean' ? forceState : !$sidebar.hasClass('open');

        if (shouldOpen) {
            $sidebar.addClass('open');
            $overlay.removeClass('hidden').addClass('open');
            $('body').addClass('overflow-hidden');
        } else {
            $sidebar.removeClass('open');
            $overlay.addClass('hidden').removeClass('open');
            $('body').removeClass('overflow-hidden');
        }
    }
};
