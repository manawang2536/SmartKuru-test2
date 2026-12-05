// ==========================================================================
// js/views/transfer-history.js - คอนโทรลเลอร์ระบบโอนย้ายครุภัณฑ์และประวัติโอนย้าย
// ==========================================================================

Object.assign(uiService, {
    renderTransferHistoryView: function () {
        const canTransfer = currentUser && ['admin', 'staff'].includes(currentUser.role);
        $('#openTransferModalBtn').toggleClass('hidden', !canTransfer);

        const list = Array.isArray(appData.transferHistory) ? appData.transferHistory : [];
        const currentYm = new Date().toISOString().slice(0, 7);
        const monthCount = list.filter(t => String(t.timestamp || '').startsWith(currentYm)).length;
        const uniqueAssets = new Set(list.map(t => t.assetCode || t.assetId).filter(Boolean)).size;

        $('#transferKpiTotal').text(list.length.toLocaleString('th-TH'));
        $('#transferKpiMonth').text(monthCount.toLocaleString('th-TH'));
        $('#transferKpiUniqueAssets').text(uniqueAssets.toLocaleString('th-TH'));

        const q = ($('#transferSearchInput').val() || '').toLowerCase().trim();
        const filtered = [...list]
            .reverse()
            .filter(t => {
                if (!q) return true;
                const hay = `${t.assetCode} ${t.assetName} ${t.fromLocation} ${t.toLocation} ${t.fromCustodian} ${t.toCustodian} ${t.reason} ${t.note} ${t.operator}`.toLowerCase();
                return hay.includes(q);
            });

        const $tbody = $('#transferHistoryTableBody');
        $tbody.empty();

        if (filtered.length === 0) {
            $tbody.html('<tr><td colspan="6" class="p-8 text-center text-slate-400 text-sm">ไม่พบประวัติการโอนย้ายครุภัณฑ์</td></tr>');
        } else {
            const rowsHtml = filtered.map(t => {
                const dateStr = typeof formatToThaiDateTime === 'function'
                    ? formatToThaiDateTime(t.timestamp)
                    : (t.timestamp || '-');
                const locChanged = (t.fromLocation || '-') !== (t.toLocation || '-');
                const custChanged = (t.fromCustodian || '-') !== (t.toCustodian || '-');

                return `
                    <tr class="hover:bg-slate-50/80 transition-colors">
                        <td class="p-3 text-xs text-slate-600 whitespace-nowrap">${dateStr}</td>
                        <td class="p-3">
                            <div class="font-bold text-slate-800">${t.assetName || '-'}</div>
                            <div class="text-xs font-mono text-teal-700">${t.assetCode || '-'}</div>
                        </td>
                        <td class="p-3 text-xs">
                            <div class="flex flex-wrap items-center gap-1.5">
                                <span class="px-2 py-0.5 rounded bg-slate-100 text-slate-600">${t.fromLocation || '-'}</span>
                                <i data-lucide="arrow-right" class="w-3.5 h-3.5 text-slate-400"></i>
                                <span class="px-2 py-0.5 rounded ${locChanged ? 'bg-teal-50 text-teal-800 font-bold border border-teal-200' : 'bg-slate-100 text-slate-600'}">${t.toLocation || '-'}</span>
                            </div>
                        </td>
                        <td class="p-3 text-xs">
                            <div class="flex flex-wrap items-center gap-1.5">
                                <span class="px-2 py-0.5 rounded bg-slate-100 text-slate-600">${t.fromCustodian || '-'}</span>
                                <i data-lucide="arrow-right" class="w-3.5 h-3.5 text-slate-400"></i>
                                <span class="px-2 py-0.5 rounded ${custChanged ? 'bg-blue-50 text-blue-800 font-bold border border-blue-200' : 'bg-slate-100 text-slate-600'}">${t.toCustodian || '-'}</span>
                            </div>
                        </td>
                        <td class="p-3 text-xs text-slate-600 max-w-[240px]">
                            <div class="font-medium text-slate-800">${t.reason || '-'}</div>
                            ${t.note ? `<div class="text-[11px] text-slate-400 mt-0.5">${t.note}</div>` : ''}
                        </td>
                        <td class="p-3 text-xs text-slate-600 whitespace-nowrap">${t.operator || '-'}</td>
                    </tr>
                `;
            }).join('');
            $tbody.html(rowsHtml);
        }

        lucide.createIcons();
    },

    openTransferModal: function () {
        if (!currentUser || !['admin', 'staff'].includes(currentUser.role)) {
            Swal.fire('ไม่มีสิทธิ์ดำเนินการ', 'เฉพาะผู้ดูแลระบบหรือเจ้าหน้าที่พัสดุเท่านั้นที่โอนย้ายครุภัณฑ์ได้', 'warning');
            return;
        }

        const activeItems = (appData.items || []).filter(i => String(i.isDeleted).toLowerCase() !== 'true');
        const locationNames = [...new Set([
            ...(appData.locations || []).map(l => l.name).filter(Boolean),
            ...activeItems.map(i => i.assetLocation).filter(Boolean)
        ])];
        const custodianNames = [...new Set([
            ...(appData.users || []).map(u => u.name).filter(Boolean),
            ...activeItems.map(i => i.assetCustodian).filter(Boolean)
        ])];
        let transferQrScanner = null;

        Swal.fire({
            title: 'บันทึกการโอนย้ายครุภัณฑ์',
            html: `
                <div class="text-left space-y-3 text-xs">
                    <div>
                        <div class="flex items-center justify-between mb-1">
                            <label class="font-semibold text-slate-700">เลือกครุภัณฑ์ที่ต้องการโอนย้าย <span class="text-red-500">*</span></label>
                            <button type="button" id="scanQrTransferBtn" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 border border-teal-200 font-semibold">
                                <i data-lucide="qr-code" class="w-3.5 h-3.5"></i> สแกน QR
                            </button>
                        </div>
                        <div id="transferQrBox" class="hidden p-2.5 bg-slate-900 rounded-xl mb-2">
                            <div id="transfer-qr-reader" class="rounded-lg overflow-hidden"></div>
                            <button type="button" id="stopQrTransferBtn" class="mt-2 w-full bg-slate-800 text-white py-1.5 rounded-lg text-xs">ปิดกล้อง</button>
                        </div>
                        <select id="transferAssetSelect" class="form-input text-sm">
                            <option value="">-- เลือกรหัสครุภัณฑ์ --</option>
                            ${activeItems.map(i => `<option value="${i.id}" data-code="${i.assetCode}">${i.assetCode} - ${i.assetName}</option>`).join('')}
                        </select>
                    </div>

                    <div id="transferCurrentInfoBox" class="hidden p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-2 gap-2">
                        <div>
                            <span class="text-[11px] text-slate-400 block">สถานที่ตั้งปัจจุบัน</span>
                            <strong id="transferCurLocation" class="text-slate-700">-</strong>
                        </div>
                        <div>
                            <span class="text-[11px] text-slate-400 block">ผู้รับผิดชอบปัจจุบัน</span>
                            <strong id="transferCurCustodian" class="text-slate-700">-</strong>
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                            <label class="block font-semibold text-slate-700 mb-1">สถานที่ตั้งใหม่ (ห้อง / อาคาร)</label>
                            <input type="text" id="transferToLocation" list="transferLocationDatalist" class="form-input text-sm" placeholder="เลือกหรือพิมพ์ห้องใหม่">
                            <datalist id="transferLocationDatalist">
                                ${locationNames.map(n => `<option value="${n}"></option>`).join('')}
                            </datalist>
                        </div>
                        <div>
                            <label class="block font-semibold text-slate-700 mb-1">ผู้รับผิดชอบคนใหม่</label>
                            <input type="text" id="transferToCustodian" list="transferCustodianDatalist" class="form-input text-sm" placeholder="เลือกหรือพิมพ์ชื่อผู้ดูแลใหม่">
                            <datalist id="transferCustodianDatalist">
                                ${custodianNames.map(n => `<option value="${n}"></option>`).join('')}
                            </datalist>
                        </div>
                    </div>

                    <div>
                        <label class="block font-semibold text-slate-700 mb-1">เหตุผลการโอนย้าย <span class="text-red-500">*</span></label>
                        <input type="text" id="transferReasonInput" class="form-input text-sm" placeholder="เช่น ครูย้ายห้องประจำชั้น / ย้ายโรงเรียน / ปรับเปลี่ยนสถานที่ใช้งาน">
                    </div>

                    <div>
                        <label class="block font-semibold text-slate-700 mb-1">หมายเหตุเพิ่มเติม (ถ้ามี)</label>
                        <input type="text" id="transferNoteInput" class="form-input text-sm" placeholder="เช่น เลขที่คำสั่ง หรือรายละเอียดประกอบ">
                    </div>
                </div>
            `,
            width: '580px',
            showCancelButton: true,
            confirmButtonText: 'ยืนยันการโอนย้าย',
            cancelButtonText: 'ยกเลิก',
            confirmButtonColor: '#0d9488',
            didOpen: () => {
                lucide.createIcons();
                const updateCurrentInfo = (assetId) => {
                    const found = activeItems.find(i => String(i.id) === String(assetId));
                    if (found) {
                        $('#transferCurrentInfoBox').removeClass('hidden');
                        $('#transferCurLocation').text(found.assetLocation || '-');
                        $('#transferCurCustodian').text(found.assetCustodian || '-');
                        if (!$('#transferToLocation').val()) $('#transferToLocation').val(found.assetLocation || '');
                        if (!$('#transferToCustodian').val()) $('#transferToCustodian').val(found.assetCustodian || '');
                    } else {
                        $('#transferCurrentInfoBox').addClass('hidden');
                    }
                };
                $('#transferAssetSelect').on('change', function () {
                    $('#transferToLocation').val('');
                    $('#transferToCustodian').val('');
                    updateCurrentInfo($(this).val());
                });

                const stopScanner = () => {
                    if (transferQrScanner && transferQrScanner.getState() === 2) {
                        transferQrScanner.stop().finally(() => $('#transferQrBox').addClass('hidden'));
                    } else {
                        $('#transferQrBox').addClass('hidden');
                    }
                };
                $('#scanQrTransferBtn').on('click', () => {
                    $('#transferQrBox').removeClass('hidden');
                    try {
                        transferQrScanner = new Html5Qrcode('transfer-qr-reader');
                        transferQrScanner.start(
                            { facingMode: 'environment' },
                            { fps: 30, qrbox: { width: 200, height: 140 } },
                            (decodedText) => {
                                const found = typeof findAssetByQrOrQuery === 'function' ? findAssetByQrOrQuery(decodedText, true) : null;
                                stopScanner();
                                if (found) {
                                    $('#transferAssetSelect').val(found.id).trigger('change');
                                } else {
                                    Swal.showValidationMessage('ไม่พบครุภัณฑ์จาก QR Code ที่สแกน');
                                }
                            },
                            () => {}
                        ).catch(() => $('#transferQrBox').addClass('hidden'));
                    } catch (e) {}
                });
                $('#stopQrTransferBtn').on('click', stopScanner);
            },
            willClose: () => {
                if (transferQrScanner && transferQrScanner.getState() === 2) {
                    transferQrScanner.stop().catch(() => {});
                }
            },
            preConfirm: () => {
                const assetId = $('#transferAssetSelect').val();
                const toLocation = ($('#transferToLocation').val() || '').trim();
                const toCustodian = ($('#transferToCustodian').val() || '').trim();
                const reason = ($('#transferReasonInput').val() || '').trim();
                const note = ($('#transferNoteInput').val() || '').trim();

                if (!assetId) {
                    Swal.showValidationMessage('กรุณาเลือกครุภัณฑ์ที่ต้องการโอนย้าย');
                    return false;
                }
                const found = activeItems.find(i => String(i.id) === String(assetId));
                if (!toLocation && !toCustodian) {
                    Swal.showValidationMessage('กรุณาระบุสถานที่ตั้งใหม่หรือผู้รับผิดชอบใหม่');
                    return false;
                }
                if (found && toLocation === (found.assetLocation || '') && toCustodian === (found.assetCustodian || '')) {
                    Swal.showValidationMessage('กรุณาเปลี่ยนสถานที่ตั้งหรือผู้รับผิดชอบอย่างน้อย 1 รายการให้ต่างจากเดิม');
                    return false;
                }
                if (!reason) {
                    Swal.showValidationMessage('กรุณาระบุเหตุผลการโอนย้าย');
                    return false;
                }
                return {
                    assetId: found ? found.id : assetId,
                    assetCode: found ? found.assetCode : '',
                    toLocation,
                    toCustodian,
                    reason,
                    note
                };
            }
        }).then(async (res) => {
            if (!res.isConfirmed || !res.value) return;
            $.LoadingOverlay("show", { text: "กำลังบันทึกการโอนย้าย..." });
            try {
                const result = await callGasApi('transferAsset', res.value);
                if (result && result.transfer) {
                    if (!Array.isArray(appData.transferHistory)) appData.transferHistory = [];
                    appData.transferHistory.push(result.transfer);
                }
                if (result && result.updatedFields) {
                    const targetItem = (appData.items || []).find(i => String(i.id) === String(result.updatedFields.id));
                    if (targetItem) {
                        targetItem.assetLocation = result.updatedFields.assetLocation;
                        targetItem.assetCustodian = result.updatedFields.assetCustodian;
                    }
                }
                uiService.renderTransferHistoryView();
                Swal.fire('โอนย้ายสำเร็จ!', 'อัปเดตสถานที่ตั้ง/ผู้รับผิดชอบ และบันทึกประวัติโอนย้ายเรียบร้อยแล้ว', 'success');
            } catch (err) {
                dataService.handleError(err);
            } finally {
                $.LoadingOverlay("hide");
            }
        });
    }
});

$(document).ready(function () {
    $('#app-view').on('click', '#openTransferModalBtn', () => uiService.openTransferModal());
    $('#app-view').on('input', '#transferSearchInput', () => uiService.renderTransferHistoryView());
});
