/**
 * historicalComparison.js — 历史周期明细对比中心
 *
 * 功能：
 * - 周/月对比切换
 * - 当前周期 VS 上一周期收支变化百分比
 * - 收入支出对比柱状图 + 分类变化图
 * - 点击周期卡片打开详情窗口（收入明细 + 支出明细 + 分类统计 + 子分类 + 账单列表）
 * - AI 自动生成对比分析
 * - 移动端底部 Bottom Sheet
 */

let comparisonMode = 'weekly'; // 'weekly' | 'monthly'
let comparisonChart1 = null;   // 收入支出对比柱状图
let comparisonChart2 = null;   // 分类变化图
let detailChart1 = null;       // 详情窗口图表

// ============================================================
// Mode Switching
// ============================================================

function switchComparisonMode(mode) {
  comparisonMode = mode;
  document.querySelectorAll('.comparison-toggle .bill-tab').forEach(b => b.classList.remove('active'));
  document.querySelector(`.comparison-toggle .bill-tab[data-comp="${mode}"]`)?.classList.add('active');
  renderComparisonCard();
}

// ============================================================
// Comparison Card Rendering
// ============================================================

function refreshComparisonCard() {
  renderComparisonCard();
}

function renderComparisonCard() {
  const body = document.getElementById('comparisonBody');
  if (!body) return;

  const comparison = comparisonMode === 'weekly' ? getWeeklyComparison() : getMonthlyComparison();
  const { current, previous, changes } = comparison;
  const periodLabel = comparisonMode === 'weekly' ? '本周' : '本月';
  const prevLabel = comparisonMode === 'weekly' ? '上周' : '上月';

  // 格式化变化显示
  const fmtChange = (pct) => {
    if (Math.abs(pct) < 0.01) return '<span class="comparison-change neutral">持平</span>';
    const isUp = pct > 0;
    const arrow = isUp ? '↑' : '↓';
    const cls = isUp ? (pct > 20 ? 'negative' : 'negative-mild') : 'positive';
    return `<span class="comparison-change ${cls}">${arrow} ${Math.abs(pct).toFixed(1)}%</span>`;
  };

  // 趋势判断
  const getTrendIcon = (pct, reverseGood) => {
    // reverseGood: for expenses, down is good
    if (Math.abs(pct) < 3) return '➡️';
    const isUp = pct > 0;
    if (reverseGood) return isUp ? '⚠️' : '✅';
    return isUp ? '✅' : '⚠️';
  };

  body.innerHTML = `
    <!-- 概览对比格子 -->
    <div class="comparison-grid">
      <div class="comparison-stat" onclick="openPeriodDetail('${comparisonMode}', 'current')">
        <div class="comparison-stat-label">${periodLabel}支出</div>
        <div class="comparison-stat-value expense">¥${current.expense.toFixed(2)}</div>
        <div class="comparison-stat-sub">${current.count} 笔</div>
        <div class="comparison-stat-change">${fmtChange(changes.expensePct)} ${getTrendIcon(changes.expensePct, true)}</div>
      </div>
      <div class="comparison-stat" onclick="openPeriodDetail('${comparisonMode}', 'current')">
        <div class="comparison-stat-label">${periodLabel}收入</div>
        <div class="comparison-stat-value income">¥${current.income.toFixed(2)}</div>
        <div class="comparison-stat-sub">${current.incomeCount} 笔</div>
        <div class="comparison-stat-change">${fmtChange(changes.incomePct)} ${getTrendIcon(changes.incomePct, false)}</div>
      </div>
      <div class="comparison-stat muted" onclick="openPeriodDetail('${comparisonMode}', 'previous')">
        <div class="comparison-stat-label">${prevLabel}支出</div>
        <div class="comparison-stat-value" style="color:var(--text-secondary)">¥${previous.expense.toFixed(2)}</div>
        <div class="comparison-stat-sub">${previous.count} 笔</div>
      </div>
      <div class="comparison-stat muted" onclick="openPeriodDetail('${comparisonMode}', 'previous')">
        <div class="comparison-stat-label">${prevLabel}收入</div>
        <div class="comparison-stat-value" style="color:var(--text-secondary)">¥${previous.income.toFixed(2)}</div>
        <div class="comparison-stat-sub">${previous.incomeCount} 笔</div>
      </div>
    </div>

    <!-- 结余对比 -->
    <div class="comparison-balance-row">
      <span>${periodLabel}结余：<strong class="${current.balance >= 0 ? 'income' : 'expense'}">¥${current.balance.toFixed(2)}</strong></span>
      <span>${fmtChange(changes.balancePct)}</span>
    </div>

    <!-- 图表区 -->
    <div class="comparison-charts">
      <div class="comparison-chart-wrap">
        <canvas id="comparisonBarChart" height="220"></canvas>
      </div>
      <div class="comparison-chart-wrap">
        <canvas id="comparisonCatChart" height="200"></canvas>
      </div>
    </div>

    <!-- AI 对比分析 -->
    <div class="comparison-ai" id="comparisonAISection">
      ${generateComparisonAIAnalysis(comparison)}
    </div>
  `;

  setTimeout(() => {
    renderComparisonCharts(comparison);
  }, 100);
}

