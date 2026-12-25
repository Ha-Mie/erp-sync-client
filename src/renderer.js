import '@fortawesome/fontawesome-free/css/all.min.css';
import TomSelect from 'tom-select';
import 'tom-select/dist/css/tom-select.default.css';
import nunjucks from 'nunjucks'; 
import { formConfigs } from './formConfigs.js';
import { printTemplates } from './printTemplates.js';

const screens = {
  login: document.getElementById('login-page'),
  home: document.getElementById('home-screen'),
  list: document.getElementById('list-screen'),
  form: document.getElementById('form-screen'),
  settings: document.getElementById('settings-screen'),
  linkManager: document.getElementById('link-manager-screen'),
  logs: document.getElementById('logs-screen'),
  profile: document.getElementById('profile-screen'),
  about: document.getElementById('about-screen'),
  defaults: document.getElementById('defaults-screen'),
  cleanup: document.getElementById('cleanup-screen'),
  logsSettings: document.getElementById('logs-settings-screen'),
  danger: document.getElementById('danger-screen')
};

let activeDoctype = null;
let activeSchema = [];
let activeLocalId = null;
let previousScreen = 'home';


// --- LINE-ITEM DOCTYPE GATE ---
// Only these doctypes use item/qty/rate/amount + rep rows and a Total Amount widget.
// Journal Entry, Payment Entry, etc. use their own table shapes and must NOT show it.
const LINE_ITEM_DOCTYPES = new Set(['Sales Invoice', 'Quotation', 'Sales Order', 'Delivery Note', 'Purchase Order', 'Purchase Invoice', 'Purchase Receipt']);

function usesLineItems() {
  return LINE_ITEM_DOCTYPES.has(activeDoctype);
}

// --- GLOBAL DOCTYPE CONFIGURATION ---
const appDocConfig = {
  "Customer": { label: "Customer", icon: "fa-user-tie", color: "#3b82f6" },
  "Supplier": { label: "Supplier", icon: "fa-truck", color: "#8b5cf6" },
  "Item": { label: "Item", icon: "fa-box-open", color: "#f59e0b" },
  "Quotation": { label: "Quotation", icon: "fa-file-signature", color: "#0ea5e9" },
  "Sales Order": { label: "Sales Order", icon: "fa-shopping-cart", color: "#10b981" },
  "Sales Invoice": { label: "Sales Invoice", icon: "fa-file-invoice-dollar", color: "#059669" },
  "Delivery Note": { label: "Delivery Note", icon: "fa-shipping-fast", color: "#f97316" },
  "Purchase Order": { label: "Purchase Order", icon: "fa-clipboard-list", color: "#d946ef" },
  "Purchase Receipt": { label: "Goods Received Note (GRN)", icon: "fa-dolly", color: "#14b8a6" }, 
  "Purchase Invoice": { label: "Purchase Invoice", icon: "fa-file-invoice", color: "#ef4444" },
  "Payment Entry": { label: "Payment Entry", icon: "fa-money-check-alt", color: "#22c55e" },
  "Journal Entry": { label: "Journal Entry", icon: "fa-book", color: "#6366f1" }
};

// --- ROUTING ---
function showScreen(screenName) {
  Object.values(screens).forEach(s => { 
    if (s) { s.style.display = 'none'; s.classList.remove('active'); }
  });
  if (screens[screenName]) {
    screens[screenName].style.display = (screenName === 'login') ? 'flex' : 'block';
    screens[screenName].classList.add('active');
  }
}

// --- LOGIN ---
document.getElementById('btn-login').addEventListener('click', async () => {
  const url = document.getElementById('login-url').value;
  const key = document.getElementById('login-key').value;
  const secret = document.getElementById('login-secret').value;
  
  const res = await window.api.login({ url, apiKey: key, apiSecret: secret });
  
  if (res.success) {
    const overlay = document.getElementById('loading-overlay');
    overlay.style.display = 'flex';
    
    const syncRes = await window.api.syncAllLinks();
    console.log(syncRes.message);

    overlay.style.display = 'none';
    showScreen('home');
    await loadDocTypes();
    await updateGreeting();
  } else {
    document.getElementById('login-error').textContent = res.message;
  }
});

document.getElementById('btn-logout').addEventListener('click', async () => {
  await window.api.logout();
  showScreen('login');
});

// --- SETTINGS & LINK MANAGER ---
document.getElementById('btn-settings').addEventListener('click', () => {
  previousScreen = 'home';
  showScreen('settings');
});


document.getElementById('setting-log-retention').addEventListener('change', async (e) => {
  const days = parseInt(e.target.value) || 7;
  await window.api.setLogRetention(days);
});

async function loadCleanupRules() {
  const container = document.getElementById('cleanup-rules-container');
  const selectEl = document.getElementById('cleanup-select-doctype');
  const daysEl = document.getElementById('cleanup-select-days');
  const addBtn = document.getElementById('btn-add-cleanup-rule');
  const runBtn = document.getElementById('btn-run-cleanup');
  
  container.innerHTML = '<p>Loading...</p>';
  
  const myDocuments = Object.keys(appDocConfig);
  const existingRules = await window.api.getCleanupRules();
  const rulesMap = {};
  existingRules.forEach(r => rulesMap[r.doctype] = r.days);
  
  const availableDocs = myDocuments.filter(dt => !rulesMap[dt]);
  selectEl.innerHTML = `<option value="">-- Choose --</option>` + 
    availableDocs.map(dt => `<option value="${dt}">${appDocConfig[dt].label}</option>`).join('');

  if (existingRules.length === 0) {
    container.innerHTML = '<p style="color: #6b7280; font-size: 14px;">No rules set. Records are kept forever.</p>';
  } else {
    container.innerHTML = existingRules.map(rule => {
      const inputId = `cleanup-days-${rule.doctype.replace(/\s/g, '')}`;
      const labelName = appDocConfig[rule.doctype] ? appDocConfig[rule.doctype].label : rule.doctype;
      
      return `
        <div style="display: flex; justify-content: space-between; align-items: center; padding: 15px; border: 1px solid #e5e7eb; border-radius: 8px; background: #fff;">
          <strong style="font-size: 15px;">${labelName}</strong>
          <div style="display: flex; align-items: center; gap: 10px;">
            <label style="font-size: 13px; color: #6b7280; margin: 0;">Delete after</label>
            <input type="number" id="${inputId}" value="${rule.days}" min="1" style="width: 80px; margin: 0; padding: 6px;">
            <label style="font-size: 13px; color: #6b7280; margin: 0;">days</label>
            <button class="btn-update-rule" data-doctype="${rule.doctype}" data-input="${inputId}" style="padding: 6px 12px; font-size: 12px; width: auto; background: #6c757d;">Update</button>
            <button class="btn-remove-rule" data-doctype="${rule.doctype}" style="padding: 6px 12px; font-size: 12px; width: auto; background: #dc3545;">Remove</button>
          </div>
        </div>
      `;
    }).join('');
  }

  addBtn.onclick = async () => {
    const selectedDoctype = selectEl.value;
    const daysVal = daysEl.value;
    
    if (!selectedDoctype || !daysVal || parseInt(daysVal) < 1) {
      alert("Please select a DocType and enter a valid number of days (1 or more).");
      return;
    }
    
    await window.api.saveCleanupRule({ doctype: selectedDoctype, days: parseInt(daysVal) });
    daysEl.value = '';
    await loadCleanupRules();
  };

  document.querySelectorAll('.btn-update-rule').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const doctype = e.target.getAttribute('data-doctype');
      const inputId = e.target.getAttribute('data-input');
      const daysVal = document.getElementById(inputId).value;
      
      await window.api.saveCleanupRule({ doctype, days: parseInt(daysVal) });
      e.target.textContent = "Saved!";
      setTimeout(() => { e.target.textContent = "Update"; }, 2000);
    });
  });

  document.querySelectorAll('.btn-remove-rule').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const doctype = e.target.getAttribute('data-doctype');
      if (confirm(`Stop auto-deleting ${doctype}? They will be kept forever.`)) {
        await window.api.saveCleanupRule({ doctype, days: null });
        await loadCleanupRules();
      }
    });
  });

  runBtn.onclick = async () => {
    const existingRules = await window.api.getCleanupRules();
    if (existingRules.length === 0) {
      alert("No cleanup rules found. Please add a rule below first.");
      return;
    }

    const originalText = runBtn.textContent;
    runBtn.textContent = "Cleaning up...";
    runBtn.disabled = true;
    
    const res = await window.api.runCleanupNow();
    
    if (res.success) {
      alert("Cleanup finished! Check the Error Log List to see what was deleted.");
    } else {
      alert(res.message);
    }
    
    runBtn.textContent = originalText;
    runBtn.disabled = false;
    
    await loadCleanupRules();
  };
}

document.getElementById('btn-settings-back').addEventListener('click', () => {
  showScreen(previousScreen);
});

document.getElementById('btn-master-data').addEventListener('click', async () => {
  showScreen('linkManager');
  await loadLinkManager();
});

document.getElementById('btn-link-manager-back').addEventListener('click', () => {
  showScreen('home');
});

async function loadLinkManager() {
  const listContainer = document.getElementById('link-manager-list');
  listContainer.innerHTML = '<p>Checking cache...</p>';
  
  const counts = await window.api.getLinkCounts();
  
  const doctypesToManage = [
    "Customer", "Customer Group", "Employee", "Supplier", "Supplier Group",
    "Item", "Item Group", "UOM", "Territory", "Company", "Designation", 
    "Department", "Country", "Account", "Sales Person", "Currency",
    "Price List", "Item Price", "Payment Terms Template", "Terms and Conditions",
    "Batch", "Warehouse"
  ];
  
  listContainer.innerHTML = doctypesToManage.map(dt => {
    const count = counts[dt] || 0;
    return `
      <div style="display: flex; justify-content: space-between; align-items: center; padding: 15px; border: 1px solid #d1d8dd; border-radius: 8px; background: #f9f9f9;">
        <div>
          <strong style="font-size: 16px;">${dt}</strong>
          <div style="color: #666; font-size: 13px; margin-top: 4px;">
            ${count > 0 ? `<span style="color: green;">✔ ${count} records cached</span>` : '<span style="color: red;">✖ Not cached</span>'}
          </div>
        </div>
        <button class="btn-sync-link" data-doctype="${dt}" style="width: auto; padding: 8px 15px;">Download</button>
      </div>
    `;
  }).join('');
  
  document.querySelectorAll('.btn-sync-link').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const doctype = e.target.getAttribute('data-doctype');
      const originalText = e.target.textContent;
      e.target.textContent = "Downloading...";
      e.target.disabled = true;
      
      const res = await window.api.syncLinkDoctype(doctype);
      
      if (res.success) alert(`Successfully downloaded ${res.count} ${doctype} records!`);
      else alert(`Failed to download: ${res.message}`);
      
      e.target.textContent = originalText;
      e.target.disabled = false;
      await loadLinkManager();
    });
  });
}


// --- HOME (DocType Grid) ---
async function loadDocTypes() {
  const grid = document.getElementById('doctype-grid');
  grid.innerHTML = '';

  let profile = { state: 'NO_PROFILE_ASSIGNED', allowed: [], userEmail: '' };
  try {
    profile = await window.api.getAllowedDoctypes();
  } catch (e) {
    console.error("Failed to load allowed doctypes:", e);
  }

  const { state, allowed, userEmail } = profile || {};
  const allowedSet = new Set(Array.isArray(allowed) ? allowed : []);
  const allDoctypes = Object.keys(appDocConfig);
  const permittedDoctypes = allDoctypes.filter(dt => allowedSet.has(dt));

  const recheckButtonHTML = `
    <div style="margin-top: 18px;">
      <button id="btn-recheck-profile" style="width: auto; padding: 8px 16px; background: #3b82f6;">
        <i class="fas fa-sync-alt" style="margin-right: 6px;"></i> Re-check Profile
      </button>
    </div>
  `;

  const attachRecheck = () => {
    const btn = document.getElementById('btn-recheck-profile');
    if (!btn) return;
    btn.addEventListener('click', async () => {
      const original = btn.innerHTML;
      btn.innerHTML = `<i class="fas fa-spinner fa-spin" style="margin-right: 6px;"></i> Checking...`;
      btn.disabled = true;
      try {
        await window.api.resyncProfile();
        await loadDocTypes();
      } catch (e) {
        console.error("Re-check failed:", e);
        btn.innerHTML = original;
        btn.disabled = false;
      }
    });
  };

  // State 1: Missing DocTypes or permission issue
  if (state === 'MISSING_DOCTYPES') {
    grid.innerHTML = `
      <div style="grid-column: 1 / -1; padding: 35px 25px; text-align: center; color: #374151; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px;">
        <i class="fas fa-tools" style="font-size: 28px; color: #f59e0b; margin-bottom: 12px; display: block;"></i>
        <strong style="display: block; font-size: 17px; margin-bottom: 8px;">Sync Profile DocTypes are missing</strong>
        <p style="font-size: 14px; color: #6b7280; max-width: 640px; margin: 0 auto 14px auto; line-height: 1.6;">
          Please create these two DocTypes in ERPNext:
        </p>
        <ol style="text-align: left; max-width: 560px; margin: 0 auto 14px auto; font-size: 14px; line-height: 1.8; color: #4b5563;">
          <li><strong>Sync Profile Item</strong> (Child Table) with field <code>doctype_name</code> (Link → DocType)</li>
          <li><strong>Sync User Profile</strong> with fields <code>user</code> (Link → User) and <code>allowed_doctypes</code> (Table → Sync Profile Item)</li>
        </ol>
        <p style="font-size: 13px; color: #6b7280; max-width: 600px; margin: 0 auto;">
          Note: If these DocTypes already exist, ensure your API user has read permission on both of them. After making changes, click Re-check or log out and log back in.
        </p>
        ${recheckButtonHTML}
      </div>
    `;
    attachRecheck();
    return;
  }

  // State 2: No profile assigned or no valid app doctypes
  if (state !== 'OK' || permittedDoctypes.length === 0) {
    const userLine = userEmail
      ? `Set <strong>User</strong> to <code>${userEmail}</code>`
      : `Set <strong>User</strong> to your ERPNext login email`;

    grid.innerHTML = `
      <div style="grid-column: 1 / -1; padding: 35px 25px; text-align: center; color: #374151; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px;">
        <i class="fas fa-user-lock" style="font-size: 28px; color: #6366f1; margin-bottom: 12px; display: block;"></i>
        <strong style="display: block; font-size: 17px; margin-bottom: 8px;">No documents assigned to your profile</strong>
        <p style="font-size: 14px; color: #6b7280; max-width: 620px; margin: 0 auto 14px auto; line-height: 1.6;">
          To get access, an administrator should create a profile in ERPNext:
        </p>
        <ol style="text-align: left; max-width: 520px; margin: 0 auto 14px auto; font-size: 14px; line-height: 1.8; color: #4b5563;">
          <li>Open <strong>Sync User Profile</strong> → <strong>New</strong></li>
          <li>${userLine}</li>
          <li>Add the allowed DocTypes under <strong>Allowed Doctypes</strong></li>
          <li>Save, then click Re-check below (or log out and log back in)</li>
        </ol>
        ${recheckButtonHTML}
      </div>
    `;
    attachRecheck();
    return;
  }

  // State 3: OK — render allowed cards
  permittedDoctypes.forEach(dt => {
    const config = appDocConfig[dt];
    const card = document.createElement('div');
    card.className = 'doctype-card';
    card.innerHTML = `
      <div class="doctype-icon" style="background: ${config.color}15; color: ${config.color};">
        <i class="fas ${config.icon}"></i>
      </div>
      <span>${config.label}</span>
    `;
    card.onclick = () => openDoctypeList(dt);
    grid.appendChild(card);
  });
}


