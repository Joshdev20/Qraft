/* ============== STATE & GLOBALS ============== */
const themeToggle = document.getElementById('themeToggle');
const themeIcon = document.getElementById('themeIcon');
const themeColorMeta = document.getElementById('themeColor');
const root = document.documentElement;

let renderTimer;
let html5QrCode = null;
let lastScanResult = '';
let currentContainer;

const state = {
  type: 'url', data: '', fgColor: '#ffffff', bgColor: '#0a0a0f',
  dotStyle: 'square', cornerStyle: 'square', ecLevel: 'H', size: 400, margin: 10,
  logo: null, logoSize: 0.35, logoMargin: true, useGradient: false,
  gradColor2: '#3b82f6', gradType: 'linear', gradRotation: 135, frame: 'none',
  history: JSON.parse(localStorage.getItem('qraft_history') || '[]'),
  genCount: parseInt(localStorage.getItem('qraft_gen_count') || '0', 10),
};

/* ============== THEME ============== */
function applyTheme(theme) {
  if (theme === 'light') {
    root.classList.add('light');
    if (themeIcon) themeIcon.className = 'fa-solid fa-moon text-violet-400';
    if (themeColorMeta) themeColorMeta.setAttribute('content', '#f8f7fc');
    if (!localStorage.getItem('qraft_custom_colors')) { state.fgColor = '#1a1625'; state.bgColor = '#ffffff'; }
  } else {
    root.classList.remove('light');
    if (themeIcon) themeIcon.className = 'fa-solid fa-sun text-amber-400';
    if (themeColorMeta) themeColorMeta.setAttribute('content', '#0a0a0f');
    if (!localStorage.getItem('qraft_custom_colors')) { state.fgColor = '#ffffff'; state.bgColor = '#0a0a0f'; }
  }
  localStorage.setItem('qraft_theme', theme);
  const fgEl = document.getElementById('fgColor');
  if (fgEl) {
    fgEl.value = state.fgColor;
    document.getElementById('fgHex').value = state.fgColor;
    document.getElementById('bgColor').value = state.bgColor;
    document.getElementById('bgHex').value = state.bgColor;
  }
}

/* ============== QR INSTANCE ============== */
const qrCode = new QRCodeStyling({
  width: state.size, height: state.size, data: state.data || 'https://qraft.studio',
  margin: state.margin, qrOptions: { errorCorrectionLevel: state.ecLevel },
  dotsOptions: { color: state.fgColor, type: state.dotStyle }, backgroundOptions: { color: state.bgColor },
  cornersSquareOptions: { color: state.fgColor, type: state.cornerStyle },
  cornersDotOptions: { color: state.fgColor, type: state.cornerStyle },
  imageOptions: { crossOrigin: 'anonymous', margin: state.logoMargin ? 8 : 0, imageSize: state.logoSize },
});

currentContainer = document.getElementById('qrContainerNoFrame');
qrCode.append(currentContainer);

/* ============== RENDER ============== */
function renderQR() {
  clearTimeout(renderTimer);
  renderTimer = setTimeout(() => {
    const payload = buildPayload();
    state.data = payload;
    const dotsOptions = { color: state.fgColor, type: state.dotStyle };
    if (state.useGradient) {
      dotsOptions.gradient = {
        type: state.gradType, rotation: state.gradRotation * Math.PI / 180,
        colorStops: [{ offset: 0, color: state.fgColor }, { offset: 1, color: state.gradColor2 }]
      };
    }
    qrCode.update({
      data: payload || ' ', width: state.size, height: state.size, margin: state.margin,
      qrOptions: { errorCorrectionLevel: state.ecLevel }, dotsOptions: dotsOptions,
      backgroundOptions: { color: state.bgColor },
      cornersSquareOptions: { color: state.fgColor, type: state.cornerStyle },
      cornersDotOptions: { color: state.fgColor, type: state.cornerStyle },
      image: state.logo,
      imageOptions: { crossOrigin: 'anonymous', margin: state.logoMargin ? 8 : 0, imageSize: state.logoSize },
    });
    updateFrame();
    bumpGenCount();
    updateProgress();
  }, 120);
}

