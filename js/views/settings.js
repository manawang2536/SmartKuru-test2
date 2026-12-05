// ==========================================================================
// js/views/settings.js - คอนโทรลเลอร์หน้าตั้งค่าระบบ (System Settings)
// ==========================================================================

Object.assign(uiService, {
    renderSettings: function () {
        const s = appData.settings || {};
        $('#assetCodePrefix').val(s.assetCodePrefix || '');
        $('#organizationName').val(s.organizationName || '');
        $('#agencyName').val(s.agencyName || '');
        $('#schoolCode').val(s.schoolCode || '');
        $('#schoolPhone').val(s.schoolPhone || '');
        $('#schoolEmail').val(s.schoolEmail || '');
        $('#directorName').val(s.directorName || '');
        $('#supplyOfficerName').val(s.supplyOfficerName || '');
        $('#schoolAddress').val(s.schoolAddress || '');
        $('#logoUrl').val(s.logoUrl || '');
        $('#slideTemplateId').val(s.slideTemplateId || '');
        $('#numberFormat').val(s.numberFormat || localStorage.getItem('SMARTKURU_NUMBER_FORMAT') || 'arabic');
        $('#docOrgPrefix').val(s.docOrgPrefix || '');
        $('#docRepairPrefix').val(s.docRepairPrefix || 'ซ');
        $('#docBorrowPrefix').val(s.docBorrowPrefix || 'ย');
        $('#docTransferPrefix').val(s.docTransferPrefix || 'อ');
        $('#docSeqDigits').val(String(s.docSeqDigits || '3'));

        const presetPatterns = [
            '{ORG} {TYPE}-{SEQ}/{YEAR}',
            '{ORG} {TYPE}{SEQ}/{YEAR}',
            '{ORG}/{TYPE}/{SEQ}/{YEAR}',
            '{ORG} {TYPE}-{YEAR}-{SEQ}',
            '{TYPE}{YEAR2}-{SEQ}'
        ];
        const savedPattern = String(s.docNumberPattern || '{ORG} {TYPE}-{SEQ}/{YEAR}').trim();
        if (presetPatterns.includes(savedPattern)) {
            $('#docNumberPatternSelect').val(savedPattern);
            $('#docNumberPatternCustom').addClass('hidden').val('');
        } else {
            $('#docNumberPatternSelect').val('custom');
            $('#docNumberPatternCustom').removeClass('hidden').val(savedPattern);
        }
        $('#publicBaseUrl').val(s.publicBaseUrl || localStorage.getItem('SMARTKURU_PUBLIC_BASE_URL') || '');
        $('#notifyEmails').val(s.notifyEmails || '');
        $('#telegramBotToken').val(s.telegramBotToken || '');
        $('#telegramChatId').val(s.telegramChatId || '');
        $('#lineChannelAccessToken').val(s.lineChannelAccessToken || '');
        $('#lineTargetId').val(s.lineTargetId || '');
        $('#notifyOnRepair').prop('checked', String(s.notifyOnRepair || 'true').toLowerCase() !== 'false');

        const previewUrl = s.logoUrl || 'https://cdn-icons-png.flaticon.com/512/2897/2897785.png';
        $('#settingsLogoPreview').attr('src', previewUrl);
        $('#logoFileInput').val('');
        $('#logoFileName').text('ยังไม่ได้เลือกไฟล์ใหม่');
        $('#settings-form').removeData('uploadedLogoBase64');
        this.updateDocNoPreviews();
        lucide.createIcons();
    },

    updateDocNoPreviews: function () {
        const s = appData.settings || {};
        const thaiYear = String(new Date().getFullYear() + 543);
        const savedYear = String(s.docSeqYear || '').trim();
        const isSameYear = savedYear === thaiYear;

        const orgPrefix = ($('#docOrgPrefix').val() || '').trim();
        const repPrefix = ($('#docRepairPrefix').val() || 'ซ').trim() || 'ซ';
        const borPrefix = ($('#docBorrowPrefix').val() || 'ย').trim() || 'ย';
        const trPrefix = ($('#docTransferPrefix').val() || 'อ').trim() || 'อ';

        const nextRep = (isSameYear ? (parseInt(s.docRepairSeq, 10) || 0) : 0) + 1;
        const nextBor = (isSameYear ? (parseInt(s.docBorrowSeq, 10) || 0) : 0) + 1;
        const nextTr = (isSameYear ? (parseInt(s.docTransferSeq, 10) || 0) : 0) + 1;

        const digits = Math.min(6, Math.max(2, parseInt($('#docSeqDigits').val(), 10) || 3));
        const selectedPat = $('#docNumberPatternSelect').val();
        const pattern = (selectedPat === 'custom'
            ? ($('#docNumberPatternCustom').val() || '{ORG} {TYPE}-{SEQ}/{YEAR}')
            : (selectedPat || '{ORG} {TYPE}-{SEQ}/{YEAR}')).trim();
        const year2 = thaiYear.slice(-2);

        const fmt = (pfx, num) => {
            const seq = String(num).padStart(digits, '0');
            return pattern
                .replace(/\{ORG\}/gi, orgPrefix)
                .replace(/\{TYPE\}/gi, pfx)
                .replace(/\{SEQ\}/gi, seq)
                .replace(/\{YEAR2\}/gi, year2)
                .replace(/\{YEAR\}/gi, thaiYear)
                .replace(/^[\s\/\-]+/, '')
                .replace(/\s{2,}/g, ' ')
                .trim();
        };

        $('#previewNextRepairNo').text(fmt(repPrefix, nextRep));
        $('#previewNextBorrowNo').text(fmt(borPrefix, nextBor));
        $('#previewNextTransferNo').text(fmt(trPrefix, nextTr));
    },

    handleSettingsSubmit: function (form) {
        const $submitBtn = $(form).find('button[type="submit"]');
        const uploadedLogo = $('#settings-form').data('uploadedLogoBase64');
        const newSettings = {
            assetCodePrefix: $('#assetCodePrefix').val().trim(),
            organizationName: $('#organizationName').val().trim(),
            agencyName: $('#agencyName').val().trim(),
            schoolCode: $('#schoolCode').val().trim(),
            schoolPhone: $('#schoolPhone').val().trim(),
            schoolEmail: $('#schoolEmail').val().trim(),
            directorName: $('#directorName').val().trim(),
            supplyOfficerName: $('#supplyOfficerName').val().trim(),
            schoolAddress: $('#schoolAddress').val().trim(),
            logoUrl: uploadedLogo || $('#logoUrl').val().trim(),
            slideTemplateId: $('#slideTemplateId').val().trim(),
            numberFormat: $('#numberFormat').val() || 'arabic',
            docOrgPrefix: $('#docOrgPrefix').val().trim(),
            docRepairPrefix: $('#docRepairPrefix').val().trim() || 'ซ',
            docBorrowPrefix: $('#docBorrowPrefix').val().trim() || 'ย',
            docTransferPrefix: $('#docTransferPrefix').val().trim() || 'อ',
            docNumberPattern: $('#docNumberPatternSelect').val() === 'custom'
                ? ($('#docNumberPatternCustom').val().trim() || '{ORG} {TYPE}-{SEQ}/{YEAR}')
                : ($('#docNumberPatternSelect').val() || '{ORG} {TYPE}-{SEQ}/{YEAR}'),
            docSeqDigits: $('#docSeqDigits').val() || '3',
            publicBaseUrl: $('#publicBaseUrl').val().trim(),
            notifyEmails: $('#notifyEmails').val().trim(),
            telegramBotToken: $('#telegramBotToken').val().trim(),
            telegramChatId: $('#telegramChatId').val().trim(),
            lineChannelAccessToken: $('#lineChannelAccessToken').val().trim(),
            lineTargetId: $('#lineTargetId').val().trim(),
            notifyOnRepair: $('#notifyOnRepair').is(':checked') ? 'true' : 'false'
        };
        if (newSettings.publicBaseUrl) {
            localStorage.setItem('SMARTKURU_PUBLIC_BASE_URL', newSettings.publicBaseUrl);
        }
        localStorage.setItem('SMARTKURU_NUMBER_FORMAT', newSettings.numberFormat || 'arabic');
        if (typeof renderSchoolFooters === 'function') renderSchoolFooters(newSettings);
        $('#settings-form').removeData('uploadedLogoBase64');
        dataService.saveSettings(newSettings, $submitBtn);
    }
});