// --- HOME (DocType Grid) ---
// async function loadDocTypes() {
//   const grid = document.getElementById('doctype-grid');
//   grid.innerHTML = '';
  
//   Object.keys(appDocConfig).forEach(dt => {
//     const config = appDocConfig[dt];
//     const card = document.createElement('div');
//     card.className = 'doctype-card';
//     card.innerHTML = `
//       <div class="doctype-icon" style="background: ${config.color}15; color: ${config.color};">
//         <i class="fas ${config.icon}"></i>
//       </div>
//       <span>${config.label}</span>
//     `;
//     card.onclick = () => openDoctypeList(dt);
//     grid.appendChild(card);
//   });
// }

// --- LIST VIEW ---
let selectedRecords = new Set();

async function openDoctypeList(doctype) {
  activeDoctype = doctype;
  selectedRecords.clear();
  document.getElementById('btn-mark-selected-ready').style.display = 'none';

  const docConfig = { "Purchase Receipt": "Goods Received Note" };
  document.getElementById('list-title').textContent = docConfig[doctype] || doctype;
  showScreen('list');

  const records = await window.api.listRecords(doctype);
  const listContainer = document.getElementById('records-list');
  
  // ALWAYS render, even if empty
  renderList(records, listContainer);
  // if (records.length === 0) {
  //   listContainer.innerHTML = '<div style="padding: 20px; text-align: center; color: #888;">No local records found. Click "+ Create New".</div>';
  //   return;
  // }

  document.querySelectorAll('.row-selector').forEach(cb => {
    cb.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = cb.getAttribute('data-id');
      if (cb.checked) selectedRecords.add(id);
      else selectedRecords.delete(id);
      
      const markBtn = document.getElementById('btn-mark-selected-ready');
      markBtn.style.display = selectedRecords.size > 0 ? 'block' : 'none';
    });
  });
}

function renderList(records, listContainer) {
  if (records.length === 0) {
    listContainer.innerHTML = '<div style="padding: 20px; text-align: center; color: #888;">No local records found. Click "+ Create New".</div>';
    return;
  }

  listContainer.innerHTML = records.map(r => {
    let data = {};
    try {
      const parsed = r.data ? JSON.parse(r.data) : null;
      if (parsed && typeof parsed === 'object') data = parsed;
    } catch (e) {
      console.error("Failed to parse record data:", r.local_id, e);
    }


    const isSynced = !!r.server_name;
    const isReady = r.is_ready_to_sync === 1;
    
    let title = r.server_name || data.custom_offline_id || data.customer_name || data.item_name || data.item_code || data.title || data.name || data.subject || data.customer || r.local_id;
    let subtitle = data.customer_type || data.item_group || data.customer || data.email_id || '';
    
    let statusBadge = '';
    if (isSynced) statusBadge = `<span class="badge synced">Synced</span>`;
    else if (isReady) statusBadge = `<span class="badge pending">Ready to Sync</span>`;
    else statusBadge = `<span class="badge" style="background:#e2e8f0; color:#475569;">Draft</span>`;

    const checkboxHTML = (!isSynced && !isReady)
      ? `<input type="checkbox" class="row-selector" data-id="${r.local_id}" style="width: auto; margin-right: 15px; cursor: pointer;">` 
      : `<div style="width: 16px; margin-right: 15px;"></div>`;

    return `
      <div class="list-row" style="cursor: pointer; align-items: center;" onclick="window.openRecordForm('${r.local_id}', ${isSynced})">
        <div style="display: flex; align-items: center; flex: 1;">
          ${checkboxHTML}
          <div>
            <strong style="font-size: 15px;">${title}</strong>
            <div style="font-size: 13px; color: #687178; margin-top: 4px;">${subtitle}</div>
          </div>
        </div>
        <div style="text-align: right;">
          ${statusBadge}
          <div style="font-size: 11px; color: #999; margin-top: 6px;">${new Date(r.created_at).toLocaleString()}</div>
        </div>
      </div>
    `;
  }).join('');

  document.querySelectorAll('.row-selector').forEach(cb => {
    cb.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = cb.getAttribute('data-id');
      if (cb.checked) selectedRecords.add(id);
      else selectedRecords.delete(id);
      
      const markBtn = document.getElementById('btn-mark-selected-ready');
      markBtn.style.display = selectedRecords.size > 0 ? 'block' : 'none';
    });
  });
}

// --- NEW: SILENT REFRESH FUNCTION ---
async function refreshListSilently(doctype) {
  const records = await window.api.listRecords(doctype);
  const listContainer = document.getElementById('records-list');
  
  // If we are not on the list screen, or there is no container, stop.
  if (!listContainer) return;

  // If the list is currently empty on the screen, but we have records now, render the full list!
  if (listContainer.innerHTML.includes("No local records found") && records.length > 0) {
    renderList(records, listContainer);
    return;
  }

  // If the number of records changed (e.g., a new one was added), re-render the full list
  if (listContainer.children.length !== records.length) {
    renderList(records, listContainer);
    return;
  }

  // If the count is the same, just update the badges and checkboxes
  records.forEach((r, index) => {
    const row = listContainer.children[index];
    if (!row) return;

    const isSynced = !!r.server_name;
    const isReady = r.is_ready_to_sync === 1;

    const badgeEl = row.querySelector('.badge');
    const checkboxEl = row.querySelector('.row-selector');

    if (badgeEl) {
      if (isSynced) {
        badgeEl.className = 'badge synced';
        badgeEl.textContent = 'Synced';
      } else if (isReady) {
        badgeEl.className = 'badge pending';
        badgeEl.textContent = 'Ready to Sync';
      } else {
        badgeEl.className = 'badge';
        badgeEl.style.background = '#e2e8f0';
        badgeEl.style.color = '#475569';
        badgeEl.textContent = 'Draft';
      }
    }

    if (checkboxEl) {
      if (isSynced || isReady) {
        checkboxEl.style.display = 'none';
      } else {
        checkboxEl.style.display = 'block';
      }
    }
  });
}


// The button to mark selected records as ready
document.getElementById('btn-mark-selected-ready').addEventListener('click', async () => {
  const idsToSync = Array.from(selectedRecords);
  for (const id of idsToSync) {
    await window.api.toggleReady({ localId: id, isReady: true });
  }
  openDoctypeList(activeDoctype);
});

