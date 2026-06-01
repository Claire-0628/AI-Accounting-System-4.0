/**
 * drawer.js — 统计详情抽屉控制器
 *
 * 功能：
 * - 统计卡片点击 → 打开 Drawer
 * - 周/月周期导航
 * - Tab 切换（分类/趋势/AI/预算）
 * - 分类三级展开
 * - 趋势图表渲染
 */

let drawerState = {
  open: false,
  mode: 'week',       // 'week' | 'month'
  periodOffset: 0,    // 0=当前, -1=上一周期
  activeTab: 'category',
  weekStart: '',
  weekEnd: '',
  monthStr: ''
};

// ============================================================
// Drawer Open / Close
// ============================================================

/**
 * 打开统计详情抽屉
 * @param {string} mode - 'week' | 'month'
 * @param {string} preset - 'expense' | 'income' (可选，预选类型)
 */
function openDrawer(mode, preset) {
  drawerState.mode = mode;
  drawerState.periodOffset = 0;
  drawerState.activeTab = 'category';

  updateDrawerPeriod();

  const overlay = document.getElementById('drawerOverlay');
  const drawer = document.getElementById('statDrawer');

  if (mode === 'week') {
    document.getElementById('drawerWeekNav').style.display = 'flex';
    document.getElementById('drawerMonthNav').style.display = 'none';
    document.getElementById('drawerPeriodBadge').textContent = '本周';
  } else {
    document.getElementById('drawerWeekNav').style.display = 'none';
    document.getElementById('drawerMonthNav').style.display = 'flex';
    document.getElementById('drawerPeriodBadge').textContent = '本月';
  }

  const titles = {
    'week_expense': '本周支出详情',
    'week_income': '本周收入详情',
    'month_expense': '本月支出详情',
    'month_income': '本月收入详情',
  };
  document.getElementById('drawerTitle').textContent = titles[`${mode}_${preset}`] || '统计详情';

  drawerState.preset = preset;

  overlay.style.display = 'flex';
  drawer.classList.add('drawer-open');
  drawerState.open = true;
  document.body.style.overflow = 'hidden';

  refreshDrawerContent();

  // 点击遮罩关闭
  overlay.onclick = function(e) {
    if (e.target === overlay) closeDrawer();
  };
}

function closeDrawer() {
  const overlay = document.getElementById('drawerOverlay');
  const drawer = document.getElementById('statDrawer');
  drawer.classList.remove('drawer-open');
  setTimeout(() => {
    overlay.style.display = 'none';
    destroyDrawerCharts();
  }, 300);
  drawerState.open = false;
  document.body.style.overflow = '';
}

// ============================================================
// Period Navigation
// ============================================================

function updateDrawerPeriod() {
  if (drawerState.mode === 'week') {
    const range = getRelativeWeek(drawerState.periodOffset);
    drawerState.weekStart = range.weekStart;
    drawerState.weekEnd = range.weekEnd;
    document.getElementById('drawerNavLabel').textContent = range.label;
  } else {
    const range = getRelativeMonth(drawerState.periodOffset);
    drawerState.monthStr = range.monthStr;
    document.getElementById('drawerMonthNavLabel').textContent = range.label;
  }
}

function navigatePeriod(delta) {
  drawerState.periodOffset += delta;
  updateDrawerPeriod();
  refreshDrawerContent();
}

// ============================================================
// Tab Switching
// ============================================================

function switchDrawerTab(tab) {
  drawerState.activeTab = tab;
  document.querySelectorAll('.drawer-tab').forEach(t => t.classList.remove('active'));
  document.querySelector(`.drawer-tab[data-drawer-tab="${tab}"]`)?.classList.add('active');
  destroyDrawerCharts();
  refreshDrawerContent();
}

// ============================================================
// Content Refresh
// ============================================================

function refreshDrawerContent() {
  switch (drawerState.activeTab) {
    case 'category': renderDrawerCategoryTab(); break;
    case 'trend': renderDrawerTrendTab(); break;
    case 'ai': renderDrawerAITab(); break;
    case 'budget': renderDrawerBudgetTab(); break;
  }
  renderDrawerOverview();
}

// ============================================================
// Overview Cards
// ============================================================