function updateFrame() {
  const frame = document.getElementById('qrFrame');
  const noFrame = document.getElementById('qrContainerNoFrame');
  const label = document.getElementById('frameLabel');
  
  if (state.frame === 'none') {
    frame.classList.add('hidden'); 
    noFrame.classList.remove('hidden');
    if (currentContainer !== noFrame) { 
      currentContainer.innerHTML = ''; // Safely remove old canvas/svg
      qrCode.append(noFrame); 
      currentContainer = noFrame; 
    }
  } else {
    frame.classList.remove('hidden'); 
    noFrame.classList.add('hidden');
    const frameContainer = document.getElementById('qrContainer');
    if (currentContainer !== frameContainer) {
      currentContainer.innerHTML = ''; // Safely remove old canvas/svg
      qrCode.append(frameContainer);
      currentContainer = frameContainer;
    }
    const styles = {
      simple: { bg: state.bgColor, color: state.fgColor, radius: '0' },
      rounded: { bg: state.bgColor, color: state.fgColor, radius: '16px' },
      badge: { bg: 'linear-gradient(135deg, #8b5cf6, #3b82f6)', color: '#fff', radius: '24px' }
    };
    const s = styles[state.frame];
    frame.style.background = s.bg; 
    frame.style.color = s.color; 
    frame.style.borderRadius = s.radius;
    label.style.color = s.color;
  }
}

function buildPayload() {
  const v = (id) => document.getElementById(id)?.value || '';
  switch (state.type) {
    case 'url': return v('dataInput') || '';
    case 'text': return v('dataInput') || '';
    case 'email': { const to = v('emailTo'), sub = v('emailSub'), body = v('emailBody'); return to ? `mailto:${to}?subject=${encodeURIComponent(sub)}&body=${encodeURIComponent(body)}` : ''; }
    case 'phone': return v('dataInput') ? `tel:${v('dataInput')}` : '';
    case 'sms': { const to = v('smsTo'), msg = v('smsMsg'); return to ? `sms:${to}${msg ? '?body=' + encodeURIComponent(msg) : ''}` : ''; }
    case 'wifi': { const ssid = v('wifiSsid'), pass = v('wifiPass'), enc = v('wifiEnc'); return ssid ? `WIFI:T:${enc};S:${ssid};P:${pass};;` : ''; }
    case 'vcard': { const n = v('vcardName'), p = v('vcardPhone'), e = v('vcardEmail'), o = v('vcardOrg'); if (!n && !p) return ''; return `BEGIN:VCARD\nVERSION:3.0\nFN:${n}\nORG:${o}\nTEL:${p}\nEMAIL:${e}\nEND:VCARD`; }
    case 'event': { const title = v('eventTitle'), loc = v('eventLoc'), start = v('eventStart'), end = v('eventEnd'), desc = v('eventDesc'); if (!title || !start) return ''; const fmt = (d) => d ? d.replace(/[-:]/g, '').replace('T', 'T').slice(0, 15) : ''; return `BEGIN:VEVENT\nSUMMARY:${title}\nLOCATION:${loc}\nDTSTART:${fmt(start)}\nDTEND:${fmt(end || start)}\nDESCRIPTION:${desc}\nEND:VEVENT`; }
    case 'location': { const lat = v('locLat'), lng = v('locLng'), label = v('locLabel'); if (!lat || !lng) return ''; return `geo:${lat},${lng}${label ? '?q=' + encodeURIComponent(label) : ''}`; }
    case 'upi': { const id = v('upiId'), name = v('upiName'), amt = v('upiAmt'), note = v('upiNote'); if (!id) return ''; let url = `upi://pay?pa=${encodeURIComponent(id)}&pn=${encodeURIComponent(name || 'User')}`; if (amt) url += `&am=${amt}`; if (note) url += `&tn=${encodeURIComponent(note)}`; return url; }
  }
  return '';
}

function bumpGenCount() {
  state.genCount++;
  localStorage.setItem('qraft_gen_count', state.genCount);
  document.getElementById('genCount').textContent = state.genCount.toLocaleString();
}

function updateProgress() {
  const steps = document.querySelectorAll('.step-dot');
  const lines = document.querySelectorAll('.step-line');
  const hasData = !!state.data;
  const hasStyle = state.fgColor !== '#ffffff' || state.dotStyle !== 'square' || state.useGradient || state.frame !== 'none';
  const hasLogo = !!state.logo;
  steps.forEach((s, i) => {
    s.classList.remove('active', 'completed', 'inactive');
    if (i === 0) s.classList.add('completed');
    else if (i === 1 && hasData) s.classList.add('completed');
    else if (i === 2 && hasStyle) s.classList.add('completed');
    else if (i === 3 && hasLogo) s.classList.add('completed');
    else if (i === 4 && hasData) s.classList.add('active');
    else s.classList.add('inactive');
  });
  lines.forEach((l, i) => {
    l.classList.remove('active');
    if (i === 0 && hasData) l.classList.add('active');
    else if (i === 1 && hasStyle) l.classList.add('active');
    else if (i === 2 && hasLogo) l.classList.add('active');
    else if (i === 3 && hasData) l.classList.add('active');
  });
}