// --- HELPER: RENDER SINGLE FIELD ---
function renderSingleField(field, existingData) {
  // Handle Tabs (visual separators)
  if (field.type === 'Tab Break') {
    return `<div class="tab-pane" id="tab-${field.name}" style="display: none; padding-top: 20px;"></div>`;
  }
  if (field.type === 'Section Break') {
    return `<h4 style="margin: 25px 0 15px 0; color: #1c2126; border-bottom: 1px solid #eee; padding-bottom: 5px;">${field.label}</h4>`;
  }

  const fieldType = field.fieldtype || field.type; 
  const fieldName = field.name || field.fieldname;
  
  const required = field.req || field.required ? 'required' : '';
  const label = (field.req || field.required) ? `${field.label} *` : field.label;

  let val = existingData[fieldName] !== undefined 
    ? existingData[fieldName] 
    : (field.default || '');

  // NEW: Handle "Now" for Time fields
  if (fieldType === 'Time' && val === 'Now') {
    const now = new Date();
    val = now.toTimeString().slice(0, 5); // Gives "HH:MM"
  }

  // NEW: Handle "Today" for Date fields
  if (fieldType === 'Date' && val === 'Today') {
    const now = new Date();
    // Get local YYYY-MM-DD
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    val = `${year}-${month}-${day}`;
  }
  

  const isWide = fieldType === 'Text' || fieldType === 'Small Text' || fieldType === 'Table';
  const colSpan = isWide ? 'grid-column: span 4;' : '';

  let html = `<div class="form-group" style="margin-bottom: 15px; ${colSpan}">`;

  if (fieldType === 'Check') {
    html += `<label style="display: flex; align-items: center; cursor: pointer; margin-top: 25px;">
      <input type="checkbox" id="field-${fieldName}" style="width: auto; margin-right: 10px;" ${val ? 'checked' : ''}> 
      ${field.label}
    </label>`;
  } else if (fieldType === 'Table') {
  const totalBlock = usesLineItems()
    ? `<div style="margin-top: 15px; padding: 12px 20px; background: #ffffff; border: 1px solid #e5e7eb; border-radius: 6px; display: flex; justify-content: space-between; align-items: center;">
        <span style="font-size: 13px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.5px;">Total Amount</span>
        <span id="total-amount-${fieldName}" style="font-size: 16px; font-weight: 700; color: var(--primary);">0.00</span>
      </div>`
    : '';

  html += `<label style="font-size: 13px; font-weight: bold; color: #444; margin-bottom: 8px; display: block;">${label}</label>
          <div style="border: 1px solid #d1d8dd; border-radius: 6px; padding: 10px; background: #f9f9f9;">
            <div id="table-body-${fieldName}"></div>
            <button type="button" class="btn-add-row" data-field="${fieldName}" data-child-doctype="${field.options}" style="margin-top: 10px; background: #6c757d; font-size: 12px; padding: 5px 10px; width: auto;">+ Add Item</button>
            ${totalBlock}
          </div>`;

  } else {
    html += `<label style="font-size: 13px; font-weight: bold; color: #444; margin-bottom: 8px; display: block;">${label}</label>`;
    
    if (fieldType === 'Link') {
      // If there is a saved value, make it 'selected'
      const isSelected = val ? 'selected' : '';
      html += `<select id="field-${fieldName}" ${required} style="padding: 10px; font-size: 14px; width: 100%;">
                 <option value="${val}" ${isSelected}>${val || 'Loading...'}</option>
               </select>`;
    // }

    // if (fieldType === 'Link') {
    //   html += `<select id="field-${fieldName}" ${required} style="padding: 10px; font-size: 14px; width: 100%;">
    //              <option value="${val}">${val || 'Loading...'}</option>
    //            </select>`;
    } else if (isWide) {
      html += `<textarea id="field-${fieldName}" ${required} rows="4" style="padding: 10px; font-size: 14px; width: 100%;">${val}</textarea>`;
    } else if (fieldType === 'Select') {
      const options = field.options ? field.options.split('\n').filter(o => o.trim()) : [];
      html += `<select id="field-${fieldName}" ${required} style="padding: 10px; font-size: 14px; width: 100%;"><option value="">Select...</option>`;
      options.forEach(opt => html += `<option value="${opt}" ${opt === val ? 'selected' : ''}>${opt}</option>`);
      html += `</select>`;
    } else if (fieldType === 'Date') {
      html += `<input type="date" id="field-${fieldName}" value="${val}" ${required} style="padding: 10px; font-size: 14px; width: 100%;">`;
    } else if (fieldType === 'Time') {
      html += `<input type="time" id="field-${fieldName}" value="${val}" ${required} style="padding: 10px; font-size: 14px; width: 100%;">`;
    } else if (fieldType === 'Currency') {
      const formattedVal = val !== '' && val !== null && val !== undefined && !isNaN(val)
        ? Number(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : '';
      html += `<input type="text" id="field-${fieldName}" value="${formattedVal}" ${required} class="currency-input" style="padding: 10px; font-size: 14px; width: 100%;">`;
    } else if (['Int', 'Float'].includes(fieldType)) {
      html += `<input type="number" step="any" id="field-${fieldName}" value="${val}" ${required} style="padding: 10px; font-size: 14px; width: 100%;">`;
    } else {
      html += `<input type="text" id="field-${fieldName}" value="${val}" ${required} style="padding: 10px; font-size: 14px; width: 100%;">`;
    }
  }
  html += `</div>`;
  return html;
}

// --- HELPER: ATTACH LISTENERS ---
async function attachFormListeners(existingData = {}) {
  // Format currency inputs on blur (both main form fields and JE child rows)
  const formatCurrency = (e) => {
    const raw = parseFloat(e.target.value.replace(/,/g, '')) || 0;
    if (e.target.value.trim() === '') return;
    e.target.value = raw.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  document.querySelectorAll('.currency-input').forEach(el => el.addEventListener('blur', formatCurrency));
  document.querySelectorAll('.child-input[data-field="debit_in_account_currency"], .child-input[data-field="credit_in_account_currency"]').forEach(el => el.addEventListener('blur', formatCurrency));

  // 1. Load Link Options
  for (const field of activeSchema) {
    const fieldType = field.fieldtype || field.type;
    const fieldName = field.name || field.fieldname;
    if (fieldType === 'Link') {
      const selectEl = document.getElementById(`field-${fieldName}`);
      if (selectEl) {
        const options = await window.api.getLinkOptions(field.options, field.filters || {});
        // const options = await window.api.getLinkOptions(field.options, '');
        // const currentVal = existingData[fieldName] || '';
        const currentVal = existingData[fieldName] || field.default || '';
        let optsHTML = `<option value="">Select...</option>`;
        options.forEach(opt => {
          optsHTML += `<option value="${opt.value}" ${opt.value === currentVal ? 'selected' : ''}>${opt.label}</option>`;
        });
        selectEl.innerHTML = optsHTML;

        // Initialize Tom Select for Customer and Supplier fields
        if (field.options === 'Customer' || field.options === 'Supplier') {
          initTomSelect(fieldName);
        }

        if (fieldName === 'paid_from' || fieldName === 'paid_to') {
          initTomSelect(fieldName);
        }
      }
    }
  }

  // Below is for the quotation 
  // --- Auto-set Valid Till from Payment Terms Template ---
  const pttField = document.getElementById('field-payment_terms_template');
  const validTillField = document.getElementById('field-valid_till');
  const transactionDateField = document.getElementById('field-transaction_date');

  if (pttField && validTillField && transactionDateField) {
    const computeValidTill = async () => {
      const tpl = pttField.value;
      const txDateStr = transactionDateField.value;
      if (!tpl || !txDateStr) return;

      const res = await window.api.getPaymentTermsCreditDays(tpl);
      const days = res && res.success ? (res.credit_days || 0) : 0;

      const base = new Date(txDateStr + 'T00:00:00');
      if (isNaN(base.getTime())) return;

      base.setDate(base.getDate() + (days || 0));
      const yyyy = base.getFullYear();
      const mm = String(base.getMonth() + 1).padStart(2, '0');
      const dd = String(base.getDate()).padStart(2, '0');
      validTillField.value = `${yyyy}-${mm}-${dd}`;
    };

    pttField.addEventListener('change', computeValidTill);

    // On load, if template exists and valid_till is empty or still today's date, recompute
    if (pttField.value) {
      const today = new Date();
      const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      if (!validTillField.value || validTillField.value === todayStr) {
        computeValidTill();
      }
    }
  }

  // --- Auto-set Due Date from Payment Terms Template (Sales Invoice) ---
  const siPttField = document.getElementById('field-payment_terms_template');
  const siDueDateField = document.getElementById('field-due_date');
  const siPostingDateField = document.getElementById('field-posting_date');

  if (activeDoctype === 'Sales Invoice' && siPttField && siDueDateField && siPostingDateField) {
    const computeDueDate = async () => {
      const tpl = siPttField.value;
      const postingDateStr = siPostingDateField.value;
      if (!tpl || !postingDateStr) return;

      const res = await window.api.getPaymentTermsCreditDays(tpl);
      const days = res && res.success ? (res.credit_days || 0) : 0;

      const base = new Date(postingDateStr + 'T00:00:00');
      if (isNaN(base.getTime())) return;

      base.setDate(base.getDate() + (days || 0));
      const yyyy = base.getFullYear();
      const mm = String(base.getMonth() + 1).padStart(2, '0');
      const dd = String(base.getDate()).padStart(2, '0');
      siDueDateField.value = `${yyyy}-${mm}-${dd}`;
    };

    siPttField.addEventListener('change', computeDueDate);

    // On load, if template exists and due_date is empty or same as posting_date (default), recompute
    if (siPttField.value) {
      const currentDue = siDueDateField.value;
      if (!currentDue || currentDue === siPostingDateField.value) {
        computeDueDate();
      }
    }
  }

  // --- NEW: Auto-fill Terms and Conditions ---
  const tcName = document.getElementById('field-tc_name');
  const termsField = document.getElementById('field-terms');

  if (tcName && termsField) {
    tcName.addEventListener('change', async (e) => {
      const selectedTemplate = e.target.value;
      if (selectedTemplate) {
        const res = await window.api.getTermsAndConditions(selectedTemplate);
        if (res.success) {
          termsField.value = res.text;
        }
      } else {
        termsField.value = ''; // Clear if no template is selected
      }
    });
  }

  // ==============================================================================
  // NEW: Handle Payment Entry Party properly
  const pePartyType = document.getElementById('field-party_type');
  const peParty = document.getElementById('field-party');

  if (pePartyType && peParty) {

    const loadParties = (selectedType, currentParty) => {
      if (!selectedType) {
        // Tear down Tom Select if present, then reset the native select
        if (peParty.tomselect) peParty.tomselect.destroy();
        peParty.innerHTML = `<option value="">Select Party Type first...</option>`;
        return;
      }

      // Tear down any existing Tom Select instance before we swap options
      if (peParty.tomselect) peParty.tomselect.destroy();

      peParty.innerHTML = '<option value="">Loading...</option>';

      window.api.getLinkOptions(selectedType, '').then(options => {
        let optsHTML = `<option value="">Select...</option>`;
        options.forEach(opt => {
          const isSelected = opt.value === currentParty ? 'selected' : '';
          optsHTML += `<option value="${opt.value}" ${isSelected}>${opt.label}</option>`;
        });
        peParty.innerHTML = optsHTML;

        // Re-init Tom Select fresh on the new options
        initTomSelect('party');
      });
    };
    
    // Helper function to load parties and preserve the selected value
    // const loadParties = (selectedType, currentParty) => {
    //   if (!selectedType) {
    //     peParty.innerHTML = `<option value="">Select Party Type first...</option>`;
    //     return;
    //   }
    //   peParty.innerHTML = '<option value="">Loading...</option>';
      
    //   window.api.getLinkOptions(selectedType, '').then(options => {
    //     let optsHTML = `<option value="">Select...</option>`;
    //     options.forEach(opt => {
    //       // Re-select the saved party if it matches
    //       const isSelected = opt.value === currentParty ? 'selected' : '';
    //       optsHTML += `<option value="${opt.value}" ${isSelected}>${opt.label}</option>`;
    //     });
    //     peParty.innerHTML = optsHTML;

    //     // If Tom Select is already attached, refresh it with the new options
    //     if (peParty.tomselect) {
    //       peParty.tomselect.sync();
    //     } else {
    //       initTomSelect('party');
    //     }
    //   });
    // };

    // 1. Initial Load (when opening the form)
    if (pePartyType.value) {
      const savedParty = existingData['party'] || peParty.value || '';
      loadParties(pePartyType.value, savedParty);
    }

    // 2. Handle user changing the Party Type manually
    pePartyType.addEventListener('change', (e) => {
      loadParties(e.target.value, ''); // Clear party when type changes
    });
  }
  // ===========================================================================

  // =============================================================================
  // NEW: Hide Party Type and Party if Payment Type is "Internal Transfer"
  const pePaymentType = document.getElementById('field-payment_type');
  const pePartyTypeField = document.getElementById('field-party_type');
  const pePartyField = document.getElementById('field-party');

  if (pePaymentType && pePartyTypeField && pePartyField) {
    // Find the parent containers so we can hide the whole field (label + input)
    const pePartyTypeWrapper = pePartyTypeField.closest('.form-group');
    const pePartyWrapper = pePartyField.closest('.form-group');

    const togglePartyFields = () => {
      if (pePaymentType.value === 'Internal Transfer') {
        if (pePartyTypeWrapper) pePartyTypeWrapper.style.display = 'none';
        if (pePartyWrapper) pePartyWrapper.style.display = 'none';
      } else {
        if (pePartyTypeWrapper) pePartyTypeWrapper.style.display = 'block';
        if (pePartyWrapper) pePartyWrapper.style.display = 'block';
      }
    };

    // 1. Run once when the form loads
    togglePartyFields();

    // 2. Run every time the user changes the Payment Type
    pePaymentType.addEventListener('change', togglePartyFields);
  }

  //================================================================================


  // 1b. Attach listeners to Company and Multi-Currency to refresh Account dropdowns
  const companyField = document.getElementById('field-company');
  const multiCurrencyField = document.getElementById('field-multi_currency');

    // --- NEW: Default Currency and Auto-select Receivable/Payable ---
  const currencyField = document.getElementById('field-currency');
  const debitToField = document.getElementById('field-debit_to');
  const creditToField = document.getElementById('field-credit_to');

  const setDefaultAccount = async () => {
    if (!currencyField) return;
    const curr = currencyField.value;
    if (!curr) return;

    const compVal = companyField ? companyField.value : '';
    
    let accountType = null;
    let targetField = null;
    
    if (activeDoctype === 'Sales Invoice' && debitToField) {
      accountType = 'Receivable';
      targetField = debitToField;
    } else if (activeDoctype === 'Purchase Invoice' && creditToField) {
      accountType = 'Payable';
      targetField = creditToField;
    }

    if (!accountType || !targetField) return;

    // We pass multi_currency: true to skip the secondary default-currency filter 
    // in the backend, relying ONLY on our strict 'currency' filter.
    const accounts = await window.api.getLinkOptions('Account', { 
      company: compVal, 
      account_type: accountType,
      currency: curr,
      multi_currency: true 
    });

    if (accounts.length > 0) {
      const bestAccount = accounts[0];
      
      // 1. Check if the option actually exists in the dropdown yet
      let exists = Array.from(targetField.options).some(opt => opt.value === bestAccount.value);
      
      // 2. If it doesn't exist (because the main form loop hasn't finished), add it manually!
      if (!exists) {
        const opt = document.createElement('option');
        opt.value = bestAccount.value;
        opt.text = bestAccount.label;
        targetField.appendChild(opt);
      }
      
      // 3. Now it is guaranteed to select successfully
      targetField.value = bestAccount.value;
      console.log(`Auto-selected ${accountType}:`, bestAccount.value);
    } else {
      targetField.value = '';
      console.log(`No ${accountType} found for currency: ${curr}`);
    }

    // if (accounts.length > 0) {
    //   targetField.value = accounts[0].value;
    //   console.log(`Auto-selected ${accountType}:`, accounts[0].value);
    // } else {
    //   targetField.value = '';
    //   console.log(`No ${accountType} found for currency: ${curr}`);
    // }
  };

  const setCompanyCurrency = async () => {
    if (!currencyField) return;
    
    // If currency is already filled, just run setDefaultAccount and return
    if (currencyField.value && currencyField.value.trim() !== '') {
       setDefaultAccount();
       return;
    }

    const compVal = companyField ? companyField.value : '';
    if (!compVal) return;

    const curr = await window.api.getCompanyCurrency(compVal);
    if (curr) {
      currencyField.value = curr;
    }
    
    // CRITICAL FIX: Now that the currency is populated, trigger the account fetch!
    setDefaultAccount();
  };

  if (companyField && currencyField) {
    // 1. Trigger when Company changes
    companyField.addEventListener('change', setCompanyCurrency);
    
    // 2. Trigger when User manually changes Currency
    currencyField.addEventListener('change', setDefaultAccount);

    // 3. Trigger on form load (for New Records)
    if (!activeLocalId) {
      if (!currencyField.value) {
        setCompanyCurrency(); // Fetches currency, THEN calls setDefaultAccount
      } else {
        setDefaultAccount(); // Currency is already there, fetch account immediately
      }
    }
  }
  // -------------------------------------------------------------------

  const refreshAccountRows = () => {
    const compVal = companyField ? companyField.value : '';
    const isMulti = multiCurrencyField ? multiCurrencyField.checked : false;

    document.querySelectorAll('.child-input[data-field="account"]').forEach(select => {
      const currentVal = select.value; // Preserve selection
      select.innerHTML = `<option value="">Loading...</option>`; 

      window.api.getLinkOptions('Account', { company: compVal, multi_currency: isMulti }).then(options => {
        let optsHTML = `<option value="">Select...</option>`;
        options.forEach(opt => {
          optsHTML += `<option value="${opt.value}" ${opt.value === currentVal ? 'selected' : ''}>${opt.label}</option>`;
        });
        select.innerHTML = optsHTML;

        if (select.tomselect) {
          select.tomselect.sync();
        } else {
          new TomSelect(select, {
            searchField: ['value', 'label'],
            maxOptions: null,
            placeholder: 'Search account...',
          });
        }
      });

      // window.api.getLinkOptions('Account', { company: compVal, multi_currency: isMulti }).then(options => {
      //   let optsHTML = `<option value="">Select...</option>`;
      //   options.forEach(opt => {
      //     optsHTML += `<option value="${opt.value}" ${opt.value === currentVal ? 'selected' : ''}>${opt.label}</option>`;
      //   });
      //   select.innerHTML = optsHTML;
      // });
    });
  };

  if (companyField) companyField.addEventListener('change', refreshAccountRows);
  if (multiCurrencyField) multiCurrencyField.addEventListener('change', refreshAccountRows);

  // NEW: Auto-filter Warehouse based on selected Company
  const warehouseSelect = document.getElementById('field-warehouse') || document.querySelector('.child-input[data-field="warehouse"]');
  if (warehouseSelect) {
    const refreshWarehouse = async () => {
      const compVal = companyField ? companyField.value : '';
      if (!compVal) return;
      
      const currentVal = warehouseSelect.value;
      warehouseSelect.innerHTML = '<option value="">Loading...</option>';
      
      const options = await window.api.getLinkOptions('Warehouse', { company: compVal });
      let optsHTML = `<option value="">Select...</option>`;
      options.forEach(opt => {
        optsHTML += `<option value="${opt.value}" ${opt.value === currentVal ? 'selected' : ''}>${opt.label}</option>`;
      });
      warehouseSelect.innerHTML = optsHTML;
    };

    // Load on open
    refreshWarehouse();

    // Reload if company changes
    if (companyField) {
      companyField.addEventListener('change', refreshWarehouse);
    }
  }

  // NEW: Auto-fill Received Amount when Paid Amount is entered
  const paidAmountInput = document.getElementById('field-paid_amount');
  const receivedAmountInput = document.getElementById('field-received_amount');

  if (paidAmountInput && receivedAmountInput) {
    paidAmountInput.addEventListener('input', (e) => {
      receivedAmountInput.value = e.target.value;
    });
  }

  // 2. Attach Child Table Add Row
  document.querySelectorAll('.btn-add-row').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const fieldname = e.target.getAttribute('data-field');
      const tableBody = document.getElementById(`table-body-${fieldname}`);
      const parentDoctype = activeDoctype; 
      
      let fieldsToRender = [];
      
      if (parentDoctype === 'Journal Entry') {
        fieldsToRender = [
          { fieldname: 'account', label: 'Account', fieldtype: 'Link', options: 'Account' },
          { fieldname: 'party_type', label: 'Party Type', fieldtype: 'Select', options: 'Customer\nSupplier\nEmployee' },
          { fieldname: 'party', label: 'Party', fieldtype: 'Link', options: 'Customer' },
          { fieldname: 'debit_in_account_currency', label: 'Debit', fieldtype: 'Currency' },
          { fieldname: 'credit_in_account_currency', label: 'Credit', fieldtype: 'Currency' }
        ];
      } else if (parentDoctype === 'Payment Entry') {
         fieldsToRender = [
          { fieldname: 'account', label: 'Account', fieldtype: 'Link', options: 'Account' },
          { fieldname: 'amount', label: 'Amount', fieldtype: 'Currency' }
        ];
      } else {
        fieldsToRender = [
          { fieldname: 'item_code', label: 'Item Code', fieldtype: 'Link', options: 'Item' },
          { fieldname: 'qty', label: 'Quantity', fieldtype: 'Float' },
          { fieldname: 'rate', label: 'Rate', fieldtype: 'Currency' },
          { fieldname: 'amount', label: 'Amount', fieldtype: 'Currency', readOnly: true }
        ];

        // Batch-enabled doctypes: Batch No + Use Serial/Batch flag
        if (parentDoctype === 'Delivery Note' || parentDoctype === 'Purchase Receipt') {
          fieldsToRender.splice(1, 0, { fieldname: 'batch_no', label: 'Batch No', fieldtype: 'Link', options: 'Batch' });
          fieldsToRender.push({ fieldname: 'use_serial_batch_fields', label: 'Use Serial/Batch', fieldtype: 'Check', readOnly: true });
        }

        // ONLY add the "Rep" column if we are on a Sales Invoice or Quotation
        if (parentDoctype === 'Sales Invoice' || parentDoctype === 'Quotation') {
          const repFieldname = parentDoctype === 'Quotation' ? 'custom_sales_person' : 'custom_sales_partner';
          fieldsToRender.push({
            fieldname: repFieldname, 
            label: 'Rep', 
            fieldtype: 'Link', 
            options: 'Sales Person',
            required: true
          });
        }
      }

      // const rowId = `row-${Date.now()}`;
      const rowId = `row-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
      let rowHTML = `<div id="${rowId}" style="display: flex; gap: 10px; margin-bottom: 10px; align-items: flex-end; background: white; padding: 10px; border: 1px solid #ddd; border-radius: 4px;">`;
      
      for (const childField of fieldsToRender) {
        rowHTML += `<div style="flex: 1;">`;
        rowHTML += `<label style="font-size: 11px; color: #666; display: block; margin-bottom: 4px;">${childField.label}</label>`;
        
        if (childField.fieldtype === 'Link') {
          rowHTML += `<select class="child-input" data-field="${childField.fieldname}" style="margin: 0; padding: 5px; font-size: 12px; width: 100%; box-sizing: border-box;">
                         <option value="">Loading...</option>
                       </select>`;
        } else if (childField.fieldtype === 'Select') {
          const opts = (childField.options || '').split('\n');
          let selectHTML = `<select class="child-input" data-field="${childField.fieldname}" style="margin: 0; padding: 5px; font-size: 12px; width: 100%; box-sizing: border-box;"><option value="">Select...</option>`;
          opts.forEach(o => { if(o.trim()) selectHTML += `<option value="${o.trim()}">${o.trim()}</option>`; });
          selectHTML += `</select>`;
          rowHTML += selectHTML;
        } else if (childField.readOnly) {
          // If it's a Check field, render a disabled checkbox
          if (childField.fieldtype === 'Check') {
            rowHTML += `<div style="display: flex; justify-content: center; align-items: center; height: 30px;">
                          <input type="checkbox" class="child-input" data-field="${childField.fieldname}" disabled style="width: auto; cursor: not-allowed;">
                        </div>`;
          } else {
            // Otherwise, render a read-only text input (like the Amount field)
            rowHTML += `<input type="text" class="child-input" data-field="${childField.fieldname}" readonly style="margin: 0; padding: 5px; font-size: 12px; width: 100%; box-sizing: border-box; background-color: #f3f4f6; color: #666;">`;
          }
        } else {
          rowHTML += `<input type="text" class="child-input" data-field="${childField.fieldname}" placeholder="${childField.label}" style="margin: 0; padding: 5px; font-size: 12px; width: 100%; box-sizing: border-box;">`;
        }
        rowHTML += `</div>`;
      }

      
      rowHTML += `<button type="button" class="btn-remove-row" style="background: #dc3545; padding: 5px 10px; width: auto; margin: 0; height: 30px;">X</button></div>`;
      
      tableBody.insertAdjacentHTML('beforeend', rowHTML);

      // NEW: Calculate total when row is added
      calculateTotal(fieldname);
      
      for (const childField of fieldsToRender) {
        if (childField.fieldtype === 'Link') {
          const childSelect = document.querySelector(`#${rowId} .child-input[data-field="${childField.fieldname}"]`);
          if (childSelect) {
            // FETCH PARENT FORM VALUES FOR FILTERING
            let parentFilters = null;
            if (childField.fieldname === 'account') {
              const compEl = document.getElementById('field-company');
              const mcEl = document.getElementById('field-multi_currency');
              parentFilters = {
                company: compEl ? compEl.value : '',
                multi_currency: mcEl ? mcEl.checked : false
              };
            }

            window.api.getLinkOptions(childField.options, parentFilters).then(options => {
              let optsHTML = `<option value="">Select...</option>`;
              options.forEach(opt => { optsHTML += `<option value="${opt.value}">${opt.label}</option>`; });
              childSelect.innerHTML = optsHTML;

              if (childField.options === 'Item' && !childSelect.tomselect) {
                new TomSelect(childSelect, {
                  searchField: ['value', 'label'],
                  maxOptions: null,
                  placeholder: 'Search item...',
                });
              }

              if (childField.options === 'Account' && !childSelect.tomselect) {
                new TomSelect(childSelect, {
                  searchField: ['value', 'label'],
                  maxOptions: null,
                  placeholder: 'Search account...',
                });
              }

              
            });

            // window.api.getLinkOptions(childField.options, parentFilters).then(options => {
            //   let optsHTML = `<option value="">Select...</option>`;
            //   options.forEach(opt => { optsHTML += `<option value="${opt.value}">${opt.label}</option>`; });
            //   childSelect.innerHTML = optsHTML;
            // });
          }
        }
      }


      // --- NEW: Auto-fill Rate when Item is selected ---
      const itemSelect = document.querySelector(`#${rowId} .child-input[data-field="item_code"]`);
      
      // Define a function to calculate the amount for this row
      const calculateRowAmount = () => {
        const qtyInput = document.querySelector(`#${rowId} .child-input[data-field="qty"]`);
        const rateInput = document.querySelector(`#${rowId} .child-input[data-field="rate"]`);
        const amountInput = document.querySelector(`#${rowId} .child-input[data-field="amount"]`);

        if (qtyInput && rateInput && amountInput) {
          const qty = parseFloat(qtyInput.value) || 0;
          const rate = parseFloat(rateInput.value.replace(/,/g, '')) || 0;
          const amount = qty * rate;
          
          amountInput.value = amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
          calculateTotal(fieldname);
        }
      };



      attachItemChangeHandler(itemSelect, rowId, parentDoctype);

      // Attach listeners to Qty and Rate to recalculate on change
      const qtyListener = document.querySelector(`#${rowId} .child-input[data-field="qty"]`);
      const rateListener = document.querySelector(`#${rowId} .child-input[data-field="rate"]`);
      
      if (qtyListener) qtyListener.addEventListener('input', calculateRowAmount);
      if (rateListener) rateListener.addEventListener('input', calculateRowAmount);

      // --- NEW: Format Rate on blur ---
      if (rateListener) {
        rateListener.addEventListener('blur', (e) => {
          // Get the raw number (remove commas if any)
          const rawValue = parseFloat(e.target.value.replace(/,/g, '')) || 0;
          // Format it with thousand separators
          e.target.value = rawValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
          // Trigger the calculation again to be safe
          calculateRowAmount();
        });
      }



      // --- NEW: Make Party field depend on Party Type ---
      const partyTypeSelect = document.querySelector(`#${rowId} .child-input[data-field="party_type"]`);
      const partySelect = document.querySelector(`#${rowId} .child-input[data-field="party"]`);

      if (partyTypeSelect && partySelect) {
        partyTypeSelect.addEventListener('change', async (e) => {
          const selectedType = e.target.value;
          partySelect.innerHTML = `<option value="">Loading...</option>`;
          
          if (selectedType) {
            const options = await window.api.getLinkOptions(selectedType, '');
            let optsHTML = `<option value="">Select...</option>`;
            options.forEach(opt => { optsHTML += `<option value="${opt.value}">${opt.label}</option>`; });
            partySelect.innerHTML = optsHTML;
          } else {
            partySelect.innerHTML = `<option value="">Select Party Type first...</option>`;
          }
        });
      }

      // Format JE debit/credit inputs on blur (new rows)
      ['debit_in_account_currency', 'credit_in_account_currency'].forEach(fname => {
        const el = document.querySelector(`#${rowId} .child-input[data-field="${fname}"]`);
        if (!el) return;
        el.addEventListener('blur', (e) => {
          if (e.target.value.trim() === '') return;
          const raw = parseFloat(e.target.value.replace(/,/g, '')) || 0;
          e.target.value = raw.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        });
      });
      
      document.querySelector(`#${rowId} .btn-remove-row`).addEventListener('click', () => {
        document.getElementById(rowId).remove();

        // NEW: Calculate total when row is removed
        calculateTotal(fieldname);
      });
      
    });
  });

  // 3. Pre-fill Child Table
  for (const field of activeSchema) {
    const fieldType = field.fieldtype || field.type;
    const fieldName = field.name || field.fieldname;
    
    if (fieldType === 'Table' && existingData[fieldName] && existingData[fieldName].length > 0) {
      const tableBody = document.getElementById(`table-body-${fieldName}`);
      const rows = existingData[fieldName];
      
      let fieldsToRender = [];
      if (activeDoctype === 'Journal Entry') {
        fieldsToRender = [
          { fieldname: 'account', label: 'Account', fieldtype: 'Link', options: 'Account' },
          { fieldname: 'party_type', label: 'Party Type', fieldtype: 'Select', options: 'Customer\nSupplier\nEmployee' },
          { fieldname: 'party', label: 'Party', fieldtype: 'Link', options: 'Customer' },
          { fieldname: 'debit_in_account_currency', label: 'Debit', fieldtype: 'Currency' },
          { fieldname: 'credit_in_account_currency', label: 'Credit', fieldtype: 'Currency' } 
        ];
      } else {
        fieldsToRender = [
          { fieldname: 'item_code', label: 'Item Code', fieldtype: 'Link', options: 'Item' },
          { fieldname: 'qty', label: 'Quantity', fieldtype: 'Float' },
          { fieldname: 'rate', label: 'Rate', fieldtype: 'Currency' },
          { fieldname: 'amount', label: 'Amount', fieldtype: 'Currency', readOnly: true }
        ];

        // Batch-enabled doctypes: Batch No + Use Serial/Batch flag
        if (activeDoctype === 'Delivery Note' || activeDoctype === 'Purchase Receipt') {
          fieldsToRender.splice(1, 0, { fieldname: 'batch_no', label: 'Batch No', fieldtype: 'Link', options: 'Batch' });
          fieldsToRender.push({ fieldname: 'use_serial_batch_fields', label: 'Use Serial/Batch', fieldtype: 'Check', readOnly: true });
        }

        if (activeDoctype === 'Sales Invoice' || activeDoctype === 'Quotation') {
          const repFieldname = activeDoctype === 'Quotation' ? 'custom_sales_person' : 'custom_sales_partner';
          fieldsToRender.push({ 
            fieldname: repFieldname, 
            label: 'Rep', 
            fieldtype: 'Link', 
            options: 'Sales Person',
            required: true
          });
        }
      }

      for (const rowData of rows) {
        // const rowId = `row-${Date.now()}`;
        const rowId = `row-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
        let rowHTML = `<div id="${rowId}" style="display: flex; gap: 10px; margin-bottom: 10px; align-items: flex-end; background: white; padding: 10px; border: 1px solid #ddd; border-radius: 4px;">`;
        
        for (const childField of fieldsToRender) {
          const val = rowData[childField.fieldname] || '';
          rowHTML += `<div style="flex: 1;">`;
          rowHTML += `<label style="font-size: 11px; color: #666; display: block; margin-bottom: 4px;">${childField.label}</label>`;
          
          if (childField.fieldtype === 'Link') {
            const savedBatch = rowData.batch_no || '';
            const isBatchField = childField.fieldname === 'batch_no';
            const redBorder = isBatchField && savedBatch ? 'border: 2px solid #dc3545;' : '';
            
            let optionsHTML = `<option value="">Select...</option>`;
            
            if (isBatchField && savedBatch) {
              optionsHTML = `<option value="${savedBatch}" selected>${savedBatch}</option>`;
            } else if (rowData[childField.fieldname]) {
              optionsHTML = `<option value="${rowData[childField.fieldname]}" selected>${rowData[childField.fieldname]}</option>`;
            }

            // Store the saved batch in a data attribute so applyItemSelection can find it
            const savedBatchAttr = isBatchField ? `data-saved-batch="${savedBatch}"` : '';

            rowHTML += `<select class="child-input" data-field="${childField.fieldname}" ${savedBatchAttr} style="margin: 0; padding: 5px; font-size: 12px; width: 100%; box-sizing: border-box; ${redBorder}">
                          ${optionsHTML}
                        </select>`;

          } else if (childField.fieldtype === 'Select') {
            const opts = (childField.options || '').split('\n');
            let selectHTML = `<select class="child-input" data-field="${childField.fieldname}" style="margin: 0; padding: 5px; font-size: 12px; width: 100%; box-sizing: border-box;"><option value="">Select...</option>`;
            opts.forEach(o => { if(o.trim()) selectHTML += `<option value="${o.trim()}" ${o.trim() === val ? 'selected' : ''}>${o.trim()}</option>`; });
            selectHTML += `</select>`;
            rowHTML += selectHTML;
          } else if (childField.fieldname === 'amount') {
            // NEW: Make amount read-only and formatted
            const formattedVal = Number(val) ? Number(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00';
            rowHTML += `<input type="text" class="child-input" data-field="${childField.fieldname}" value="${formattedVal}" readonly style="margin: 0; padding: 5px; font-size: 12px; width: 100%; box-sizing: border-box; background-color: #f3f4f6; color: #666;">`;
          } else if (childField.fieldtype === 'Check') {
            const isChecked = (val == 1 || val === '1' || val === true) ? 'checked' : '';
            // const isChecked = (val === 1 || val === '1' || val === true || String(val) === '1') ? 'checked' : '';
            rowHTML += `<div style="display: flex; justify-content: center; align-items: center; height: 30px;">
                          <input type="checkbox" class="child-input" data-field="${childField.fieldname}" disabled ${isChecked} style="width: auto; cursor: not-allowed;">
                        </div>`;
          } else if (childField.fieldtype === 'Currency') {
            const formattedVal = val !== '' && val !== null && val !== undefined && !isNaN(val)
              ? Number(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
              : '';
            rowHTML += `<input type="text" class="child-input" data-field="${childField.fieldname}" value="${formattedVal}" placeholder="${childField.label}" style="margin: 0; padding: 5px; font-size: 12px; width: 100%; box-sizing: border-box;">`;
          } else {
            rowHTML += `<input type="text" class="child-input" data-field="${childField.fieldname}" value="${val}" placeholder="${childField.label}" style="margin: 0; padding: 5px; font-size: 12px; width: 100%; box-sizing: border-box;">`;
          }
          rowHTML += `</div>`;
        }
        
        rowHTML += `<button type="button" class="btn-remove-row" style="background: #dc3545; padding: 5px 10px; width: auto; margin: 0; height: 30px;">X</button></div>`;
        tableBody.insertAdjacentHTML('beforeend', rowHTML);

        // Safety net: a saved batch implies the item was batch-enabled.
        // Mark required synchronously so Update works even before the change event fires.
        if ((activeDoctype === 'Delivery Note' || activeDoctype === 'Purchase Receipt') && rowData.batch_no) {
          const batchEl = document.querySelector(`#${rowId} .child-input[data-field="batch_no"]`);
          if (batchEl) {
            batchEl.dataset.batchRequired = '1';
            batchEl.required = true;
            batchEl.style.border = '2px solid #dc3545';
          }
        }

        // NEW: Calculate total when loading existing row
        calculateTotal(fieldName);
        
        for (const childField of fieldsToRender) {
          if (childField.fieldtype === 'Link') {
            const childSelect = document.querySelector(`#${rowId} .child-input[data-field="${childField.fieldname}"]`);
            if (childSelect) {
               // If it's the 'party' field, use the saved party_type instead of the default 'Customer'
               let linkDocType = childField.options;
               if (childField.fieldname === 'party') {
                 linkDocType = rowData.party_type || 'Customer';
               }

                // FETCH PARENT FORM VALUES FOR FILTERING
               let parentFilters = null;
               if (childField.fieldname === 'account') {
                  const compEl = document.getElementById('field-company');
                  const mcEl = document.getElementById('field-multi_currency');
                  parentFilters = {
                    company: compEl ? compEl.value : '',
                    multi_currency: mcEl ? mcEl.checked : false
                  };
               }

               // For Batch, we need to fetch the batches specifically for the saved item
               if (childField.fieldname === 'batch_no' && rowData.item_code) {
                 window.api.getLinkOptions('Batch', { item: rowData.item_code }).then(options => {
                   const currentVal = rowData[childField.fieldname] || '';
                   let optsHTML = `<option value="">Select Batch...</option>`;
                   options.forEach(opt => { optsHTML += `<option value="${opt.value}" ${opt.value === currentVal ? 'selected' : ''}>${opt.label}</option>`; });
                   childSelect.innerHTML = optsHTML;
                 });
               } else {
                 window.api.getLinkOptions(linkDocType, parentFilters).then(options => {
                  const currentVal = rowData[childField.fieldname] || '';
                  let optsHTML = `<option value="">Select...</option>`;
                  options.forEach(opt => { optsHTML += `<option value="${opt.value}" ${opt.value === currentVal ? 'selected' : ''}>${opt.label}</option>`; });
                  childSelect.innerHTML = optsHTML;
                });
               }

            }
          }
        }

        // Attach the handler, but trigger it manually with a flag so it doesn't wipe the saved data
        const itemSelect = document.querySelector(`#${rowId} .child-input[data-field="item_code"]`);
        if (itemSelect) {
          attachItemChangeHandler(itemSelect, rowId, activeDoctype);
          applyItemSelection(rowId, activeDoctype, () => false, true); // true = isFormLoading
        }

        // --- NEW: Make Party field depend on Party Type in Edit Mode ---
        const partyTypeSelect = document.querySelector(`#${rowId} .child-input[data-field="party_type"]`);
        const partySelect = document.querySelector(`#${rowId} .child-input[data-field="party"]`);

        if (partyTypeSelect && partySelect) {
          partyTypeSelect.addEventListener('change', async (e) => {
            const selectedType = e.target.value;
            partySelect.innerHTML = `<option value="">Loading...</option>`;
            
            if (selectedType) {
              const options = await window.api.getLinkOptions(selectedType, '');
              let optsHTML = `<option value="">Select...</option>`;
              options.forEach(opt => { optsHTML += `<option value="${opt.value}">${opt.label}</option>`; });
              partySelect.innerHTML = optsHTML;
            } else {
              partySelect.innerHTML = `<option value="">Select Party Type first...</option>`;
            }
          });
        }

        // --- NEW: Recalculate Amount when editing existing rows ---
        const qtyInput = document.querySelector(`#${rowId} .child-input[data-field="qty"]`);
        const rateInput = document.querySelector(`#${rowId} .child-input[data-field="rate"]`);
        const amountInput = document.querySelector(`#${rowId} .child-input[data-field="amount"]`);

        if (qtyInput && rateInput && amountInput) {
          const calculateRow = () => {
            const qty = parseFloat(qtyInput.value) || 0;
            const rate = parseFloat(rateInput.value.replace(/,/g, '')) || 0;
            const amount = qty * rate;
            amountInput.value = amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            calculateTotal(fieldName);
          };

          // Listen for changes on Qty and Rate
          qtyInput.addEventListener('input', calculateRow);
          rateInput.addEventListener('input', calculateRow);
          
          // Format rate on blur
          rateInput.addEventListener('blur', (e) => {
            const rawValue = parseFloat(e.target.value.replace(/,/g, '')) || 0;
            e.target.value = rawValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            calculateRow();
          });
          
          // Run once on load to ensure the amount is correct for existing data
          calculateRow();
        }

        // Format JE debit/credit inputs on blur (new rows)
        ['debit_in_account_currency', 'credit_in_account_currency'].forEach(fname => {
          const el = document.querySelector(`#${rowId} .child-input[data-field="${fname}"]`);
          if (!el) return;
          el.addEventListener('blur', (e) => {
            if (e.target.value.trim() === '') return;
            const raw = parseFloat(e.target.value.replace(/,/g, '')) || 0;
            e.target.value = raw.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
          });
        });

        // document.querySelector(`#${rowId} .btn-remove-row`).addEventListener('click', () => {

        document.querySelector(`#${rowId} .btn-remove-row`).addEventListener('click', () => {
          document.getElementById(rowId).remove();
          calculateTotal(fieldName);
        });

      }
    }
  }
}

