// ==========================================================================
// js/scanner.js - ระบบสแกน QR Code ผ่านกล้อง (Html5Qrcode) พร้อมเสียง Beep
// ==========================================================================

let html5QrcodeScanner = null;

const scannerService = {
    _initialized: false,

    init: function () {
        if (this._initialized) return;
        this._initialized = true;

        // ปุ่มเปิดกล้องสแกน QR Code
        $('#app-view').on('click', '#scan-qrcode-btn', () => {
            $('#scanner-container').removeClass('hidden');
            html5QrcodeScanner = new Html5Qrcode("reader");

            html5QrcodeScanner.start(
                { facingMode: "environment" },
                {
                    fps: 30,
                    qrbox: { width: 250, height: 150 }
                },
                this.onScanSuccess,
                this.onScanFailure
            ).catch(err => {
                console.error("Unable to start scanning.", err);
                Swal.fire('ข้อผิดพลาด', 'ไม่สามารถเข้าถึงกล้องได้ หรือไม่มีกล้องบนอุปกรณ์นี้', 'error');
                $('#scanner-container').addClass('hidden');
            });
        });

        // ปุ่มปิดกล้อง
        $('#app-view').on('click', '#close-scanner-btn', () => {
            this.stopScanner();
        });
    },

    onScanSuccess: function (decodedText, decodedResult) {
        console.log(`Code matched = ${decodedText}`, decodedResult);

        // สกัดรหัสครุภัณฑ์ให้รองรับทั้งป้าย QR Code ชุดเก่า (id / assetCode) และป้ายชุดใหม่ (Smart URL)
        const cleanCode = typeof extractAssetCodeFromQr === 'function' ? extractAssetCodeFromQr(decodedText) : decodedText;
        $('#inspectionAssetCode').val(cleanCode).trigger('blur');

        // ส่งเสียงบี๊บสั้นๆ
        try {
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);

            gainNode.gain.value = 0.5;
            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(800, audioContext.currentTime);

            oscillator.start();
            oscillator.stop(audioContext.currentTime + 0.15);
        } catch (audioErr) {
            console.warn("Audio beep skipped:", audioErr);
        }

        // หยุดการทำงานของกล้องและซ่อนหน้าต่างสแกน
        if (html5QrcodeScanner) {
            html5QrcodeScanner.clear().then(() => {
                $('#scanner-container').addClass('hidden');
            }).catch(err => {
                console.error("Failed to clear scanner", err);
                $('#scanner-container').addClass('hidden');
            });
        }
    },

    onScanFailure: function () {
        // ข้ามการแจ้งเตือนขณะกำลังส่องหา QR Code
    },

    stopScanner: function () {
        if (html5QrcodeScanner && html5QrcodeScanner.getState() === 2) {
            html5QrcodeScanner.stop().catch(err => {
                console.warn("Scanner might already be stopped.", err);
            });
        }
        $('#scanner-container').addClass('hidden');
    }
};