/* ============== INPUT TEMPLATES ============== */
const inputTemplates = {
  url: `<div class="relative"><i class="fa-solid fa-globe absolute left-4 top-4" style="color: var(--text-muted)"></i><input id="dataInput" type="url" placeholder="https://your-awesome-website.com" class="w-full pl-11 pr-4 py-3 rounded-xl text-base"/></div>`,
  text: `<div class="relative"><i class="fa-solid fa-font absolute left-4 top-3.5" style="color: var(--text-muted)"></i><textarea id="dataInput" rows="3" placeholder="Enter any text to encode..." class="w-full pl-11 pr-4 py-3 rounded-xl text-base resize-none"></textarea></div>`,
  email: `<div class="space-y-2">
    <div class="relative"><i class="fa-solid fa-user absolute left-4 top-4" style="color: var(--text-muted)"></i><input id="emailTo" type="email" placeholder="recipient@example.com" class="w-full pl-11 pr-4 py-3 rounded-xl text-base"/></div>
    <div class="relative"><i class="fa-solid fa-heading absolute left-4 top-4" style="color: var(--text-muted)"></i><input id="emailSub" type="text" placeholder="Subject (optional)" class="w-full pl-11 pr-4 py-3 rounded-xl text-base"/></div>
    <div class="relative"><i class="fa-solid fa-align-left absolute left-4 top-3.5" style="color: var(--text-muted)"></i><textarea id="emailBody" rows="2" placeholder="Message body (optional)" class="w-full pl-11 pr-4 py-3 rounded-xl text-base resize-none"></textarea></div></div>`,
  phone: `<div class="relative"><i class="fa-solid fa-phone absolute left-4 top-4" style="color: var(--text-muted)"></i><input id="dataInput" type="tel" placeholder="+1 (555) 123-4567" class="w-full pl-11 pr-4 py-3 rounded-xl text-base"/></div>`,
  sms: `<div class="space-y-2">
    <div class="relative"><i class="fa-solid fa-phone absolute left-4 top-4" style="color: var(--text-muted)"></i><input id="smsTo" type="tel" placeholder="Recipient phone number" class="w-full pl-11 pr-4 py-3 rounded-xl text-base"/></div>
    <div class="relative"><i class="fa-solid fa-comment absolute left-4 top-3.5" style="color: var(--text-muted)"></i><textarea id="smsMsg" rows="2" placeholder="Message (optional)" class="w-full pl-11 pr-4 py-3 rounded-xl text-base resize-none"></textarea></div></div>`,
  wifi: `<div class="space-y-2">
    <div class="relative"><i class="fa-solid fa-wifi absolute left-4 top-4" style="color: var(--text-muted)"></i><input id="wifiSsid" type="text" placeholder="Network name (SSID)" class="w-full pl-11 pr-4 py-3 rounded-xl text-base"/></div>
    <div class="relative"><i class="fa-solid fa-key absolute left-4 top-4" style="color: var(--text-muted)"></i><input id="wifiPass" type="text" placeholder="Password" class="w-full pl-11 pr-4 py-3 rounded-xl text-base"/></div>
    <div class="relative"><i class="fa-solid fa-shield absolute left-4 top-4" style="color: var(--text-muted)"></i><select id="wifiEnc" class="w-full pl-11 pr-4 py-3 rounded-xl text-base"><option value="WPA">WPA/WPA2</option><option value="WEP">WEP</option><option value="">None</option></select></div></div>`,
  vcard: `<div class="space-y-2">
    <div class="relative"><i class="fa-solid fa-user absolute left-4 top-4" style="color: var(--text-muted)"></i><input id="vcardName" type="text" placeholder="Full name" class="w-full pl-11 pr-4 py-3 rounded-xl text-base"/></div>
    <div class="relative"><i class="fa-solid fa-building absolute left-4 top-4" style="color: var(--text-muted)"></i><input id="vcardOrg" type="text" placeholder="Organization (optional)" class="w-full pl-11 pr-4 py-3 rounded-xl text-base"/></div>
    <div class="relative"><i class="fa-solid fa-phone absolute left-4 top-4" style="color: var(--text-muted)"></i><input id="vcardPhone" type="tel" placeholder="Phone" class="w-full pl-11 pr-4 py-3 rounded-xl text-base"/></div>
    <div class="relative"><i class="fa-solid fa-envelope absolute left-4 top-4" style="color: var(--text-muted)"></i><input id="vcardEmail" type="email" placeholder="Email (optional)" class="w-full pl-11 pr-4 py-3 rounded-xl text-base"/></div></div>`,
  event: `<div class="space-y-2">
    <div class="relative"><i class="fa-solid fa-calendar absolute left-4 top-4" style="color: var(--text-muted)"></i><input id="eventTitle" type="text" placeholder="Event title" class="w-full pl-11 pr-4 py-3 rounded-xl text-base"/></div>
    <div class="relative"><i class="fa-solid fa-location-dot absolute left-4 top-4" style="color: var(--text-muted)"></i><input id="eventLoc" type="text" placeholder="Location (optional)" class="w-full pl-11 pr-4 py-3 rounded-xl text-base"/></div>
    <div class="relative"><i class="fa-solid fa-clock absolute left-4 top-4" style="color: var(--text-muted)"></i><input id="eventStart" type="datetime-local" class="w-full pl-11 pr-4 py-3 rounded-xl text-base"/></div>
    <div class="relative"><i class="fa-solid fa-hourglass-end absolute left-4 top-4" style="color: var(--text-muted)"></i><input id="eventEnd" type="datetime-local" class="w-full pl-11 pr-4 py-3 rounded-xl text-base"/></div>
    <div class="relative"><i class="fa-solid fa-align-left absolute left-4 top-3.5" style="color: var(--text-muted)"></i><textarea id="eventDesc" rows="2" placeholder="Description (optional)" class="w-full pl-11 pr-4 py-3 rounded-xl text-base resize-none"></textarea></div></div>`,
  location: `<div class="space-y-2">
    <div class="relative"><i class="fa-solid fa-location-crosshairs absolute left-4 top-4" style="color: var(--text-muted)"></i><input id="locLat" type="number" step="any" placeholder="Latitude (e.g. 6.5244)" class="w-full pl-11 pr-4 py-3 rounded-xl text-base"/></div>
    <div class="relative"><i class="fa-solid fa-location-crosshairs absolute left-4 top-4" style="color: var(--text-muted)"></i><input id="locLng" type="number" step="any" placeholder="Longitude (e.g. 3.3792)" class="w-full pl-11 pr-4 py-3 rounded-xl text-base"/></div>
    <div class="relative"><i class="fa-solid fa-tag absolute left-4 top-4" style="color: var(--text-muted)"></i><input id="locLabel" type="text" placeholder="Location label (optional)" class="w-full pl-11 pr-4 py-3 rounded-xl text-base"/></div>
    <button id="useMyLocation" class="w-full py-2.5 rounded-lg text-xs font-semibold glass border transition hover:opacity-80" style="border-color: var(--border-subtle)"><i class="fa-solid fa-crosshairs mr-1"></i>Use My Current Location</button></div>`,
  upi: `<div class="space-y-2">
    <div class="relative"><i class="fa-solid fa-indian-rupee-sign absolute left-4 top-4" style="color: var(--text-muted)"></i><input id="upiId" type="text" placeholder="UPI ID (e.g. name@upi)" class="w-full pl-11 pr-4 py-3 rounded-xl text-base"/></div>
    <div class="relative"><i class="fa-solid fa-user absolute left-4 top-4" style="color: var(--text-muted)"></i><input id="upiName" type="text" placeholder="Payee name" class="w-full pl-11 pr-4 py-3 rounded-xl text-base"/></div>
    <div class="relative"><i class="fa-solid fa-coins absolute left-4 top-4" style="color: var(--text-muted)"></i><input id="upiAmt" type="number" step="0.01" placeholder="Amount (optional)" class="w-full pl-11 pr-4 py-3 rounded-xl text-base"/></div>
    <div class="relative"><i class="fa-solid fa-note-sticky absolute left-4 top-4" style="color: var(--text-muted)"></i><input id="upiNote" type="text" placeholder="Note (optional)" class="w-full pl-11 pr-4 py-3 rounded-xl text-base"/></div></div>`,
};