// --- HELPER: EXTRACT FORM DATA ---
function extractFormData() {
  const data = {};
  let missingFields = [];

  activeSchema.forEach(field => {
    const fieldType = field.fieldtype || field.type;
    const fieldName = field.name || field.fieldname;
    
    if (fieldType === 'Table') {
      const rows = [];
      const tableBody = document.getElementById(`table-body-${fieldName}`);
      if (tableBody) {
                for (let rowEl of tableBody.children) {
          const rowData = {};
          rowEl.querySelectorAll('.child-input').forEach(input => {
            const fname = input.getAttribute('data-field');
            let val = input.value;
            
            // Handle Checkboxes
            if (input.type === 'checkbox' || fname === 'use_serial_batch_fields') {
              val = input.checked ? 1 : 0;
              // val = (input.checked || input.hasAttribute('checked')) ? 1 : 0;
            } 
            // Remove commas from formatted numbers
            else if (['amount', 'rate', 'debit_in_account_currency', 'credit_in_account_currency'].includes(fname)) {
              val = val.replace(/,/g, '');
            }

            // If it's the batch_no field and the value is empty, try to grab the selected option
            if (fname === 'batch_no' && !val && input.selectedOptions.length > 0) {
              val = input.selectedOptions[0].value;
            }
            
            rowData[fname] = (input.type !== 'checkbox' && !isNaN(val) && val !== '') ? Number(val) : val;
          });
          
          // --- NEW: Throw errors instead of returning null ---
          // Line-item validation — only for Quotation / Sales Invoice
          if (usesLineItems()) {
            if (!rowData.item_code) {
              throw new Error(`Row #${rows.length + 1}: Item Code is mandatory.`);
            }
            if (rowData.qty === undefined || rowData.qty === '' || rowData.qty <= 0) {
              throw new Error(`Row #${rows.length + 1}: Quantity must be greater than 0.`);
            }
            if (rowData.rate === undefined || rowData.rate === '' || rowData.rate < 0) {
              throw new Error(`Row #${rows.length + 1}: Rate is mandatory.`);
            }

            // Rep field differs by doctype
            if (activeDoctype === 'Quotation' && (!rowData.custom_sales_person || String(rowData.custom_sales_person).trim() === '')) {
              throw new Error(`Row #${rows.length + 1}: Rep is mandatory.`);
            }
            // ==============================================================
            if (activeDoctype === 'Sales Invoice' && (!rowData.custom_sales_partner || String(rowData.custom_sales_partner).trim() === '')) {
              throw new Error(`Row #${rows.length + 1}: Rep is mandatory.`);
            }
          }

          // // Force the checkbox to match the item's batch status before saving
          // if (activeDoctype === 'Delivery Note' || activeDoctype === 'Purchase Receipt') {
          //   const checkbox = rowEl.querySelector('.child-input[data-field="use_serial_batch_fields"]');
          //   if (checkbox) {
          //     // Find the item in the cache to see if it has batches
          //     const items = await window.api.getLinkOptions('Item', {});
          //     const item = items.find(i => i.value === rowData.item_code);
          //     const isBatchItem = !!(item && Number(item.has_batch_no) === 1);
              
          //     // Force the value to 1 or 0 based on the item
          //     rowData.use_serial_batch_fields = isBatchItem ? 1 : 0;
          //   }
          // }

          // --- Batch enforcement for Delivery Note / Purchase Receipt ---
          if (activeDoctype === 'Delivery Note' || activeDoctype === 'Purchase Receipt') {
            const batchSelect = rowEl.querySelector('.child-input[data-field="batch_no"]');
            const batchRequired = !!batchSelect && (
              batchSelect.dataset.batchRequired === '1' ||
              // Fallback: a populated dropdown means this item is batch-enabled
              (batchSelect.options.length > 1 && batchSelect.dataset.batchRequired !== '0')
            );

            if (batchRequired && (!rowData.batch_no || String(rowData.batch_no).trim() === '')) {
              throw new Error(`Row #${rows.length + 1}: Batch No is mandatory for this batch-enabled item.`);
            }
          }

          rows.push(rowData);

        }
      }
      data[fieldName] = rows;
      
      if ((field.req || field.required) && rows.length === 0) {
        missingFields.push(field.label);
      }
    } else {
      const el = document.getElementById(`field-${fieldName}`);
      if (el) {
        let val = fieldType === 'Check' ? (el.checked ? 1 : 0) : el.value;
        if (fieldType === 'Currency' && typeof val === 'string') {
          val = val.replace(/,/g, '');
          if (val !== '') val = Number(val);
        }

        data[fieldName] = val;

        // const val = fieldType === 'Check' ? (el.checked ? 1 : 0) : el.value;
        // data[fieldName] = val;
        
        if ((field.req || field.required) && (val === '' || val === null || val === undefined)) {
          missingFields.push(field.label);
        }
      }
    }
  });

  if (missingFields.length > 0) {
    alert(`Please fill in mandatory fields:\n- ${missingFields.join('\n- ')}`);
    return null; 
  }

  // --- NEW: Journal Entry Debit/Credit Validation ---
  if (activeDoctype === 'Journal Entry' && data['accounts']) {

    // 0 & 1. Row-level validations (Account, Amounts, Same Row conflict)
    for (let i = 0; i < data['accounts'].length; i++) {
      const row = data['accounts'][i];
      
      // Check mandatory Account
      if (!row.account || row.account.trim() === '') {
        alert(`Row #${i + 1}: Account is mandatory.`);
        return null;
      }

      const d = parseFloat(row.debit_in_account_currency) || 0;
      const c = parseFloat(row.credit_in_account_currency) || 0;
      
      // Check if both Debit and Credit have values
      if (d > 0 && c > 0) {
        alert("Message\n\nYou cannot credit and debit same account at the same time");
        return null;
      }

      // Check if both Debit and Credit are empty/zero
      if (d === 0 && c === 0) {
        alert(`Row #${i + 1}: You must enter either a Debit or Credit amount.`);
        return null;
      }
    }

    // 2. Calculate totals for the overall balance check
    let totalDebit = 0;
    let totalCredit = 0;

    data['accounts'].forEach(row => {
      // Convert to numbers, default to 0 if empty or invalid
      const debit = parseFloat(row.debit_in_account_currency) || 0;
      const credit = parseFloat(row.credit_in_account_currency) || 0;
      
      totalDebit += debit;
      totalCredit += credit;
    });

    // Round to 2 decimal places to avoid JavaScript floating-point math bugs
    totalDebit = Math.round(totalDebit * 100) / 100;
    totalCredit = Math.round(totalCredit * 100) / 100;

    // 1. Block completely empty amounts
    if (totalDebit === 0 && totalCredit === 0) {
      alert("Journal Entry cannot be saved with zero Total Debit and zero Total Credit.");
      return null;
    }

    // 2. Block unbalanced entries
    if (totalDebit !== totalCredit) {
      const difference = Math.abs(totalDebit - totalCredit);
      // alert(`Validation Error: Total Debit (${totalDebit}) does not equal Total Credit (${totalCredit}). Please balance the entry before saving.`);
      alert(`• Message: \nTotal Debit must be equal to Total Credit.\nThe difference is ${difference}`);
      return null;
    }
  }

  return data;
}