function renderDrawerOverview() {
  const container = document.getElementById('drawerOverview');
  let stats;

  if (drawerState.mode === 'week') {
    stats = getWeekStats(drawerState.weekStart, drawerState.weekEnd);
  } else {
    stats = getMonthStats(drawerState.monthStr);
  }

  const presetFilter = drawerState.preset === 'income' ? 'income' : 'expense';
  const filteredTotal = presetFilter === 'income' ? stats.totalIncome : stats.totalExpense;
  const oppositeTotal = presetFilter === 'income' ? stats.totalExpense : stats.totalIncome;

  container.innerHTML = `
    <div class="drawer-stat-card">
      <div class="drawer-stat-label">${presetFilter === 'expense' ? '总支出' : '总收入'}</div>
      <div class="drawer-stat-value ${presetFilter === 'expense' ? 'expense' : 'income'}">¥${filteredTotal.toFixed(2)}</div>
    </div>
    <div class="drawer-stat-card">
      <div class="drawer-stat-label">${presetFilter === 'expense' ? '总收入' : '总支出'}</div>
      <div class="drawer-stat-value ${presetFilter === 'expense' ? 'income' : 'expense'}">¥${oppositeTotal.toFixed(2)}</div>
    </div>
    <div class="drawer-stat-card">
      <div class="drawer-stat-label">${drawerState.mode === 'week' ? '日均支出' : '月均日支出'}</div>
      <div class="drawer-stat-value expense">¥${(stats.totalExpense / (drawerState.mode === 'week' ? 7 : 30)).toFixed(2)}</div>
    </div>
    <div class="drawer-stat-card">
      <div class="drawer-stat-label">笔数</div>
      <div class="drawer-stat-value">${stats.expenseCount || stats.transactionCount || 0}</div>
    </div>
  `;
}

// ============================================================
// Tab 1: Category Breakdown (3-level expand)
// ============================================================

function renderDrawerCategoryTab() {
  const body = document.getElementById('drawerBody');
  const summary = getCategorySummary(
    drawerState.mode,
    drawerState.weekStart,
    drawerState.weekEnd,
    drawerState.monthStr
  );

  if (summary.totalExpense === 0) {
    body.innerHTML = '<div class="drawer-empty">暂无消费记录</div>';
    return;
  }

  let html = '';
  const colors = ['#6366f1','#8b5cf6','#34d399','#f59e0b','#ec4899','#06b6d4','#f87171','#a78bfa'];

  summary.categories.forEach((cat, ci) => {
    const catId = `cat_${ci}_${Date.now()}`;
    html += `
      <div class="drawer-cat-group" id="${catId}">
        <!-- Category Header (Level 1) -->
        <div class="drawer-cat-header" onclick="toggleCatExpand('${catId}')">
          <div class="drawer-cat-left">
            <span class="drawer-cat-chevron" id="${catId}_chevron">▶</span>
            <span class="drawer-cat-emoji">${cat.emoji}</span>
            <span class="drawer-cat-name">${cat.name}</span>
            <span class="drawer-cat-count">${cat.count}笔</span>
          </div>
          <div class="drawer-cat-right">
            <div class="drawer-cat-bar-track">
              <div class="drawer-cat-bar-fill" style="width:${(cat.ratio * 100).toFixed(0)}%;background:${colors[ci % colors.length]}"></div>
            </div>
            <span class="drawer-cat-amount">¥${cat.amount.toFixed(2)}</span>
            <span class="drawer-cat-pct">${(cat.ratio * 100).toFixed(0)}%</span>
          </div>
        </div>

        <!-- Subcategories (Level 2) + Records (Level 3) -->
        <div class="drawer-cat-body" id="${catId}_body" style="display:none;">
          ${cat.subs.map(sub => `
            <div class="drawer-sub-group">
              <div class="drawer-sub-header" onclick="toggleSubExpand('${catId}_sub_${sub.name.replace(/[^a-zA-Z一-龥]/g,'')}')">
                <span class="drawer-sub-chevron" id="${catId}_sub_${sub.name.replace(/[^a-zA-Z一-龥]/g,'')}_chevron">▶</span>
                <span class="drawer-sub-name">${sub.name}</span>
                <span class="drawer-sub-count">${sub.count}笔</span>
                <span class="drawer-sub-amount">¥${sub.amount.toFixed(2)}</span>
              </div>
              <div class="drawer-sub-records" id="${catId}_sub_${sub.name.replace(/[^a-zA-Z一-龥]/g,'')}_body" style="display:none;">
                ${sub.records.map(r => `
                  <div class="drawer-record-row">
                    <span class="drawer-record-date">${r.date}</span>
                    <span class="drawer-record-note">${r.note || r.subCategory || '无备注'}</span>
                    <span class="drawer-record-amt expense">-¥${r.amount.toFixed(2)}</span>
                  </div>
                `).join('')}
              </div>
            </div>
          `).join('')}
          ${cat.subs.length === 0 ? `
            <!-- No subs: show records directly -->
            <div class="drawer-sub-records" style="display:block;padding-left:24px;">
              ${cat.records.slice(0, 20).map(r => `
                <div class="drawer-record-row">
                  <span class="drawer-record-date">${r.date}</span>
                  <span class="drawer-record-note">${r.note || '无备注'}</span>
                  <span class="drawer-record-amt expense">-¥${r.amount.toFixed(2)}</span>
                </div>
              `).join('')}
              ${cat.records.length > 20 ? `<div style="text-align:center;color:var(--text-muted);font-size:var(--text-xs);padding:8px;">...共 ${cat.records.length} 条</div>` : ''}
            </div>
          ` : ''}
        </div>
      </div>
    `;
  });

  body.innerHTML = html;
}