function switchType(type) {
  state.type = type;
  document.querySelectorAll('#typeTabs .tab-btn').forEach(b => b.classList.toggle('active', b.dataset.type === type));
  const area = document.getElementById('inputArea');
  area.style.opacity = 0; area.style.transform = 'translateY(8px)';
  setTimeout(() => {
    area.innerHTML = inputTemplates[type] + `
      <div class="flex items-center justify-between mt-3 text-xs" style="color: var(--text-muted)">
        <span id="charCount">0 characters</span>
        <div class="flex gap-2">
          <button id="pasteBtn" class="px-3 py-2 rounded-md transition touch-target text-xs" style="background: var(--chip-bg)"><i class="fa-regular fa-clipboard mr-1"></i>Paste</button>
          <button id="clearBtn" class="px-3 py-2 rounded-md transition touch-target text-xs" style="background: var(--chip-bg)"><i class="fa-solid fa-xmark mr-1"></i>Clear</button>
        </div>
      </div>`;
    area.style.transition = 'all 0.3s ease'; area.style.opacity = 1; area.style.transform = 'translateY(0)';
    bindInputEvents(); renderQR();
  }, 150);
}

function bindInputEvents() {
  const inputs = document.querySelectorAll('#inputArea input, #inputArea textarea, #inputArea select');
  inputs.forEach(i => i.addEventListener('input', () => { updateCharCount(); renderQR(); }));
  updateCharCount();
  document.getElementById('pasteBtn')?.addEventListener('click', async () => {
    try {
      const txt = await navigator.clipboard.readText();
      const first = document.querySelector('#inputArea input, #inputArea textarea');
      if (first) { first.value = txt; first.dispatchEvent(new Event('input')); toast('Pasted', 'Content pasted from clipboard', 'success'); }
    } catch { toast('Clipboard', 'Unable to access clipboard', 'error'); }
  });
  document.getElementById('clearBtn')?.addEventListener('click', () => {
    document.querySelectorAll('#inputArea input, #inputArea textarea').forEach(i => i.value = '');
    updateCharCount(); renderQR();
  });
  document.getElementById('useMyLocation')?.addEventListener('click', () => {
    if (!navigator.geolocation) { toast('Not supported', 'Geolocation not available', 'error'); return; }
    navigator.geolocation.getCurrentPosition(
      pos => {
        document.getElementById('locLat').value = pos.coords.latitude.toFixed(6);
        document.getElementById('locLng').value = pos.coords.longitude.toFixed(6);
        document.getElementById('locLat').dispatchEvent(new Event('input'));
        toast('Location found', 'Coordinates updated', 'success');
      },
      err => toast('Location error', err.message, 'error')
    );
  });
}

