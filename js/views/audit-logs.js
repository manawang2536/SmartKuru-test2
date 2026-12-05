// ==========================================================================
// js/views/audit-logs.js - คอนโทรลเลอร์หน้าประวัติการใช้งานและระบบตรวจสอบ (Audit Trail)
// ==========================================================================

let currentAuditPage = 1;
const auditPerPage = 15;

Object.assign(uiService, {
    renderAuditLogsView: function () {
        // เติมรายชื่อผู้ปฏิบัติงานในตัวกรอง
        const logs = appData.auditLogs || [];
        const users = [...new Set(logs.map(l => l.userFullName || l.username).filter(Boolean))];
        populateSelect('#filterAuditUser', users, 'ทุกคน');

        this.updateAuditStats();
        this.filterAndRenderAuditLogs();
        lucide.createIcons();
    },

    updateAuditStats: function () {
        const logs = appData.auditLogs || [];
        const total = logs.length;
        const creates = logs.filter(l => (l.action || '').includes('เพิ่ม') || (l.action || '').includes('สร้าง')).length;
        const updates = logs.filter(l => (l.action || '').includes('แก้ไข') || (l.action || '').includes('อัปเดต')).length;
        const deletes = logs.filter(l => (l.action || '').includes('ลบ') || (l.action || '').includes('กู้คืน') || (l.action || '').includes('ถังขยะ')).length;

        $('#statTotalLogs').text(total.toLocaleString('th-TH'));
        $('#statCreateLogs').text(creates.toLocaleString('th-TH'));
        $('#statUpdateLogs').text(updates.toLocaleString('th-TH'));
        $('#statDeleteLogs').text(deletes.toLocaleString('th-TH'));
    },

    getFilteredAuditLogs: function () {
        const query = ($('#auditSearch').val() || '').toLowerCase();
        const actionFilter = $('#filterAuditAction').val();
        const userFilter = $('#filterAuditUser').val();

        return (appData.auditLogs || []).filter(log => {
            const matchesQuery = !query ||
                String(log.userFullName || '').toLowerCase().includes(query) ||
                String(log.username || '').toLowerCase().includes(query) ||
                String(log.details || '').toLowerCase().includes(query) ||
                String(log.entity || '').toLowerCase().includes(query) ||
                String(log.recordId || '').toLowerCase().includes(query);

            const matchesAction = !actionFilter || String(log.action || '').includes(actionFilter);
            const matchesUser = !userFilter || (log.userFullName === userFilter || log.username === userFilter);

            return matchesQuery && matchesAction && matchesUser;
        });
    },

    filterAndRenderAuditLogs: function () {
        const filtered = this.getFilteredAuditLogs();
        const totalItems = filtered.length;
        const totalPages = Math.ceil(totalItems / auditPerPage) || 1;

        if (currentAuditPage > totalPages) currentAuditPage = 1;

        const startIndex = (currentAuditPage - 1) * auditPerPage;
        const paginated = filtered.slice(startIndex, startIndex + auditPerPage);

        const $tbody = $('#auditTableBody');
        $tbody.empty();

        if (paginated.length === 0) {
            $tbody.append(`
                <tr>
                    <td colspan="6" class="text-center p-8 text-slate-400 text-sm">
                        ไม่พบบันทึกประวัติการใช้งานที่ตรงกับเงื่อนไข
                    </td>
                </tr>
            `);
        } else {
            paginated.forEach(log => {
                const actionBadge = this.renderAuditActionBadge(log.action);
                const timeHtml = log.timestamp ? formatToThaiDateTime(log.timestamp, true) : '-';
                const roleBadge = log.role === 'admin'
                    ? '<span class="px-2 py-0.5 rounded text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200 whitespace-nowrap">ผู้ดูแลระบบ</span>'
                    : `<span class="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-600 whitespace-nowrap">${log.role || '-'}</span>`;

                $tbody.append(`
                    <tr class="hover:bg-slate-50/80 transition-colors">
                        <td class="p-3.5 text-xs whitespace-nowrap">${timeHtml}</td>
                        <td class="p-3.5 text-xs font-semibold text-slate-800">
                            <div>${log.userFullName || log.username || '-'}</div>
                            <div class="text-[11px] text-slate-400 font-normal">@${log.username || '-'}</div>
                        </td>
                        <td class="p-3.5 text-xs">${roleBadge}</td>
                        <td class="p-3.5 text-xs">${actionBadge}</td>
                        <td class="p-3.5 text-xs text-slate-600">
                            <span class="font-mono font-medium text-slate-700">${log.entity || '-'}</span>
                            ${log.recordId ? `<div class="text-[11px] text-slate-400 font-mono">ID: ${log.recordId}</div>` : ''}
                        </td>
                        <td class="p-3.5 text-xs text-slate-600 max-w-xs md:max-w-md truncate" title="${log.details || ''}">
                            ${log.details || '-'}
                        </td>
                    </tr>
                `);
            });
        }

        // Pagination info
        $('#auditCountBadge').text(`${totalItems.toLocaleString('th-TH')} รายการ`);
        $('#auditPageInfo').text(`หน้า ${currentAuditPage} จาก ${totalPages}`);
        $('#prevAuditPageBtn').prop('disabled', currentAuditPage <= 1);
        $('#nextAuditPageBtn').prop('disabled', currentAuditPage >= totalPages);

        lucide.createIcons();
    },

    renderAuditActionBadge: function (action = '') {
        if (action.includes('เพิ่ม') || action.includes('สร้าง')) {
            return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"><i data-lucide="plus" class="w-3 h-3"></i> ${action}</span>`;
        }
        if (action.includes('แก้ไข') || action.includes('อัปเดต')) {
            return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200"><i data-lucide="pencil" class="w-3 h-3"></i> ${action}</span>`;
        }
        if (action.includes('พิมพ์')) {
            return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200"><i data-lucide="printer" class="w-3 h-3"></i> ${action}</span>`;
        }
        if (action.includes('ลบถาวร')) {
            return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-300"><i data-lucide="trash" class="w-3 h-3"></i> ${action}</span>`;
        }
        if (action.includes('ลบ') || action.includes('ถังขยะ')) {
            return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200"><i data-lucide="trash-2" class="w-3 h-3"></i> ${action}</span>`;
        }
        if (action.includes('กู้คืน')) {
            return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200"><i data-lucide="rotate-ccw" class="w-3 h-3"></i> ${action}</span>`;
        }
        if (action.includes('เข้าสู่ระบบ') || action.includes('auth')) {
            return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200"><i data-lucide="log-in" class="w-3 h-3"></i> ${action}</span>`;
        }
        if (action.includes('เปลี่ยนรหัสผ่าน')) {
            return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200"><i data-lucide="key" class="w-3 h-3"></i> ${action}</span>`;
        }
        return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">${action || '-'}</span>`;
    },

    exportAuditCsv: function () {
        const logs = this.getFilteredAuditLogs();
        if (logs.length === 0) {
            Swal.fire('ไม่มีข้อมูล', 'ไม่พบข้อมูลประวัติการใช้งานสำหรับส่งออก', 'info');
            return;
        }

        const headers = ['วัน-เวลา', 'ชื่อผู้ปฏิบัติงาน', 'ชื่อผู้ใช้', 'บทบาท', 'กิจกรรม', 'โมดูล', 'รหัสรายการ', 'รายละเอียด'];
        const data = logs.map(l => [
            l.timestamp ? formatToThaiDateTime(l.timestamp, false) : '',
            l.userFullName || '',
            l.username || '',
            l.role || '',
            l.action || '',
            l.entity || '',
            l.recordId || '',
            l.details || ''
        ]);

        const filename = `smartkuru_audit_logs_${new Date().toISOString().slice(0, 10)}.csv`;
        this.downloadCsv(filename, headers, data);
        Swal.fire({
            title: 'ส่งออกสำเร็จ',
            text: `ดาวน์โหลดไฟล์ ${filename} เรียบร้อยแล้ว`,
            icon: 'success',
            timer: 1500,
            showConfirmButton: false
        });
    }
});