function toggleCatExpand(catId) {
  const body = document.getElementById(catId + '_body');
  const chevron = document.getElementById(catId + '_chevron');
  if (body.style.display === 'none') {
    body.style.display = 'block';
    if (chevron) chevron.textContent = '▼';
  } else {
    body.style.display = 'none';
    if (chevron) chevron.textContent = '▶';
  }
}

function toggleSubExpand(subId) {
  const body = document.getElementById(subId + '_body');
  const chevron = document.getElementById(subId + '_chevron');
  if (body.style.display === 'none') {
    body.style.display = 'block';
    if (chevron) chevron.textContent = '▼';
  } else {
    body.style.display = 'none';
    if (chevron) chevron.textContent = '▶';
  }
}

// ============================================================
// Tab 2: Trend Analysis
// ============================================================

let drawerTrendChart = null;

function renderDrawerTrendTab() {
  const body = document.getElementById('drawerBody');

  body.innerHTML = `
    <div class="drawer-trend-tabs">
      <button class="drawer-trend-tab active" onclick="switchTrendMode('7d')">7天</button>
      <button class="drawer-trend-tab" onclick="switchTrendMode('30d')">30天</button>
      <button class="drawer-trend-tab" onclick="switchTrendMode('90d')">90天</button>
      <button class="drawer-trend-tab" onclick="switchTrendMode('12w')">12周</button>
      <button class="drawer-trend-tab" onclick="switchTrendMode('12m')">12月</button>
    </div>
    <div class="drawer-chart-wrap">
      <canvas id="drawerTrendChart" height="300"></canvas>
    </div>
  `;

  setTimeout(() => renderTrendChart('7d'), 100);
}

function switchTrendMode(mode) {
  document.querySelectorAll('.drawer-trend-tab').forEach(t => t.classList.remove('active'));
  event.target.classList.add('active');
  renderTrendChart(mode);
}