function updateCharCount() {
  const all = [...document.querySelectorAll('#inputArea input, #inputArea textarea')].map(i => i.value).join('');
  const el = document.getElementById('charCount');
  if (el) el.textContent = `${all.length} characters`;
}

/* ============== TABS & COLLAPSIBLE ============== */
document.querySelectorAll('#typeTabs .tab-btn').forEach(btn => {
  btn.addEventListener('click', () => switchType(btn.dataset.type));
});
document.querySelectorAll('.collapse-toggle').forEach(btn => {
  btn.addEventListener('click', () => {
    const targetId = btn.dataset.target;
    const content = document.getElementById(targetId);
    if (!content) return;
    const isCollapsed = content.classList.toggle('collapsed');
    btn.classList.toggle('collapsed', isCollapsed);
  });
});

/* ============== MOBILE MENU ============== */
const menuBtn = document.getElementById('menuBtn');
const mobileMenu = document.getElementById('mobileMenu');
const mobileBackdrop = document.getElementById('mobileBackdrop');
const closeMenu = document.getElementById('closeMenu');

function openMenu() { mobileMenu.classList.add('open'); mobileBackdrop.classList.add('open'); document.body.classList.add('menu-open'); }
function closeMenuFn() { mobileMenu.classList.remove('open'); mobileBackdrop.classList.remove('open'); document.body.classList.remove('menu-open'); }
menuBtn.addEventListener('click', openMenu);
closeMenu.addEventListener('click', closeMenuFn);
mobileBackdrop.addEventListener('click', closeMenuFn);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && mobileMenu.classList.contains('open')) closeMenuFn(); });

