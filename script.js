window.onload = function() {
    loadHistory();

    // URL'de hash (#) varsa içeriği oku
    if (window.location.hash) {
        const hashData = window.location.hash.substring(1);
        handleIncomingPaste(hashData);
    }
}

// Sistem arka planda her paste için rastgele benzersiz bir şifreleme anahtarı üretir
function generateRandomKey(length = 16) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

function createPaste() {
    const text = document.getElementById('pasteInput').value.trim();
    const title = document.getElementById('pasteTitle').value.trim() || "Untitled Paste";
    const expiration = document.getElementById('expiration').value;

    if (!text) { alert("Lütfen içerik yazın!"); return; }

    // Süre sınırını hesapla
    let expiryTime = "never";
    const now = new Date().getTime();
    if (expiration === "10m") expiryTime = now + (10 * 60 * 1000);
    else if (expiration === "1h") expiryTime = now + (60 * 60 * 1000);
    else if (expiration === "1d") expiryTime = now + (24 * 60 * 60 * 1000);

    // Arkada otomatik anahtar üretiliyor (Kullanıcı şifre girmiyor)
    const systemSecretKey = generateRandomKey();

    // Metni bu gizli sistem anahtarıyla şifreliyoruz (Güvenli/Private olması için)
    const encryptedText = CryptoJS.AES.encrypt(text, systemSecretKey).toString();

    // Veri paketi
    let payload = {
        t: title,
        x: encryptedText,
        e: expiryTime
    };

    // Sıkıştırıp URL dostu kısa Base64 yapıyoruz
    const jsonStr = JSON.stringify(payload);
    const base64Data = btoa(unescape(encodeURIComponent(jsonStr)))
                       .replace(/\+/g, '-') 
                       .replace(/\//g, '_')
                       .replace(/=/g, '');

    // Anahtarı ve veriyi birleştirip tek bir gizemli kod yapıyoruz (Örn: #a7F2k9_jD9...)
    const finalHash = systemSecretKey + "~" + base64Data;

    const shareLink = window.location.origin + window.location.pathname + '#' + finalHash;

    // Linki ekranda göster
    document.getElementById('shareUrl').value = shareLink;
    document.getElementById('outputArea').style.display = 'block';
    document.getElementById('copyBtn').style.display = 'block';

    saveToHistory(title, shareLink);
}

function handleIncomingPaste(hashData) {
    try {
        if (!hashData.includes("~")) {
            alert("Geçersiz link!");
            return;
        }

        // Linkteki gizli anahtarı ve veriyi ayır
        const parts = hashData.split("~");
        const systemSecretKey = parts[0];
        let base64Data = parts[1];

        // Base64 formatını düzelt
        let cleanedBase64 = base64Data.replace(/-/g, '+').replace(/_/g, '/');
        while (cleanedBase64.length % 4) cleanedBase64 += '=';

        const jsonStr = decodeURIComponent(escape(atob(cleanedBase64)));
        let payload = JSON.parse(jsonStr);

        // Süre kontrolü
        if (payload.e !== "never" && new Date().getTime() > payload.e) {
            document.getElementById('pasteInput').value = "❌ BU LİNKİN SÜRESİ DOLMUŞTUR!";
            document.getElementById('pasteInput').readOnly = true;
            return;
        }

        // Arkadaki sistem anahtarıyla metni otomatik çöz (Kullanıcıya hiçbir şey sorma)
        const bytes = CryptoJS.AES.decrypt(payload.x, systemSecretKey);
        const decryptedText = bytes.toString(CryptoJS.enc.Utf8);

        // Ekranı doldur
        document.getElementById('pasteTitle').value = payload.t;
        document.getElementById('pasteInput').value = decryptedText;

        // Okuma modunda kilitle
        document.getElementById('pasteTitle').readOnly = true;
        document.getElementById('pasteInput').readOnly = true;
        document.getElementById('actionBtn').style.display = 'none';
        document.querySelector('.settings-panel').style.opacity = '0.5';

    } catch (e) {
        alert("Bozuk veya geçersiz link!");
    }
}

// LocalStorage Geçmiş
function saveToHistory(title, link) {
    let history = JSON.parse(localStorage.getItem('paste_history')) || [];
    history.unshift({ title: title, link: link });
    if (history.length > 10) history.pop();
    localStorage.setItem('paste_history', JSON.stringify(history));
    loadHistory();
}

function loadHistory() {
    const historyList = document.getElementById('historyList');
    historyList.innerHTML = "";
    let history = JSON.parse(localStorage.getItem('paste_history')) || [];
    history.forEach(item => {
        const li = document.createElement('li');
        li.innerHTML = `<a href="${item.link}">${item.title}</a>`;
        historyList.appendChild(li);
    });
}

function copyLink() {
    const copyText = document.getElementById('shareUrl');
    copyText.select();
    navigator.clipboard.writeText(copyText.value);
    alert("Gizli link kopyalandı!");
}

function resetPage() {
    window.location.href = window.location.origin + window.location.pathname;
}