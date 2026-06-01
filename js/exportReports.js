/**
 * exportReports.js — 导出报表功能
 *
 * 支持导出 CSV / Excel (HTML-based) / PDF (print)
 * 可导出当前周期（周/月）或自定义时间段
 * 保留分类、子分类、标签信息
 */

// ============================================================
// Export Modal
// ============================================================

function showExportModal() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'exportModalOverlay';

  const today = new Date().toISOString().split('T')[0];
  const monthStart = new Date().toISOString().substring(0, 7) + '-01';
  const { weekStart, weekEnd } = getCurrentWeek();

  overlay.innerHTML = `
    <div class="modal export-modal">
      <div class="modal-header">
        <h3>📥 导出报表</h3>
        <button class="modal-close" id="closeExport">&times;</button>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label>导出范围</label>
          <div class="export-presets">
            <button class="btn btn-sm btn-outline export-preset active" data-preset="current-week" onclick="selectExportPreset('current-week', this)">本周</button>
            <button class="btn btn-sm btn-outline export-preset" data-preset="current-month" onclick="selectExportPreset('current-month', this)">本月</button>
            <button class="btn btn-sm btn-outline export-preset" data-preset="custom" onclick="selectExportPreset('custom', this)">自定义</button>
          </div>
        </div>

        <div class="form-group export-date-range" id="exportDateRange" style="display:none;">
          <label>自定义日期范围</label>
          <div style="display:flex;gap:8px;align-items:center;">
            <input type="date" id="exportStartDate" class="form-input" value="${today}" style="flex:1;">
            <span style="color:var(--text-muted);">至</span>
            <input type="date" id="exportEndDate" class="form-input" value="${today}" style="flex:1;">
          </div>
        </div>

        <div class="form-group">
          <label>导出格式</label>
          <div class="export-format-options">
            <label class="export-format-option" id="fmtCsv">
              <input type="radio" name="exportFormat" value="csv" checked onchange="updateExportFormat()">
              <div class="export-format-card">
                <div class="export-format-icon">📄</div>
                <div class="export-format-name">CSV</div>
                <div class="export-format-desc">Excel 可打开</div>
              </div>
            </label>
            <label class="export-format-option" id="fmtExcel">
              <input type="radio" name="exportFormat" value="excel" onchange="updateExportFormat()">
              <div class="export-format-card">
                <div class="export-format-icon">📊</div>
                <div class="export-format-name">Excel</div>
                <div class="export-format-desc">.xls 格式</div>
              </div>
            </label>
            <label class="export-format-option" id="fmtPdf">
              <input type="radio" name="exportFormat" value="pdf" onchange="updateExportFormat()">
              <div class="export-format-card">
                <div class="export-format-icon">🖨️</div>
                <div class="export-format-name">PDF</div>
                <div class="export-format-desc">打印导出</div>
              </div>
            </label>
          </div>
        </div>

        <div class="form-group">
          <label>包含内容</label>
          <div style="display:flex;flex-direction:column;gap:6px;">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;color:var(--text-secondary);">
              <input type="checkbox" id="exportIncIncome" checked> 收入记录
            </label>
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;color:var(--text-secondary);">
              <input type="checkbox" id="exportIncExpense" checked> 支出记录
            </label>
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;color:var(--text-secondary);">
              <input type="checkbox" id="exportIncCategorySummary" checked> 分类汇总
            </label>
          </div>
        </div>

        <button class="btn btn-primary btn-block" id="doExport" style="margin-top:16px;">
          📥 导出
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);
  setTimeout(() => overlay.querySelector('.modal').classList.add('show'), 10);

  let selectedPreset = 'current-week';
  window._exportSelectedPreset = selectedPreset;

  overlay.querySelector('#closeExport').onclick = () => overlay.remove();
  overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };

  overlay.querySelector('#doExport').onclick = () => {
    const format = overlay.querySelector('input[name="exportFormat"]:checked')?.value || 'csv';
    const incIncome = overlay.querySelector('#exportIncIncome').checked;
    const incExpense = overlay.querySelector('#exportIncExpense').checked;
    const incSummary = overlay.querySelector('#exportIncCategorySummary').checked;

    let startDate, endDate, label;
    if (selectedPreset === 'current-week') {
      const range = getCurrentWeek();
      startDate = range.weekStart;
      endDate = range.weekEnd;
      label = `本周_${range.weekStart}_${range.weekEnd}`;
    } else if (selectedPreset === 'current-month') {
      const range = getCurrentMonth();
      startDate = range.monthStart;
      endDate = range.monthEnd;
      label = `本月_${range.monthStr}`;
    } else {
      startDate = overlay.querySelector('#exportStartDate').value;
      endDate = overlay.querySelector('#exportEndDate').value;
      label = `${startDate}_${endDate}`;
    }

    const records = getRecordsForExport(startDate, endDate, { incIncome, incExpense, incSummary });

    switch (format) {
      case 'csv':
        exportToCSV(records, `StarLedger_${label}.csv`);
        break;
      case 'excel':
        exportToExcel(records, `StarLedger_${label}.xls`);
        break;
      case 'pdf':
        exportToPDF(records, `StarLedger_${label}`);
        break;
    }

    overlay.remove();
    showToast('导出成功！', 'success');
  };
}

function selectExportPreset(preset, btn) {
  window._exportSelectedPreset = preset;
  document.querySelectorAll('.export-preset').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');

  const dateRange = document.getElementById('exportDateRange');
  if (dateRange) {
    dateRange.style.display = preset === 'custom' ? 'block' : 'none';
  }
}

function updateExportFormat() {
  // Visual feedback on format selection
  document.querySelectorAll('.export-format-option').forEach(opt => {
    const radio = opt.querySelector('input[type="radio"]');
    const card = opt.querySelector('.export-format-card');
    if (radio && radio.checked) {
      card.classList.add('selected');
    } else {
      card.classList.remove('selected');
    }
  });
}

// ============================================================
// Get Records for Export
// ============================================================

/**
 * 获取导出用的记录
 * @param {string} startDate
 * @param {string} endDate
 * @param {Object} options
 * @returns {Object}
 */
function getRecordsForExport(startDate, endDate, options) {
  const { incIncome = true, incExpense = true, incSummary = true } = options || {};
  const allRecords = getRecords().filter(r => r.date >= startDate && r.date <= endDate);

  const incomes = incIncome ? allRecords.filter(r => r.type === 'income') : [];
  const expenses = incExpense ? allRecords.filter(r => r.type === 'expense') : [];
  const records = [...incomes, ...expenses].sort((a, b) => b.date.localeCompare(a.date));

  // Category summary
  let categorySummary = null;
  if (incSummary && incExpense) {
    const cats = {};
    expenses.forEach(r => {
      const cat = r.category || '其他';
      if (!cats[cat]) cats[cat] = { amount: 0, count: 0, emoji: getCategoryEmoji(cat) };
      cats[cat].amount += r.amount;
      cats[cat].count++;
    });
    categorySummary = Object.entries(cats)
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.amount - a.amount);
  }

  return {
    records,
    expenseTotal: expenses.reduce((s, r) => s + r.amount, 0),
    incomeTotal: incomes.reduce((s, r) => s + r.amount, 0),
    categorySummary,
    startDate,
    endDate
  };
}

// ============================================================
// CSV Export
// ============================================================

function exportToCSV(data, filename) {
  const { records, expenseTotal, incomeTotal, categorySummary } = data;

  let csv = '﻿'; // BOM for Excel Chinese support
  csv += '日期,类型,一级分类,子分类,金额,备注,标签\n';

  records.forEach(r => {
    const type = r.type === 'income' ? '收入' : '支出';
    const cat = r.category || '';
    const sub = r.subCategory || '';
    const amount = r.amount.toFixed(2);
    const note = (r.note || '').replace(/,/g, '，');
    const tags = (r.tags || []).join(';');
    csv += `${r.date},${type},${cat},${sub},${amount},${note},${tags}\n`;
  });

  // Add summary section
  if (categorySummary && categorySummary.length > 0) {
    csv += '\n\n分类汇总\n';
    csv += '分类,金额,笔数,占比\n';
    const totalExp = expenseTotal || 1;
    categorySummary.forEach(c => {
      csv += `${c.emoji}${c.name},${c.amount.toFixed(2)},${c.count},${(c.amount / totalExp * 100).toFixed(1)}%\n`;
    });
    csv += `\n总支出,${expenseTotal.toFixed(2)}\n`;
    csv += `总收入,${incomeTotal.toFixed(2)}\n`;
    csv += `结余,${(incomeTotal - expenseTotal).toFixed(2)}\n`;
  }

  downloadFile(csv, filename, 'text/csv;charset=utf-8');
}

// ============================================================
// Excel Export (HTML table as .xls)
// ============================================================

function exportToExcel(data, filename) {
  const { records, expenseTotal, incomeTotal, categorySummary } = data;

  let html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="UTF-8"><!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet>
<x:Name>StarLedger</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet>
</x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]--></head>
<body><h2>StarLedger 导出报表</h2>
<p>日期范围: ${data.startDate} ~ ${data.endDate}</p>
<table border="1" cellpadding="5" cellspacing="0">
<tr><th>日期</th><th>类型</th><th>一级分类</th><th>子分类</th><th>金额</th><th>备注</th><th>标签</th></tr>`;

  records.forEach(r => {
    const type = r.type === 'income' ? '收入' : '支出';
    html += `<tr>
      <td>${r.date}</td>
      <td>${type}</td>
      <td>${r.category || ''}</td>
      <td>${r.subCategory || ''}</td>
      <td>${r.amount.toFixed(2)}</td>
      <td>${r.note || ''}</td>
      <td>${(r.tags || []).join(', ')}</td>
    </tr>`;
  });

  html += '</table>';

  // Category summary
  if (categorySummary && categorySummary.length > 0) {
    html += '<br/><h3>分类汇总</h3><table border="1" cellpadding="5" cellspacing="0">';
    html += '<tr><th>分类</th><th>金额</th><th>笔数</th><th>占比</th></tr>';
    const totalExp = expenseTotal || 1;
    categorySummary.forEach(c => {
      html += `<tr><td>${c.emoji} ${c.name}</td><td>${c.amount.toFixed(2)}</td><td>${c.count}</td><td>${(c.amount / totalExp * 100).toFixed(1)}%</td></tr>`;
    });
    html += `<tr><td><b>总支出</b></td><td><b>${expenseTotal.toFixed(2)}</b></td><td></td><td></td></tr>`;
    html += `<tr><td><b>总收入</b></td><td><b>${incomeTotal.toFixed(2)}</b></td><td></td><td></td></tr>`;
    html += `<tr><td><b>结余</b></td><td><b>${(incomeTotal - expenseTotal).toFixed(2)}</b></td><td></td><td></td></tr>`;
    html += '</table>';
  }

  html += '</body></html>';

  downloadFile(html, filename, 'application/vnd.ms-excel;charset=utf-8');
}