/* ============== FAB ============== */
document.getElementById('fabPreview').addEventListener('click', () => {
  document.getElementById('previewSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

/* ============== COLORS & STYLES ============== */
function syncColor(pickerId, hexId, stateKey) {
  const picker = document.getElementById(pickerId);
  const hex = document.getElementById(hexId);
  picker.addEventListener('input', e => {
    hex.value = e.target.value; state[stateKey] = e.target.value;
    localStorage.setItem('qraft_custom_colors', '1'); renderQR();
  });
  hex.addEventListener('input', e => {
    let v = e.target.value.trim(); if (!v.startsWith('#')) v = '#' + v;
    if (/^#[0-9a-fA-F]{6}$/.test(v)) {
      picker.value = v; state[stateKey] = v;
      localStorage.setItem('qraft_custom_colors', '1'); renderQR();
    }
  });
}
syncColor('fgColor', 'fgHex', 'fgColor');
syncColor('bgColor', 'bgHex', 'bgColor');

document.querySelectorAll('#palettes button').forEach(b => {
  b.addEventListener('click', () => {
    const fg = b.dataset.fg, bg = b.dataset.bg;
    document.getElementById('fgColor').value = fg; document.getElementById('fgHex').value = fg; state.fgColor = fg;
    document.getElementById('bgColor').value = bg; document.getElementById('bgHex').value = bg; state.bgColor = bg;
    localStorage.setItem('qraft_custom_colors', '1'); renderQR();
  });
});

document.getElementById('useGradient').addEventListener('change', e => {
  state.useGradient = e.target.checked;
  document.getElementById('gradientControls').classList.toggle('hidden', !state.useGradient);
  renderQR();
});
document.getElementById('gradColor2').addEventListener('input', e => {
  document.getElementById('gradHex2').value = e.target.value; state.gradColor2 = e.target.value; renderQR();
});
document.getElementById('gradHex2').addEventListener('input', e => {
  let v = e.target.value.trim(); if (!v.startsWith('#')) v = '#' + v;
  if (/^#[0-9a-fA-F]{6}$/.test(v)) { document.getElementById('gradColor2').value = v; state.gradColor2 = v; renderQR(); }
});
document.getElementById('gradType').addEventListener('change', e => { state.gradType = e.target.value; renderQR(); });
document.getElementById('gradRotation').addEventListener('input', e => {
  state.gradRotation = +e.target.value;
  document.getElementById('gradRotLabel').textContent = state.gradRotation + '°';
  renderQR();
});

document.querySelectorAll('#dotStyles .dot-style-btn').forEach(b => {
  b.addEventListener('click', () => {
    document.querySelectorAll('#dotStyles .dot-style-btn').forEach(x => x.classList.remove('active'));
    b.classList.add('active'); state.dotStyle = b.dataset.style; renderQR();
  });
});
document.querySelectorAll('#cornerStyles .dot-style-btn').forEach(b => {
  b.addEventListener('click', () => {
    document.querySelectorAll('#cornerStyles .dot-style-btn').forEach(x => x.classList.remove('active'));
    b.classList.add('active'); state.cornerStyle = b.dataset.style; renderQR();
  });
});
document.querySelectorAll('#frameStyles .dot-style-btn').forEach(b => {
  b.addEventListener('click', () => {
    document.querySelectorAll('#frameStyles .dot-style-btn').forEach(x => x.classList.remove('active'));
    b.classList.add('active'); state.frame = b.dataset.frame; renderQR();
  });
});

document.getElementById('ecLevel').addEventListener('change', e => {
  const labels = { L: 'L (7%)', M: 'M (15%)', Q: 'Q (25%)', H: 'H (30%)' };
  document.getElementById('ecLabel').textContent = labels[e.target.value];
  state.ecLevel = e.target.value; renderQR();
});
document.getElementById('qrSize').addEventListener('input', e => {
  state.size = +e.target.value; document.getElementById('sizeLabel').textContent = state.size + 'px'; renderQR();
});
document.getElementById('qrMargin').addEventListener('input', e => {
  state.margin = +e.target.value; document.getElementById('marginLabel').textContent = state.margin + 'px'; renderQR();
});

/* ============== LOGO ============== */
const logoUpload = document.getElementById('logoUpload');
const logoFile = document.getElementById('logoFile');
logoUpload.addEventListener('click', e => { if (e.target.id !== 'removeLogo' && !e.target.closest('#removeLogo')) logoFile.click(); });
logoUpload.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); logoFile.click(); } });
logoUpload.addEventListener('dragover', e => { e.preventDefault(); logoUpload.classList.add('dragover'); });
logoUpload.addEventListener('dragleave', () => logoUpload.classList.remove('dragover'));
logoUpload.addEventListener('drop', e => {
  e.preventDefault(); logoUpload.classList.remove('dragover');
  if (e.dataTransfer.files[0]) handleLogo(e.dataTransfer.files[0]);
});
logoFile.addEventListener('change', e => { if (e.target.files[0]) handleLogo(e.target.files[0]); });