// --- NEW HELPER: GENERATE FORM HTML (Supports Tabs & Sections) ---
async function generateFormHTML(config, existingData = {}) {
  let formHTML = '';
  
  // 1. Check if the config uses Tabs
  if (config.tabs) {
    // Setup the Tab Navigation Menu
    formHTML += `<div class="tabs-nav" style="display: flex; gap: 20px; border-bottom: 2px solid #e5e7eb; margin-bottom: 20px;">`;
    config.tabs.forEach((tab, index) => {
      const activeColor = index === 0 ? 'var(--primary)' : '#6b7280';
      const activeBorder = index === 0 ? 'var(--primary)' : 'transparent';
      const activeDisplay = index === 0 ? 'block' : 'none';
      
      formHTML += `<button type="button" class="tab-btn" data-target="tab-${tab.name}" style="background: none; border: none; padding: 10px 5px; font-weight: 600; color: ${activeColor}; border-bottom: 2px solid ${activeBorder}; cursor: pointer;">${tab.label}</button>`;
    });
    formHTML += `</div>`;

    // Setup the Tab Content Panes
    config.tabs.forEach((tab, index) => {
      const activeDisplay = index === 0 ? 'block' : 'none';
      formHTML += `<div id="tab-${tab.name}" class="tab-content" style="display: ${activeDisplay};">`;
      
      tab.sections.forEach(section => {
        const hasTable = section.fields.some(f => f.type === 'Table' || f.fieldtype === 'Table');
        const gridCols = hasTable ? '1fr' : 'repeat(4, 1fr)';

        formHTML += `<h4 style="margin: 15px 0 15px 0; color: #1c2126; border-bottom: 1px solid #eee; padding-bottom: 5px;">${section.title}</h4>`;
        formHTML += `<div style="display: grid; grid-template-columns: ${gridCols}; gap: 15px; margin-bottom: 20px;">`;
        
        for (const field of section.fields) {
          const updatedField = activeSchema.find(f => f.name === field.name) || field;
          formHTML += renderSingleField(updatedField, existingData);
        }
        formHTML += `</div>`;
      });
      formHTML += `</div>`;
    });

  } else {
    // 2. Fallback: The old section-based layout
    config.sections.forEach(section => {
      const hasTable = section.fields.some(f => f.type === 'Table' || f.fieldtype === 'Table');
      const gridCols = hasTable ? '1fr' : 'repeat(4, 1fr)';

      formHTML += `<h4 style="margin: 25px 0 15px 0; color: #1c2126; border-bottom: 1px solid #eee; padding-bottom: 5px;">${section.title}</h4>`;
      formHTML += `<div style="display: grid; grid-template-columns: ${gridCols}; gap: 15px; margin-bottom: 20px;">`;
      
      for (const field of section.fields) {
        const updatedField = activeSchema.find(f => f.name === field.name) || field;
        formHTML += renderSingleField(updatedField, existingData);
      }
      formHTML += `</div>`;
    });
  }

  return formHTML;
}


