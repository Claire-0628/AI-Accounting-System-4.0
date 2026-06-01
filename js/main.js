/**
 * main.js — StarLedger 主控制器
 * 简约两栏布局 · OCR 多记录识别 · 内联编辑 · 账单分析 Tab
 */

/** 一级分类选项（从 localStorage 动态读取） */
function getCategoryList() {
  return getCategories().map(c => c.name);
}
/** @deprecated 兼容旧代码，请使用 getCategoryList() */
const CATEGORY_OPTIONS = ['三餐','加餐','娱乐','出行','生活缴费','学习','其他'];
let pendingOCRResults = [];
let currentBillTab = 'daily';

// ============================================================
// Init
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  startStarfield('starfieldCanvas');
  bindStatCardClicks();
  refreshAll();
  switchBillTab('daily');
  initOCREvents();
  checkOnboarding();

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); document.getElementById('searchInput')?.focus(); }
    if (e.key === 'Escape') { closeAllDropdowns(); closeDrawer(); closePeriodDetail(); }
  });
  document.addEventListener('click', e => { if (!e.target.closest('.ocr-category-chip')) closeAllDropdowns(); });
});

// ============================================================
// Stat Card Click → Drawer
// ============================================================
function bindStatCardClicks() {
  const weekExpenseCard = document.querySelector('.stat-card:nth-child(1)');
  const weekIncomeCard = document.querySelector('.stat-card:nth-child(2)');
  const monthExpenseCard = document.querySelector('.stat-card:nth-child(3)');
  const monthIncomeCard = document.querySelector('.stat-card:nth-child(4)');

  if (weekExpenseCard) { weekExpenseCard.style.cursor = 'pointer'; weekExpenseCard.onclick = () => openDrawer('week', 'expense'); }
  if (weekIncomeCard) { weekIncomeCard.style.cursor = 'pointer'; weekIncomeCard.onclick = () => openDrawer('week', 'income'); }
  if (monthExpenseCard) { monthExpenseCard.style.cursor = 'pointer'; monthExpenseCard.onclick = () => openDrawer('month', 'expense'); }
  if (monthIncomeCard) { monthIncomeCard.style.cursor = 'pointer'; monthIncomeCard.onclick = () => openDrawer('month', 'income'); }
}

function closeAllDropdowns() { document.querySelectorAll('.ocr-category-dropdown').forEach(d => d.remove()); }

// ============================================================
// Refresh
// ============================================================
function refreshAll() {
  updateDashboardStats();
  renderAllRecords();
  refreshAllChartsPlus();
  refreshAIPanel();
  refreshBillTab();
  refreshComparisonCard();
  renderTagFilters();
}

function renderAllRecords() { renderRecordList(getRecords(), 'recordsList'); }
function refreshAIPanel() { renderAIPanel(analyzeHabits()); }

function refreshAllChartsPlus() {
  refreshAllCharts();
  renderCategoryBarChart('categoryBarChart', getCategoryExpenses());
  refreshBillCharts();
}

// ============================================================
// Search / Delete / Report
// ============================================================

// Debounced search for better performance on mobile
let _searchTimer = null;
function handleSearch(kw) {
  clearTimeout(_searchTimer);
  _searchTimer = setTimeout(() => {
    renderRecordList(searchRecords(kw), 'recordsList');
  }, 250);
}

async function handleDelete(id) {
  if (await showConfirm('确定删除吗？')) { deleteRecord(id); showToast('已删除', 'success'); refreshAll(); }
}

function generateAndShowReport() {
  showReportModal(generateMonthlyReport(new Date().toISOString().substring(0, 7)));
}