// ============================================================
// Comparison Charts
// ============================================================

function renderComparisonCharts(comparison) {
  const { current, previous, changes } = comparison;

  // Chart 1: 收入支出对比柱状图
  const canvas1 = document.getElementById('comparisonBarChart');
  if (canvas1) {
    if (comparisonChart1) comparisonChart1.destroy();
    const periodLabel = comparisonMode === 'weekly' ? '本周' : '本月';
    const prevLabel = comparisonMode === 'weekly' ? '上周' : '上月';

    comparisonChart1 = new Chart(canvas1, {
      type: 'bar',
      data: {
        labels: ['支出', '收入'],
        datasets: [
          {
            label: periodLabel,
            data: [current.expense, current.income],
            backgroundColor: ['rgba(248,113,113,0.7)', 'rgba(52,211,153,0.7)'],
            borderColor: ['#f87171', '#34d399'],
            borderWidth: 2,
            borderRadius: 8,
            borderSkipped: false
          },
          {
            label: prevLabel,
            data: [previous.expense, previous.income],
            backgroundColor: ['rgba(248,113,113,0.25)', 'rgba(52,211,153,0.25)'],
            borderColor: ['rgba(248,113,113,0.5)', 'rgba(52,211,153,0.5)'],
            borderWidth: 2,
            borderRadius: 8,
            borderSkipped: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: '#9494a6', usePointStyle: true, padding: 12, font: { size: 11 } } },
          tooltip: {
            backgroundColor: 'rgba(18,18,32,0.96)',
            borderColor: 'rgba(99,102,241,0.3)',
            borderWidth: 1,
            callbacks: { label: ctx => ` ¥${ctx.raw.toFixed(2)}` }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(255,255,255,0.05)' },
            ticks: { color: '#6b7394', callback: v => '¥' + v }
          },
          x: { grid: { display: false }, ticks: { color: '#6b7394' } }
        }
      }
    });
  }

  // Chart 2: 分类变化图 (Top 6 categories by change)
  const canvas2 = document.getElementById('comparisonCatChart');
  if (canvas2) {
    if (comparisonChart2) comparisonChart2.destroy();
    const topChanges = changes.categoryChanges.slice(0, 6);
    const labels = topChanges.map(c => `${c.emoji} ${c.category}`);
    const curData = topChanges.map(c => c.curAmount);
    const prevData = topChanges.map(c => c.prevAmount);

    comparisonChart2 = new Chart(canvas2, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: '本期',
            data: curData,
            backgroundColor: 'rgba(99,102,241,0.6)',
            borderColor: '#6366f1',
            borderWidth: 1.5,
            borderRadius: 6,
            borderSkipped: false
          },
          {
            label: '上期',
            data: prevData,
            backgroundColor: 'rgba(148,148,166,0.3)',
            borderColor: 'rgba(148,148,166,0.5)',
            borderWidth: 1.5,
            borderRadius: 6,
            borderSkipped: false
          }
        ]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: '#9494a6', usePointStyle: true, padding: 12, font: { size: 10 } } },
          tooltip: {
            backgroundColor: 'rgba(18,18,32,0.96)',
            borderColor: 'rgba(99,102,241,0.3)',
            borderWidth: 1,
            callbacks: { label: ctx => ` ¥${ctx.raw.toFixed(2)}` }
          }
        },
        scales: {
          x: {
            beginAtZero: true,
            grid: { color: 'rgba(255,255,255,0.05)' },
            ticks: { color: '#6b7394', callback: v => '¥' + v }
          },
          y: {
            grid: { display: false },
            ticks: { color: '#6b7394', font: { size: 10 } }
          }
        }
      }
    });
  }
}