function handleLogo(file) {
  if (!file.type.startsWith('image/')) { toast('Invalid file', 'Please upload an image', 'error'); return; }
  if (file.size > 2 * 1024 * 1024) { toast('Too large', 'Max 2MB allowed', 'error'); return; }
  const reader = new FileReader();
  reader.onload = ev => {
    state.logo = ev.target.result;
    document.getElementById('logoImg').src = ev.target.result;
    document.getElementById('logoName').textContent = file.name;
    document.getElementById('logoSize').textContent = (file.size / 1024).toFixed(1) + ' KB';
    document.getElementById('logoPlaceholder').classList.add('hidden');
    document.getElementById('logoPreview').classList.remove('hidden');
    document.getElementById('logoPreview').classList.add('flex');
    renderQR(); toast('Logo added', 'Your brand mark is applied', 'success');
  };
  reader.readAsDataURL(file);
}
document.getElementById('removeLogo').addEventListener('click', e => {
  e.stopPropagation(); state.logo = null;
  document.getElementById('logoPlaceholder').classList.remove('hidden');
  document.getElementById('logoPreview').classList.add('hidden');
  document.getElementById('logoPreview').classList.remove('flex');
  logoFile.value = ''; renderQR();
});
document.getElementById('logoSize').addEventListener('input', e => {
  state.logoSize = +e.target.value; document.getElementById('logoSizeLabel').textContent = state.logoSize.toFixed(2); renderQR();
});
document.getElementById('logoMargin').addEventListener('change', e => { state.logoMargin = e.target.checked; renderQR(); });

/* ============== PRESETS ============== */
document.querySelectorAll('#presets button').forEach(b => {
  b.addEventListener('click', () => {
    const size = +b.dataset.size;
    document.getElementById('qrSize').value = size; state.size = size;
    document.getElementById('sizeLabel').textContent = size + 'px';
    renderQR(); toast('Preset applied', `Size set to ${size}×${size}px`, 'success');
  });
});

/* ============== SCANNER ============== */
document.getElementById('startScan').addEventListener('click', async () => {
  const section = document.getElementById('section-scanner');
  if (section.classList.contains('collapsed')) {
    section.classList.remove('collapsed');
    document.querySelector('[data-target="section-scanner"]').classList.remove('collapsed');
  }
  try {
    html5QrCode = new Html5Qrcode("reader");
    await html5QrCode.start({ facingMode: "environment" }, { fps: 10, qrbox: { width: 250, height: 250 } },
      (decodedText) => {
        if (decodedText !== lastScanResult) {
          lastScanResult = decodedText;
          document.getElementById('scanResult').classList.remove('hidden');
          document.getElementById('scanResultText').textContent = decodedText;
          toast('QR Scanned', 'Code detected successfully', 'success');
        }
      }, () => {});
    document.getElementById('startScan').classList.add('hidden');
    document.getElementById('stopScan').classList.remove('hidden');
  } catch (err) { toast('Camera error', err.message || 'Unable to access camera', 'error'); }
});
document.getElementById('stopScan').addEventListener('click', async () => {
  if (html5QrCode) { try { await html5QrCode.stop(); } catch {} html5QrCode.clear(); html5QrCode = null; }
  document.getElementById('startScan').classList.remove('hidden');
  document.getElementById('stopScan').classList.add('hidden');
});
document.getElementById('useScanResult').addEventListener('click', () => {
  const text = lastScanResult; if (!text) return;
  let type = 'text';
  if (/^https?:\/\//i.test(text)) type = 'url';
  else if (/^tel:/i.test(text)) type = 'phone';
  else if (/^mailto:/i.test(text)) type = 'email';
  else if (/^WIFI:/i.test(text)) type = 'wifi';
  else if (/^sms:/i.test(text)) type = 'sms';
  else if (/^geo:/i.test(text)) type = 'location';
  else if (/^BEGIN:VCARD/i.test(text)) type = 'vcard';
  else if (/^BEGIN:VEVENT/i.test(text)) type = 'event';
  switchType(type);
  setTimeout(() => {
    const first = document.querySelector('#inputArea input, #inputArea textarea');
    if (first) { first.value = text; first.dispatchEvent(new Event('input')); }
    toast('Applied', 'Scanned content loaded', 'success');
  }, 200);
});

/* ============== DOWNLOADS & HISTORY ============== */
document.getElementById('downloadPng').addEventListener('click', () => { qrCode.download({ name: 'qraft-qr', extension: 'png' }); toast('Downloaded', 'PNG saved to your device', 'success'); });
document.getElementById('downloadSvg').addEventListener('click', () => { qrCode.download({ name: 'qraft-qr', extension: 'svg' }); toast('Downloaded', 'SVG saved to your device', 'success'); });
document.getElementById('copyBtn').addEventListener('click', async () => {
  try { const blob = await qrCode.getRawData('png'); await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); toast('Copied', 'QR code copied to clipboard', 'success'); }
  catch { toast('Copy failed', 'Unable to copy image', 'error'); }
});
document.getElementById('shareBtn').addEventListener('click', async () => {
  if (navigator.share) {
    try { const blob = await qrCode.getRawData('png'); const file = new File([blob], 'qraft-qr.png', { type: 'image/png' }); await navigator.share({ files: [file], title: 'Qraft QR', text: state.data }); } catch {}
  } else if (state.data) { navigator.clipboard.writeText(state.data); toast('Link copied', 'Content copied to clipboard', 'success'); }
});

