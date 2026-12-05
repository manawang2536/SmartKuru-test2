// ==========================================================================
// js/views/profile.js - คอนโทรลเลอร์หน้าข้อมูลส่วนตัวและบัญชีผู้ใช้ (Profile View)
// ==========================================================================

Object.assign(uiService, {
    renderProfile: function () {
        if (!currentUser) return;

        $('#profileUsername').val(currentUser.username || '');
        $('#profileName').val(currentUser.name || '');
        $('#profileEmail').val(currentUser.email || '');
        $('#profilePhone').val(currentUser.phoneNumber || '');
        $('#profileGroup').val(currentUser.group || '');
        $('#profileNewPassword').val('');
        $('#profileConfirmPassword').val('');

        // อัปเดตข้อมูลอัตลักษณ์ (Identity Hero Card)
        const displayName = currentUser.name || currentUser.username || 'U';
        const initialChar = displayName.trim().charAt(0).toUpperCase();
        const roleLabels = {
            admin: 'ผู้ดูแลระบบ (Admin)',
            staff: 'เจ้าหน้าที่พัสดุ (Staff)',
            worker: 'ช่าง / ฝ่ายซ่อมบำรุง (Worker)',
            teacher: 'ครูผู้ใช้งาน (Teacher)'
        };

        const roleDescriptions = {
            admin: 'คุณมีสิทธิ์ระดับ ผู้ดูแลระบบ (Admin) สามารถบริหารจัดการข้อมูลครุภัณฑ์, อนุมัติการแจ้งซ่อม, จัดการบัญชีผู้ใช้, ตรวจนับครุภัณฑ์ และกำหนดค่าระบบได้ทั้งหมด',
            staff: 'คุณมีสิทธิ์ระดับ เจ้าหน้าที่พัสดุ (Staff) สามารถจัดการทะเบียนครุภัณฑ์, ตรวจสอบสภาพ, พิมพ์รหัส QR Code และดูรายงานสรุปประจำปีได้',
            worker: 'คุณมีสิทธิ์ระดับ ช่าง / ซ่อมบำรุง (Worker) สามารถรับเรื่องแจ้งซ่อม อัปเดตสถานะการซ่อมแซม และบันทึกประวัติการบำรุงรักษาครุภัณฑ์',
            teacher: 'คุณมีสิทธิ์ระดับ ครู/บุคลากรทั่วไป (Teacher) สามารถตรวจสอบครุภัณฑ์ที่ตนเองรับผิดชอบ แจ้งซ่อมครุภัณฑ์ที่ชำรุด และดูประวัติการส่งซ่อมได้'
        };

        $('#profileAvatarInitial').text(initialChar);

        $('#profileCardName').text(displayName);
        $('#profileCardUsername').text(`@${currentUser.username || '-'}`);
        $('#profileCardRole span').text(roleLabels[currentUser.role] || currentUser.role || 'ผู้ใช้งาน');
        
        const orgName = (appData.settings && appData.settings.organizationName) ? appData.settings.organizationName : 'โรงเรียนบ้านประถมศึกษา';
        $('#profileCardOrg span').text(orgName);

        $('#profileCardEmail').text(currentUser.email || '-');
        $('#profileCardPhone').text(currentUser.phoneNumber || '-');
        $('#profileCardGroup').text(currentUser.group || 'ยังไม่ได้ระบุสังกัด/กลุ่มงาน');

        // คำนวณสถิติส่วนตัวในระบบ
        const myAssetsCount = (appData.items || []).filter(i => i.assetCustodian === currentUser.name).length;
        const myRepairsCount = (appData.repairRequests || []).filter(r => r.reporter === currentUser.name).length;
        const myInspectionsCount = (appData.inspections || []).filter(ins => ins.inspector === currentUser.name).length;

        $('#profileStatAssets').text(myAssetsCount.toLocaleString('th-TH'));
        $('#profileStatRepairs').text(myRepairsCount.toLocaleString('th-TH'));
        $('#profileStatInspections').text(myInspectionsCount.toLocaleString('th-TH'));

        $('#profileOverviewAssetCount').text(myAssetsCount.toLocaleString('th-TH'));
        $('#profileOverviewRepairCount').text(myRepairsCount.toLocaleString('th-TH'));
        $('#profileOverviewInspectionCount').text(myInspectionsCount.toLocaleString('th-TH'));
        $('#profileRoleDescription').text(roleDescriptions[currentUser.role] || 'สามารถเข้าถึงระบบตามสิทธิ์ที่ได้รับมอบหมาย');

        lucide.createIcons();
    },

    handleProfileSubmit: function (form) {
        const $submitBtn = $(form).find('button[type="submit"]');
        const userIndex = appData.users.findIndex(u => u.username === currentUser.username);
        if (userIndex === -1) return;

        const newPassword = ($('#profileNewPassword').val() || '').trim();
        const confirmPassword = ($('#profileConfirmPassword').val() || '').trim();

        if (newPassword || confirmPassword) {
            if (newPassword.length < 6) {
                Swal.fire('รหัสผ่านสั้นเกินไป', 'กรุณากำหนดรหัสผ่านใหม่อย่างน้อย 6 ตัวอักษร', 'warning');
                return;
            }
            if (newPassword !== confirmPassword) {
                Swal.fire('รหัสผ่านไม่ตรงกัน', 'กรุณากรอกรหัสผ่านใหม่และยืนยันรหัสผ่านให้ตรงกัน', 'warning');
                return;
            }
        }

        const updatedProfile = {
            name: $('#profileName').val().trim(),
            email: $('#profileEmail').val().trim(),
            phoneNumber: $('#profilePhone').val().trim(),
            group: $('#profileGroup').val().trim(),
        };
        if (newPassword) {
            updatedProfile.password = newPassword;
        }

        dataService.update('users', userIndex, updatedProfile, $submitBtn);

        const safeLocalProfile = { ...updatedProfile };
        delete safeLocalProfile.password;
        currentUser = { ...currentUser, ...safeLocalProfile };
        sessionStorage.setItem('loggedInUser', JSON.stringify(currentUser));
        $('#loggedInUserDisplay').text(`${currentUser.name} (${currentUser.role})`);
        this.renderProfile();
    }
});