function destroyComparisonCharts() {
  if (comparisonChart1) { comparisonChart1.destroy(); comparisonChart1 = null; }
  if (comparisonChart2) { comparisonChart2.destroy(); comparisonChart2 = null; }
  if (detailChart1) { detailChart1.destroy(); detailChart1 = null; }
}

// ============================================================
// Period Detail Window
// ============================================================

function openPeriodDetail(mode, direction) {
  let weekStart, weekEnd, monthStr, label;

  if (mode === 'weekly') {
    const offset = direction === 'current' ? 0 : -1;
    const range = getRelativeWeek(offset);
    weekStart = range.weekStart;
    weekEnd = range.weekEnd;
    label = `${range.label} (${direction === 'current' ? '本周' : '上周'})`;
  } else {
    const offset = direction === 'current' ? 0 : -1;
    const range = getRelativeMonth(offset);
    monthStr = range.monthStr;
    label = `${range.label} (${direction === 'current' ? '本月' : '上月'})`;
  }

  const details = getPeriodDetails(mode, weekStart, weekEnd, monthStr);

  const overlay = document.getElementById('periodDetailOverlay');
  const modal = document.getElementById('periodDetailModal');

  if (!overlay || !modal) return;

  // Build content
  const colorClass = (n) => n >= 0 ? 'income' : 'expense';
  const fmtAmt = (n) => (n >= 0 ? '+' : '') + '¥' + n.toFixed(2);

  // Income section
  const incomeHtml = details.incomeCategories.length > 0 ? details.incomeCategories.map(cat => `
    <div class="period-detail-cat">
      <div class="period-detail-cat-header" onclick="togglePeriodCatExpand(this)">
        <span class="period-cat-chevron">▶</span>
        <span>${cat.emoji} ${cat.name}</span>
        <span class="income">+¥${cat.amount.toFixed(2)}</span>
        <span style="color:var(--text-muted);font-size:0.72rem;">${cat.count}笔</span>
      </div>
      <div class="period-cat-body" style="display:none;">
        ${cat.records.map(r => `
          <div class="period-record-row">
            <span class="period-record-date">${r.date}</span>
            <span class="period-record-note">${r.note || '无备注'}</span>
            <span class="period-record-amt income">+¥${r.amount.toFixed(2)}</span>
          </div>
        `).join('')}
      </div>
    </div>
  `).join('') : '<div class="drawer-empty">暂无收入记录</div>';

  // Expense section with 3-level expand
  const expenseHtml = details.expenseCategories.length > 0 ? details.expenseCategories.map((cat, ci) => `
    <div class="period-detail-cat">
      <div class="period-detail-cat-header" onclick="togglePeriodCatExpand(this)" style="font-weight:600;">
        <span class="period-cat-chevron">▶</span>
        <span>${cat.emoji} ${cat.name}</span>
        <span class="expense">-¥${cat.amount.toFixed(2)}</span>
        <span style="color:var(--text-muted);font-size:0.72rem;">${cat.count}笔 (${(cat.ratio * 100).toFixed(0)}%)</span>
      </div>
      <div class="period-cat-body" style="display:none;">
        ${cat.subs.length > 0 ? cat.subs.map(sub => `
          <div class="period-detail-sub">
            <div class="period-detail-sub-header" onclick="event.stopPropagation(); togglePeriodSubExpand(this)">
              <span class="period-sub-chevron">▶</span>
              <span>${sub.name}</span>
              <span class="expense">-¥${sub.amount.toFixed(2)}</span>
              <span style="color:var(--text-muted);font-size:0.72rem;">${sub.count}笔</span>
            </div>
            <div class="period-sub-body" style="display:none;">
              ${sub.records.map(r => `
                <div class="period-record-row">
                  <span class="period-record-date">${r.date}</span>
                  <span class="period-record-note">${r.note || '无备注'}</span>
                  <span class="period-record-amt expense">-¥${r.amount.toFixed(2)}</span>
                </div>
              `).join('')}
            </div>
          </div>
        `).join('') : `
          <div style="padding-left:20px;">
            ${cat.records.slice(0, 20).map(r => `
              <div class="period-record-row">
                <span class="period-record-date">${r.date}</span>
                <span class="period-record-note">${r.note || '无备注'}</span>
                <span class="period-record-amt expense">-¥${r.amount.toFixed(2)}</span>
              </div>
            `).join('')}
            ${cat.records.length > 20 ? `<div style="text-align:center;color:var(--text-muted);font-size:0.68rem;padding:8px;">...共 ${cat.records.length} 条</div>` : ''}
          </div>
        `}
      </div>
    </div>
  `).join('') : '<div class="drawer-empty">暂无支出记录</div>';

  modal.innerHTML = `
    <div class="period-detail-header">
      <div>
        <h3 class="period-detail-title">📊 ${label}</h3>
        <div class="period-detail-subtitle">
          ${details.transactionCount} 笔记录 · 结余 <span class="${colorClass(details.balance)}">${fmtAmt(details.balance)}</span>
        </div>
      </div>
      <button class="modal-close" onclick="closePeriodDetail()">&times;</button>
    </div>
    <div class="period-detail-body">
      <!-- Overview -->
      <div class="period-detail-overview">
        <div class="period-detail-stat">
          <div class="period-detail-stat-label">总收入</div>
          <div class="period-detail-stat-value income">+¥${details.totalIncome.toFixed(2)}</div>
        </div>
        <div class="period-detail-stat">
          <div class="period-detail-stat-label">总支出</div>
          <div class="period-detail-stat-value expense">-¥${details.totalExpense.toFixed(2)}</div>
        </div>
        <div class="period-detail-stat">
          <div class="period-detail-stat-label">笔数</div>
          <div class="period-detail-stat-value">${details.expenseCount}支出 / ${details.incomeCount}收入</div>
        </div>
      </div>

      <!-- Expense Detail -->
      <div class="period-detail-section">
        <h4>💸 支出明细</h4>
        ${expenseHtml}
      </div>

      <!-- Income Detail -->
      <div class="period-detail-section">
        <h4>💰 收入明细</h4>
        ${incomeHtml}
      </div>
    </div>
  `;

  overlay.style.display = 'flex';
  setTimeout(() => modal.classList.add('show'), 10);

  overlay.onclick = function(e) {
    if (e.target === overlay) closePeriodDetail();
  };
}