function renderTrendChart(mode) {
  const canvas = document.getElementById('drawerTrendChart');
  if (!canvas) return;
  if (drawerTrendChart) drawerTrendChart.destroy();

  let labels, expenseData, incomeData, chartType;

  if (mode === '7d' || mode === '30d' || mode === '90d') {
    const days = parseInt(mode);
    const trend = getDailyTrend(days);
    labels = trend.map(t => t.label);
    expenseData = trend.map(t => t.expense);
    incomeData = trend.map(t => t.income);
    chartType = 'bar';
  } else if (mode === '12w') {
    const trend = getWeeklyTrend(12);
    labels = trend.map(t => t.label);
    expenseData = trend.map(t => t.totalExpense);
    incomeData = [];
    chartType = 'bar';
  } else {
    const trend = getMonthlyTrend(12);
    labels = trend.map(t => t.label);
    expenseData = trend.map(t => t.totalExpense);
    incomeData = trend.map(t => t.totalIncome);
    chartType = 'line';
  }

  // Calculate average for anomaly detection
  const nonZero = expenseData.filter(v => v > 0);
  const avg = nonZero.length > 0 ? nonZero.reduce((s, v) => s + v, 0) / nonZero.length : 0;
  const threshold = avg * 2; // Anomaly = >2x average

  // Point colors for anomaly highlighting
  const pointColors = expenseData.map(v => v > threshold && threshold > 0 ? '#fbbf24' : '#f87171');
  const pointSizes = expenseData.map(v => v > threshold && threshold > 0 ? 8 : (chartType === 'line' ? 4 : 0));

  const datasets = [{
    label: '支出',
    data: expenseData,
    backgroundColor: chartType === 'bar'
      ? expenseData.map(v => v > threshold && threshold > 0 ? 'rgba(251,191,36,0.8)' : 'rgba(248,113,113,0.6)')
      : 'rgba(248,113,113,0.15)',
    borderColor: '#f87171',
    borderWidth: 2,
    borderRadius: chartType === 'bar' ? 6 : 0,
    borderSkipped: false,
    fill: chartType === 'line',
    tension: 0.4,
    pointRadius: pointSizes,
    pointBackgroundColor: pointColors,
    pointBorderColor: pointColors.map(c => c === '#fbbf24' ? '#f59e0b' : c),
    pointBorderWidth: pointSizes.map(s => s > 4 ? 2 : 0)
  }];

  // Add average line for bar charts
  if (chartType === 'bar' && avg > 0) {
    datasets.push({
      label: `平均值 ¥${avg.toFixed(0)}`,
      data: Array(labels.length).fill(avg),
      type: 'line',
      borderColor: 'rgba(255,255,255,0.3)',
      borderDash: [6, 4],
      borderWidth: 1.5,
      pointRadius: 0,
      fill: false
    });
  }

  if (incomeData.length && incomeData.some(v => v > 0)) {
    datasets.push({
      label: '收入',
      data: incomeData,
      backgroundColor: 'rgba(52,211,153,0.15)',
      borderColor: '#34d399',
      borderWidth: 2,
      borderRadius: 6,
      borderSkipped: false,
      fill: true,
      tension: 0.4,
      pointRadius: 4,
      pointBackgroundColor: '#34d399'
    });
  }

  drawerTrendChart = new Chart(canvas, {
    type: chartType,
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { intersect: false, mode: 'index' },
      plugins: {
        legend: { labels: { color: '#9494a6', usePointStyle: true, padding: 16 } },
        tooltip: {
          backgroundColor: 'rgba(18,18,32,0.96)',
          borderColor: 'rgba(99,102,241,0.3)',
          borderWidth: 1,
          callbacks: {
            label: ctx => {
              let label = ` ¥${ctx.raw.toFixed(2)}`;
              if (ctx.datasetIndex === 0 && ctx.raw > threshold && threshold > 0) {
                label += ' ⚡异常高';
              }
              return label;
            }
          }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          grid: { color: 'rgba(255,255,255,0.05)' },
          ticks: { color: '#6b7394', callback: v => '¥' + v }
        },
        x: {
          grid: { display: false },
          ticks: { color: '#6b7394', maxTicksLimit: 12 }
        }
      }
    }
  });

  // Update trend summary below the chart
  const body = document.getElementById('drawerBody');
  const existingSummary = body.querySelector('.drawer-trend-summary');
  if (existingSummary) existingSummary.remove();

  if (nonZero.length > 0) {
    const maxVal = Math.max(...expenseData);
    const minVal = Math.min(...nonZero);
    const anomalyCount = expenseData.filter(v => v > threshold && threshold > 0).length;
    const summaryDiv = document.createElement('div');
    summaryDiv.className = 'drawer-trend-summary';
    summaryDiv.innerHTML = `
      <div class="drawer-trend-stats">
        <div class="drawer-trend-stat">
          <span class="drawer-trend-stat-label">最高</span>
          <span class="drawer-trend-stat-value expense">¥${maxVal.toFixed(2)}</span>
        </div>
        <div class="drawer-trend-stat">
          <span class="drawer-trend-stat-label">最低</span>
          <span class="drawer-trend-stat-value">¥${minVal.toFixed(2)}</span>
        </div>
        <div class="drawer-trend-stat">
          <span class="drawer-trend-stat-label">日均</span>
          <span class="drawer-trend-stat-value">¥${avg.toFixed(2)}</span>
        </div>
        ${anomalyCount > 0 ? `
        <div class="drawer-trend-stat">
          <span class="drawer-trend-stat-label">异常</span>
          <span class="drawer-trend-stat-value" style="color:var(--warning);">${anomalyCount}天</span>
        </div>
        ` : ''}
      </div>
    `;
    const chartWrap = body.querySelector('.drawer-chart-wrap');
    if (chartWrap) chartWrap.after(summaryDiv);
  }
}