// Event Listeners ประจำหน้า Profile
$(document).ready(function () {
    // บันทึกฟอร์มโปรไฟล์
    $('#app-view').on('submit', '#profile-form', function (e) {
        e.preventDefault();
        const isValid = typeof $(this).valid === 'function' ? $(this).valid() : true;
        if (isValid) uiService.handleProfileSubmit(this);
    });

    // สลับแท็บในหน้า Profile
    $('#app-view').on('click', '.profile-nav-tab', function () {
        const targetTab = $(this).data('tab');
        $('.profile-nav-tab').removeClass('active border-blue-600 text-blue-600 font-bold')
            .addClass('border-transparent text-slate-500 font-semibold');
        $(this).addClass('active border-blue-600 text-blue-600 font-bold')
            .removeClass('border-transparent text-slate-500 font-semibold');

        $('.profile-tab-content').addClass('hidden');
        $(`#${targetTab}`).removeClass('hidden');
        lucide.createIcons();
    });

    // แสดง/ซ่อนรหัสผ่าน
    $('#app-view').on('click', '.btn-toggle-password', function () {
        const targetSelector = $(this).data('target');
        const $input = $(targetSelector);
        const isPassword = $input.attr('type') === 'password';
        $input.attr('type', isPassword ? 'text' : 'password');
        $(this).find('i, svg').replaceWith(`<i data-lucide="${isPassword ? 'eye-off' : 'eye'}" class="w-4 h-4"></i>`);
        lucide.createIcons();
    });

    // ปุ่มคืนค่าเดิม
    $('#app-view').on('click', '#profileResetBtn', function () {
        uiService.renderProfile();
    });
});
