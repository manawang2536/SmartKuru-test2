// ==========================================================================
// js/views/reports.js - คอนโทรลเลอร์หน้ารายงานและกราฟสถิติ (Reports & Analytics)
// ==========================================================================

Object.assign(uiService, {
    /**
     * Analytics & Reports: 4 กราฟครบวงจร (สถานะ, จำนวนตามประเภท, มูลค่าตามประเภท, จำนวนตามสถานที่)
     */
    renderReports: function () {
        const getCountData = (data, key) => {
            const counts = data.reduce((acc, item) => {
                const value = item[key] || 'ไม่ระบุ';
                acc[value] = (acc[value] || 0) + 1;
                return acc;
            }, {});
            return { labels: Object.keys(counts), data: Object.values(counts) };
        };

        const getValueByTypeData = (data) => {
            const sums = data.reduce((acc, item) => {
                const key = item.assetType || 'ไม่ระบุ';
                const val = (parseFloat(item.assetPrice) || 0) * (parseInt(item.amount) || 1);
                acc[key] = (acc[key] || 0) + val;
                return acc;
            }, {});
            return { labels: Object.keys(sums), data: Object.values(sums) };
        };

        this.renderChart('assetStatusChart', 'doughnut', 'สัดส่วนครุภัณฑ์ตามสถานะ', getCountData(appData.items, 'assetStatus'));
        this.renderChart('assetTypeChart', 'bar', 'จำนวนครุภัณฑ์ตามประเภท', getCountData(appData.items, 'assetType'));
        this.renderChart('assetValueByTypeChart', 'bar', 'มูลค่ารวม (บาท)', getValueByTypeData(appData.items));
        this.renderChart('assetLocationChart', 'bar', 'จำนวนครุภัณฑ์ตามสถานที่', getCountData(appData.items, 'assetLocation'));
    }
});

// Event Listeners ประจำหน้ารายงาน
$(document).ready(function () {
    $('#app-view').on('click', '#printReportBtn', () => window.print());
});