function closePeriodDetail() {
  const overlay = document.getElementById('periodDetailOverlay');
  const modal = document.getElementById('periodDetailModal');
  if (!overlay) return;
  modal.classList.remove('show');
  setTimeout(() => {
    overlay.style.display = 'none';
    if (detailChart1) { detailChart1.destroy(); detailChart1 = null; }
  }, 300);
}

function togglePeriodCatExpand(header) {
  const body = header.nextElementSibling;
  const chevron = header.querySelector('.period-cat-chevron');
  if (body && body.classList.contains('period-cat-body')) {
    const isHidden = body.style.display === 'none';
    body.style.display = isHidden ? 'block' : 'none';
    if (chevron) chevron.textContent = isHidden ? '▼' : '▶';
  }
}

function togglePeriodSubExpand(header) {
  const body = header.nextElementSibling;
  const chevron = header.querySelector('.period-sub-chevron');
  if (body && body.classList.contains('period-sub-body')) {
    const isHidden = body.style.display === 'none';
    body.style.display = isHidden ? 'block' : 'none';
    if (chevron) chevron.textContent = isHidden ? '▼' : '▶';
  }
}

// ============================================================
// AI Analysis
// ============================================================

function generateComparisonAIAnalysis(comparison) {
  const { current, previous, changes } = comparison;
  const periodLabel = comparison.mode === 'weekly' ? '本周' : '本月';
  const prevLabel = comparison.mode === 'weekly' ? '上周' : '上月';

  if (current.expense === 0 && previous.expense === 0) {
    return '<div class="comparison-ai-empty">📝 暂无消费数据，开始记账后 AI 将自动分析</div>';
  }

  const insights = [];
  const warnings = [];
  const tips = [];

  // 支出变化分析
  if (Math.abs(changes.expensePct) > 5) {
    const dir = changes.expensePct > 0 ? '增长' : '下降';
    const icon = changes.expensePct > 0 ? '📈' : '📉';
    insights.push(`${icon} ${periodLabel}支出较${prevLabel}${dir} <strong>${Math.abs(changes.expensePct).toFixed(1)}%</strong>（¥${Math.abs(current.expense - previous.expense).toFixed(2)}）`);
  }

  // 收入变化分析
  if (Math.abs(changes.incomePct) > 5) {
    const dir = changes.incomePct > 0 ? '增长' : '下降';
    insights.push(`💰 ${periodLabel}收入较${prevLabel}${dir} <strong>${Math.abs(changes.incomePct).toFixed(1)}%</strong>`);
  }

  // 结余分析
  if (current.balance < 0 && previous.balance >= 0) {
    warnings.push(`⚠️ ${periodLabel}出现赤字，支出大于收入 ¥${Math.abs(current.balance).toFixed(2)}`);
  } else if (current.balance >= 0 && previous.balance < 0) {
    insights.push(`✅ ${periodLabel}扭亏为盈，结余 ¥${current.balance.toFixed(2)}`);
  }

  // 分类变化亮点
  const topGrow = changes.categoryChanges.filter(c => c.changePct > 20 && c.curAmount > 0);
  if (topGrow.length > 0) {
    const growList = topGrow.slice(0, 3).map(c =>
      `${c.emoji}${c.category} +${c.changePct.toFixed(0)}%`
    ).join('、');
    warnings.push(`📊 消费增长较快的分类：${growList}`);
  }

  const topDecline = changes.categoryChanges.filter(c => c.changePct < -20);
  if (topDecline.length > 0) {
    const declineList = topDecline.slice(0, 3).map(c =>
      `${c.emoji}${c.category} ${c.changePct.toFixed(0)}%`
    ).join('、');
    insights.push(`🎯 消费减少的分类：${declineList}，继续保持！`);
  }

  // 省钱建议
  if (changes.expensePct > 10) {
    tips.push('💡 支出增长较快，建议回顾大额消费是否必要');
  }
  if (current.expense > 0 && current.balance < 0) {
    tips.push('💡 建议制定月度预算，控制非必要支出');
  }
  const foodCats = ['三餐', '加餐'];
  const foodChange = changes.categoryChanges
    .filter(c => foodCats.includes(c.category))
    .reduce((s, c) => s + c.changeAmt, 0);
  if (foodChange > 0 && foodChange > current.expense * 0.05) {
    tips.push('🍚 饮食消费增长，建议多在食堂就餐，每月可节省 15%-20%');
  }

  return `
    <h4>🤖 AI 对比分析</h4>
    ${insights.length > 0 ? `<div class="comparison-ai-insights">${insights.map(i => `<div class="comparison-ai-item">${i}</div>`).join('')}</div>` : ''}
    ${warnings.length > 0 ? `<div class="comparison-ai-warnings">${warnings.map(w => `<div class="comparison-ai-item warning">${w}</div>`).join('')}</div>` : ''}
    ${tips.length > 0 ? `<div class="comparison-ai-tips">${tips.map(t => `<div class="comparison-ai-item tip">${t}</div>`).join('')}</div>` : ''}
  `;
}