// --- CREATE NEW RECORD ---
document.getElementById('btn-new-record').addEventListener('click', async () => {
  activeLocalId = null;
  showScreen('form');
  document.getElementById('form-title').textContent = `New ${activeDoctype}`;
  const formContainer = document.getElementById('dynamic-form-fields');

  const docConfig = { "Purchase Receipt": "Goods Received Note" };
  const displayTitle = docConfig[activeDoctype] || activeDoctype;

  document.getElementById('form-title').textContent = `New ${displayTitle}`;
  
  const config = formConfigs[activeDoctype];

    if (config) {
    // Fetch the schema depending on whether it's tabs or sections
    if (config.tabs) {
      activeSchema = config.tabs.flatMap(t => t.sections.flatMap(s => s.fields));
    } else {
      activeSchema = config.sections.flatMap(s => s.fields);
    }
    
    // Inject defaults
    const savedDefaults = await window.api.getDefaults();
    activeSchema = activeSchema.map(field => {
      const newField = { ...field };
      if (savedDefaults[field.name]) {
        newField.default = savedDefaults[field.name];
      }
      return newField;
    });
    
    // Generate the HTML using our new function
    let formHTML = await generateFormHTML(config, {});
    
    formHTML += `<button id="btn-save-new" style="width: 100%; margin-top: 20px;">Save Locally</button>`;
    formContainer.innerHTML = formHTML;
    
    // Attach tab switching logic
    if (config.tabs) {
      document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          document.querySelectorAll('.tab-btn').forEach(b => {
            b.style.color = '#6b7280';
            b.style.borderBottomColor = 'transparent';
          });
          document.querySelectorAll('.tab-content').forEach(c => c.style.display = 'none');
          
          e.target.style.color = 'var(--primary)';
          e.target.style.borderBottomColor = 'var(--primary)';
          document.getElementById(e.target.dataset.target).style.display = 'block';
        });
      });
    }
    
    await attachFormListeners({});
  } else {
    formContainer.innerHTML = '<p>Loading schema...</p>';
    activeSchema = await window.api.getSchema(activeDoctype);
    if (activeSchema.length === 0) { formContainer.innerHTML = '<p>No internet.</p>'; return; }
    
    let formHTML = '';
    for (const field of activeSchema.slice(0, 6)) {
      if (['Section Break', 'Column Break', 'Tab Break', 'HTML', 'Button', 'Table'].includes(field.fieldtype)) continue;
      formHTML += renderSingleField(field, {});
    }
    formHTML = `<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">${formHTML}</div>`;
    formHTML += `<button id="btn-save-new" style="width: 100%; margin-top: 20px;">Save Locally</button>`;
    formContainer.innerHTML = formHTML;
    await attachFormListeners({});
  }

  document.getElementById('btn-save-new').addEventListener('click', async () => {
    try {
      const data = extractFormData();
      if (!data) return;
      const res = await window.api.createRecord(activeDoctype, data);
      
      if (res && res.localId) {
        openRecordForm(res.localId, false);
      } else {
        backToList();
      }
    } catch (error) {
      alert(error.message);
    }
  });


  // document.getElementById('btn-save-new').addEventListener('click', async () => {
  //   const data = extractFormData();
  //   if (!data) return; 
  //   await window.api.createRecord(activeDoctype, data);
  //   backToList();
  // });
});

