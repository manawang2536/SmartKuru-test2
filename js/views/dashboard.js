// ==========================================================================
// js/views/dashboard.js - คอนโทรลเลอร์หน้าภาพรวมระบบ (Executive Dashboard)
// ==========================================================================

Object.assign(uiService, {
    /**
     * Executive Dashboard: KPI Cards + มูลค่ารวม + Mini Donut Chart + รายการแจ้งซ่อมค้าง
     */
    renderDashboard: function () {
        const activeItems = (appData.items || []).filter(i => String(i.isDeleted).toLowerCase() !== 'true');
        const totalCount = activeItems.length;
        const activeCount = activeItems.filter(i => i.assetStatus === 'ใช้งานปกติ').length;
        const damagedCount = activeItems.filter(i => i.assetStatus === 'ชำรุด').length;

        const pendingRepairs = (appData.repairRequests || []).filter(
            r => r.status === 'รอดำเนินการ' || r.status === 'กำลังดำเนินการ'
        );
        const pendingRepairCodes = new Set(
            pendingRepairs
                .map(r => String(r.assetId || '').trim())
                .filter(c => c && c !== 'ไม่มีเลขครุภัณฑ์' && c !== 'UNTAGGED')
        );
        // นับจำนวนครุภัณฑ์ที่สถานะ "อยู่ระหว่างซ่อม" หรือมีใบแจ้งซ่อมค้างอยู่ (หากเป็นการแจ้งซ่อมไม่มีเลขทั้งหมด ให้แสดงจำนวนใบแจ้งซ่อมค้าง)
        const inRepairAssetsCount = activeItems.filter(
            i => i.assetStatus === 'อยู่ระหว่างซ่อม' || pendingRepairCodes.has(String(i.assetCode || '').trim())
        ).length;
        const repairCount = inRepairAssetsCount > 0 ? inRepairAssetsCount : pendingRepairs.length;

        const totalValue = activeItems.reduce((sum, item) => {
            const price = parseFloat(item.assetPrice) || 0;
            const qty = parseInt(item.amount) || 1;
            return sum + (price * qty);
        }, 0);

        $('#totalAssetsCount').text(totalCount.toLocaleString('th-TH'));
        $('#totalAssetsValue').text(`฿${totalValue.toLocaleString('th-TH', { maximumFractionDigits: 0 })}`);
        $('#activeAssetsCount').text(activeCount.toLocaleString('th-TH'));
        $('#activeAssetsPercent').text(`${totalCount > 0 ? Math.round((activeCount / totalCount) * 100) : 0}% ของทั้งหมด`);
        $('#damagedAssetsCount').text(damagedCount.toLocaleString('th-TH'));
        $('#repairAssetsCount').text(repairCount.toLocaleString('th-TH'));
        $('#pendingRepairsBadge').text(`แจ้งซ่อมค้าง ${pendingRepairs.length} รายการ`);

        const orgName = (appData.settings && appData.settings.organizationName) || 'องค์กรของคุณ';
        $('#dashboard-welcome-message').text(`ยินดีต้อนรับคุณ ${currentUser ? currentUser.name : ''} สู่ระบบทะเบียนครุภัณฑ์ ${orgName}`);

        // Mini Donut Chart
        const statusCounts = activeItems.reduce((acc, item) => {
            const st = item.assetStatus || 'ไม่ระบุ';
            acc[st] = (acc[st] || 0) + 1;
            return acc;
        }, {});
        this.renderChart('dashboardStatusChart', 'doughnut', '', {
            labels: Object.keys(statusCounts),
            data: Object.values(statusCounts)
        });

        // Pending Repairs Table
        const $repairsBody = $('#dashboardPendingRepairsBody');
        $repairsBody.empty();
        if (pendingRepairs.length === 0) {
            $repairsBody.append(`
                <tr>
                    <td colspan="5" class="py-8 text-center text-slate-400 text-sm">
                        <i data-lucide="check-circle-2" class="w-8 h-8 mx-auto mb-1 text-emerald-400"></i>
                        ไม่มีรายการแจ้งซ่อมค้างดำเนินการในขณะนี้
                    </td>
                </tr>
            `);
        } else {
            pendingRepairs.slice(-5).reverse().forEach(req => {
                const isNoCode = req.assetId === 'ไม่มีเลขครุภัณฑ์' || req.assetId === 'UNTAGGED' || !req.assetId;
                const parsed = parseRepairDescription(req.description);
                let cleanDesc = parsed.cleanDescription;
                if (parsed.hasCustomHeader) {
                    cleanDesc = `${parsed.itemName} (${parsed.location}): ${parsed.cleanDescription}`;
                }
                const badge = isNoCode
                    ? `<span class="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">ไม่มีเลข</span>`
                    : `<span class="font-mono text-xs font-semibold text-blue-700">${req.assetId}</span>`;

                $repairsBody.append(`
                    <tr class="hover:bg-slate-50 transition-colors">
                        <td class="px-3 py-2.5">${badge}</td>
                        <td class="px-3 py-2.5 text-slate-700 max-w-[220px] truncate" title="${cleanDesc}">${cleanDesc}</td>
                        <td class="px-3 py-2.5 text-slate-500 text-xs">${req.reporter || '-'}</td>
                        <td class="px-3 py-2.5 text-slate-500 text-xs whitespace-nowrap">${formatToThaiDate(req.dateReported)}</td>
                        <td class="px-3 py-2.5 whitespace-nowrap">${renderStatusBadge(req.status, 'repair')}</td>
                    </tr>
                `);
            });
        }
        lucide.createIcons();
    },

    renderChart: function (canvasId, type, title, chartData) {
        if (chartInstances[canvasId]) chartInstances[canvasId].destroy();
        const ctx = document.getElementById(canvasId)?.getContext('2d');
        if (!ctx) return;

        const isPieOrDoughnut = type === 'pie' || type === 'doughnut';
        chartInstances[canvasId] = new Chart(ctx, {
            type: type,
            data: {
                labels: chartData.labels,
                datasets: [{
                    label: title || 'จำนวน',
                    data: chartData.data,
                    backgroundColor: ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#6366F1', '#8B5CF6', '#EC4899', '#14B8A6'],
                    borderRadius: isPieOrDoughnut ? 0 : 8
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: { position: isPieOrDoughnut ? 'bottom' : 'none' },
                    title: { display: Boolean(title), text: title }
                },
                scales: isPieOrDoughnut ? {} : { y: { beginAtZero: true, ticks: { precision: 0 } } }
            }
        });
    }
});

// Event Listeners ประจำหน้า Dashboard
$(document).ready(function () {
    $('#app-view').on('click', '#quickAddAssetBtn', () => uiService.openModal({ entity: 'items' }));
    $('#app-view').on('click', '#quickInspectBtn', () => menuService.showView('asset-inspection-view'));
    $('#app-view').on('click', '#quickRepairBtn', () => uiService.openModal({ entity: 'repairRequests' }));
    $('#app-view').on('click', '#dashboardViewAllRepairsBtn', () => menuService.showView('repair-requests-view', 'repairRequests'));
});