// ============================================================
// OCR Events
// ============================================================
function initOCREvents() {
  const fi = document.getElementById('ocrFileInput');
  if (fi) fi.addEventListener('change', () => { if (fi.files.length) { handleOCRUpload(Array.from(fi.files)); fi.value = ''; } });

  const overlay = document.getElementById('dropOverlay'); if (!overlay) return;
  let c = 0;
  document.addEventListener('dragenter', e => { e.preventDefault(); c++; if (c === 1) overlay.classList.add('active'); });
  document.addEventListener('dragleave', e => { e.preventDefault(); c--; if (!c) overlay.classList.remove('active'); });
  document.addEventListener('dragover', e => e.preventDefault());
  document.addEventListener('drop', e => {
    e.preventDefault(); c = 0; overlay.classList.remove('active');
    const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'));
    files.length ? handleOCRUpload(files) : showToast('请拖入图片', 'warning');
  });
  document.addEventListener('paste', e => {
    const imgs = [];
    if (e.clipboardData?.items) for (const it of e.clipboardData.items) if (it.type.startsWith('image/')) imgs.push(it.getAsFile());
    if (imgs.length) { e.preventDefault(); handleOCRUpload(imgs); }
  });
}

function triggerOCRUpload() { document.getElementById('ocrFileInput')?.click(); }

// ============================================================
// OCR Progress
// ============================================================
async function handleOCRUpload(files) {
  const valid = files.filter(f => f.type.startsWith('image/'));
  if (!valid.length) { showToast('请选择图片', 'warning'); return; }
  showOCRProgressModal(valid[0]);
  try {
    const results = await processMultipleImages(valid, info => updateOCRProgress(info));
    closeOCRProgressModal();
    pendingOCRResults = results;
    renderOCRResultCards(results);
    const total = results.reduce((s, r) => s + (r.success ? r.records.length : 0), 0);
    total ? showToast(`识别出 ${total} 条记录`, 'success') : showToast('未识别到记录', 'error');
  } catch (err) { closeOCRProgressModal(); showToast('OCR 出错: ' + err.message, 'error'); }
}

function showOCRProgressModal(f) {
  const m = document.getElementById('ocrProgressModal'); if (!m) return;
  const pv = document.getElementById('ocrPreviewImage');
  if (pv && f) { const r = new FileReader(); r.onload = e => pv.innerHTML = `<img src="${e.target.result}" alt="">`; r.readAsDataURL(f); }
  updateOCRProgress({ status:'loading', progress:0, message:'初始化...' }); m.style.display = 'flex';
}
function updateOCRProgress(i) {
  const s=document.getElementById('ocrProgressStatus'),b=document.getElementById('ocrProgressBar'),p=document.getElementById('ocrProgressPercent');
  if(s)s.textContent=i.message||i.status; if(b)b.style.width=Math.round((i.progress||0)*100)+'%'; if(p)p.textContent=Math.round((i.progress||0)*100)+'%';
}
function closeOCRProgressModal() { const m=document.getElementById('ocrProgressModal'); if(m)m.style.display='none'; }

