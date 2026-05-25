/**
 * charts.js - 图表渲染模块
 * 使用 Chart.js 库绘制消费统计图表
 */

// 图表实例引用
let categoryChart = null;
let trendChart = null;

// 图表配色方案
const CHART_COLORS = [
  '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0',
  '#9966FF', '#FF9F40', '#C9CBCF', '#7BC67E'
];

const CHART_COLORS_ALPHA = [
  'rgba(255,99,132,0.7)', 'rgba(54,162,235,0.7)', 'rgba(255,206,86,0.7)',
  'rgba(75,192,192,0.7)', 'rgba(153,102,255,0.7)', 'rgba(255,159,64,0.7)',
  'rgba(201,203,207,0.7)', 'rgba(123,198,126,0.7)'
];

/**
 * 渲染分类消费饼图
 * @param {string} canvasId - canvas 元素 ID
 * @param {Object} categoryData - { 分类名: 金额 }
 */
function renderCategoryPieChart(canvasId, categoryData) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  // 销毁旧图表
  if (categoryChart) categoryChart.destroy();

  const labels = Object.keys(categoryData);
  const values = Object.values(categoryData);

  if (labels.length === 0) {
    // 无数据时显示占位
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#999';
    ctx.textAlign = 'center';
    ctx.fillText('暂无消费数据', canvas.width / 2, canvas.height / 2);
    return;
  }

  // 获取分类对应的 emoji
  const emojis = labels.map(cat => {
    const config = getCategoryConfig()[cat];
    return config ? config.emoji : '📌';
  });

  categoryChart = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: labels.map((l, i) => `${emojis[i]} ${l}`),
      datasets: [{
        data: values,
        backgroundColor: CHART_COLORS_ALPHA.slice(0, labels.length),
        borderColor: CHART_COLORS.slice(0, labels.length),
        borderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            padding: 16,
            usePointStyle: true,
            font: { size: 12 }
          }
        },
        tooltip: {
          callbacks: {
            label: function(ctx) {
              const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
              const percent = ((ctx.raw / total) * 100).toFixed(1);
              return ` ¥${ctx.raw.toFixed(2)} (${percent}%)`;
            }
          }
        }
      }
    }
  });
}

/**
 * 渲染每日消费趋势折线图
 * @param {string} canvasId - canvas 元素 ID
 * @param {Object} dailyData - { 日期: 金额 }
 */
function renderDailyTrendChart(canvasId, dailyData) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  if (trendChart) trendChart.destroy();

  const sorted = Object.entries(dailyData).sort((a, b) => a[0].localeCompare(b[0]));
  const labels = sorted.map(([date]) => date.substring(5)); // "MM-DD"
  const values = sorted.map(([, amount]) => amount);

  if (labels.length === 0) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#999';
    ctx.textAlign = 'center';
    ctx.fillText('暂无消费数据', canvas.width / 2, canvas.height / 2);
    return;
  }

  trendChart = new Chart(canvas, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: '每日支出',
        data: values,
        borderColor: '#FF6384',
        backgroundColor: 'rgba(255,99,132,0.1)',
        fill: true,
        tension: 0.4,
        pointRadius: 4,
        pointBackgroundColor: '#FF6384',
        pointBorderColor: '#fff',
        pointBorderWidth: 2,
        pointHoverRadius: 7
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: function(ctx) {
              return ` ¥${ctx.raw.toFixed(2)}`;
            }
          }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            callback: function(value) {
              return '¥' + value;
            }
          }
        },
        x: {
          ticks: {
            maxTicksLimit: 10,
            font: { size: 10 }
          }
        }
      }
    }
  });
}

/**
 * 渲染月度分类柱状图
 * @param {string} canvasId - canvas 元素 ID
 * @param {Object} categoryData - { 分类名: 金额 }
 */
function renderCategoryBarChart(canvasId, categoryData) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const labels = Object.keys(categoryData);
  const values = Object.values(categoryData);

  if (labels.length === 0) return;

  // 获取分类对应的 emoji
  const emojis = labels.map(cat => {
    const config = getCategoryConfig()[cat];
    return config ? config.emoji : '📌';
  });

  new Chart(canvas, {
    type: 'bar',
    data: {
      labels: labels.map((l, i) => `${emojis[i]} ${l}`),
      datasets: [{
        label: '消费金额',
        data: values,
        backgroundColor: CHART_COLORS_ALPHA.slice(0, labels.length),
        borderColor: CHART_COLORS.slice(0, labels.length),
        borderWidth: 2,
        borderRadius: 8,
        borderSkipped: false
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: function(ctx) {
              return ` ¥${ctx.raw.toFixed(2)}`;
            }
          }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            callback: function(value) {
              return '¥' + value;
            }
          }
        }
      }
    }
  });
}

