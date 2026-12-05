// ==========================================================================
// js/views/depreciation.js - คอนโทรลเลอร์หน้าคำนวณค่าเสื่อมราคาและสร้าง PDF (Depreciation)
// ==========================================================================

Object.assign(uiService, {
    renderDepreciationView: function () {
        const $select = $('#depreciationAssetSelect');
        if ($select.hasClass('select2-hidden-accessible')) {
            $select.select2('destroy');
        }
        populateSelect(
            '#depreciationAssetSelect',
            appData.items.map(i => `${i.assetCode} - ${i.assetName}`),
            'เลือกครุภัณฑ์',
            appData.items.map(i => i.id)
        );
        $select.select2({
            placeholder: 'พิมพ์รหัสหรือชื่อครุภัณฑ์...',
            allowClear: true,
            width: '100%'
        });

        $('#depreciationAssetDetails').addClass('hidden');
        $('#depreciationResult').addClass('hidden');
        $('#depreciationInitialMessage').removeClass('hidden');
        lucide.createIcons();
    },

    calculateAndDisplayDepreciation: function () {
        const assetId = $('#depreciationAssetSelect').val();
        const ratePercent = parseFloat($('#depreciationRateInput').val());

        if (!assetId) {
            Swal.fire('ผิดพลาด', 'กรุณาเลือกครุภัณฑ์', 'error');
            return;
        }

        const asset = appData.items.find(item => item.id === assetId);
        if (!asset || !asset.usefulLife || asset.usefulLife <= 0) {
            Swal.fire('ข้อมูลไม่เพียงพอ', 'ไม่พบข้อมูล "อายุการใช้งาน" ของครุภัณฑ์นี้ กรุณาแก้ไขข้อมูลก่อน', 'warning');
            return;
        }

        const cost = parseFloat(asset.assetPrice) || 0;
        const amount = parseInt(asset.amount) || 1;
        const totalValue = cost * amount;
        const usefulLife = parseInt(asset.usefulLife);
        const acquisitionDate = new Date(asset.assetAcquisitionDate);
        const salvageValue = 1;

        const annualDepreciationValue = totalValue / usefulLife;
        const monthlyDepreciation = annualDepreciationValue / 12;

        const startDepreciationMonth = acquisitionDate.getDate() > 15 ? acquisitionDate.getMonth() + 1 : acquisitionDate.getMonth();
        const startDepreciationYear = acquisitionDate.getFullYear();
        const firstDayOfDepreciation = new Date(startDepreciationYear, startDepreciationMonth, 1);

        let firstFiscalYearEndYear = acquisitionDate.getFullYear();
        if (acquisitionDate.getMonth() > 8) {
            firstFiscalYearEndYear++;
        }
        const firstFiscalYearEndDate = new Date(firstFiscalYearEndYear, 8, 30);

        let monthsInFirstYear = (firstFiscalYearEndDate.getFullYear() - firstDayOfDepreciation.getFullYear()) * 12;
        monthsInFirstYear -= firstDayOfDepreciation.getMonth();
        monthsInFirstYear += firstFiscalYearEndDate.getMonth();
        monthsInFirstYear = monthsInFirstYear + 1;
        if (monthsInFirstYear < 0) monthsInFirstYear = 0;

        // คำนวณ % ความเสื่อมปัจจุบันเทียบอายุการใช้งาน
        const now = new Date();
        const elapsedMonths = Math.max(0, (now.getFullYear() - acquisitionDate.getFullYear()) * 12 + (now.getMonth() - acquisitionDate.getMonth()));
        const depreciatedPercent = Math.min(100, Math.round((elapsedMonths / (usefulLife * 12)) * 100));
        $('#depreciationProgressBar').css('width', `${depreciatedPercent}%`);
        $('#depreciationProgressLabel').text(`ใช้งานไปแล้ว ${depreciatedPercent}% ของอายุการใช้งาน`);

        $('#resultAssetName').text(`${asset.assetCode} - ${asset.assetName}`);
        $('#resultAssetCost').text(totalValue.toLocaleString('th-TH', { minimumFractionDigits: 2 }));
        $('#resultUsefulLife').text(usefulLife);
        $('#resultAnnualDepreciation').text(annualDepreciationValue.toLocaleString('th-TH', { minimumFractionDigits: 2 }));

        const $tableBody = $('#depreciationTableBody');
        $tableBody.empty();
        const tableDataForPdf = [];

        const acquisitionDataForPdf = {
            date: formatToThaiDate(asset.assetAcquisitionDate),
            description: asset.assetName,
            quantity: amount.toString(),
            itemValue: cost.toLocaleString('th-TH', { minimumFractionDigits: 2 }),
            totalValue: totalValue.toLocaleString('th-TH', { minimumFractionDigits: 2 }),
            usefulLife: `${usefulLife} ปี`,
            rate: `${ratePercent || (100 / usefulLife).toFixed(2)}%`,
            annualDepreciation: '',
            accumulated: '',
            netBookValue: totalValue.toLocaleString('th-TH', { minimumFractionDigits: 2 }),
            remarks: ''
        };
        tableDataForPdf.push(acquisitionDataForPdf);

        $tableBody.append(`
            <tr class="bg-slate-50">
                <td class="p-3 text-sm">${formatToThaiDate(asset.assetAcquisitionDate)}</td>
                <td class="p-3 text-sm font-medium">${asset.assetName}</td>
                <td class="p-3 text-sm text-right">-</td>
                <td class="p-3 text-sm text-right">-</td>
                <td class="p-3 text-sm font-bold text-right">${totalValue.toLocaleString('th-TH', { minimumFractionDigits: 2 })}</td>
                <td class="p-3 text-sm text-center">${usefulLife} ปี</td>
                <td class="p-3 text-sm"></td>
            </tr>
        `);

        let accumulatedDepreciation = 0;
        let endYear = firstFiscalYearEndYear;
        let totalMonthsDepreciated = 0;
        const totalMonthsInLife = usefulLife * 12;

        for (let i = 1; i <= usefulLife + 1; i++) {
            if (totalMonthsDepreciated >= totalMonthsInLife) break;

            let monthsForThisPeriod = 0;
            let descriptionText = `คำนวณค่าเสื่อมราคาระยะเวลาปีที่ ${i}`;

            if (i === 1) {
                monthsForThisPeriod = monthsInFirstYear;
                if (monthsInFirstYear > 0 && monthsInFirstYear < 12) {
                    descriptionText += ` (${monthsForThisPeriod} เดือน)`;
                }
            } else {
                monthsForThisPeriod = 12;
            }

            if (totalMonthsDepreciated + monthsForThisPeriod > totalMonthsInLife) {
                monthsForThisPeriod = totalMonthsInLife - totalMonthsDepreciated;
                descriptionText = `คำนวณค่าเสื่อมราคาระยะเวลาปีที่ ${i} (${monthsForThisPeriod} เดือน)`;
            }

            if (monthsForThisPeriod <= 0) continue;

            let depreciationForThisPeriod = monthlyDepreciation * monthsForThisPeriod;

            if ((totalMonthsDepreciated + monthsForThisPeriod) >= totalMonthsInLife) {
                depreciationForThisPeriod = totalValue - accumulatedDepreciation - salvageValue;
            }

            accumulatedDepreciation += depreciationForThisPeriod;
            let currentBookValue = totalValue - accumulatedDepreciation;
            totalMonthsDepreciated += monthsForThisPeriod;

            const yearEndDate = new Date(endYear, 8, 30);

            $tableBody.append(`
                <tr class="hover:bg-slate-50/70">
                    <td class="p-3 text-sm">${formatToThaiDate(yearEndDate)}</td>
                    <td class="p-3 text-sm">${descriptionText}</td>
                    <td class="p-3 text-sm text-right text-red-600">${depreciationForThisPeriod.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td class="p-3 text-sm text-right">${accumulatedDepreciation.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td class="p-3 text-sm font-bold text-right">${currentBookValue.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td class="p-3 text-sm text-center">${Math.max(0, usefulLife - i)} ปี</td>
                    <td class="p-3 text-sm"></td>
                </tr>
            `);

            tableDataForPdf.push({
                date: formatToThaiDate(yearEndDate),
                description: descriptionText,
                annualDepreciation: depreciationForThisPeriod.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                accumulated: accumulatedDepreciation.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                netBookValue: currentBookValue.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                remarks: ''
            });

            endYear++;
        }

        $('#downloadPdfBtn').data('tableData', tableDataForPdf);
        $('#downloadPdfBtn').data('assetId', assetId);
        $('#depreciationResult').removeClass('hidden');
        $('#depreciationInitialMessage').addClass('hidden');
        lucide.createIcons();
    }
});