// ============================================================
// PDF Export (via print)
// ============================================================

function exportToPDF(data, title) {
  const { records, expenseTotal, incomeTotal, categorySummary } = data;

  const w = window.open('', '_blank');
  if (!w) {
    showToast('请允许弹窗后再试', 'warning');
    return;
  }

  let html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${title}</title>
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family: -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; padding: 24px; color: #222; font-size: 12px; }
  h2 { margin-bottom: 8px; font-size: 18px; }
  p { color: #666; margin-bottom: 16px; font-size: 12px; }
  table { width:100%; border-collapse:collapse; margin-bottom: 20px; }
  th { background: #f5f5f5; text-align:left; padding:8px; border:1px solid #ddd; font-size:11px; }
  td { padding:6px 8px; border:1px solid #eee; font-size:11px; }
  .income { color: #34d399; font-weight:600; }
  .expense { color: #f87171; font-weight:600; }
  h3 { margin: 16px 0 8px; font-size: 14px; }
  @media print {
    body { padding: 12px; }
  }
</style></head><body>
<h2>📊 StarLedger 导出报表</h2>
<p>日期范围: ${data.startDate} ~ ${data.endDate} | 共 ${records.length} 条记录</p>
<table><thead><tr><th>日期</th><th>类型</th><th>分类</th><th>子分类</th><th>金额</th><th>备注</th><th>标签</th></tr></thead><tbody>`;

  records.forEach(r => {
    const type = r.type === 'income' ? '收入' : '支出';
    const amtClass = r.type === 'income' ? 'income' : 'expense';
    const prefix = r.type === 'income' ? '+' : '-';
    html += `<tr>
      <td>${r.date}</td><td>${type}</td><td>${r.category || ''}</td><td>${r.subCategory || ''}</td>
      <td class="${amtClass}">${prefix}¥${r.amount.toFixed(2)}</td><td>${r.note || ''}</td><td>${(r.tags || []).join(', ')}</td>
    </tr>`;
  });

  html += '</tbody></table>';

  if (categorySummary && categorySummary.length > 0) {
    html += '<h3>分类汇总</h3><table><thead><tr><th>分类</th><th>金额</th><th>笔数</th><th>占比</th></tr></thead><tbody>';
    const totalExp = expenseTotal || 1;
    categorySummary.forEach(c => {
      html += `<tr><td>${c.emoji} ${c.name}</td><td>¥${c.amount.toFixed(2)}</td><td>${c.count}</td><td>${(c.amount / totalExp * 100).toFixed(1)}%</td></tr>`;
    });
    html += `<tr><td><b>总支出</b></td><td class="expense"><b>-¥${expenseTotal.toFixed(2)}</b></td><td></td><td></td></tr>`;
    html += `<tr><td><b>总收入</b></td><td class="income"><b>+¥${incomeTotal.toFixed(2)}</b></td><td></td><td></td></tr>`;
    html += `<tr><td><b>结余</b></td><td><b>¥${(incomeTotal - expenseTotal).toFixed(2)}</b></td><td></td><td></td></tr>`;
    html += '</tbody></table>';
  }

  html += '</body></html>';

  w.document.write(html);
  w.document.close();
  setTimeout(() => {
    w.print();
  }, 500);
}

// ============================================================
// Utility
// ============================================================

function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