// ============================================================
// OCR Result Cards (inline editable)
// ============================================================
function renderOCRResultCards(results) {
  const sec = document.getElementById('ocrResultsSection'), grid = document.getElementById('ocrResultsGrid'), badge = document.getElementById('ocrResultCount');
  if (!sec || !grid) return;
  let total = 0, html = '';

  results.forEach((item, fi) => {
    if (!item.success) { html += `<div class="ocr-item-card" style="opacity:0.5"><b>❌ ${item.fileName}</b><div style="font-size:0.72rem;color:var(--expense);margin-top:4px;">${item.error}</div></div>`; return; }
    item._fileIdx = fi;
    item.records.forEach((rec, ri) => {
      const gid = `${fi}_${ri}`;
      const amtCls = rec.type === 'income' ? 'income' : 'expense';
      const pf = rec.type === 'income' ? '+' : '-';
      const lvl = getClsLabel(rec.classificationLevel);
      total++;

      html += `<div class="ocr-item-card" id="ocrCard_${gid}">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
          <input class="ocr-item-editable" value="${escHtml(rec.note||'')}" placeholder="商户名" onchange="updateOCRField('${gid}','note',this.value)" style="font-weight:600;max-width:140px;">
          <input class="ocr-item-editable" value="${pf}¥${rec.amount.toFixed(2)}" onchange="updateOCRField('${gid}','amount',this.value)" style="color:var(--${amtCls});font-weight:700;text-align:right;max-width:90px;">
        </div>
        <div class="ocr-item-meta-row">
          <span class="meta-label">📅</span><input class="ocr-item-editable" value="${rec.date}" onchange="updateOCRField('${gid}','date',this.value)" style="max-width:100px;font-size:0.72rem;">
          <span class="meta-label">类型</span>
          <select onchange="updateOCRField('${gid}','type',this.value)" style="background:rgba(255,255,255,0.02);border:1px solid var(--border);border-radius:4px;color:var(--text);padding:2px 6px;font-size:0.7rem;">
            <option value="expense" ${rec.type==='expense'?'selected':''}>支出</option>
            <option value="income" ${rec.type==='income'?'selected':''}>收入</option>
          </select>
        </div>
        ${rec.type==='expense' ? `<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;"><span style="font-size:0.7rem;color:var(--text-muted);">分类</span><div class="ocr-category-chip" onclick="toggleOCRCategoryDropdown(event,'${gid}')">${getCategoryEmoji(rec.category)} ${rec.category}${rec.subCategory ? ' / ' + rec.subCategory : ''}<span class="chip-arrow">▾</span></div></div>` : ''}
        <span class="ocr-source-tag ${rec.classificationLevel==='user_learned'?'learned':''}">${lvl.icon} ${lvl.text}</span>
        <div class="ocr-item-actions"><button class="ocr-item-delete" onclick="deleteOCRItem('${gid}')">🗑 删除</button><button class="btn btn-primary btn-sm" onclick="importSingleOCRItem('${gid}')">导入</button></div>
      </div>`;
    });
  });

  grid.innerHTML = html;
  badge.textContent = total + ' 条';
  sec.style.display = total > 0 ? 'block' : 'none';
}

function escHtml(s) { const d=document.createElement('div'); d.textContent=s||''; return d.innerHTML; }
function getClsLabel(l) {
  const m={'user_learned':{icon:'🧠',text:'已学习'},'keyword_match':{icon:'📚',text:'关键词'},'ai_engine':{icon:'🤖',text:'AI推断'},'income':{icon:'💰',text:'收入'},'default':{icon:'📌',text:'可修改'}};
  return m[l]||m['default'];
}

function updateOCRField(gid, field, value) {
  const [fi, ri] = gid.split('_');
  const item = pendingOCRResults[parseInt(fi)]; if (!item?.success) return;
  const rec = item.records[parseInt(ri)];
  if (field === 'amount') { const n=parseFloat(value.replace(/[^0-9.]/g,'')); if(!isNaN(n)&&n>0) rec.amount=n; }
  else if (field === 'note') { rec.note=value.trim(); if(rec.note.length>=2) saveUserCategoryPreference(rec.note, rec.category, rec.subCategory || ''); }
  else if (field === 'date') rec.date=value;
  else if (field === 'type') { rec.type=value; if(value==='income') rec.category='收入'; }
}

function deleteOCRItem(gid) {
  const [fi, ri] = gid.split('_');
  const item = pendingOCRResults[parseInt(fi)]; if (!item?.success) return;
  item.records.splice(parseInt(ri), 1);
  renderOCRResultCards(pendingOCRResults);
  const total = pendingOCRResults.reduce((s,r)=>s+(r.success?r.records.length:0),0);
  if (!total) closeOCRResults();
  showToast('已删除', 'info');
}

function toggleOCRCategoryDropdown(ev, gid) {
  ev.stopPropagation(); closeAllDropdowns();
  const chip = ev.currentTarget; const [fi, ri] = gid.split('_');
  const item = pendingOCRResults[parseInt(fi)]; if (!item?.success) return;
  const rec = item.records[parseInt(ri)];
  const dd = document.createElement('div'); dd.className = 'ocr-category-dropdown';
  // 显示 category → pick subCategory
  dd.innerHTML = getCategoryList().map(c => {
    const subs = getSubCategoriesFor(c);
    const active = c === rec.category;
    return `<div class="ocr-category-option${active?' selected':''}" onclick="changeOCRItemCategory('${gid}','${c}')">
      <span class="opt-emoji">${getCategoryEmoji(c)}</span> ${c}${active?' <span class="opt-check">✓</span>':''}
    </div>`;
  }).join('');
  chip.appendChild(dd);
}

function changeOCRItemCategory(gid, cat) {
  const [fi, ri] = gid.split('_'); const item = pendingOCRResults[parseInt(fi)]; if (!item?.success) return;
  const rec = item.records[parseInt(ri)];
  const oldCat = rec.category;
  rec.category = cat;
  rec.subCategory = getSubCategoriesFor(cat)[0] || '';
  rec.classificationLevel = 'user_learned';
  if (rec.note?.length >= 2) saveUserCategoryPreference(rec.note, cat, rec.subCategory);
  closeAllDropdowns(); renderOCRResultCards(pendingOCRResults);
  if (oldCat !== cat) showToast(`已改为「${cat}」`, 'info');
}

function importSingleOCRItem(gid) {
  const [fi, ri] = gid.split('_'); const item = pendingOCRResults[parseInt(fi)]; if (!item?.success) return;
  const rec = item.records[parseInt(ri)];
  addRecord({ type:rec.type, category:rec.category, subCategory:rec.subCategory||'', amount:rec.amount, note:rec.note||'OCR导入', date:rec.date });
  const card = document.getElementById('ocrCard_'+gid); if(card){card.classList.add('imported');card.querySelector('.ocr-item-actions').innerHTML='<span style="color:var(--income);font-weight:600;">已导入</span>';}
  refreshAll(); showToast(`"${rec.note}" 已导入`, 'success');
}

function importAllOCRResults() {
  let cnt = 0;
  pendingOCRResults.forEach(item => { if(!item.success)return;
    item.records.forEach((rec,ri) => { const card=document.getElementById('ocrCard_'+item._fileIdx+'_'+ri); if(card?.classList.contains('imported'))return;
      addRecord({type:rec.type,category:rec.category,subCategory:rec.subCategory||'',amount:rec.amount,note:rec.note||'OCR导入',date:rec.date}); cnt++; }); });
  if(cnt){ showToast(`导入 ${cnt} 条`, 'success'); refreshAll(); closeOCRResults(); } else showToast('无新记录', 'warning');
}

function closeOCRResults() { document.getElementById('ocrResultsSection').style.display='none'; pendingOCRResults=[]; }

// ============================================================
// Bill Tabs (inside records card)
// ============================================================
function switchBillTab(tab) {
  currentBillTab = tab;
  document.querySelectorAll('.bill-tab').forEach(b => b.classList.remove('active'));
  document.querySelector(`.bill-tab[data-tab="${tab}"]`)?.classList.add('active');
  renderBillTab(tab);
}

function refreshBillTab() { renderBillTab(currentBillTab); }

function renderBillTab(tab) {
  const container = document.getElementById('billContent'); if (!container) return;
  let bill, period;
  if (tab === 'daily')   { bill = generateDailyBill();   period = 'daily'; }
  else if (tab === 'weekly')  { bill = generateWeeklyBill();  period = 'weekly'; }
  else                        { bill = generateMonthlyBill(); period = 'monthly'; }

  if (bill.transactionCount === 0) {
    container.innerHTML = ''; container.classList.remove('active');
    return;
  }

  const expCnt = bill.expenseCount || 0;
  const incCnt = bill.incomeCount || 0;

  const insights = generateBillInsights(bill, period);
  const colors = ['#FF6384','#36A2EB','#FFCE56','#4BC0C0','#9966FF','#FF9F40','#C9CBCF','#7BC67E','#f87171','#a78bfa','#60a5fa'];
  const catEntries = Object.entries(bill.categoryBreakdown || {}).sort((a,b) => b[1]-a[1]);
  const catTotal = bill.totalExpense || 1;
  const catBars = catEntries.map(([cat,amt], i) => `
    <div class="bill-category-row">
      <span class="bill-cat-emoji">${getCategoryEmoji(cat)}</span>
      <span class="bill-cat-name">${cat}</span>
      <div class="bill-cat-bar-track"><div class="bill-cat-bar-fill" style="width:${(amt/catTotal*100).toFixed(0)}%;background:${colors[i%colors.length]}"></div></div>
      <span class="bill-cat-amount">¥${amt.toFixed(2)}</span>
      <span class="bill-cat-pct">${(amt/catTotal*100).toFixed(0)}%</span>
    </div>`).join('');

  const hfHtml = bill.highFrequency?.length ? `
    <div style="margin-bottom:8px;"><div class="bill-highfreq-title">高频消费</div>
    <div class="bill-hf-list">${bill.highFrequency.map(h => `<span class="bill-hf-chip">${getCategoryEmoji(h.category)} ${h.merchant} ×${h.count}</span>`).join('')}</div></div>` : '';

  const highlightsHtml = insights.highlights.map(h => `<div class="bill-insight-item highlight">${h}</div>`).join('');
  const suggestionsHtml = insights.suggestions.map(s => `<div class="bill-insight-item suggestion">${s}</div>`).join('');

  container.innerHTML = `
    <div class="bill-summary-cards">
      <div class="bill-summary-item"><div class="bill-summary-value expense">¥${bill.totalExpense.toFixed(2)}</div><div class="bill-summary-label">支出金额</div></div>
      <div class="bill-summary-item"><div class="bill-summary-value income">¥${bill.totalIncome.toFixed(2)}</div><div class="bill-summary-label">收入金额</div></div>
      <div class="bill-summary-item"><div class="bill-summary-value expense">${expCnt}</div><div class="bill-summary-label">支出笔数</div></div>
      <div class="bill-summary-item"><div class="bill-summary-value income">${incCnt}</div><div class="bill-summary-label">收入笔数</div></div>
    </div>
    ${catBars}
    ${hfHtml}
    <div style="font-weight:600;font-size:0.76rem;color:var(--text-secondary);margin-bottom:6px;">AI 分析</div>
    <div class="bill-insight-item highlight">⭐ ${insights.summary}</div>
    ${highlightsHtml}
    ${suggestionsHtml}
  `;
  container.classList.add('active');
}

// ============================================================
// Mobile Navigation
// ============================================================
function scrollToSection(sectionId) {
  const el = document.getElementById(sectionId);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  // Update active nav item
  document.querySelectorAll('.mobile-nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.nav ===
      (sectionId === 'col-left' ? 'records' : sectionId === 'col-right' ? 'stats' : 'ai'));
  });
}

// Intersection Observer for mobile nav active state
if ('IntersectionObserver' in window) {
  const navObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const id = entry.target.id || entry.target.closest('[id]')?.id;
        document.querySelectorAll('.mobile-nav-item').forEach(item => {
          if (id === 'recordsList' || id === 'records-card' || id === 'col-left') {
            item.classList.toggle('active', item.dataset.nav === 'records');
          } else if (id === 'col-right' || id === 'stats-grid' || entry.target.closest('.col-right')) {
            item.classList.toggle('active', item.dataset.nav === 'stats');
          } else if (id === 'aiTipsContainer' || id === 'ai-card') {
            item.classList.toggle('active', item.dataset.nav === 'ai');
          }
        });
      }
    });
  }, { threshold: 0.3 });

  setTimeout(() => {
    const colLeft = document.querySelector('.col-left');
    const colRight = document.querySelector('.col-right');
    if (colLeft) navObserver.observe(colLeft);
    if (colRight) navObserver.observe(colRight);
  }, 500);
}

// ============================================================
// Onboarding
// ============================================================
function checkOnboarding() {
  const onboarded = localStorage.getItem('starledger_onboarded');
  if (!onboarded) {
    setTimeout(() => {
      const overlay = document.getElementById('onboardingOverlay');
      if (overlay) overlay.style.display = 'flex';
    }, 600);
  }
}

function dismissOnboarding() {
  localStorage.setItem('starledger_onboarded', '1');
  const overlay = document.getElementById('onboardingOverlay');
  if (overlay) {
    overlay.style.opacity = '0';
    overlay.style.transition = 'opacity 0.3s ease';
    setTimeout(() => overlay.remove(), 300);
  }
}

// ============================================================
// Resize
// ============================================================
let rd;
window.addEventListener('resize', () => {
  clearTimeout(rd);
  rd = setTimeout(() => {
    refreshAllChartsPlus();
    destroyComparisonCharts();
    renderComparisonCard();
  }, 200);
});
