/* =========================
   script.js - VERSI FINAL (SINGLE PAGE DENGAN TAB)
   [PERBAIKAN PENGGUNA]: 
   1. Badge notifikasi.png DIHAPUS.
   2. Popup "Taruhan Diterima" diubah untuk menampilkan detail taruhan & jumlah.
   3. Clock real-time ditambahkan di tab "Trend".
   
   [MODIFIKASI 5 DETIK - V2]:
   4. Overlay countdown 5 detik SEKARANG HANYA MENUTUPI area kontrol taruhan.
   5. Kontrol taruhan dibungkus secara dinamis dengan <div id="bet-controls-wrapper">.
   6. CSS diubah dari position:fixed menjadi position:absolute.
   ========================= */

(() => {
  'use strict';

  /* -------------------
     Quick DOM helpers
     ------------------- */
  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.from(document.querySelectorAll(sel));

  /* -------------------
     DOM elements (match index.html)
     ------------------- */
  const authContainer = $('#auth-container');
  const appContainer = $('#app-container');
  const saldoDisplay = $('#saldoDisplay');

  const modeButtons = $$('.mode');
  const periodCodeEl = $('#periodCode');
  const countdownEl = $('#countdown');
  const resultNumberEl = $('#result-number');

  const gameRecordsList = $('#game-records-list');
  const trendTableEl = $('#trend-table');
  const myHistoryList = $('#myHistoryList');

  const betPopup = $('#bet-popup');
  const betPopupContent = betPopup ? betPopup.querySelector('.popup-content') : null;
  const betPopupTitle = $('#bet-popup-title');
  const presets = betPopup ? betPopup.querySelectorAll('.preset') : [];
  const qtyInput = $('#qty-input');
  const qtyMinusBtn = $('#qty-minus');
  const qtyPlusBtn = $('#qty-plus');
  const totalDisplay = $('#total-display');
  const placeBetBtn = $('#place-bet-btn');
  const cancelBetBtn = $('#cancel-bet-btn');

  const multQuickBtns = $$('.mult-quick');
  const acakBtn = $('#acak-btn');

  const alertPopup = $('#alert-popup');
  const alertMessage = $('#alert-message');
  const closeAlertBtn = $('#close-alert-btn') || $('#close-alert') || null;

  const accountSelector = $('#account-selector');
  const resetSaldoBtn = $('#reset-saldo-btn');

  const maintenancePopup = $('#maintenance-popup');
  const closeMaintenanceBtn = $('#close-maintenance-btn');

  /* -------------------
     State
     ------------------- */
  let currentMode = '30s';
  let currentAccountType = 'demo';
  let saldoDemo = 500000;
  let betHistory = { demo: [], real: [] };
  let currentBet = { type: null, amount: 0, number: null, color: null, choice: null, mult: 1, mode: currentMode, placedAt: null, period: null };
  let currentMultiplier = 2;

  const DURATION_MAP = { '30s': 30, '1m': 60, '3m': 180, '5m': 300, '10m': 600 };
  const modes = ['30s','1m','3m','5m','10m'];
  const modeState = {};
  modes.forEach(m => {
    modeState[m] = {
      duration: DURATION_MAP[m],
      nextTs: null,
      secondsRemaining: 0,
      lastPeriodKey: null,
      gameHistory: [], 
      trendData: Array(10).fill(0), 
      trendMeta: { minggu: null, bulan: null, tahun: null },
      intervalId: null
    };
  });

  /* -------------------
     Utilities
     ------------------- */

  function formatRupiah(num) {
    num = Number(num) || 0;
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(num);
  }

  function getWeekNumber(d) {
    d = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(),0,1));
    return Math.ceil((((d - yearStart) / 86400000) + 1)/7);
  }

  function showAlert(msg) {
    if (alertPopup && alertMessage) {
      alertMessage.textContent = msg;
      alertPopup.style.display = 'flex';
      if (closeAlertBtn) closeAlertBtn.focus();
    } else {
      try { alert(msg); } catch(e) { console.log('ALERT', msg); }
    }
  }
  if (closeAlertBtn) closeAlertBtn.addEventListener('click', () => { if (alertPopup) alertPopup.style.display = 'none'; });
  if (closeMaintenanceBtn) closeMaintenanceBtn.addEventListener('click', () => { if (maintenancePopup) maintenancePopup.style.display = 'none'; });

  /* [PERUBAHAN 2] Helper untuk membuat HTML info taruhan */
  function generateBetInfoHtml(bet) {
    if (!bet) return '';
    
    if (bet.type === 'number') {
      const n = bet.number;
      // Gunakan kelas bola notifikasi
      const colorClass = (n == 0 || n == 5) ? 'ball-purple' : (n % 2 === 1 ? 'ball-green' : 'ball-red');
      return `<div class="num-ball ${colorClass}" style="margin: 0 auto;">${n}</div>`; // style untuk memusatkan
    }
    
    if (bet.type === 'color') {
      const colorName = String(bet.color).toLowerCase();
      // Map ke kelas warna notifikasi
      const colorClass = colorName === 'hijau' ? 'warna-hijau'
                       : colorName === 'merah' ? 'warna-merah'
                       : colorName === 'ungu' ? 'warna-ungu'
                       : 'warna-biru'; // fallback
      return `<span class="${colorClass}" style="margin: 0 auto;">${bet.color}</span>`;
    }
    
    if (bet.type === 'bs') {
      const isBig = bet.choice === 'BESAR';
      // Map ke kelas warna notifikasi
      const c = isBig ? 'warna-biru' : 'warna-kuning';
      const label = isBig ? 'Besar' : 'Kecil';
      return `<span class="${c}" style="margin: 0 auto;">${label}</span>`;
    }
    
    return ''; // Fallback
  }
  
  /* [PERUBAHAN 3] Fungsi untuk jam real-time */
  function startTrendClock() {
    const trendClockEl = $('#trend-clock');
    if (!trendClockEl) return;

    const updateClock = () => {
      const now = new Date();
      const h = String(now.getHours()).padStart(2, '0');
      const m = String(now.getMinutes()).padStart(2, '0');
      const s = String(now.getSeconds()).padStart(2, '0');
      trendClockEl.textContent = `${h}:${m}:${s}`;
    };
    
    updateClock(); // Panggil sekali saat start
    setInterval(updateClock, 1000); // Update tiap detik
  }


  /* =================================================
     [PERBAIKAN V4] SISTEM ANTRIAN NOTIFIKASI (PENGGANTI TOAST)
     ================================================= */
  
  let notificationQueue = []; // Antrian notifikasi
  let isNotificationActive = false; // Kunci untuk mencegah tumpang tindih
  let notifInterval = null; // Timer untuk popup
  let notifTimeout = null;  // Timeout untuk popup

  /**
   * Memproses notifikasi berikutnya dalam antrian.
   */
  function processNotificationQueue() {
    if (isNotificationActive || notificationQueue.length === 0) {
      return; // Jangan lakukan apa-apa jika notifikasi sedang aktif atau antrian kosong
    }

    isNotificationActive = true; // Kunci antrian
    const notif = notificationQueue.shift(); // Ambil notifikasi pertama

    // Tampilkan popup (Win, Lose, atau Info)
    // Callback-nya akan membuka kunci antrian
    showNotification(notif.type, notif.data);
  }

  /**
   * [PERBAIKAN PENGGUNA] Menampilkan Popup Notifikasi (untuk SEMUA jenis)
   * @param {string} type - 'win', 'lose', atau 'info'
   * @param {object} data - Data untuk ditampilkan
   */
  function showNotification(type, data) {
  const onCompleteCallback = () => {
    isNotificationActive = false;
    processNotificationQueue();
  };

  if (notifInterval) clearInterval(notifInterval);
  if (notifTimeout) clearTimeout(notifTimeout);

  const overlay = $('#notification-overlay');
  const popupBox = $('#notif-popup-box');
  const titleEl = $('#notif-title');
  const closeBtn = $('#notif-closeBtn');
  const autoCloseText = $('#notif-autoCloseText');
  const lotteryResultsContainer = $('#notif-lotteryResults');
  const bonusValueEl = $('#notif-bonusValue');
  const periodeValueEl = $('#notif-periodeValue');
  const labelEl = $('#notif-label');

  if (!overlay || !popupBox || !titleEl || !closeBtn || !lotteryResultsContainer) {
    console.error('Elemen notifikasi popup tidak ditemukan.');
    onCompleteCallback(); return;
  }

  // reset elemen
  lotteryResultsContainer.innerHTML = '';
  if (bonusValueEl) bonusValueEl.textContent = '';
  if (periodeValueEl) periodeValueEl.textContent = '';
  if (autoCloseText) autoCloseText.textContent = '';
  popupBox.className = 'result-popup';

  // tipe popup
  if (type === 'win') popupBox.classList.add('popup-win');
  else if (type === 'lose') popupBox.classList.add('popup-lose');
  else popupBox.classList.add('popup-info');

  // judul popup
  if (type === 'win') titleEl.textContent = 'Selamat!';
  else if (type === 'lose') titleEl.textContent = 'Kalah';
  else titleEl.textContent = data?.title || 'Informasi';

  if (labelEl) labelEl.textContent = (type === 'info' && data?.isBetAccepted) ? 'Taruhan Anda:' : 'Lottery results';

  // warna tema badge
  const colorVars = {
    'warna-hijau': 'var(--green)',
    'warna-merah': 'var(--red)',
    'warna-ungu': 'var(--purple)',
    'warna-biru': 'var(--blue)',
    'warna-kuning': 'var(--yellow)',
  };

  function normalizeColorClass(rawClass, teks) {
    const c = (rawClass || teks || '').toLowerCase();
    if (c.includes('green')) return 'warna-hijau';
    if (c.includes('red')) return 'warna-merah';
    if (c.includes('purple') || c.includes('ungu')) return 'warna-ungu';
    if (c.includes('blue') || c.includes('besar')) return 'warna-biru';
    if (c.includes('yellow') || c.includes('kecil')) return 'warna-kuning';
    return '';
  }

  function normalizeBallClass(rawClass) {
    const c = (rawClass || '').toLowerCase();
    if (c.includes('ball-green')) return 'ball-green';
    if (c.includes('ball-red')) return 'ball-red';
    if (c.includes('ball-purple')) return 'ball-purple';
    if (c.includes('green')) return 'ball-green';
    if (c.includes('red')) return 'ball-red';
    if (c.includes('purple') || c.includes('ungu')) return 'ball-purple';
    return '';
  }

  if (type === 'win' || type === 'lose') {
    const hasil = data?.hasil || {};
    const topRow = document.createElement('div');
    topRow.style.display = 'flex';
    topRow.style.alignItems = 'center';
    topRow.style.justifyContent = 'center';
    topRow.style.gap = '8px';

    // === Kotak warna (Hijau/Merah/Ungu) ===
    const colorText = hasil.color?.teks || '';
    const colorClass = normalizeColorClass(hasil.color?.warna, colorText);
    const colorSpan = document.createElement('span');
    colorSpan.textContent = colorText || '-';
    colorSpan.className = `badge-color ${colorClass}`;
    colorSpan.style.background = colorVars[colorClass] || '#555';
    colorSpan.style.color = '#fff';
    colorSpan.style.padding = '4px 10px';
    colorSpan.style.borderRadius = '6px';
    colorSpan.style.fontWeight = '600';
    topRow.appendChild(colorSpan);

    // === Bola angka kecil ===
    const numberDiv = document.createElement('div');
    numberDiv.className = `num-ball small-ball ${normalizeBallClass(hasil.number?.warna)}`;
    numberDiv.textContent = hasil.number?.teks ?? '?';
    numberDiv.style.margin = '0 6px';
    topRow.appendChild(numberDiv);

    // === Kotak besar/kecil (mengikuti warna tombol) ===
    const sizeText = hasil.size?.teks || '';
    const sizeClass = normalizeColorClass(hasil.size?.warna, sizeText);
    const sizeSpan = document.createElement('span');
    sizeSpan.textContent = sizeText || '-';
    sizeSpan.className = `badge-size ${sizeClass}`;
    sizeSpan.style.background = colorVars[sizeClass] || (sizeText.toLowerCase().includes('besar') ? 'var(--blue)' : 'var(--yellow)');
    sizeSpan.style.color = '#fff';
    sizeSpan.style.padding = '4px 10px';
    sizeSpan.style.borderRadius = '6px';
    sizeSpan.style.fontWeight = '600';
    topRow.appendChild(sizeSpan);

    // tambahkan hasil ke container
    lotteryResultsContainer.appendChild(topRow);

    if (bonusValueEl) bonusValueEl.textContent = data.bonus || '';
    if (periodeValueEl) periodeValueEl.textContent = `Period: ${data.periode || '-'} (${data.mode || '?'})`;
  } else if (type === 'info') {
    if (data.isBetAccepted && data.betInfoHtml) {
      popupBox.className = 'result-popup popup-info popup-bet-accepted';
      titleEl.textContent = data.title || 'Taruhan Diterima';
      if (labelEl) labelEl.textContent = 'Taruhan Anda:';
      lotteryResultsContainer.innerHTML = data.betInfoHtml || '';
      if (bonusValueEl) bonusValueEl.textContent = data.message || '';
      if (periodeValueEl) periodeValueEl.textContent = data.mode ? `Mode: ${data.mode}` : '';
    } else {
      popupBox.className = 'result-popup popup-info';
      titleEl.textContent = data.title || 'Informasi';
      if (labelEl) labelEl.textContent = 'Pemberitahuan';
      if (bonusValueEl) bonusValueEl.textContent = data.message || '';
      if (periodeValueEl) periodeValueEl.textContent = '';
      lotteryResultsContainer.textContent = data.message || '';
    }
  }

  // tampilkan popup
  overlay.style.display = 'flex';
  overlay.style.opacity = 1;
  overlay.classList.remove('fading-out');

  let countdown = 5;
  if (autoCloseText) autoCloseText.textContent = `Auto close in ${countdown}s`;

  const closePopup = () => {
    if (notifInterval) clearInterval(notifInterval);
    if (notifTimeout) clearTimeout(notifTimeout);
    overlay.classList.add('fading-out');
    notifTimeout = setTimeout(() => {
      overlay.style.display = 'none';
      overlay.classList.remove('fading-out');
      onCompleteCallback();
    }, 400);
  };

  notifInterval = setInterval(() => {
    countdown--;
    if (autoCloseText) autoCloseText.textContent = `Auto close in ${countdown}s`;
    if (countdown <= 0) closePopup();
  }, 1000);

  if (closeBtn) closeBtn.onclick = closePopup;
}
  /* === AKHIR BLOK NOTIFIKASI V4 === */


  /* -------------------
     Persistence & Mode/History Logic
     ------------------- */

  function persistModeData(mode) {
    try {
      localStorage.setItem(`wingo_trendData_v3_${mode}`, JSON.stringify(modeState[mode].trendData));
      localStorage.setItem(`wingo_history_v3_${mode}`, JSON.stringify(modeState[mode].gameHistory));
      localStorage.setItem(`wingo_trendMeta_v3_${mode}`, JSON.stringify(modeState[mode].trendMeta));
    } catch(e){ console.warn('persistModeData', e); }
  }
  function loadModeData(mode) {
    try {
      const td = JSON.parse(localStorage.getItem(`wingo_trendData_v3_${mode}`) || 'null');
      const gh = JSON.parse(localStorage.getItem(`wingo_history_v3_${mode}`) || 'null');
      const tm = JSON.parse(localStorage.getItem(`wingo_trendMeta_v3_${mode}`) || 'null');
      if (Array.isArray(td) && td.length===10) modeState[mode].trendData = td;
      if (Array.isArray(gh)) modeState[mode].gameHistory = gh;
      if (tm) modeState[mode].trendMeta = tm;
    } catch(e){ console.warn('loadModeData', e); }
  }
  modes.forEach(m => loadModeData(m));

  function saveBetHistoryToLocalStorage() {
    try { localStorage.setItem('wingo_betHistory_v3', JSON.stringify(betHistory)); } catch(e){ console.warn(e); }
  }
  function loadBetHistoryFromLocalStorage() {
    try {
      const raw = JSON.parse(localStorage.getItem('wingo_betHistory_v3') || '{}');
      if (raw.demo) betHistory.demo = raw.demo;
      if (raw.real) betHistory.real = raw.real;
    } catch(e){ console.warn(e); }
  }
  loadBetHistoryFromLocalStorage();

  function makePeriodKeyFromTs(ts) {
    const d = new Date(ts);
    const year = d.getFullYear();
    const month = String(d.getMonth()+1).padStart(2,'0');
    const date = String(d.getDate()).padStart(2,'0');
    const hour = String(d.getHours()).padStart(2,'0');
    const minute = String(d.getMinutes()).padStart(2,'0');
    const second = String(d.getSeconds()).padStart(2,'0'); 
    return `${year}${month}${date}${hour}${minute}${second}`;
  }

  function getNextTriggerForMode(mode) {
    const dur = DURATION_MAP[mode];
    const now = Date.now();
    const nowSec = Math.floor(now / 1000);
    const nextMultiple = Math.ceil((nowSec + 1) / dur) * dur;
    const nextTs = nextMultiple * 1000;
    const secondsRemaining = Math.max(0, Math.ceil((nextTs - now) / 1000));
    return { nextTs, secondsRemaining };
  }

  function startMode(mode) {
    const state = modeState[mode];
    if (state.intervalId) return;
    const { nextTs, secondsRemaining } = getNextTriggerForMode(mode);
    state.nextTs = nextTs;
    state.secondsRemaining = secondsRemaining;

    state.intervalId = setInterval(() => {
      const now = Date.now();
      state.secondsRemaining = Math.max(0, Math.ceil((state.nextTs - now) / 1000));
      if (state.secondsRemaining <= 0) {
        const periodKey = makePeriodKeyFromTs(state.nextTs);
        if (periodKey !== state.lastPeriodKey) {
          state.lastPeriodKey = periodKey;
          handleModePeriodEnd(mode, state.nextTs);
        }
        const next = getNextTriggerForMode(mode);
        state.nextTs = next.nextTs;
        state.secondsRemaining = next.secondsRemaining;
      }
      if (currentMode === mode) renderCountdownUI();
    }, 1000);
  }

  function startAllModes() { modes.forEach(m => startMode(m)); }

  function handleModePeriodEnd(mode, scheduledTs) {
    const state = modeState[mode];
    
    const winningNumber = Math.floor(Math.random() * 10);
    
    const resultColor = (winningNumber === 0 || winningNumber === 5) ? 'purple' : (winningNumber % 2 !== 0 ? 'green' : 'red');
    const resultSize = winningNumber >= 5 ? 'Besar' : 'Kecil';
    const periodKey = makePeriodKeyFromTs(scheduledTs);

    const periodResult = { period: periodKey, number: winningNumber, size: resultSize, color: resultColor, timestamp: scheduledTs };
    state.gameHistory.unshift(periodResult);
    if (state.gameHistory.length > 200) state.gameHistory.pop();
    state.trendData[winningNumber] = (state.trendData[winningNumber] || 0) + 1;
    state.trendMeta = { minggu: getWeekNumber(new Date()), bulan: new Date().getMonth()+1, tahun: new Date().getFullYear() };
    persistModeData(mode);

    resolveBetsForMode(mode, winningNumber, periodKey);

    if (currentMode === mode) {
      if (resultNumberEl) {
        resultNumberEl.classList?.add('flip');
        setTimeout(()=> {
          resultNumberEl.textContent = winningNumber;
          resultNumberEl.style.color = `var(--${resultColor})`;
        }, 160);
        setTimeout(()=> resultNumberEl.classList?.remove('flip'), 700);
      }
      if (periodCodeEl) periodCodeEl.textContent = periodKey; 
      renderGameRecords();
      renderTrendUI();
    }
  }

  /**
   * [PERBAIKAN V4] Fungsi ini sekarang mengisi Antrian Notifikasi
   */
  function resolveBetsForMode(mode, resultNumber, periodKey) {
    
    const resultColorName = (resultNumber === 0 || resultNumber === 5) ? 'purple' : (resultNumber % 2 !== 0 ? 'green' : 'red');
    const resultSizeName = resultNumber >= 5 ? 'Besar' : 'Kecil';
    
    // Data hasil (untuk notifikasi Win/Loss)
    const dataHasilNotif = {
      hasil: {
        color: { 
          teks: resultColorName.charAt(0).toUpperCase() + resultColorName.slice(1), 
          warna: `warna-${resultColorName.replace('purple', 'ungu')}`
        },
        number: {
          teks: String(resultNumber),
          warna: `ball-${resultColorName}`
        },
        size: {
          teks: resultSizeName, 
          warna: resultSizeName === 'Besar' ? 'warna-biru' : 'warna-kuning'
        }
      },
      periode: periodKey,
      mode: mode // [PERUBAHAN PENGGUNA 2] Tambahkan mode
    };


    ['demo','real'].forEach(accountType => {
      const list = betHistory[accountType] || [];
      list.forEach(bet => {
        if (bet.resolved) return;
        if (bet.mode !== mode) return;
        
        // Hanya proses taruhan yang periodenya cocok dengan hasil saat ini
        if (bet.period !== periodKey) {
             return;
        }

        let isWin = false;
        if (bet.type === 'number' && Number(bet.number) === resultNumber) isWin = true;
        if (bet.type === 'color' && bet.color && (String(bet.color).toLowerCase() === getColorNameByNumber(resultNumber))) isWin = true;
        if (bet.type === 'bs' && ( (resultNumber >= 5 ? 'BESAR' : 'KECIL') === bet.choice )) isWin = true;

        bet.resolved = true;
        bet.resultNumber = resultNumber;
        bet.timeResolved = new Date().toLocaleString();

        if (isWin) {
          const profit = Math.floor(Number(bet.amount || 0) * 0.8); 
          const totalReceived = Number(bet.amount || 0) + profit; 

          if (accountType === 'demo') {
            saldoDemo += totalReceived; 
          }

          bet.status = 'win';
          bet.winnings = profit; 
          saveBetHistoryToLocalStorage();

          if (accountType === currentAccountType) {
            // --- [PERBAIKAN V4] Masukkan ke Antrian 'WIN' ---
            notificationQueue.push({ 
              type: 'win', 
              data: { ...dataHasilNotif, bonus: formatRupiah(totalReceived) } 
            });
          }
        } else {
          bet.status = 'lose';
          bet.winnings = 0;
          saveBetHistoryToLocalStorage();

          if (accountType === currentAccountType) {
            // --- [PERBAIKAN V4] Masukkan ke Antrian 'LOSE' ---
            notificationQueue.push({ 
              type: 'lose', 
              data: { ...dataHasilNotif, bonus: formatRupiah(bet.amount || 0) } // Tampilkan jumlah yg hilang
            });
          }
        }
      });
    });

    updateSaldoDisplay();
    renderMyHistory();
    
    // [WAJIB] Panggil pemroses antrian SETELAH semua bet diproses
    processNotificationQueue();
  }

  function getColorNameByNumber(n) {
    n = Number(n);
    if (n === 0 || n === 5) return 'ungu';
    return (n % 2 === 1) ? 'hijau' : 'merah';
  }

  // Tampilan hasil (Kolom: Periode, Nomor(bola), Ukuran, Warna)
  function renderGameRecords() {
    if (!gameRecordsList) return;
    gameRecordsList.innerHTML = '';
    const history = modeState[currentMode].gameHistory || [];
    gameRecordsList.style.maxHeight = `${Math.min(window.innerHeight * 0.45, 440)}px`;
    gameRecordsList.style.overflowY = 'auto';

    (history.slice(0, 200)).forEach(rec => {
      const item = document.createElement('div');
      item.className = 'hasil-list-item';
      const colorVar = rec.color === 'green' ? 'var(--green)' : (rec.color === 'red' ? 'var(--red)' : 'var(--purple)');
      item.innerHTML = `
        <span>${rec.period || '-'}</span>
        <span style="display:flex;align-items:center;justify-content:center;">
          <div class="num-ball" style="background:${colorVar}; width:36px; height:36px; font-size:18px;">${rec.number}</div>
        </span>
        <span>${rec.size}</span>
        <span style="text-transform:capitalize; font-weight:700; color:${colorVar};">${rec.color}</span>
      `;
      gameRecordsList.appendChild(item);
    });
  }

  // TAMPILAN TREND (Bola 0-4 atas, 5-9 bawah)
  function renderTrendUI() {
    if (!trendTableEl) return;
    const state = modeState[currentMode];
    const getBallColorClass = (n) => {
        n = Number(n);
        if (n === 0 || n === 5) return 'purple';
        return (n % 2 === 1) ? 'green' : 'red';
    };
    let row1Html = '';
    for (let i = 0; i <= 4; i++) {
        row1Html += `
            <div class="trend-item">
                <div class="trend-ball ball-${getBallColorClass(i)}">${i}</div>
                <div class="trend-count">${state.trendData[i] || 0}</div>
            </div>
        `;
    }
    let row2Html = '';
    for (let i = 5; i <= 9; i++) {
        row2Html += `
            <div class="trend-item">
                <div class="trend-ball ball-${getBallColorClass(i)}">${i}</div>
                <div class="trend-count">${state.trendData[i] || 0}</div>
            </div>
        `;
    }
    const meta = `<div class="trend-meta">
        <span>Minggu: ${state.trendMeta?.minggu || getWeekNumber(new Date())}</span>
        <span>Bulan: ${state.trendMeta?.bulan || new Date().getMonth()+1}</span>
        <span>Tahun: ${state.trendMeta?.tahun || new Date().getFullYear()}</span>
    </div>`;
    trendTableEl.innerHTML = `
        <div class="trend-grid">
            <div class="trend-row">${row1Html}</div>
            <div class="trend-row">${row2Html}</div>
        </div>
        ${meta}
    `;
  }


