// ==========================================================================
// js/views/qr-code-print.js - คอนโทรลเลอร์หน้าพิมพ์ QR Code เป็นชุด (Batch QR Code Print)
// ==========================================================================

Object.assign(uiService, {
    renderQrCodePrintView: function () {
        const $select = $('#barcodeAssetSelect');
        if ($select.hasClass('select2-hidden-accessible')) {
            $select.select2('destroy');
        }
        $select.empty();
        appData.items.forEach(i => {
            $select.append(`<option value="${i.assetCode}">${i.assetCode} - ${i.assetName}</option>`);
        });
        $select.select2({
            placeholder: 'พิมพ์รหัสหรือชื่อครุภัณฑ์ (เลือกได้หลายรายการ)',
            allowClear: true,
            width: '100%'
        });

        const uniqueLocations = [...new Set(appData.items.map(i => i.assetLocation).filter(Boolean))];
        populateSelect('#qrFilterLocation', uniqueLocations, 'เลือกตามสถานที่ตั้ง');

        const defaultBaseUrl = typeof getPublicBaseUrl === 'function' ? getPublicBaseUrl() : `${window.location.origin}${window.location.pathname}`;
        $('#qrPublicBaseUrlInput').val(defaultBaseUrl);
        $('#qrUrlFormatPreview').text(`${defaultBaseUrl}?asset=ASSET-001`);

        $('#barcodeOutput').empty();
        $('#printBarcodesBtn').addClass('hidden');
        lucide.createIcons();
    },

    handleBarcodeGeneration: function () {
        const selectedCodes = $('#barcodeAssetSelect').val() || [];
        const $output = $('#barcodeOutput');
        $output.empty();

        if (!Array.isArray(selectedCodes) || selectedCodes.length === 0) {
            Swal.fire('กรุณาเลือกครุภัณฑ์', 'โปรดเลือกครุภัณฑ์อย่างน้อย 1 รายการเพื่อสร้าง QR Code', 'warning');
            $('#printBarcodesBtn').addClass('hidden');
            return;
        }

        const customBaseUrl = ($('#qrPublicBaseUrlInput').val() || '').trim();
        if (customBaseUrl) {
            localStorage.setItem('SMARTKURU_PUBLIC_BASE_URL', customBaseUrl);
        }

        const orgName = (appData.settings && appData.settings.organizationName) || 'SmartKuru';
        let createdCount = 0;

        selectedCodes.forEach((code, idx) => {
            const asset = appData.items.find(item => item.assetCode === code);
            if (asset && (asset.id || asset.assetCode)) {
                const containerId = `qrcode-item-${idx}`;
                const qrUrl = typeof buildAssetQrUrl === 'function' ? buildAssetQrUrl(asset, customBaseUrl) : (asset.id || asset.assetCode);
                const itemHtml = `
                    <div class="barcode-item text-center p-4 bg-white border border-slate-200 rounded-2xl shadow-sm flex flex-col items-center"
                        data-code="${asset.assetCode}" data-name="${asset.assetName}">
                        <p class="text-[10px] font-semibold text-slate-400 truncate w-full mb-1.5">${orgName}</p>
                        <div id="${containerId}" class="p-2 bg-white rounded-lg border border-slate-100"></div>
                        <p class="text-xs font-bold font-mono text-blue-700 mt-2 truncate w-full">${asset.assetCode}</p>
                        <p class="text-[11px] text-slate-600 truncate w-full" title="${asset.assetName}">${asset.assetName}</p>
                    </div>`;
                $output.append(itemHtml);

                const qrEl = document.getElementById(containerId);
                new QRCode(qrEl, {
                    text: qrUrl,
                    width: 112,
                    height: 112,
                    correctLevel: QRCode.CorrectLevel.M
                });
                createdCount++;
            }
        });

        if (createdCount > 0) {
            $('#printBarcodesBtn').removeClass('hidden');
        } else {
            $('#printBarcodesBtn').addClass('hidden');
        }
    },

    handleBarcodePrinting: function () {
        const qrItems = [];
        $('#barcodeOutput .barcode-item').each(function () {
            const img = $(this).find('img')[0] || $(this).find('canvas')[0];
            const imgSrc = img ? (img.src || (img.toDataURL && img.toDataURL('image/png'))) : '';
            if (imgSrc) {
                qrItems.push({
                    imgSrc: imgSrc,
                    assetCode: $(this).data('code'),
                    assetName: $(this).data('name')
                });
            }
        });

        if (qrItems.length === 0) {
            Swal.fire('ผิดพลาด', 'ไม่พบ QR Code ที่จะพิมพ์ กรุณากดปุ่มสร้าง QR Code ก่อน', 'error');
            return;
        }

        this._openPrintWindow(qrItems);
    },

    _openPrintWindow: function (qrItems) {
        const orgName = (appData.settings && appData.settings.organizationName) || 'SmartKuru';
        const cardsHtml = qrItems.map(item => `
            <div class="qr-sticker">
                <div class="org">${orgName}</div>
                <img src="${item.imgSrc}" alt="${item.assetCode}">
                <div class="code">${item.assetCode}</div>
                <div class="name">${item.assetName}</div>
            </div>
        `).join('');

        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <!DOCTYPE html>
            <html lang="th">
            <head>
                <meta charset="UTF-8">
                <title>พิมพ์สติ๊กเกอร์ QR Code ครุภัณฑ์</title>
                <style>
                    body { font-family: 'Sarabun', sans-serif; margin: 16px; background: #fff; }
                    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
                    .qr-sticker {
                        border: 1px dashed #94a3b8;
                        border-radius: 10px;
                        padding: 10px 8px;
                        text-align: center;
                        page-break-inside: avoid;
                    }
                    .qr-sticker img { width: 110px; height: 110px; margin: 4px auto; display: block; }
                    .org { font-size: 10px; color: #64748b; margin-bottom: 2px; }
                    .code { font-size: 12px; font-weight: bold; color: #0f172a; margin-top: 4px; }
                    .name { font-size: 11px; color: #475569; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
                    @media print { body { margin: 0; } }
                </style>
            </head>
            <body>
                <div class="grid">${cardsHtml}</div>
            </body>
            </html>
        `);
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => {
            printWindow.print();
            printWindow.close();
        }, 350);
    }
});

// Event Listeners ประจำหน้า พิมพ์ QR Code
$(document).ready(function () {
    $('#app-view').on('click', '#generateBarcodeBtn', () => uiService.handleBarcodeGeneration());
    $('#app-view').on('click', '#printBarcodesBtn', () => uiService.handleBarcodePrinting());
    
    $('#app-view').on('click', '#selectAllQrBtn', () => {
        const allCodes = appData.items.map(i => i.assetCode);
        $('#barcodeAssetSelect').val(allCodes).trigger('change');
    });

    $('#app-view').on('click', '#clearQrSelectionBtn', () => {
        $('#barcodeAssetSelect').val(null).trigger('change');
        $('#qrFilterLocation').val('');
        $('#barcodeOutput').empty();
        $('#printBarcodesBtn').addClass('hidden');
    });

    $('#app-view').on('change', '#qrFilterLocation', function () {
        const loc = $(this).val();
        if (!loc) return;
        const codesInLoc = appData.items.filter(i => i.assetLocation === loc).map(i => i.assetCode);
        $('#barcodeAssetSelect').val(codesInLoc).trigger('change');
    });

    $('#app-view').on('input', '#qrPublicBaseUrlInput', function () {
        const val = ($(this).val() || '').trim();
        const previewBase = typeof getPublicBaseUrl === 'function' ? getPublicBaseUrl(val) : val;
        $('#qrUrlFormatPreview').text(`${previewBase}?asset=ASSET-001`);
    });
});