document.getElementById('saveHistoryBtn').addEventListener('click', () => {
  if (!state.data) { toast('Nothing to save', 'Add content first', 'error'); return; }
  const item = { id: Date.now(), type: state.type, data: state.data.slice(0, 80), fg: state.fgColor, bg: state.bgColor, date: new Date().toLocaleString() };
  state.history.unshift(item);
  if (state.history.length > 20) state.history = state.history.slice(0, 20);
  localStorage.setItem('qraft_history', JSON.stringify(state.history));
  renderHistory(); toast('Saved', 'Added to your history', 'success');
});
document.getElementById('clearHistory').addEventListener('click', () => {
  if (!state.history.length) return;
  state.history = []; localStorage.setItem('qraft_history', '[]');
  renderHistory(); toast('Cleared', 'History has been cleared', 'success');
});

function renderHistory() {
  const list = document.getElementById('historyList');
  const empty = document.getElementById('historyEmpty');
  if (!state.history.length) { list.innerHTML = ''; list.appendChild(empty); empty.classList.remove('hidden'); return; }
  empty.classList.add('hidden');
  list.innerHTML = state.history.map(h => `
    <div class="history-item glass rounded-lg p-3 flex items-center gap-3 cursor-pointer" data-id="${h.id}" tabindex="0">
      <div class="w-10 h-10 rounded-lg flex items-center justify-center shrink-0" style="background:${h.bg}"><i class="fa-solid fa-qrcode" style="color:${h.fg}"></i></div>
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-[10px] px-1.5 py-0.5 rounded uppercase tracking-wider" style="background: rgba(var(--accent),0.2); color: rgb(var(--accent))">${h.type}</span>
          <span class="text-xs" style="color: var(--text-muted)">${h.date}</span>
        </div>
        <p class="text-sm truncate mt-0.5">${escapeHtml(h.data)}</p>
      </div>
      <button class="w-9 h-9 rounded-md bg-white/5 hover:bg-red-500/20 hover:text-red-400 transition text-white/40 shrink-0 touch-target" data-del="${h.id}"><i class="fa-solid fa-xmark text-xs"></i></button>
    </div>`).join('');
  list.querySelectorAll('.history-item').forEach(el => {
    const handler = e => {
      if (e.target.closest('[data-del]')) return;
      const id = +el.dataset.id; const item = state.history.find(h => h.id === id);
      if (item) { switchType(item.type); setTimeout(() => { const first = document.querySelector('#inputArea input, #inputArea textarea'); if (first) { first.value = item.data; first.dispatchEvent(new Event('input')); } }, 200); }
    };
    el.addEventListener('click', handler); el.addEventListener('keydown', e => { if (e.key === 'Enter') handler(e); });
  });
  list.querySelectorAll('[data-del]').forEach(b => {
    b.addEventListener('click', e => {
      e.stopPropagation(); const id = +b.dataset.del;
      state.history = state.history.filter(h => h.id !== id);
      localStorage.setItem('qraft_history', JSON.stringify(state.history)); renderHistory();
    });
  });
}
function escapeHtml(s) { return s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

/* ============== GIFT MODAL & TOAST ============== */
const giftModal = document.getElementById('giftModal');
document.getElementById('giftCardBtn').addEventListener('click', () => giftModal.classList.add('open'));
document.getElementById('closeGiftModal').addEventListener('click', () => giftModal.classList.remove('open'));
giftModal.addEventListener('click', e => { if (e.target === giftModal) giftModal.classList.remove('open'); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && giftModal.classList.contains('open')) giftModal.classList.remove('open'); });

let toastTimer;
function toast(title, msg, type = 'success') {
  const colors = { success: ['emerald', 'check'], error: ['red', 'xmark'], info: ['blue', 'info'] };
  const [c, i] = colors[type];
  document.getElementById('toastIcon').className = `w-9 h-9 rounded-lg bg-${c}-500/20 flex items-center justify-center shrink-0`;
  document.getElementById('toastIcon').innerHTML = `<i class="fa-solid fa-${i} text-${c}-400"></i>`;
  document.getElementById('toastTitle').textContent = title;
  document.getElementById('toastMsg').textContent = msg;
  const t = document.getElementById('toast');
  t.classList.add('show'); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
}

/* ============== INIT ============== */
const savedTheme = localStorage.getItem('qraft_theme') || (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
applyTheme(savedTheme);

document.getElementById('genCount').textContent = state.genCount.toLocaleString();
switchType('url');
renderHistory();
renderQR();

let resizeTimer;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => renderQR(), 200); });