// TAMPILAN RIWAYAT SAYA (Kolom: Periode, Mode, Taruhan, Jumlah, Status)
function renderMyHistory() {
  if (!myHistoryList) return;
  const combined = (betHistory[currentAccountType] || [])
    .sort((a, b) => {
      const timeA = a.timeResolved ? new Date(a.timeResolved).getTime() : new Date(a.placedAt).getTime();
      const timeB = b.timeResolved ? new Date(b.timeResolved).getTime() : new Date(b.placedAt).getTime();
      return (timeB || 0) - (timeA || 0);
    })
    .slice(0, 10);

  if (!combined.length) {
    myHistoryList.innerHTML = `<div class="no-history-message">Belum ada riwayat taruhan di ${currentAccountType === 'demo' ? 'Akun Demo' : 'Akun Real'}.</div>`;
    return;
  }

  myHistoryList.style.maxHeight = `${Math.min(window.innerHeight * 0.45, 440)}px`;
  myHistoryList.style.overflowY = 'auto';
  myHistoryList.innerHTML = '';

  combined.forEach(bet => {
    const statusColor = bet.status === 'win' ? 'var(--green)' : (bet.status === 'lose' ? 'var(--red)' : '#6b7280');
    const statusText = bet.status === 'win'
      ? `WIN (+${formatRupiah(bet.winnings || 0)})`
      : (bet.status === 'lose' ? 'LOSE' : 'PENDING');

    let taruhanHTML = '';
    if (bet.type === 'number') {
      const n = bet.number;
      const colorClass = (n == 0 || n == 5) ? 'purple' : (n % 2 === 1 ? 'green' : 'red');
      const colorVar = colorClass === 'green' ? 'var(--green)' : (colorClass === 'red' ? 'var(--red)' : 'var(--purple)');
      taruhanHTML = `
        <div style="display:flex;align-items:center;justify-content:center;">
          <div class="num-ball small-ball" style="background:${colorVar};">${n}</div>
        </div>`;
    } else if (bet.type === 'color') {
      const colorName = String(bet.color).toLowerCase();
      const colorClass = colorName.replace('ungu','purple').replace('hijau','green').replace('merah','red');
      taruhanHTML = `<div class="color-box" style="background:var(--${colorClass});color:#fff;font-weight:700;padding:3px 8px;border-radius:6px;font-size:12px;">${bet.color}</div>`;
    } else { // besar/kecil
      const isBig = bet.choice === 'BESAR';
      const c = isBig ? 'blue' : 'yellow';
      const label = isBig ? 'Besar' : 'Kecil';
      taruhanHTML = `<div class="color-box" style="background:var(--${c});color:#fff;font-weight:700;padding:3px 8px;border-radius:6px;font-size:12px;">${label}</div>`;
    }

    const item = document.createElement('div');
    item.className = 'hasil-list-item small-font';
    item.innerHTML = `
      <span>${bet.period || '-'}</span>
      <span>${bet.mode || '?'}</span> <span style="display:flex;align-items:center;justify-content:center;">${taruhanHTML}</span>
      <span>${formatRupiah(bet.amount || 0)}</span>
      <span style="color:${statusColor};font-weight:700;">${statusText}</span>
    `;
    myHistoryList.appendChild(item);
  });
}

  /**
   * [MODIFIKASI V2] renderCountdownUI
   * Fungsi ini sekarang juga mengontrol overlay countdown 5 detik
   * dan menonaktifkan tombol taruhan via wrapper #bet-controls-wrapper.
   */
  function renderCountdownUI() {
    const state = modeState[currentMode];
    const secs = state.secondsRemaining || 0;
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    if (countdownEl) countdownEl.innerHTML = `<span class="flip-card">${String(m).padStart(2,'0')}</span>:<span class="flip-card">${String(s).padStart(2,'0')}</span>`;
    if (periodCodeEl) periodCodeEl.textContent = getModeNextPeriodCode(currentMode);
    
    // [MODIFIKASI] Logika countdown 5 detik
    const bigOverlay = $('#big-countdown-overlay');
    const bigNumber = $('#big-countdown-number');
    
    // [MODIFIKASI BARU] Targetkan wrapper
    const wrapper = $('#bet-controls-wrapper'); 
    
    if (bigOverlay && bigNumber && wrapper) { // [MODIFIKASI BARU] Cek wrapper
      if (secs <= 5) {
        bigNumber.textContent = secs;
        bigOverlay.style.display = 'flex';
        bigOverlay.classList.add('visible'); // Untuk transisi fade-in
        
        // Reset animasi untuk memicu di setiap detik
        bigNumber.style.animation = 'none';
        void bigNumber.offsetWidth; // Memicu reflow
        bigNumber.style.animation = 'countdownPulse 1s ease-out';
        
        // [MODIFIKASI BARU] Nonaktifkan tombol via wrapper
        wrapper.classList.add('betting-locked');
        
        // [MODIFIKASI] Ganti warna angka countdown 5-1 (merah), 0 (kuning)
        if (secs === 0) {
           bigNumber.style.color = 'var(--yellow, #f59e0b)';
        } else {
           bigNumber.style.color = 'var(--red, #ef4444)';
        }
        
      } else {
        bigOverlay.style.display = 'none';
        bigOverlay.classList.remove('visible');
        
        // [MODIFIKASI BARU] Aktifkan kembali tombol via wrapper
        wrapper.classList.remove('betting-locked');
      }
    }
    // [AKHIR MODIFIKASI]
  }

  function getModeNextPeriodCode(mode) {
    const nextTrigger = getNextTriggerForMode(mode);
    return makePeriodKeyFromTs(nextTrigger.nextTs);
  }

  /* -------------------
     Multiplier, Popup, & Events Logic
     ------------------- */

  function ensurePopupMultButtons() {
    let container = betPopup ? betPopup.querySelector('.mult-container') : null;
    if (!container) return;

    const existing = container.querySelectorAll('.multpopup');
    if (existing.length >= 10) {
      container.querySelectorAll('.multpopup').forEach(mp => mp.classList.toggle('active', Number(mp.dataset.m) === currentMultiplier));
      multQuickBtns.forEach(b => b.classList.toggle('active', Number(b.dataset.m) === currentMultiplier));
      return;
    }

    container.innerHTML = '';

    const group1 = document.createElement('div');
    group1.className = 'mult-group x1-x5 popup-group';
    const group2 = document.createElement('div');
    group2.className = 'mult-group x6-x10 popup-group';

    for (let i = 1; i <= 10; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'multpopup';
      btn.dataset.m = String(i);
      btn.textContent = `X${i}`;
      if (i <= 5) group1.appendChild(btn);
      else group2.appendChild(btn);
    }

    container.appendChild(group1);
    container.appendChild(group2);

    container.querySelectorAll('.multpopup').forEach(mp => mp.classList.toggle('active', Number(mp.dataset.m) === currentMultiplier));
    multQuickBtns.forEach(b => b.classList.toggle('active', Number(b.dataset.m) === currentMultiplier));
  }

  function syncMultiplierUI(m) {
    currentMultiplier = Number(m) || 1;
    document.querySelectorAll('.multpopup').forEach(mp => mp.classList.toggle('active', Number(mp.dataset.m) === currentMultiplier));
    multQuickBtns.forEach(b => b.classList.toggle('active', Number(b.dataset.m) === currentMultiplier));
    if (currentBet) currentBet.mult = currentMultiplier;
    updateTotalInPopup();
  }

  document.addEventListener('click', e => {
    const t = e.target;
    if (!t) return;
    if (t.classList && (t.classList.contains('multpopup') || t.classList.contains('mult-quick'))) {
      syncMultiplierUI(Number(t.dataset.m || 1));
    }
  });

  function updateTotalInPopup() {
    if (!qtyInput || !totalDisplay) return;
    const presetEl = betPopup ? betPopup.querySelector('.preset.active') : null;
    const presetVal = presetEl ? Number(presetEl.dataset.value || 0) : 0;
    const qtyAmt = Math.max(1, Number(qtyInput.value || 1));
    const mult = Number(currentMultiplier || 1);
    const baseAmount = presetVal || 1000;
    const total = (baseAmount * qtyAmt) * mult;
    totalDisplay.textContent = formatRupiah(total);
    currentBet.amount = total;
    currentBet.mult = mult;
  }

  if (qtyMinusBtn) qtyMinusBtn.addEventListener('click', () => {
    if (!qtyInput) return;
    qtyInput.value = Math.max(1, Number(qtyInput.value || 1) - 1);
    updateTotalInPopup();
  });
  if (qtyPlusBtn) qtyPlusBtn.addEventListener('click', () => {
    if (!qtyInput) return;
    qtyInput.value = Math.max(1, Number(qtyInput.value || 1) + 1);
    updateTotalInPopup();
  });
  if (qtyInput) {
    qtyInput.addEventListener('input', () => {
      if (qtyInput.value === '' || Number(qtyInput.value) < 1) qtyInput.value = 1;
      updateTotalInPopup();
    });
  }

  if (betPopup) {
    betPopup.addEventListener('click', e => {
      const t = e.target;
      if (!t) return;
      if (t.classList && t.classList.contains('preset')) {
        betPopup.querySelectorAll('.preset').forEach(p => p.classList.remove('active'));
        t.classList.add('active');
        if (qtyInput) qtyInput.value = 1;
        updateTotalInPopup();
      }
    });
  }

  function openBetPopupFromButton(el) {
    if (!betPopup) return;
    
    // [MODIFIKASI] Cek sisa waktu sebelum buka popup
    if (modeState[currentMode].secondsRemaining <= 5) {
      // Jangan tampilkan alert, biarkan UI (grayscale) yang bicara
      return; 
    }
    // [AKHIR MODIFIKASI]
    
    if (currentAccountType === 'real') { showAlert('Mode Akun Real sedang dalam maintenance.'); return; }

    const numAttr = el?.dataset?.num;
    const betTypeAttr = el?.dataset?.betType || el?.getAttribute('data-bet-type');
    const colorTheme = el?.dataset?.colorTheme || el?.dataset?.color || null;

    if (typeof numAttr !== 'undefined') {
      const n = Number(numAttr);
      currentBet = { type: 'number', number: n, mult: currentMultiplier, amount: 0, mode: currentMode, placedAt: null };
      if (betPopupTitle) betPopupTitle.textContent = `Taruhan Angka ${n}`;
    } else if (betTypeAttr) {
      if (betTypeAttr === 'BESAR' || betTypeAttr === 'KECIL') {
        currentBet = { type: 'bs', choice: betTypeAttr, mult: currentMultiplier, amount: 0, mode: currentMode, placedAt: null };
        if (betPopupTitle) betPopupTitle.textContent = `Taruhan ${betTypeAttr}`;
      } else { 
        currentBet = { type: 'color', color: betTypeAttr, mult: currentMultiplier, amount: 0, mode: currentMode, placedAt: null };
        if (betPopupTitle) betPopupTitle.textContent = `Taruhan Warna ${betTypeAttr}`;
      }
    } else {
      currentBet = { type: null, amount: 0, mult: currentMultiplier, mode: currentMode, placedAt: null };
      if (betPopupTitle) betPopupTitle.textContent = 'Pasang Taruhan';
    }

    if (betPopupContent) {
      betPopupContent.classList.remove('theme-green','theme-red','theme-purple','theme-blue','theme-yellow');
      if (colorTheme) betPopupContent.classList.add(`theme-${colorTheme}`);
    }

    presets.forEach((p,i) => p.classList.toggle('active', i === 0));
    if (qtyInput) qtyInput.value = 1;

    ensurePopupMultButtons();
    syncMultiplierUI(currentMultiplier);
    updateTotalInPopup();

    betPopup.style.display = 'flex';
    setTimeout(()=> { if (qtyInput) qtyInput.focus(); }, 40);
  }

  if (placeBetBtn) {
    placeBetBtn.addEventListener('click', () => {
      updateTotalInPopup();
      const amt = Number(currentBet.amount || 0);
      if (!amt || amt <= 0) { showAlert('Masukkan jumlah taruhan.'); return; }
      if (currentAccountType === 'demo' && amt > saldoDemo) { showAlert('Saldo demo tidak mencukupi.'); return; }

      if (currentAccountType === 'demo') saldoDemo -= amt;

      currentBet.mode = currentMode;
      currentBet.status = 'pending';
      currentBet.resolved = false;
      currentBet.placedAt = new Date().toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'medium' });
      currentBet.period = getModeNextPeriodCode(currentMode);

      if (!betHistory[currentAccountType]) betHistory[currentAccountType] = [];
      betHistory[currentAccountType].unshift(JSON.parse(JSON.stringify(currentBet)));

      saveBetHistoryToLocalStorage();
      renderMyHistory();
      updateSaldoDisplay();
      if (betPopup) betPopup.style.display = 'none';
      
      // [PERUBAHAN 2] Ganti toast() dengan antrian popup yang detail
      const betInfoHtml = generateBetInfoHtml(currentBet);
                    
      notificationQueue.push({ 
        type: 'info', 
        data: { 
          title: 'Taruhan Diterima',
          message: `${formatRupiah(amt)} (×${currentBet.mult})`, // Hanya jumlah
          betInfoHtml: betInfoHtml, // HTML taruhan
          isBetAccepted: true, // Flag untuk styling
          mode: currentMode // [PERUBAHAN PENGGUNA 2] Tambahkan mode
        } 
      });
      processNotificationQueue();
    });
  }

  if (cancelBetBtn) {
    cancelBetBtn.addEventListener('click', () => {
      if (betPopup) betPopup.style.display = 'none';
      document.querySelectorAll('.ball.picked').forEach(x => x.classList.remove('picked'));
    });
  }

  $$('.ball').forEach(b => b.addEventListener('click', () => {
    // [MODIFIKASI] Cek waktu sudah ditangani di openBetPopupFromButton
    if (currentAccountType === 'real') { showAlert('Mode Akun Real sedang maintenance.'); return; }
    $$('.ball.picked').forEach(x => x.classList.remove('picked'));
    b.classList.add('picked');
    openBetPopupFromButton(b);
  }));

  $$('.color-btn').forEach(cb => cb.addEventListener('click', () => {
    // [MODIFIKASI] Cek waktu sudah ditangani di openBetPopupFromButton
    if (currentAccountType === 'real') { showAlert('Mode Akun Real sedang maintenance.'); return; }
    openBetPopupFromButton(cb);
  }));

  $$('.bs').forEach(bsb => bsb.addEventListener('click', () => {
    // [MODIFIKASI] Cek waktu sudah ditangani di openBetPopupFromButton
    if (currentAccountType === 'real') { showAlert('Mode Akun Real sedang maintenance.'); return; }
    openBetPopupFromButton(bsb);
  }));

  if (acakBtn) {
    acakBtn.addEventListener('click', async () => {
      // [MODIFIKASI] Cek sisa waktu
      if (modeState[currentMode].secondsRemaining <= 5) {
        return; 
      }
      // [AKHIR MODIFIKASI]

      if (currentAccountType === 'real') { showAlert('Mode Akun Real sedang maintenance.'); return; }
      const balls = $$('.ball');
      if (!balls.length) return;

      for (let i = 0; i < 12; i++) {
        const r = balls[Math.floor(Math.random() * balls.length)];
        r.classList.add('premium-anim');
        await new Promise(rp => setTimeout(rp, 50 + i * 12));
        r.classList.remove('premium-anim');
      }
      const chosen = balls[Math.floor(Math.random() * balls.length)];
      chosen.classList.add('picked');
      chosen.click();
    });
  }

  modeButtons.forEach(btn => btn.addEventListener('click', () => {
    const mode = btn.getAttribute('data-mode');
    if (!mode) return;
    currentMode = mode;
    modeButtons.forEach(b => b.classList.toggle('active', b.getAttribute('data-mode') === mode));

    renderGameRecords();
    renderTrendUI();
    renderCountdownUI();
    const last = modeState[mode].gameHistory[0];
    if (last) {
      if (resultNumberEl) {
        resultNumberEl.textContent = last.number;
        resultNumberEl.style.color = (last.color === 'green' ? 'var(--green)' : (last.color === 'red' ? 'var(--red)' : 'var(--purple)'));
      }
      if (periodCodeEl) periodCodeEl.textContent = last.period;
    } else {
      if (resultNumberEl) { resultNumberEl.textContent = '?'; resultNumberEl.style.color = ''; }
      if (periodCodeEl) periodCodeEl.textContent = getModeNextPeriodCode(mode);
    }
  }));

  $$('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const tabName = tab.dataset.tab;
      $$('.tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      $$('.tab-pane').forEach(pane => {
        pane.style.display = (pane.id === tabName) ? 'block' : 'none';
      });
      if (tabName === 'hasil') renderGameRecords();
      if (tabName === 'grafik') renderTrendUI();
      if (tabName === 'riwayat') renderMyHistory();
    });
  });

  if (accountSelector) {
    accountSelector.addEventListener('change', () => {
      currentAccountType = accountSelector.value;
      if (currentAccountType === 'real') {
        showAlert('Mode Akun Real dalam maintenance. Anda tidak bisa bertaruh sekarang.');
      } else {
        // [PERBAIKAN V4] Ganti toast() dengan antrian popup
        notificationQueue.push({ type: 'info', data: { title: 'Mode Akun', message: 'Akun Demo aktif.' } });
        processNotificationQueue();
      }
      updateSaldoDisplay();
      renderMyHistory();
    });
  }

  if (resetSaldoBtn) {
    resetSaldoBtn.addEventListener('click', () => {
      if (saldoDemo > 50000) {
        showAlert('Reset saldo hanya tersedia apabila saldo Demo Anda <= Rp50.000');
        return;
      }
      saldoDemo = 500000;
      updateSaldoDisplay();
      // [PERBAIKAN V4] Ganti toast() dengan antrian popup
      notificationQueue.push({ type: 'info', data: { title: 'Saldo Direset', message: 'Saldo demo direset ke Rp500.000' } });
      processNotificationQueue();
    });
  }

  if ($('#refreshBtn')) {
    $('#refreshBtn').addEventListener('click', () => {
      // [PERBAIKAN V4] Ganti toast() dengan antrian popup
      notificationQueue.push({ type: 'info', data: { title: 'Refresh', message: 'Menyegarkan data...' } });
      processNotificationQueue();
      
      updateSaldoDisplay();
      renderGameRecords();
      renderTrendUI();
      renderMyHistory();
      renderCountdownUI();
    });
  }

  if ($('#withdraw-btn')) $('#withdraw-btn').addEventListener('click', () => showAlert('Fitur Withdraw sedang dalam maintenance.'));
  if ($('#deposit-btn')) $('#deposit-btn').addEventListener('click', () => showAlert('Fitur Deposit sedang dalam maintenance.'));

  /* -------------------
     start/stop & init UI
     ------------------- */
  function initUI() {
    if (authContainer) authContainer.style.display = 'none';
    if (appContainer) appContainer.style.display = 'block';

    ensurePopupMultButtons(); 
    syncMultiplierUI(currentMultiplier);
    renderMyHistory();
    renderGameRecords();
    renderTrendUI();
    renderCountdownUI();
    modeButtons.forEach(b => b.classList.toggle('active', b.getAttribute('data-mode') === currentMode));
  }

  window.addEventListener('load', () => {
    
    // [MODIFIKASI BARU V2] Membungkus kontrol taruhan untuk overlay
    const appContainer = $('#app-container');
    const colorRow = $('.color-row');
    const ballsGrid = $('#ballsGrid');
    // HTML-nya rusak, jadi kita ambil semua elemen .controls setelah .balls
    const controlSections = $$('.controls');

    if (appContainer && colorRow && ballsGrid && controlSections.length) {
      // 1. Buat wrapper
      const betControlsWrapper = document.createElement('div');
      betControlsWrapper.id = 'bet-controls-wrapper';
      
      // 2. Buat overlay
      const overlayHTML = `
        <div id="big-countdown-overlay" style="display: none;">
          <span id="big-countdown-number">5</span>
        </div>
      `;
      // Masukkan overlay ke wrapper
      betControlsWrapper.innerHTML = overlayHTML;
      
      // 3. Masukkan wrapper ke app-container (sebelum colorRow)
      appContainer.insertBefore(betControlsWrapper, colorRow);
      
      // 4. Pindahkan elemen kontrol ke dalam wrapper
      betControlsWrapper.appendChild(colorRow);
      betControlsWrapper.appendChild(ballsGrid);
      controlSections.forEach(section => betControlsWrapper.appendChild(section));
    }
    // [AKHIR MODIFIKASI BARU V2]


    // [MODIFIKASI] Injeksi style untuk countdown 5 detik
    const countdownStyles = `
      <style>
        /* [MODIFIKASI BARU V2] Style untuk wrapper */
        #bet-controls-wrapper {
          position: relative;
        }

        #big-countdown-overlay {
          /* [MODIFIKASI BARU V2] Ubah dari fixed ke absolute */
          position: absolute;
          inset: 0;
          background: rgba(0, 0, 0, 0.55);
          display: flex;
          align-items: center;
          justify-content: center;
          /* [MODIFIKASI BARU V2] z-index bisa lebih rendah */
          z-index: 100; 
          pointer-events: none;
          opacity: 0;
          transition: opacity 0.3s ease;
          border-radius: 12px; /* [BARU] Biar lebih manis */
        }
        #big-countdown-overlay.visible {
          opacity: 1;
        }
        #big-countdown-number {
          font-size: 280px;
          font-weight: 800;
          color: var(--red, #ef4444);
          text-shadow: 0 4px 30px rgba(0,0,0,0.6);
          animation: countdownPulse 1s ease-out;
          line-height: 1;
        }
        @keyframes countdownPulse {
          0% { transform: scale(0.9); opacity: 0.8; }
          50% { transform: scale(1.05); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }

        /* [MODIFIKASI BARU V2] Targetkan wrapper, bukan .app */
        #bet-controls-wrapper.betting-locked .color-btn,
        #bet-controls-wrapper.betting-locked .ball,
        #bet-controls-wrapper.betting-locked .bs,
        #bet-controls-wrapper.betting-locked #acak-btn {
          filter: grayscale(1);
          pointer-events: none;
          opacity: 0.6;
          cursor: not-allowed;
        }
      </style>
    `;
    document.head.insertAdjacentHTML('beforeend', countdownStyles);
    // [AKHIR MODIFIKASI]

    loadBetHistoryFromLocalStorage();
    modes.forEach(m => loadModeData(m));
    initUI();
    updateSaldoDisplay();
    startAllModes();
    startTrendClock(); // [PERUBAHAN 3] Mulai jam
  });

  function updateSaldoDisplay() {
    if (!saldoDisplay) return;
    const saldo = (currentAccountType === 'demo') ? saldoDemo : 0;
    saldoDisplay.textContent = formatRupiah(saldo);
  }

})();