function destroyDrawerCharts() {
  if (drawerTrendChart) { drawerTrendChart.destroy(); drawerTrendChart = null; }
}

// ============================================================
// Tab 3: AI Analysis
// ============================================================

function renderDrawerAITab() {
  const body = document.getElementById('drawerBody');

  let stats, label;
  if (drawerState.mode === 'week') {
    stats = getWeekStats(drawerState.weekStart, drawerState.weekEnd);
    label = drawerState.weekStart + ' ~ ' + drawerState.weekEnd;
  } else {
    stats = getMonthStats(drawerState.monthStr);
    label = drawerState.monthStr;
  }

  // Build comparison data
  let comparison = null;
  if (drawerState.mode === 'week') {
    const prevRange = getRelativeWeek(drawerState.periodOffset - 1);
    const prevStats = getWeekStats(prevRange.weekStart, prevRange.weekEnd);
    comparison = buildComparison(stats, prevStats, 'week');
  } else {
    const prevRange = getRelativeMonth(drawerState.periodOffset - 1);
    const prevStats = getMonthStats(prevRange.monthStr);
    comparison = buildComparison(stats, prevStats, 'month');
  }

  // Use enhanced AI analysis
  const budgetAnalysis = drawerState.mode === 'month'
    ? getBudgetAnalysis(drawerState.monthStr)
    : null;

  const analysis = analyzeContext({
    mode: drawerState.mode,
    stats,
    comparison,
    budget: budgetAnalysis
  });

  const catEntries = Object.entries(stats.categorySummary || {}).sort((a, b) => b[1].amount - a[1].amount);

  body.innerHTML = `
    <!-- AI Summary -->
    <div class="drawer-ai-summary">
      <div class="drawer-ai-icon">🤖</div>
      <div class="drawer-ai-summary-text">${analysis.summary}</div>
    </div>

    <!-- Insights -->
    ${analysis.insights.length > 0 ? `
    <div class="drawer-ai-section">
      <h4>📊 分析洞察</h4>
      ${analysis.insights.map(i => `
        <div class="drawer-ai-insight-item ${i.type || 'info'}">
          <span class="drawer-ai-insight-icon">${i.icon}</span>
          <span>${i.text}</span>
        </div>
      `).join('')}
    </div>
    ` : ''}

    <!-- Warnings -->
    ${analysis.warnings.length > 0 ? `
    <div class="drawer-ai-section">
      <h4>⚠️ 提醒</h4>
      ${analysis.warnings.map(w => `
        <div class="drawer-ai-insight-item ${w.type || 'warning'}">
          <span class="drawer-ai-insight-icon">${w.icon}</span>
          <span>${w.text}</span>
        </div>
      `).join('')}
    </div>
    ` : ''}

    <!-- Suggestions -->
    ${analysis.suggestions.length > 0 ? `
    <div class="drawer-ai-section">
      <h4>💡 建议</h4>
      ${analysis.suggestions.map(s => `
        <div class="drawer-ai-insight-item tip">
          <span class="drawer-ai-insight-icon">${s.icon}</span>
          <span>${s.text}</span>
        </div>
      `).join('')}
    </div>
    ` : ''}

    <!-- Category Breakdown -->
    ${catEntries.length > 0 ? `
    <div class="drawer-ai-cats">
      <h4>📊 分类占比</h4>
      ${catEntries.map(([cat, data]) => {
        const ratio = stats.totalExpense > 0 ? (data.amount / stats.totalExpense * 100) : 0;
        let barCls = '';
        if (ratio > 50) barCls = 'danger';
        else if (ratio > 30) barCls = 'warning';
        return `
        <div class="drawer-ai-cat-row">
          <span>${getCategoryEmoji(cat)} ${cat}</span>
          <div class="drawer-ai-cat-bar-track"><div class="drawer-ai-cat-bar-fill ${barCls}" style="width:${ratio.toFixed(0)}%"></div></div>
          <span>${ratio.toFixed(0)}%</span>
        </div>
        `;
      }).join('')}
    </div>
    ` : ''}

    <!-- Spending Patterns -->
    ${stats.totalExpense > 0 ? (() => {
      const records = getRecords().filter(r => {
        if (drawerState.mode === 'week') return r.date >= drawerState.weekStart && r.date <= drawerState.weekEnd;
        return r.date && r.date.startsWith(drawerState.monthStr);
      });
      const patterns = detectSpendingPatterns(records, drawerState.mode === 'week' ? 7 : 30);
      return patterns.length > 0 ? `
      <div class="drawer-ai-section" style="margin-top:12px;">
        <h4>🔍 消费模式</h4>
        ${patterns.map(p => `
          <div class="drawer-ai-insight-item ${p.severity}">
            <span class="drawer-ai-insight-icon">📌</span>
            <div>
              <div style="font-weight:600;font-size:0.76rem;">${p.pattern}</div>
              <div style="font-size:0.7rem;color:var(--text-muted);">${p.suggestion}</div>
            </div>
          </div>
        `).join('')}
      </div>
      ` : '';
    })() : ''}
  `;
}