// Event Listeners ประจำหน้าตั้งค่าระบบ
$(document).ready(function () {
    $('#app-view').on('submit', '#settings-form', function (e) {
        e.preventDefault();
        if ($(this).valid()) uiService.handleSettingsSubmit(this);
    });

    // อัปเดตตัวอย่างเลขที่เอกสารแบบเรียลไทม์เมื่อพิมพ์ Prefix หรือเปลี่ยนรูปแบบ/จำนวนหลัก
    $('#app-view').on('input change', '#docOrgPrefix, #docRepairPrefix, #docBorrowPrefix, #docTransferPrefix, #docSeqDigits, #docNumberPatternCustom', function () {
        uiService.updateDocNoPreviews();
    });
    $('#app-view').on('change', '#docNumberPatternSelect', function () {
        const isCustom = $(this).val() === 'custom';
        $('#docNumberPatternCustom').toggleClass('hidden', !isCustom);
        if (isCustom && !$('#docNumberPatternCustom').val().trim()) {
            $('#docNumberPatternCustom').val('{ORG} {TYPE}-{SEQ}/{YEAR}');
        }
        uiService.updateDocNoPreviews();
    });

    // ปุ่มรีเซ็ตเลขรันเอกสาร (สำหรับ Admin)
    $('#app-view').on('click', '.reset-doc-seq-btn', async function () {
        const target = $(this).data('target') || 'all';
        const labelMap = {
            all: 'ทุกประเภทเอกสาร (ซ่อม / ยืม-คืน / โอนย้าย)',
            repair: 'ใบแจ้งซ่อม',
            borrow: 'ใบยืม-คืน',
            transfer: 'ใบโอนย้าย'
        };
        const thaiYear = new Date().getFullYear() + 543;
        const { isConfirmed, value: startNum } = await Swal.fire({
            title: `รีเซ็ตเลขที่เอกสาร (${labelMap[target] || target})`,
            html: `<p class="text-xs text-slate-600 mb-2">ระบุเลขล่าสุดที่ต้องการตั้งค่า (ใส่ <strong>0</strong> เพื่อให้ใบถัดไปเริ่มที่ <strong>001/${thaiYear}</strong>)</p>`,
            input: 'number',
            inputValue: 0,
            inputAttributes: { min: 0, step: 1 },
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            confirmButtonText: 'ยืนยันรีเซ็ต',
            cancelButtonText: 'ยกเลิก'
        });

        if (!isConfirmed) return;
        $.LoadingOverlay("show", { text: "กำลังรีเซ็ตเลขที่เอกสาร..." });
        try {
            const res = await callGasApi('resetDocumentCounters', {
                target,
                startAt: Math.max(0, parseInt(startNum, 10) || 0)
            });
            if (res && res.status === 'success') {
                appData.settings = Object.assign({}, appData.settings, {
                    docSeqYear: res.docSeqYear,
                    docRepairSeq: res.docRepairSeq,
                    docBorrowSeq: res.docBorrowSeq,
                    docTransferSeq: res.docTransferSeq
                });
                uiService.updateDocNoPreviews();
                Swal.fire('รีเซ็ตสำเร็จ!', `อัปเดตเลขรันของ ${labelMap[target]} เรียบร้อยแล้ว`, 'success');
            }
        } catch (err) {
            dataService.handleError(err);
        } finally {
            $.LoadingOverlay("hide");
        }
    });

    // อัปโหลดไฟล์โลโก้ และสร้าง Base64 Live Preview
    $('#app-view').on('change', '#logoFileInput', async function (e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
            const compressedLogo = await compressImageFile(file, 512, 0.85, { preservePng: true });
            $('#settingsLogoPreview').attr('src', compressedLogo);
            $('#logoFileName').text(`เลือกไฟล์: ${file.name}`);
            $('#settings-form').data('uploadedLogoBase64', compressedLogo);
        } catch (err) {
            console.error('Logo compression error:', err);
            Swal.fire('ผิดพลาด', 'ไม่สามารถอ่านไฟล์โลโก้ได้', 'error');
        }
    });

    // กำหนด URL ของโลโก้โดยตรง
    $('#app-view').on('input', '#logoUrl', function () {
        const url = $(this).val().trim();
        if (url) {
            $('#settingsLogoPreview').attr('src', url);
            $('#settings-form').removeData('uploadedLogoBase64');
            $('#logoFileName').text('ใช้ URL โลโก้ที่ระบุ');
        }
    });

    // ปุ่มทดสอบส่งการแจ้งเตือน Email / Telegram / LINE OA (ส่งค่าที่กรอกอยู่ในหน้าจอไปทดสอบได้ทันที)
    $('#app-view').on('click', '#testNotificationBtn, .test-notification-trigger', async function () {
        const $btn = $(this);
        const testPayload = {
            notifyEmails: ($('#notifyEmails').val() || '').trim(),
            telegramBotToken: ($('#telegramBotToken').val() || '').trim(),
            telegramChatId: ($('#telegramChatId').val() || '').trim(),
            lineChannelAccessToken: ($('#lineChannelAccessToken').val() || '').trim(),
            lineTargetId: ($('#lineTargetId').val() || '').trim()
        };

        if (!testPayload.notifyEmails && !testPayload.telegramBotToken && !testPayload.lineChannelAccessToken) {
            Swal.fire('ยังไม่ได้กรอกช่องทางแจ้งเตือน', 'กรุณากรอกอีเมล, Telegram Bot หรือ LINE OA อย่างน้อย 1 ช่องทางก่อนกดทดสอบ', 'warning');
            return;
        }

        setButtonLoading($btn, true, 'กำลังทดสอบส่ง...');
        try {
            const res = await callGasApi('testNotification', testPayload);
            const r = (res && res.results) ? res.results : {};
            const errors = (res && Array.isArray(res.errors)) ? res.errors : [];
            const okChannels = [];
            if (r.email === 'sent') okChannels.push('Email');
            if (r.telegram === 200) okChannels.push('Telegram');
            if (r.line === 200) okChannels.push('LINE OA');

            if (errors.length > 0) {
                Swal.fire({
                    title: okChannels.length > 0 ? 'ส่งสำเร็จบางช่องทาง' : 'ส่งการแจ้งเตือนไม่สำเร็จ',
                    html: `
                        <div class="text-left text-xs space-y-2">
                            ${okChannels.length > 0 ? `<div class="p-2.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200"><strong>ส่งสำเร็จ:</strong> ${okChannels.join(', ')}</div>` : ''}
                            <div class="p-2.5 rounded-lg bg-rose-50 text-rose-800 border border-rose-200 space-y-1">
                                <strong>พบข้อผิดพลาด:</strong>
                                <ul class="list-disc list-inside">${errors.map(e => `<li>${e}</li>`).join('')}</ul>
                            </div>
                        </div>
                    `,
                    icon: okChannels.length > 0 ? 'warning' : 'error'
                });
            } else {
                const detail = okChannels.length > 0
                    ? `ส่งทดสอบสำเร็จไปยัง: ${okChannels.join(', ')} (กรุณาตรวจสอบในกล่องจดหมาย / Spam หรือกลุ่มแชท)`
                    : 'ส่งคำขอทดสอบเรียบร้อยแล้ว กรุณาตรวจสอบกล่องข้อความ';
                Swal.fire('ส่งทดสอบสำเร็จ!', detail, 'success');
            }
        } catch (err) {
            dataService.handleError(err);
        } finally {
            setButtonLoading($btn, false);
        }
    });
});