/**
 * 销毁所有图表
 */
function destroyAllCharts() {
  if (categoryChart) { categoryChart.destroy(); categoryChart = null; }
  if (trendChart) { trendChart.destroy(); trendChart = null; }
}

/**
 * 刷新所有图表
 */
function refreshAllCharts() {
  const categoryData = getCategoryExpenses();
  renderCategoryPieChart('categoryPieChart', categoryData);

  // 每日趋势图
  const monthPrefix = new Date().toISOString().substring(0, 7);
  const monthRecords = getRecords().filter(r => r.type === 'expense' && r.date && r.date.startsWith(monthPrefix));
  const dailyData = {};
  monthRecords.forEach(r => {
    dailyData[r.date] = (dailyData[r.date] || 0) + r.amount;
  });
  renderDailyTrendChart('dailyTrendChart', dailyData);
}

/**
 * 渲染本周消费趋势柱状图（周一~周日）
 * @param {string} canvasId
 */
function renderWeeklyTrendChart(canvasId) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const monStr = (() => {
    const now = new Date();
    const day = now.getDay();
    const offset = day === 0 ? -6 : 1 - day;
    const mon = new Date(now);
    mon.setDate(now.getDate() + offset);
    return mon.toISOString().split('T')[0];
  })();

  const weekDays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  const labels = [];
  const values = [];
  const incomes = [];

  for (let i = 0; i < 7; i++) {
    const d = new Date(monStr);
    d.setDate(d.getDate() + i);
    const ds = d.toISOString().split('T')[0];
    labels.push(weekDays[i]);

    const dayRecords = getRecords().filter(r => r.date === ds);
    values.push(dayRecords.filter(r => r.type === 'expense').reduce((s, r) => s + r.amount, 0));
    incomes.push(dayRecords.filter(r => r.type === 'income').reduce((s, r) => s + r.amount, 0));
  }

  // 销毁旧图表
  if (canvas._chartInstance) { canvas._chartInstance.destroy(); }

  canvas._chartInstance = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: '支出',
          data: values,
          backgroundColor: 'rgba(248,113,113,0.6)',
          borderColor: '#f87171',
          borderWidth: 1.5,
          borderRadius: 6,
          borderSkipped: false
        },
        {
          label: '收入',
          data: incomes,
          backgroundColor: 'rgba(52,211,153,0.5)',
          borderColor: '#34d399',
          borderWidth: 1.5,
          borderRadius: 6,
          borderSkipped: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: '#a0aecf', usePointStyle: true, padding: 16 } },
        tooltip: { callbacks: { label: ctx => ` ¥${ctx.raw.toFixed(2)}` } }
      },
      scales: {
        y: { beginAtZero: true, ticks: { color: '#6b7394', callback: v => '¥' + v }, grid: { color: 'rgba(120,140,220,0.08)' } },
        x: { ticks: { color: '#6b7394' }, grid: { display: false } }
      }
    }
  });
}

/**
 * 渲染月度支出对比图（近 6 个月）
 * @param {string} canvasId
 */
function renderMonthlyCompareChart(canvasId) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  // 生成近 6 个月标签
  const months = [];
  const monthValues = [];
  const now = new Date();

  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const m = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    months.push(m);
    monthValues.push(getRecords()
      .filter(r => r.type === 'expense' && r.date && r.date.startsWith(m))
      .reduce((s, r) => s + r.amount, 0)
    );
  }

  if (canvas._chartInstance) { canvas._chartInstance.destroy(); }

  canvas._chartInstance = new Chart(canvas, {
    type: 'line',
    data: {
      labels: months,
      datasets: [{
        label: '月支出',
        data: monthValues,
        borderColor: '#a78bfa',
        backgroundColor: 'rgba(167,139,250,0.1)',
        fill: true,
        tension: 0.4,
        pointRadius: 5,
        pointBackgroundColor: '#a78bfa',
        pointBorderColor: '#fff',
        pointBorderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: '#a0aecf', usePointStyle: true } },
        tooltip: { callbacks: { label: ctx => ` ¥${ctx.raw.toFixed(2)}` } }
      },
      scales: {
        y: { beginAtZero: true, ticks: { color: '#6b7394', callback: v => '¥' + v }, grid: { color: 'rgba(120,140,220,0.08)' } },
        x: { ticks: { color: '#6b7394' }, grid: { display: false } }
      }
    }
  });
}

/**
 * 刷新所有新增图表（周趋势 + 月对比）
 */
function refreshBillCharts() {
  renderWeeklyTrendChart('weeklyTrendChart');
  renderMonthlyCompareChart('monthlyCompareChart');
}