// ============================================================
// Tab 4: Budget Analysis
// ============================================================

function renderDrawerBudgetTab() {
  const body = document.getElementById('drawerBody');
  const analysis = getBudgetAnalysis(drawerState.monthStr);
  const catBudgets = getCategoryBudgets();
  const categories = getCategories().filter(c => c.name !== '其他' && c.name !== '收入');

  // Calculate remaining days and daily allowance
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysLeft = daysInMonth - now.getDate() + 1;
  const dailyAllowance = daysLeft > 0 && analysis.totalRemaining > 0
    ? analysis.totalRemaining / daysLeft
    : 0;

  // AI saving suggestions
  const catBreakdown = {};
  analysis.categoryAnalysis.forEach(c => { catBreakdown[c.category] = { amount: c.used, count: 0 }; });
  const savingSuggestions = analysis.totalBudget > 0
    ? generateSavingSuggestions(catBreakdown, analysis.totalBudget)
    : [];

  body.innerHTML = `
    <!-- Total Budget -->
    <div class="drawer-budget-section">
      <div class="drawer-budget-header">
        <h4>💰 月度总预算</h4>
        <button class="btn btn-sm btn-outline" onclick="showBudgetModal()">修改</button>
      </div>
      <div class="drawer-budget-total-card">
        <div class="drawer-budget-row">
          <span>已使用</span>
          <span class="expense">¥${analysis.totalUsed.toFixed(2)}</span>
        </div>
        <div class="budget-bar" style="margin:10px 0;">
          <div class="budget-fill ${analysis.totalUsage > 90 ? 'danger' : analysis.totalUsage > 70 ? 'warning' : 'safe'}"
               style="width:${Math.min(analysis.totalUsage, 100)}%"></div>
        </div>
        <div class="drawer-budget-row">
          <span>总预算</span>
          <span>¥${analysis.totalBudget.toFixed(2)}</span>
        </div>
        <div class="drawer-budget-row">
          <span>剩余</span>
          <span class="${analysis.totalRemaining >= 0 ? 'income' : 'expense'}">¥${analysis.totalRemaining.toFixed(2)}</span>
        </div>
        ${analysis.totalBudget > 0 ? `
        <div class="drawer-budget-row" style="margin-top:6px;padding-top:8px;border-top:1px solid var(--border-glass);">
          <span style="color:var(--text-muted);">剩余 ${daysLeft} 天</span>
          <span style="color:var(--accent-light);font-weight:600;">日均 ¥${dailyAllowance.toFixed(2)}</span>
        </div>
        ` : ''}
      </div>

      ${analysis.totalUsage > 100 ? `
      <div class="drawer-budget-alert danger">
        <span>🚨</span>
        <div>
          <div style="font-weight:600;">预算已超支 ¥${Math.abs(analysis.totalRemaining).toFixed(2)}</div>
          <div style="font-size:0.72rem;color:var(--text-muted);">建议减少非必要开支</div>
        </div>
      </div>
      ` : analysis.totalUsage > 80 ? `
      <div class="drawer-budget-alert warning">
        <span>⚡</span>
        <div>
          <div style="font-weight:600;">预算即将用完</div>
          <div style="font-size:0.72rem;color:var(--text-muted);">剩余 ${daysLeft} 天，日均可用 ¥${dailyAllowance.toFixed(2)}</div>
        </div>
      </div>
      ` : ''}
    </div>

    <!-- Category Budgets -->
    <div class="drawer-budget-section">
      <h4>📂 分类预算</h4>
      ${categories.map(cat => {
        const b = catBudgets[cat.name] || 0;
        const used = analysis.categoryAnalysis.find(a => a.category === cat.name);
        const usedAmt = used ? used.used : 0;
        const usage = b > 0 ? (usedAmt / b * 100) : 0;
        const status = usage > 100 ? 'danger' : usage > 80 ? 'warning' : 'safe';
        const overBudget = b > 0 && usedAmt > b ? `超 ¥${(usedAmt - b).toFixed(0)}` : '';
        const remaining = b > 0 ? `剩 ¥${Math.max(b - usedAmt, 0).toFixed(0)}` : '';
        return `
        <div class="drawer-budget-cat-row">
          <div class="drawer-budget-cat-header">
            <span>${cat.emoji} ${cat.name}</span>
            <span class="drawer-budget-cat-used ${usage > 100 ? 'expense' : ''}">已用 ¥${usedAmt.toFixed(0)}</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <input type="number" class="drawer-budget-input" id="budget_input_${cat.name}"
                   value="${b || ''}" placeholder="设置预算"
                   onchange="updateCatBudget('${cat.name}', this.value)">
            <span style="font-size:var(--text-xs);color:var(--text-muted);white-space:nowrap;">/ 月</span>
          </div>
          ${b > 0 ? `
          <div class="budget-bar" style="margin-top:6px;">
            <div class="budget-fill ${status}" style="width:${Math.min(usage, 100)}%"></div>
          </div>
          <div style="display:flex;justify-content:space-between;margin-top:4px;">
            <span style="font-size:var(--text-xs);color:var(--text-muted);">${remaining}</span>
            ${overBudget ? `<span style="font-size:var(--text-xs);color:var(--expense);font-weight:600;">⚠️ ${overBudget}</span>` : ''}
          </div>
          ` : '<div style="font-size:0.68rem;color:var(--text-muted);margin-top:4px;">未设置预算</div>'}
        </div>`;
      }).join('')}
      <button class="btn btn-sm btn-outline" style="margin-top:12px;" onclick="saveAllCatBudgets()">保存全部分类预算</button>
    </div>

    <!-- AI Saving Suggestions -->
    ${savingSuggestions.length > 0 ? `
    <div class="drawer-budget-section">
      <h4>💡 AI 省钱分析</h4>
      ${savingSuggestions.map(s => `
        <div class="drawer-ai-insight-item tip" style="margin-bottom:6px;">
          <span>💰</span>
          <span style="font-size:0.76rem;">${s.suggestion}</span>
        </div>
      `).join('')}
    </div>
    ` : ''}
  `;
}

function updateCatBudget(cat, value) {
  const amount = parseFloat(value);
  if (!isNaN(amount) && amount >= 0) {
    setCategoryBudget(cat, amount);
  }
}

function saveAllCatBudgets() {
  const categories = getCategories().filter(c => c.name !== '其他' && c.name !== '收入');
  const budgets = {};
  categories.forEach(cat => {
    const input = document.getElementById('budget_input_' + cat.name);
    if (input && input.value) {
      const v = parseFloat(input.value);
      if (!isNaN(v) && v > 0) budgets[cat.name] = v;
    }
  });
  saveCategoryBudgets(budgets);
  showToast('分类预算已保存', 'success');
  renderDrawerBudgetTab();
}