// --- EDIT EXISTING RECORD ---
window.openRecordForm = async (localId, isReadOnly = false) => {
  activeLocalId = localId;
  showScreen('form');

  const docConfig = { "Purchase Receipt": "Goods Received Note (GRN)" };
  const displayTitle = docConfig[activeDoctype] || activeDoctype;

  document.getElementById('form-title').textContent = isReadOnly ? `View ${activeDoctype}` : `Edit ${activeDoctype}`;
  const formContainer = document.getElementById('dynamic-form-fields');
  
  const records = await window.api.listRecords(activeDoctype);
  const record = records.find(r => r.local_id === localId);
  const existingData = record ? JSON.parse(record.data) : {};

  const isSynced = !!record.server_name;
  const isReady = record.is_ready_to_sync === 1;

  const config = formConfigs[activeDoctype];

  if (config) {
    // Fetch the schema depending on whether it's tabs or sections
    if (config.tabs) {
      activeSchema = config.tabs.flatMap(t => t.sections.flatMap(s => s.fields));
    } else {
      activeSchema = config.sections.flatMap(s => s.fields);
    }
    
    // Generate the HTML using our new function
    let formHTML = await generateFormHTML(config, existingData);

    // --- NEW: Add Print Button if Synced or Ready to Sync ---
    if (isSynced || isReady) {
      const printButtonHTML = `
        <div style="display: flex; justify-content: flex-end; margin-bottom: 15px;">
          <button id="btn-print-record" style="background: #3b82f6; color: white; border: none; padding: 8px 16px; border-radius: 4px; cursor: pointer; font-size: 14px; display: flex; align-items: center; gap: 8px;">
            <i class="fas fa-print"></i> Print
          </button>
        </div>
      `;
      // Prepend the button to the form HTML
      formHTML = printButtonHTML + formHTML;
    }
    
    // Add buttons (Update, Ready, Delete)
    if (!isReadOnly) {
      // const isReady = record.is_ready_to_sync === 1;
      const readyBtnText = isReady ? "Mark as Draft" : "Mark as Ready for Sync";
      const readyBtnColor = isReady ? "#f59e0b" : "#10b981"; 
      
      formHTML += `
        <div style="display: flex; gap: 10px; margin-top: 20px;">
          <button id="btn-update-record" style="flex: 1;">Update Locally</button>
          <button id="btn-ready-record" style="flex: 1; background: ${readyBtnColor};">${readyBtnText}</button>
          <button id="btn-delete-record" style="background: #dc3545; flex: 0.3;">Delete</button>
        </div>
      `;
    }
    
    formContainer.innerHTML = formHTML;


    // Attach Print Button Listener
    const printBtn = document.getElementById('btn-print-record');
    if (printBtn) {
      printBtn.addEventListener('click', async () => {
        // 1. Check if we have a custom template for this DocType
        const template = printTemplates[activeDoctype];
        
        if (!template) {
          alert(`No custom print template found for ${activeDoctype} yet.`);
          return;
        }

    
        // 2. Render the template using Nunjucks
        try {
          // --- FRA PPE MOCK: Replicate ERPNext Python functions ---
          const frappeMock = {
            utils: {
              format_date: (dateStr, format) => {
                if (!dateStr) return "";
                const d = new Date(dateStr);
                if (isNaN(d.getTime())) return dateStr;
                if (format === 'dd/mm/yy') {
                  const day = String(d.getDate()).padStart(2, '0');
                  const month = String(d.getMonth() + 1).padStart(2, '0');
                  const year = String(d.getFullYear()).slice(-2);
                  return `${day}/${month}/${year}`;
                }
                const monthNames = ["January","February","March","April","May","June","July","August","September","October","November","December"];
                return `${monthNames[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
              },
              formatdate: (dateStr, format) => {
                if (!dateStr) return "";
                const d = new Date(dateStr);
                if (isNaN(d.getTime())) return dateStr;
                const day = String(d.getDate()).padStart(2, '0');
                const month = String(d.getMonth() + 1).padStart(2, '0');
                return `${day}-${month}-${d.getFullYear()}`;
              },
              fmt_money: (amount) => {
                if (amount === undefined || amount === null || isNaN(amount)) return "0.00";
                return Number(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
              },
              money_in_words: (amount, currency) => {
                const n = Math.floor(Number(amount) || 0);
                const cents = Math.round((Number(amount) - n) * 100);
                const ones = ['','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
                const tens = ['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
                function chunk(x) {
                  if (x === 0) return '';
                  if (x < 20) return ones[x];
                  if (x < 100) return tens[Math.floor(x/10)] + (x%10 ? ' ' + ones[x%10] : '');
                  if (x < 1000) return ones[Math.floor(x/100)] + ' hundred' + (x%100 ? ' ' + chunk(x%100) : '');
                  if (x < 1e6) return chunk(Math.floor(x/1000)) + ' thousand' + (x%1000 ? ' ' + chunk(x%1000) : '');
                  if (x < 1e9) return chunk(Math.floor(x/1e6)) + ' million' + (x%1e6 ? ' ' + chunk(x%1e6) : '');
                  return chunk(Math.floor(x/1e9)) + ' billion' + (x%1e9 ? ' ' + chunk(x%1e9) : '');
                }
                let words = chunk(n).trim() || 'zero';
                words = words.charAt(0).toUpperCase() + words.slice(1);
                const curWord = (currency || '').toUpperCase() === 'USD' ? 'dollars' : 'shillings';
                return `${words} ${curWord}${cents ? ` and ${chunk(cents)} cents` : ''} only`;
              },
              get_url: () => '',
            },
            format_date: (dateStr, format) => {
              if (!dateStr) return "";
              const d = new Date(dateStr);
              if (isNaN(d.getTime())) return dateStr;
              if (format === 'dd/mm/yy') {
                const day = String(d.getDate()).padStart(2, '0');
                const month = String(d.getMonth() + 1).padStart(2, '0');
                const year = String(d.getFullYear()).slice(-2);
                return `${day}/${month}/${year}`;
              }
              const monthNames = ["January","February","March","April","May","June","July","August","September","October","November","December"];
              return `${monthNames[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
            }
          };

          // Nunjucks expects the data to be wrapped in { doc: ... } and { frappe: ... }
          // const templateData = { doc: existingData, frappe: frappeMock };
          const printDoc = { ...existingData };
          if (isSynced && record.server_name) {
            printDoc.name = record.server_name;
            delete printDoc.custom_offline_id;
          } else {
            printDoc.name = existingData.custom_offline_id || record.local_id;
          }

          // Hydrate logo as base64 (works offline & packaged)
          try {
            const logo = await window.api.getAssetBase64('Future.jpg');
            if (logo && logo.success) {
              printDoc.logo_data_url = `data:${logo.mime};base64,${logo.data}`;
            }
          } catch (e) { /* ignore */ }

          // Hydrate extra Sales Invoice assets as base64
          if (activeDoctype === 'Sales Invoice' || activeDoctype === 'Delivery Note') {
            try {
              const wht = await window.api.getAssetBase64('futureMedical_withholdingTax.jpg');
              if (wht && wht.success) printDoc.wht_image_data_url = `data:${wht.mime};base64,${wht.data}`;
            } catch (e) {}
            try {
              const stamp = await window.api.getAssetBase64('FutureMedicalFinanceDept.png');
              if (stamp && stamp.success) printDoc.stamp_image_data_url = `data:${stamp.mime};base64,${stamp.data}`;
            } catch (e) {}
            try {
              const paid = await window.api.getAssetBase64('futureMedical_Paid.jpg');
              if (paid && paid.success) printDoc.paid_image_data_url = `data:${paid.mime};base64,${paid.data}`;
            } catch (e) {}
          }


          // Hydrate images + description + uom + item_name for line items (offline)
          if (Array.isArray(printDoc.items)) {
            let itemMaster = [];
            try { itemMaster = await window.api.getLinkOptions('Item', {}); } catch (e) {}

            for (const it of printDoc.items) {
              if (!it || !it.item_code) continue;

              // Image from local cache
              try {
                const r = await window.api.getItemImageBase64(it.item_code);
                if (r && r.success) {
                  it.image_data_url = `data:${r.mime};base64,${r.data}`;
                }
              } catch (e) { /* ignore */ }

              // Pull description, uom, item_name from Item master cache if missing
              const master = itemMaster.find(m => m.value === it.item_code);
              if (master) {
                if (!it.description) it.description = master.description || '';
                if (!it.uom) it.uom = master.stock_uom || '';
                if (!it.item_name) it.item_name = master.item_name || '';
              }
            }
          }

          // Compute grand total from item amounts (templates use doc._computed_total)
          if (!printDoc.total && Array.isArray(printDoc.items)) {
            printDoc._computed_total = printDoc.items.reduce((sum, it) => sum + (Number(it.amount) || 0), 0);
          } else {
            printDoc._computed_total = printDoc.total;
          }

          // Hydrate current user's display name for "Requested By" on Purchase Order
          // Hydrate current user's display name for Requested By / Received By on the GRN / PR
          if (activeDoctype === 'Purchase Order' || activeDoctype === 'Purchase Receipt') {
            try {
              const u = await window.api.getUserInfo();
              if (u) {
                printDoc._current_user_name = u.full_name || u.email || '';
              }
            } catch (e) { /* ignore */ }
          }

          // Nunjucks expects the data to be wrapped in { doc: ... } and { frappe: ... }
          const templateData = { doc: printDoc, frappe: frappeMock };

          
          const renderedHTML = nunjucks.renderString(template, templateData);

          
          // 3. Trigger the hidden iframe print function
          // printHTML(renderedHTML);
          // Determine the record ID to use as filename
          const recordId = (isSynced && record.server_name)
            ? record.server_name
            : (existingData.custom_offline_id || record.local_id);

          printHTML(renderedHTML, recordId);
          
        } catch (error) {
          console.error("Rendering Error:", error);
          alert(`Failed to render print template. Error: ${error.message}`);
        }
      });
    }

    
    // Attach tab switching logic
    if (config.tabs) {
      document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          document.querySelectorAll('.tab-btn').forEach(b => {
            b.style.color = '#6b7280';
            b.style.borderBottomColor = 'transparent';
          });
          document.querySelectorAll('.tab-content').forEach(c => c.style.display = 'none');
          
          e.target.style.color = 'var(--primary)';
          e.target.style.borderBottomColor = 'var(--primary)';
          document.getElementById(e.target.dataset.target).style.display = 'block';
        });
      });
    }
    
    await attachFormListeners(existingData);
  } else {
    formContainer.innerHTML = '<p>Loading schema...</p>';
    activeSchema = await window.api.getSchema(activeDoctype);
    let formHTML = '';
    for (const field of activeSchema.slice(0, 6)) {
      if (['Section Break', 'Column Break', 'Tab Break', 'HTML', 'Button', 'Table'].includes(field.fieldtype)) continue;
      formHTML += renderSingleField(field, existingData);
    }
    formHTML = `<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">${formHTML}</div>`;
    if (!isReadOnly) {
      formHTML += `<div style="display: flex; gap: 10px; margin-top: 20px;"><button id="btn-update-record" style="flex: 1;">Update Locally</button><button id="btn-delete-record" style="background: #dc3545; flex: 0.3;">Delete</button></div>`;
    }
    formContainer.innerHTML = formHTML;
    await attachFormListeners(existingData);
  }

  if (isReadOnly) {
    formContainer.querySelectorAll('input, select, textarea').forEach(el => {
      el.disabled = true;
      el.style.backgroundColor = '#f4f5f6';
      el.style.color = '#687178';
      el.style.cursor = 'not-allowed';
    });
  } else {
    document.getElementById('btn-update-record').addEventListener('click', async () => {
      try {
        const data = extractFormData();
        if (!data) return;
        await window.api.updateRecord(localId, activeDoctype, data);
        openRecordForm(localId, false);
        // backToList();
      } catch (error) {
        alert(error.message);
      }
    });

    document.getElementById('btn-ready-record').addEventListener('click', async () => {
      const btn = document.querySelector('#btn-ready-record');
      const originalText = btn.textContent;
      btn.textContent = "Processing...";
      btn.disabled = true;

      try {
        const data = extractFormData();
        if (!data) {
          btn.textContent = originalText;
          btn.disabled = false;
          return;
        }
        await window.api.updateRecord(localId, activeDoctype, data);
        
        const currentlyReady = record.is_ready_to_sync === 1;

        await window.api.toggleReady({ localId, isReady: !currentlyReady });
        
        openRecordForm(localId, false);
      } catch (error) {
        alert(error.message);
        btn.textContent = originalText;
        btn.disabled = false;
      }
    });
    
    
    document.getElementById('btn-delete-record').addEventListener('click', () => {
      if (confirm("Are you sure you want to delete this local record?")) {
        window.api.deleteRecord(localId).then(() => backToList());
      }
    });
  }
};

// --- ERROR LOGS ---
document.getElementById('btn-logs').addEventListener('click', async () => {
  showScreen('logs');
  await loadErrorLogs();
});

document.getElementById('btn-logs-back').addEventListener('click', () => {
  showScreen('home');
});

async function loadErrorLogs() {
  const container = document.getElementById('logs-list');
  const logs = await window.api.getErrorLogs();
  
  if (logs.length === 0) {
    container.innerHTML = '<p style="color: #6b7280;">No logs found. The system is running smoothly.</p>';
    return;
  }

  container.innerHTML = logs.map(log => {
    const isSuccess = log.stack === 'Success';
    const color = isSuccess ? '#10b981' : '#dc3545';

    return `
      <div style="border: 1px solid #e5e7eb; border-left: 4px solid ${color}; border-radius: 8px; padding: 15px; background: #fff;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
          <strong style="color: ${color};">
            <i class="fas ${isSuccess ? 'fa-check-circle' : 'fa-exclamation-circle'}" style="margin-right: 8px;"></i>
            ${log.message}
          </strong>
          <span style="font-size: 12px; color: #6b7280;">${new Date(log.created_at).toLocaleString()}</span>
        </div>
        ${!isSuccess ? `<pre style="background: #f9fafb; padding: 10px; border-radius: 4px; font-size: 12px;">${log.stack || 'No stack trace'}</pre>` : ''}
      </div>
    `;
  }).join('');
}

document.getElementById('btn-clear-logs').addEventListener('click', async () => {
  if (confirm("Are you sure you want to clear all error logs?")) {
    await window.api.clearErrorLogs();
    await loadErrorLogs();
  }
});

// --- NAVIGATION & SYNC ---
function backToList() {
  openDoctypeList(activeDoctype);
}

document.getElementById('btn-back-home').addEventListener('click', async () => {
  showScreen('home');
  await loadDocTypes();
});

document.getElementById('btn-back-list').addEventListener('click', () => {
  backToList();
});

// --- USER PROFILE ---
document.getElementById('btn-profile').addEventListener('click', async () => {
  showScreen('profile');
  const user = await window.api.getUserInfo();
  
  if (!user) return;

  const initials = user.full_name ? user.full_name.charAt(0).toUpperCase() : 'U';
  document.getElementById('profile-initials').textContent = initials;
  
  if (user.user_image) {
    const imgEl = document.getElementById('profile-image');
    imgEl.src = user.user_image;
    imgEl.style.display = 'block';
    document.getElementById('profile-initials').style.display = 'none';
  }

  document.getElementById('profile-name').textContent = user.full_name;
  document.getElementById('profile-email').textContent = user.email;
  document.getElementById('profile-role').textContent = user.role_profile;

  if (user.employee) {
    document.getElementById('profile-employee-details').innerHTML = `
      <div style="display: flex; justify-content: space-between; margin-bottom: 8px;"><span>Employee ID</span> <strong>${user.employee.employee_id}</strong></div>
      <div style="display: flex; justify-content: space-between; margin-bottom: 8px;"><span>Designation</span> <strong>${user.employee.designation}</strong></div>
      <div style="display: flex; justify-content: space-between; margin-bottom: 8px;"><span>Department</span> <strong>${user.employee.department}</strong></div>
      <div style="display: flex; justify-content: space-between;"><span>Date of Joining</span> <strong>${user.employee.date_of_joining}</strong></div>
    `;
    document.getElementById('profile-company-info').innerHTML = `
      <div style="display: flex; justify-content: space-between;"><span>Company</span> <strong>${user.employee.company}</strong></div>
    `;
  } else {
    document.getElementById('profile-employee-details').innerHTML = `<p>No employee record linked.</p>`;
    document.getElementById('profile-company-info').innerHTML = `<p>No company info available.</p>`;
  }

  document.getElementById('profile-login-details').innerHTML = `
    <div style="display: flex; justify-content: space-between; margin-bottom: 8px;"><span>ERPNext URL</span> <strong>${user.login.url}</strong></div>
    <div style="display: flex; justify-content: space-between; margin-bottom: 8px;"><span>API Key</span> <strong>${user.login.api_key}</strong></div>
    <div style="display: flex; justify-content: space-between;"><span>API Secret</span> <strong>${user.login.api_secret}</strong></div>
  `;

  document.querySelectorAll('.accordion-header').forEach(header => {
    const newHeader = header.cloneNode(true);
    header.parentNode.replaceChild(newHeader, header);
    
    newHeader.addEventListener('click', () => {
      const content = newHeader.nextElementSibling;
      content.classList.toggle('active');
      newHeader.classList.toggle('active');
    });
  });
});

document.getElementById('btn-logout-profile').addEventListener('click', async () => {
  await window.api.logout();
  showScreen('login');
});

document.getElementById('btn-goto-settings-from-profile').addEventListener('click', () => {
  previousScreen = 'profile';
  showScreen('settings');
});

document.getElementById('btn-profile-back').addEventListener('click', () => {
  showScreen('home');
});


// --- INIT ---
async function init() {
  const isLoggedIn = await window.api.checkLogin();
  if (isLoggedIn) {
    showScreen('home');
    try {
      await window.api.resyncProfile();
    } catch (e) {
      console.error("Profile resync on init failed:", e);
    }
    await loadDocTypes();
    await updateGreeting();
  } else {
    showScreen('login');
  }
}


// --- DROPDOWN MENU LOGIC ---
const menuBtn = document.getElementById('btn-menu');
const dropdownMenu = document.getElementById('dropdown-menu');

menuBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  dropdownMenu.style.display = dropdownMenu.style.display === 'none' ? 'flex' : 'none';
});

document.addEventListener('click', () => {
  dropdownMenu.style.display = 'none';
});

// --- DYNAMIC GREETING ---
async function updateGreeting() {
  try {
    const user = await window.api.getUserInfo();
    const greetingEl = document.getElementById('greeting-text');
    
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
    
    if (user && (user.full_name || user.email)) {
      const displayName = user.full_name ? user.full_name.split(' ')[0] : user.email.split('@')[0];
      greetingEl.textContent = `Hello, ${displayName} | ${dateStr}`;
    } else {
      greetingEl.textContent = `Hello, User | ${dateStr}`;
    }
  } catch (error) {
    console.error("Error fetching greeting:", error);
    document.getElementById('greeting-text').textContent = `Hello, User | Loading date...`;
  }
}