// Event Listeners ประจำหน้า คำนวณค่าเสื่อมราคา
$(document).ready(function () {
    $('#app-view').on('click', '#calculateDepreciationBtn', () => uiService.calculateAndDisplayDepreciation());

    // เลือกครุภัณฑ์เพื่อดูรายละเอียดและคำนวณค่าเสื่อมอัตโนมัติ
    $('#app-view').on('change', '#depreciationAssetSelect', function () {
        const assetId = $(this).val();
        const $detailsContainer = $('#depreciationAssetDetails');

        if (!assetId) {
            $detailsContainer.addClass('hidden');
            return;
        }

        const asset = appData.items.find(item => item.id === assetId);
        if (asset) {
            if (asset.usefulLife && parseInt(asset.usefulLife) > 0) {
                const autoRate = (100 / parseInt(asset.usefulLife)).toFixed(2);
                $('#depreciationRateInput').val(parseFloat(autoRate));
            }

            $('#detailAssetCode').text(asset.assetCode || '-');
            $('#detailAssetName').text(asset.assetName || '-');
            $('#detailAssetType').text(asset.assetType || '-');
            $('#detailAssetStatus').html(asset.assetStatus ? renderStatusBadge(asset.assetStatus) : '-');
            $('#detailAcquisitionDate').text(asset.assetAcquisitionDate ? formatToThaiDate(asset.assetAcquisitionDate) : '-');
            $('#detailAssetPrice').text(asset.assetPrice ? parseFloat(asset.assetPrice).toLocaleString('th-TH', { style: 'currency', currency: 'THB' }) : '-');
            $('#detailPurchaseFundType').text(asset.purchaseFundType || '-');
            $('#detailAssetCustodian').text(asset.assetCustodian || '-');

            const $logsContainer = $('#detailTransferLogs');
            $logsContainer.empty();
            if (asset.transferLogs && Array.isArray(asset.transferLogs) && asset.transferLogs.length > 0) {
                const logsHtml = '<ul>' + asset.transferLogs.map(log => `<li class="truncate list-disc ml-4">${formatLogDate(log)}</li>`).join('') + '</ul>';
                $logsContainer.html(logsHtml);
            } else {
                $logsContainer.html('<span class="text-slate-400">ไม่มีข้อมูล</span>');
            }

            const $imagesContainer = $('#detailImages');
            $imagesContainer.empty();
            if (asset.images && Array.isArray(asset.images) && asset.images.length > 0) {
                asset.images.forEach(url => {
                    if (url) {
                        const imgHtml = `<a href="${url}" target="_blank"><img src="${url}" class="w-20 h-20 object-cover border rounded-lg hover:shadow-lg transition-shadow"></a>`;
                        $imagesContainer.append(imgHtml);
                    }
                });
            } else {
                $imagesContainer.html('<span class="text-slate-400">ไม่มีรูปภาพ</span>');
            }

            $detailsContainer.removeClass('hidden');
        }
    });

    // พิมพ์ / บันทึก PDF ทะเบียนคุมทรัพย์สิน (ใช้แบบฟอร์มในระบบ 2 แผ่น: ค่าเสื่อมราคา + ประวัติซ่อมและการโอนย้าย)
    $('#app-view').on('click', '#downloadPdfBtn', function () {
        const tableData = $(this).data('tableData');
        const assetId = $(this).data('assetId');

        if (!tableData || !assetId) {
            Swal.fire('ผิดพลาด', 'กรุณาคำนวณค่าเสื่อมราคาก่อนพิมพ์เอกสาร', 'warning');
            return;
        }

        const asset = (appData.items || []).find(item => item.id === assetId);
        if (!asset) {
            Swal.fire('ผิดพลาด', 'ไม่พบข้อมูลครุภัณฑ์ที่เลือก', 'error');
            return;
        }

        const s = appData.settings || {};
        const rawLogo = s.logoUrl || '';
        const sanitizedLogos = (rawLogo && typeof sanitizeImageUrls === 'function') ? sanitizeImageUrls([rawLogo]) : [];
        const resolvedLogo = sanitizedLogos[0] || rawLogo || 'https://cdn-icons-png.flaticon.com/512/2897/2897785.png';

        // รวบรวมประวัติการซ่อมบำรุงของครุภัณฑ์นี้
        const repairHistory = (appData.repairRequests || [])
            .filter(r => {
                const rid = String(r.assetId || '').trim();
                return (asset.assetCode && rid === String(asset.assetCode).trim()) ||
                       (asset.id && rid === String(asset.id).trim());
            })
            .map(r => ({
                date: r.dateReported ? formatToThaiDate(r.dateReported) : '-',
                description: r.description || '-',
                reporter: r.reporter || '-',
                status: r.status || '-',
                note: r.id ? `เลขที่: ${r.id}` : ''
            }));

        // รวบรวมประวัติการโอนย้ายจากแท็บ transferHistory (และ fallback จาก transferLogs เดิมของครุภัณฑ์)
        const transferFromSheet = (appData.transferHistory || [])
            .filter(t => {
                return (asset.id && String(t.assetId || '') === String(asset.id)) ||
                       (asset.assetCode && String(t.assetCode || '') === String(asset.assetCode));
            })
            .map(t => ({
                date: t.timestamp ? formatToThaiDate(t.timestamp) : '-',
                locationChange: `${t.fromLocation || '-'} → ${t.toLocation || '-'}`,
                custodianChange: `${t.fromCustodian || '-'} → ${t.toCustodian || '-'}`,
                reason: [t.reason, t.note].filter(Boolean).join(' • ') || '-',
                operator: t.operator || '-'
            }));

        let transferHistory = transferFromSheet;
        if (transferHistory.length === 0 && Array.isArray(asset.transferLogs) && asset.transferLogs.length > 0) {
            transferHistory = asset.transferLogs.map(log => {
                if (typeof log === 'object' && log !== null) {
                    return {
                        date: log.date ? formatToThaiDate(log.date) : '-',
                        locationChange: `${log.fromLocation || '-'} → ${log.toLocation || '-'}`,
                        custodianChange: `${log.fromCustodian || '-'} → ${log.toCustodian || '-'}`,
                        reason: log.reason || '-',
                        operator: log.operator || '-'
                    };
                }
                return {
                    date: '-',
                    locationChange: typeof formatLogDate === 'function' ? formatLogDate(log) : String(log),
                    custodianChange: '-',
                    reason: '-',
                    operator: '-'
                };
            });
        }

        const ledgerPayload = {
            orgLogo: resolvedLogo,
            agencyName: s.agencyName || '-',
            organizationName: s.organizationName || '-',
            assetHeaderLabel: `${asset.assetCode || '-'} - ${asset.assetName || '-'}`,
            assetType: asset.assetType || '-',
            assetCode: asset.assetCode || '-',
            assetName: asset.assetName || '-',
            specifications: asset.specifications || '-',
            modelBrand: asset.modelBrand || '-',
            assetLocation: asset.assetLocation || '-',
            assetCustodian: asset.assetCustodian || '-',
            assetStatus: asset.assetStatus || '-',
            sellerName: asset.sellerName || '-',
            sellerAddress: asset.sellerAddress || '-',
            sellerPhone: asset.sellerPhone || '-',
            purchaseFundType: asset.purchaseFundType || '-',
            acquisitionMethod: asset.acquisitionMethod || '-',
            printedDate: formatToThaiDate(new Date().toISOString().slice(0, 10)),
            depreciationTable: tableData,
            repairHistory,
            transferHistory
        };

        try {
            localStorage.setItem('SMARTKURU_PRINT_LEDGER_DATA', JSON.stringify(ledgerPayload));
            window.open('views/print-asset-ledger.html?autoprint=1', '_blank');

            if (typeof callGasApi === 'function' && currentUser) {
                callGasApi('logAuditAction', {
                    actionType: 'พิมพ์ทะเบียนคุมทรัพย์สิน',
                    entity: 'items',
                    recordId: asset.assetCode || asset.id,
                    details: `พิมพ์ทะเบียนคุมทรัพย์สินและประวัติซ่อม/โอนย้าย "${asset.assetName}" (${asset.assetCode})`
                }).catch(() => {});
            }
        } catch (err) {
            Swal.fire('ไม่สามารถเปิดหน้าพิมพ์ได้', err.message, 'error');
        }
    });
});