// Event Listeners ประจำหน้า Audit Logs
$(document).ready(function () {
    $('#app-view').on('input', '#auditSearch', function () {
        currentAuditPage = 1;
        uiService.filterAndRenderAuditLogs();
    });

    $('#app-view').on('change', '#filterAuditAction, #filterAuditUser', function () {
        currentAuditPage = 1;
        uiService.filterAndRenderAuditLogs();
    });

    $('#app-view').on('click', '#prevAuditPageBtn', function () {
        if (currentAuditPage > 1) {
            currentAuditPage--;
            uiService.filterAndRenderAuditLogs();
        }
    });

    $('#app-view').on('click', '#nextAuditPageBtn', function () {
        const total = uiService.getFilteredAuditLogs().length;
        const totalPages = Math.ceil(total / auditPerPage);
        if (currentAuditPage < totalPages) {
            currentAuditPage++;
            uiService.filterAndRenderAuditLogs();
        }
    });

    $('#app-view').on('click', '#exportAuditCsvBtn', function () {
        uiService.exportAuditCsv();
    });

    $('#app-view').on('click', '#refreshAuditBtn', async function () {
        setButtonLoading(this, true, 'กำลังซิงค์...');
        try {
            await dataService.refresh();
            uiService.renderAuditLogsView();
        } finally {
            setButtonLoading(this, false);
        }
    });
});