// Danger Zone in the settings 
document.getElementById('btn-reset-data').addEventListener('click', async () => {
  const confirm1 = confirm("WARNING: This will delete ALL local records, master data, and unsynced changes. This cannot be undone. Are you sure?");
  if (!confirm1) return;

  const confirm2 = confirm("Are you absolutely sure? If you have unsynced data, it will be lost forever.");
  if (!confirm2) return;

  const res = await window.api.resetData();
  
  if (res.success) {
    alert("All local data has been successfully reset. You can now log out and connect to a new site.");
  } else {
    alert("Failed to reset data: " + res.message);
  }
});

// --- ABOUT SCREEN ---
document.getElementById('btn-open-about').addEventListener('click', async () => {
  showScreen('about');
  
  const info = await window.api.getAppInfo();
  
  document.getElementById('about-details').innerHTML = `
    <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
      <span style="color: var(--text-muted);">Application</span>
      <strong>${info.appName}</strong>
    </div>
    <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
      <span style="color: var(--text-muted);">Client</span>
      <strong>${info.client}</strong>
    </div>
    <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
      <span style="color: var(--text-muted);">Version</span>
      <strong>${info.version}</strong>
    </div>
    <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
      <span style="color: var(--text-muted);">Connected To</span>
      <strong>${info.connectedUrl}</strong>
    </div>
    
    <hr style="border: 0; border-top: 1px solid #e5e7eb; margin: 15px 0;">
    
    <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
      <span style="color: var(--text-muted);">Developer</span>
      <strong>${info.developer}</strong>
    </div>
    <div style="display: flex; justify-content: space-between; align-items: center;">
      <span style="color: var(--text-muted);">Contact</span>
      <strong style="display: flex; align-items: center; gap: 8px;">
        <i class="fab fa-whatsapp" style="color: #25D366; font-size: 18px;"></i> 
        ${info.whatsapp}
      </strong>
    </div>
  `;
});

document.getElementById('btn-about-back').addEventListener('click', () => {
  showScreen('settings');
});


// --- SESSION DEFAULTS SCREEN ---
document.getElementById('btn-open-defaults').addEventListener('click', async () => {
  showScreen('defaults');
  await loadDefaultsUI();
});

async function loadDefaultsUI() {
  const defaults = await window.api.getDefaults();
  const companies = await window.api.getLinkOptions('Company', '');
  
  const selectEl = document.getElementById('default-company-select');
  
  if (companies.length === 0) {
    selectEl.innerHTML = `<option value="">No companies found. Please download Master Data.</option>`;
    return;
  }

  // Build the options. We check if the company matches the default.
  let optionsHTML = `<option value="">-- No Default --</option>`;
  
  companies.forEach(c => {
    const val = typeof c === 'object' ? c.value : c;
    const label = typeof c === 'object' ? c.label : c;
    
    const isSelected = defaults.company === val ? 'selected' : '';
    optionsHTML += `<option value="${val}" ${isSelected}>${label}</option>`;
  });

  selectEl.innerHTML = optionsHTML;
}

document.getElementById('btn-defaults-back').addEventListener('click', () => {
  showScreen('settings');
});

document.getElementById('btn-save-defaults').addEventListener('click', async () => {
  const company = document.getElementById('default-company-select').value;
  const btn = document.getElementById('btn-save-defaults');
  const originalText = btn.textContent;
  
  btn.textContent = "Saving...";
  btn.disabled = true;

  await window.api.saveDefault({ key: 'company', value: company });
  
  await loadDefaultsUI();

  btn.textContent = "Saved!";
  setTimeout(() => {
    btn.textContent = originalText;
    btn.disabled = false;
  }, 2000);
});

document.getElementById('setting-log-retention').addEventListener('change', async (e) => {
  const days = parseInt(e.target.value) || 7;
  await window.api.setLogRetention(days);
});

// --- DATA RETENTION SCREEN ---
document.getElementById('btn-open-cleanup').addEventListener('click', async () => {
  showScreen('cleanup');
  await loadCleanupRules();
});

document.getElementById('btn-cleanup-back').addEventListener('click', () => {
  showScreen('settings');
});

// --- LOGS SETTINGS SCREEN ---
document.getElementById('btn-open-logs-settings').addEventListener('click', async () => {
  showScreen('logsSettings');
  const retention = await window.api.getLogRetention();
  document.getElementById('setting-log-retention').value = retention;
});

document.getElementById('btn-logs-settings-back').addEventListener('click', () => {
  showScreen('settings');
});

// --- DANGER ZONE SCREEN ---
document.getElementById('btn-open-danger').addEventListener('click', () => {
  showScreen('danger');
});

document.getElementById('btn-danger-back').addEventListener('click', () => {
  showScreen('settings');
});


// --- AUTO-REFRESH LIST VIEW ---
setInterval(() => {
  const listScreen = document.getElementById('list-screen');
  if (listScreen.classList.contains('active') && activeDoctype) {
    refreshListSilently(activeDoctype);
  }
}, 5000);


// --- Item-change helpers (batch safety + race guard) ---
const itemChangeTokens = new WeakMap();

async function applyItemSelection(rowId, parentDoctype, isStale, isFormLoading = false) {
  const itemSelect = document.querySelector(`#${rowId} .child-input[data-field="item_code"]`);
  if (!itemSelect) return;

  const selectedItem = itemSelect.value;
  const isBatchDoctype = parentDoctype === 'Delivery Note' || parentDoctype === 'Purchase Receipt';
  const batchInput = document.querySelector(`#${rowId} .child-input[data-field="batch_no"]`);
  const serialBatchCheckbox = document.querySelector(`#${rowId} .child-input[data-field="use_serial_batch_fields"]`);

  // --- No item selected: reset everything ---
  if (!selectedItem) {
    if (batchInput && isBatchDoctype) {
      batchInput.dataset.batchRequired = '0';
      batchInput.required = false;
      batchInput.style.border = '';
      batchInput.value = '';
      batchInput.innerHTML = `<option value="">Select Item first...</option>`;
    }
    if (serialBatchCheckbox && isBatchDoctype) {
      serialBatchCheckbox.checked = false;
    }
    return;
  }

  // --- Look up the item ---
  const items = await window.api.getLinkOptions('Item', {});
  if (isStale()) return;

  const itemData = items.find(i => i.value === selectedItem);
  const isBatchItem = !!(itemData && Number(itemData.has_batch_no) === 1);

  // --- Batch rules ---
  if (batchInput && isBatchDoctype) {
    // If the form is just loading, we keep the saved batch value. Otherwise, we clear it.
    const savedBatch = isFormLoading ? (batchInput.dataset.savedBatch || batchInput.value || '') : '';

    batchInput.dataset.batchRequired = isBatchItem ? '1' : '0';
    batchInput.required = isBatchItem;
    batchInput.style.border = isBatchItem ? '2px solid #dc3545' : '';

    if (isBatchItem) {
      const batches = await window.api.getLinkOptions('Batch', { item: selectedItem });
      if (isStale()) return;

      let optsHTML = `<option value="">Select Batch...</option>`;
      batches.forEach(b => {
        // Select the saved batch if we are loading
        const isSelected = (b.value === savedBatch) ? 'selected' : '';
        optsHTML += `<option value="${b.value}" ${isSelected}>${b.label}</option>`;
      });
      batchInput.innerHTML = optsHTML;
    } else {
      batchInput.value = '';
      batchInput.innerHTML = `<option value="">Not a batch item</option>`;
    }
  }

  // --- Use Serial/Batch checkbox ---
  if (serialBatchCheckbox && isBatchDoctype) {
    if (isFormLoading) {
      // On load, we do NOTHING. Let the HTML's `checked` attribute 
      // (which reflects what was saved in the database) stand.
      // (No action needed here, the HTML already handled it)
    } else {
      // If the user manually changes the item, update it based on the new item
      serialBatchCheckbox.checked = isBatchItem;
    }
  }

  // --- Price list / rate lookup ---
  // const priceListEl = document.getElementById('field-selling_price_list')
  //                  || document.getElementById('field_buying_price_list')
  //                  || document.getElementById('field-price_list');

  // --- Price list / rate lookup ---
  let priceListEl = null;
  
  // Explicitly check the doctype to avoid grabbing the wrong hidden field
  if (['Purchase Order', 'Purchase Receipt', 'Purchase Invoice'].includes(parentDoctype)) {
    priceListEl = document.getElementById('field-buying_price_list') || document.getElementById('field-price_list');
  } else if (['Quotation', 'Sales Order', 'Sales Invoice', 'Delivery Note'].includes(parentDoctype)) {
    priceListEl = document.getElementById('field-selling_price_list') || document.getElementById('field-price_list');
  } else {
    priceListEl = document.getElementById('field-selling_price_list')
               || document.getElementById('field-buying_price_list')
               || document.getElementById('field-price_list');
  }

  if (!isFormLoading && priceListEl && priceListEl.value) {
    const res = await window.api.getItemRate(selectedItem, priceListEl.value);
    if (isStale()) return;

    const rateInput = document.querySelector(`#${rowId} .child-input[data-field="rate"]`);
    if (rateInput) {
      rateInput.value = (res.rate || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

      const qtyInput = document.querySelector(`#${rowId} .child-input[data-field="qty"]`);
      const amountInput = document.querySelector(`#${rowId} .child-input[data-field="amount"]`);
      if (qtyInput && amountInput) {
        const qty = parseFloat(qtyInput.value) || 0;
        const rate = parseFloat(rateInput.value.replace(/,/g, '')) || 0;
        amountInput.value = (qty * rate).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

        const tableBody = qtyInput.closest('[id^="table-body-"]');
        if (tableBody) calculateTotal(tableBody.id.replace('table-body-', ''));
      }
    }
  }
}

function attachItemChangeHandler(itemSelect, rowId, parentDoctype) {
  if (!itemSelect || itemSelect.dataset.itemChangeBound === '1') return;
  itemSelect.dataset.itemChangeBound = '1';

  itemSelect.addEventListener('change', async () => {
    const token = (itemChangeTokens.get(itemSelect) || 0) + 1;
    itemChangeTokens.set(itemSelect, token);
    const isStale = () => itemChangeTokens.get(itemSelect) !== token;

    try {
      // When the user manually changes the item, isFormLoading is false
      await applyItemSelection(rowId, parentDoctype, isStale, false);
    } catch (err) {
      console.error('Item change handler failed:', err);
    }
  });
}
// --- END item-change helpers ---


// Calculate the total amount
function calculateTotal(tableFieldName) {
  if (!usesLineItems()) return;

  const tableBody = document.getElementById(`table-body-${tableFieldName}`);
  const totalDisplay = document.getElementById(`total-amount-${tableFieldName}`);
  if (!tableBody || !totalDisplay) return;

  let total = 0;
  tableBody.querySelectorAll('.child-input[data-field="amount"]').forEach(input => {
    const val = parseFloat(input.value.replace(/,/g, '')) || 0; // Remove commas
    total += val;
  });

  totalDisplay.textContent = total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}


// --- NEW: Print Preview & Print Function ---
function printHTML(htmlContent, filename = 'Print Preview') {
  // 1. Create the full-screen overlay
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:#e5e7eb; z-index:99999; display:flex; flex-direction:column;';

  // 2. Create the top toolbar
  const toolbar = document.createElement('div');
  toolbar.style.cssText = 'padding: 15px 20px; background: #ffffff; border-bottom: 1px solid #d1d5db; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 1px 3px rgba(0,0,0,0.1);';

  const title = document.createElement('h3');
  title.textContent = 'Print Preview';
  title.style.cssText = 'margin: 0; font-size: 18px; color: #1c2126;';

  const btnGroup = document.createElement('div');
  btnGroup.style.cssText = 'display: flex; gap: 10px;';

  // 3. Create Cancel Button
  const closeBtn = document.createElement('button');
  closeBtn.textContent = 'Cancel';
  closeBtn.style.cssText = 'padding: 8px 16px; background: #ffffff; border: 1px solid #d1d5db; border-radius: 4px; cursor: pointer; font-weight: 600; color: #374151;';
  closeBtn.onclick = () => overlay.remove();

  // 4. Create Print Button
  const printBtn = document.createElement('button');
  printBtn.innerHTML = '<i class="fas fa-print"></i> Print';
  printBtn.style.cssText = 'padding: 8px 16px; background: #3b82f6; color: white; border: none; border-radius: 4px; cursor: pointer; font-weight: 600; display: flex; align-items: center; gap: 8px;';

  // 5. Create the Iframe for the preview
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'flex: 1; border: none; background: #ffffff; margin: 30px auto; width: 100%; max-width: 900px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); border-radius: 4px;';

  // 6. Assemble the pieces
  btnGroup.appendChild(closeBtn);
  btnGroup.appendChild(printBtn);
  toolbar.appendChild(title);
  toolbar.appendChild(btnGroup);
  overlay.appendChild(toolbar);
  overlay.appendChild(iframe);

  // 7. CRITICAL FIX: Append to the document FIRST, so the iframe is active
  document.body.appendChild(overlay);

  // 8. NOW we can safely write the HTML into the iframe
  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(`
    <html>
      <head>
        <title>${filename}</title>
        <style>
          @page { margin: 15mm; }
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; padding: 20px; margin: 0; }
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            color-adjust: exact !important;
          }
        </style>
      </head>
      <body>
        ${htmlContent}
      </body>
    </html>
  `);
  doc.close();

  // 9. Attach Print action to the button
  printBtn.onclick = () => {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
  };
}

// --- NEW: Initialize Tom Select on a Link field ---
function initTomSelect(fieldName) {
  const selectEl = document.getElementById(`field-${fieldName}`);
  if (!selectEl) return;
  
  // Don't initialize twice
  if (selectEl.tomselect) return;
  
  new TomSelect(selectEl, {
    searchField: ['value', 'label'],
    maxOptions: null,
    placeholder: 'Search...',
    allowEmptyOption: true,
  });
}

init();