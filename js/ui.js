/**
 * ui.js - UI 渲染模块
 * 负责动态生成 HTML、渲染列表、弹窗等 UI 交互
 *
 * 分类体系由 ai.js 中的 CATEGORY_TREE 和 getCategoryEmoji() 定义。
 * CATEGORY_OPTIONS 供下拉框使用，定义在 main.js。
 */

/**
 * 获取某分类的子分类列表（含"其他"的自定义项）
 * 包装 ai.js 的 getSubCategoriesFor，确保 ui.js 不依赖 ai.js 的内部变量。
 * @param {string} cat
 * @returns {string[]}
 */
function getSubs(cat) {
  return getSubCategoriesFor(cat);
}

/**
 * 获取类型对应的样式类名
 * @param {string} type - 'income' 或 'expense'
 * @returns {string}
 */
function getTypeClass(type) {
  return type === 'income' ? 'income' : 'expense';
}

/**
 * 获取类型的中文标签
 * @param {string} type - 'income' 或 'expense'
 * @returns {string}
 */
function getTypeLabel(type) {
  return type === 'income' ? '收入' : '支出';
}

/**
 * 格式化金额显示
 * @param {number} amount - 金额
 * @param {string} type - 'income' 或 'expense'
 * @returns {string}
 */
function formatAmount(amount, type) {
  const prefix = type === 'income' ? '+' : '-';
  return `${prefix}¥${amount.toFixed(2)}`;
}

/**
 * 格式化日期为友好的中文格式
 * @param {string} dateStr - "YYYY-MM-DD"
 * @returns {string}
 */
function formatDate(dateStr) {
  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

  if (dateStr === today) return '今天';
  if (dateStr === yesterday) return '昨天';

  const d = new Date(dateStr);
  const month = d.getMonth() + 1;
  const day = d.getDate();
  const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const weekDay = weekDays[d.getDay()];

  return `${month}月${day}日 ${weekDay}`;
}

/**
 * 渲染单条记录卡片
 * @param {Object} record - 账单记录
 * @returns {string} HTML 字符串
 */
function renderRecordCard(record) {
  const typeClass = getTypeClass(record.type);
  const amountStr = formatAmount(record.amount, record.type);
  const dateStr = formatDate(record.date);
  const emoji = getCategoryEmoji(record.category);

  return `
    <div class="record-card ${typeClass}" data-id="${record.id}">
      <div class="record-left">
        <div class="record-icon">${emoji}</div>
        <div class="record-info">
          <div class="record-category">${record.category || '其他'}</div>
          <div class="record-note">${record.note || '无备注'}</div>
          <div class="record-meta">
            <span class="record-sub">${record.subCategory || ''}</span>
            <span class="record-date">${dateStr}</span>
          </div>
        </div>
      </div>
      <div class="record-right">
        <div class="record-amount ${typeClass}">${amountStr}</div>
        <button class="btn-delete" onclick="handleDelete('${record.id}')" title="删除记录">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14"/>
          </svg>
        </button>
      </div>
    </div>
  `;
}

/**
 * 渲染记录列表
 * @param {Array} records - 记录数组
 * @param {string} containerId - 容器元素 ID
 */
function renderRecordList(records, containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  if (records.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📝</div>
        <div class="empty-text">暂无记录</div>
        <div class="empty-hint">点击右下角 + 按钮添加一笔记录吧！</div>
      </div>
    `;
    return;
  }

  // 按日期分组
  const groups = {};
  records.forEach(r => {
    if (!groups[r.date]) groups[r.date] = [];
    groups[r.date].push(r);
  });

  let html = '';
  for (const [date, items] of Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]))) {
    // 计算当日小计
    const dayIncome = items.filter(r => r.type === 'income').reduce((s, r) => s + r.amount, 0);
    const dayExpense = items.filter(r => r.type === 'expense').reduce((s, r) => s + r.amount, 0);

    html += `
      <div class="date-group">
        <div class="date-header">
          <span class="date-label">${formatDate(date)}</span>
          <span class="date-summary">
            ${dayExpense > 0 ? `<span class="expense">支出 ¥${dayExpense.toFixed(2)}</span>` : ''}
            ${dayIncome > 0 ? `<span class="income">收入 ¥${dayIncome.toFixed(2)}</span>` : ''}
          </span>
        </div>
        ${items.map(renderRecordCard).join('')}
      </div>
    `;
  }

  container.innerHTML = html;
}

/**
 * 显示 Toast 消息
 * @param {string} message - 消息内容
 * @param {string} type - 'success' | 'error' | 'warning' | 'info'
 * @param {number} duration - 显示时长(ms)
 */
function showToast(message, type = 'info', duration = 2500) {
  // 移除已有的 toast
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  const icons = {
    success: '✅',
    error: '❌',
    warning: '⚠️',
    info: 'ℹ️'
  };

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span class="toast-icon">${icons[type] || icons.info}</span> ${message}`;
  document.body.appendChild(toast);

  // 触发动画
  setTimeout(() => toast.classList.add('show'), 10);

  // 自动消失
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

/**
 * 显示确认对话框
 * @param {string} message - 确认消息
 * @returns {Promise<boolean>} 用户选择
 */
function showConfirm(message) {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal confirm-modal">
        <div class="modal-icon">🤔</div>
        <div class="modal-message">${message}</div>
        <div class="modal-actions">
          <button class="btn btn-outline" id="confirmCancel">取消</button>
          <button class="btn btn-danger" id="confirmOk">确认删除</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    overlay.querySelector('#confirmCancel').onclick = () => {
      overlay.remove();
      resolve(false);
    };
    overlay.querySelector('#confirmOk').onclick = () => {
      overlay.remove();
      resolve(true);
    };
    overlay.onclick = (e) => {
      if (e.target === overlay) { overlay.remove(); resolve(false); }
    };
  });
}

/**
 * 显示消费报告弹窗
 * @param {Object} report - 报告数据
 */
function showReportModal(report) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';

  const categoriesHtml = report.categoryBreakdown
    .map((c, i) => `
      <div class="report-category-item">
        <span class="report-cat-emoji">${c.emoji}</span>
        <span class="report-cat-name">${c.name}</span>
        <span class="report-cat-amount">¥${c.amount.toFixed(2)}</span>
        <span class="report-cat-ratio">${(c.ratio * 100).toFixed(1)}%</span>
        <div class="report-cat-bar">
          <div class="report-cat-fill" style="width:${c.ratio * 100}%; background:${['#FF6384','#36A2EB','#FFCE56','#4BC0C0','#9966FF','#FF9F40'][i % 6]}"></div>
        </div>
      </div>
    `).join('');

  const tipsHtml = report.habits.tips.length > 0
    ? report.habits.tips.map(t => `
        <div class="report-tip-item tip-${t.type}">
          <span class="tip-icon">${t.icon}</span>
          <div class="tip-content">
            <div class="tip-title">${t.title}</div>
            <div class="tip-text">${t.content}</div>
          </div>
        </div>
      `).join('')
    : '<div class="empty-state"><div class="empty-text">暂无建议</div></div>';

  const alertsHtml = report.habits.alerts.length > 0
    ? report.habits.alerts.map(a => `
        <div class="report-alert-item alert-${a.type}">
          <span class="alert-icon">${a.icon}</span>
          <div class="alert-content">
            <div class="alert-title">${a.title}</div>
            <div class="alert-text">${a.content}</div>
          </div>
        </div>
      `).join('')
    : '<div class="empty-state"><div class="empty-text">暂无提醒，一切正常 🎉</div></div>';

  overlay.innerHTML = `
    <div class="modal report-modal">
      <div class="modal-header">
        <h2>📊 ${report.month} 消费报告</h2>
        <button class="modal-close" id="closeReport">&times;</button>
      </div>
      <div class="modal-body">
        <!-- 评级卡片 -->
        <div class="report-grade-card">
          <div class="grade-emoji">${report.gradeEmoji}</div>
          <div class="grade-letter">${report.grade}</div>
          <div class="grade-comment">${report.gradeComment}</div>
        </div>

        <!-- 概览数据 -->
        <div class="report-overview">
          <div class="report-stat">
            <div class="stat-label">总支出</div>
            <div class="stat-value expense">-¥${report.totalExpense.toFixed(2)}</div>
          </div>
          <div class="report-stat">
            <div class="stat-label">总收入</div>
            <div class="stat-value income">+¥${report.totalIncome.toFixed(2)}</div>
          </div>
          <div class="report-stat">
            <div class="stat-label">结余</div>
            <div class="stat-value ${report.balance >= 0 ? 'income' : 'expense'}">${report.balance >= 0 ? '+' : ''}¥${report.balance.toFixed(2)}</div>
          </div>
          <div class="report-stat">
            <div class="stat-label">储蓄率</div>
            <div class="stat-value">${report.savingsRate.toFixed(1)}%</div>
          </div>
        </div>

        <!-- 分类明细 -->
        <div class="report-section">
          <h3>📋 分类明细</h3>
          ${categoriesHtml}
        </div>

        <!-- AI 分析 -->
        <div class="report-section">
          <h3>🤖 AI 消费分析</h3>
          <div class="report-summary">${report.habits.summary}</div>
        </div>

        <!-- 智能提醒 -->
        <div class="report-section">
          <h3>🔔 智能提醒</h3>
          ${alertsHtml}
        </div>

        <!-- 智能建议 -->
        <div class="report-section">
          <h3>💡 消费建议</h3>
          ${tipsHtml}
        </div>

        <!-- 每日趋势图 -->
        <div class="report-section">
          <h3>📈 每日消费趋势</h3>
          <div class="chart-container">
            <canvas id="reportTrendChart"></canvas>
          </div>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  // 关闭按钮
  overlay.querySelector('#closeReport').onclick = () => overlay.remove();
  overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };

  // 渲染报告中的趋势图
  setTimeout(() => {
    const monthPrefix = report.month;
    const monthRecords = getRecords().filter(r => r.type === 'expense' && r.date && r.date.startsWith(monthPrefix));
    const dailyData = {};
    monthRecords.forEach(r => {
      dailyData[r.date] = (dailyData[r.date] || 0) + r.amount;
    });
    renderDailyTrendChart('reportTrendChart', dailyData);
  }, 200);
}

/**
 * 渲染 AI 分析面板（首页底部）
 * @param {Object} habits - analyzeHabits() 的返回结果
 */
function renderAIPanel(habits) {
  const container = document.getElementById('aiTipsContainer');
  if (!container) return;

  let html = '';

  // 摘要
  html += `<div class="ai-summary">🤖 ${habits.summary}</div>`;

  // 提醒
  if (habits.alerts.length > 0) {
    html += '<div class="ai-section-title">🔔 智能提醒</div>';
    habits.alerts.forEach(a => {
      html += `
        <div class="ai-alert-card alert-${a.type}">
          <span class="ai-alert-icon">${a.icon}</span>
          <div>
            <div class="ai-alert-title">${a.title}</div>
            <div class="ai-alert-text">${a.content}</div>
          </div>
        </div>
      `;
    });
  }

  // 建议
  if (habits.tips.length > 0) {
    html += '<div class="ai-section-title">💡 消费建议</div>';
    habits.tips.forEach(t => {
      html += `
        <div class="ai-tip-card tip-${t.type}">
          <span class="ai-tip-icon">${t.icon}</span>
          <div class="ai-tip-content">
            <div class="ai-tip-title">${t.title}</div>
            <div class="ai-tip-text">${t.content}</div>
          </div>
        </div>
      `;
    });
  }

  container.innerHTML = html;
}

/**
 * 更新首页统计数据
 */
function updateDashboardStats() {
  const monthExpense = getMonthExpense();
  const monthIncome = getMonthIncome();
  const weekExpense = getWeekExpense();
  const weekIncome = getWeekIncome();

  const weekExpenseEl = document.getElementById('weekExpense');
  const weekIncomeEl = document.getElementById('weekIncome');
  const monthExpenseEl = document.getElementById('monthExpense');
  const monthIncomeEl = document.getElementById('monthIncome');

  if (weekExpenseEl) weekExpenseEl.textContent = '¥' + weekExpense.toFixed(2);
  if (weekIncomeEl) weekIncomeEl.textContent = '¥' + weekIncome.toFixed(2);
  if (monthExpenseEl) monthExpenseEl.textContent = '¥' + monthExpense.toFixed(2);
  if (monthIncomeEl) monthIncomeEl.textContent = '¥' + monthIncome.toFixed(2);

  updateBudgetProgress(monthExpense);
}

/**
 * 更新预算进度条
 * @param {number} monthExpense - 本月支出
 */
function updateBudgetProgress(monthExpense) {
  const budget = getMonthlyBudget();
  const progressContainer = document.getElementById('budgetProgress');
  if (!progressContainer) return;

  if (budget <= 0) {
    progressContainer.innerHTML = `<div class="budget-empty-state" onclick="showBudgetModal()">设置月度预算 →</div>`;
    return;
  }

  const percent = Math.min((monthExpense / budget) * 100, 100);
  let cls = 'safe', txt = '充裕';
  if (percent > 90) { cls = 'danger'; txt = '告急'; }
  else if (percent > 70) { cls = 'warning'; txt = '注意'; }
  else if (percent > 50) { cls = 'caution'; txt = '正常'; }

  progressContainer.innerHTML = `
    <div class="budget-header-row">
      <span>月度预算</span>
      <span class="budget-badge ${cls}">${txt}</span>
    </div>
    <div class="budget-bar"><div class="budget-fill ${cls}" style="width:${percent}%"></div></div>
    <div class="budget-foot">
      <span>已用 ¥${monthExpense.toFixed(0)} / ¥${budget.toFixed(0)}</span>
      <span class="budget-edit-link" onclick="showBudgetModal()">修改</span>
    </div>
  `;
}

/**
 * 显示预算设置弹窗
 */
function showBudgetModal() {
  const currentBudget = getMonthlyBudget();

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal budget-modal">
      <div class="modal-header">
        <h3>💰 设置月度预算</h3>
        <button class="modal-close" id="closeBudget">&times;</button>
      </div>
      <div class="modal-body">
        <p class="budget-hint">设定月度预算后，AI 会在你超支时及时提醒。</p>
        <div class="budget-input-group">
          <span class="budget-currency">¥</span>
          <input type="number" id="budgetInput" class="budget-input" value="${currentBudget || ''}"
                 placeholder="输入月度预算金额" min="0" step="100">
        </div>
        <div class="budget-presets">
          <span class="preset-label">快捷设置：</span>
          <button class="btn btn-sm btn-outline" onclick="document.getElementById('budgetInput').value='1000'">¥1,000</button>
          <button class="btn btn-sm btn-outline" onclick="document.getElementById('budgetInput').value='1500'">¥1,500</button>
          <button class="btn btn-sm btn-outline" onclick="document.getElementById('budgetInput').value='2000'">¥2,000</button>
          <button class="btn btn-sm btn-outline" onclick="document.getElementById('budgetInput').value='3000'">¥3,000</button>
        </div>
        <div class="modal-actions">
          <button class="btn btn-outline" id="budgetCancel">取消</button>
          <button class="btn btn-primary" id="budgetSave">保存预算</button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  // 弹窗动画
  setTimeout(() => overlay.querySelector('.modal').classList.add('show'), 10);

  overlay.querySelector('#closeBudget').onclick = () => overlay.remove();
  overlay.querySelector('#budgetCancel').onclick = () => overlay.remove();
  overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };

  overlay.querySelector('#budgetSave').onclick = () => {
    const value = parseFloat(document.getElementById('budgetInput').value);
    if (isNaN(value) || value <= 0) {
      showToast('请输入有效的预算金额', 'error');
      return;
    }
    setMonthlyBudget(value);
    overlay.remove();
    updateBudgetProgress(getMonthExpense());
    showToast(`月度预算已设置为 ¥${value.toFixed(2)}`, 'success');
  };
}

/**
 * 显示添加记录弹窗
 * @param {string} defaultType - 默认类型 'expense' | 'income'
 */
function showAddRecordModal(defaultType = 'expense') {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'addRecordModal';
  const today = new Date().toISOString().split('T')[0];

  // 使用 main.js 的 CATEGORY_OPTIONS
  const cats = typeof CATEGORY_OPTIONS !== 'undefined' ? CATEGORY_OPTIONS.filter(c => c !== '其他') : ['三餐','加餐','娱乐','出行','生活缴费'];

  // 构建子分类选项（含自定义条目）
  const buildSubOptions = (cat) => {
    const subs = getSubs(cat);
    if (cat === '其他') {
      const customs = getCustomSubCategories();
      return [...subs, ...customs].map(s => `<option value="${s}">${s}</option>`).join('')
        + '<option value="__custom__">✏️ 自定义...</option>';
    }
    return subs.map(s => `<option value="${s}">${s}</option>`).join('');
  };

  overlay.innerHTML = `
    <div class="modal record-modal">
      <div class="modal-header">
        <h3>📝 添加记录</h3>
        <button class="modal-close" id="closeAddRecord">&times;</button>
      </div>
      <div class="modal-body">
        <div class="type-switch">
          <button class="type-btn expense ${defaultType==='expense'?'active':''}" data-type="expense">💸 支出</button>
          <button class="type-btn income ${defaultType==='income'?'active':''}" data-type="income">💰 收入</button>
        </div>
        <div class="form-group">
          <label>金额</label>
          <div class="amount-input-group"><span class="amount-currency">¥</span><input type="number" id="recordAmount" class="amount-input" placeholder="0.00" min="0.01" step="0.01" required></div>
        </div>

        <!-- 一级分类 -->
        <div class="form-group" id="categoryGroup">
          <label>一级分类</label>
          <div class="category-grid" id="categoryGrid">
            ${cats.map(cat => `<div class="category-chip-btn" data-category="${cat}"><span class="chip-btn-emoji">${getCategoryEmoji(cat)}</span>${cat}</div>`).join('')}
          </div>
          <input type="hidden" id="selectedCategory" value="三餐">
        </div>

        <!-- 子分类 -->
        <div class="form-group" id="subCategoryGroup">
          <label>子分类</label>
          <select id="recordSubCategory" class="form-select">${buildSubOptions('三餐')}</select>
          <input type="text" id="customSubInput" class="form-input" placeholder="输入自定义子分类..." style="display:none;margin-top:6px;">
        </div>

        <div class="form-group">
          <label>备注（AI 将根据备注自动识别）</label>
          <input type="text" id="recordNote" class="form-input" placeholder="例：美团外卖、瑞幸咖啡..." oninput="handleNoteInput(this.value)">
          <div class="ai-suggestion" id="aiSuggestion" style="display:none;"></div>
        </div>
        <div class="form-group"><label>日期</label><input type="date" id="recordDate" class="form-input" value="${today}"></div>
        <button class="btn btn-primary btn-block" id="saveRecord">保存记录</button>
      </div>
    </div>`;

  document.body.appendChild(overlay);

  // 类型切换
  const typeBtns = overlay.querySelectorAll('.type-btn');
  const catGroup = overlay.querySelector('#categoryGroup');
  const subGroup = overlay.querySelector('#subCategoryGroup');
  let currentType = defaultType;

  typeBtns.forEach(btn => btn.addEventListener('click', () => {
    typeBtns.forEach(b => b.classList.remove('active')); btn.classList.add('active');
    currentType = btn.dataset.type;
    const isIncome = currentType === 'income';
    catGroup.style.display = isIncome ? 'none' : 'block';
    subGroup.style.display = isIncome ? 'none' : 'block';
  }));

  // 一级分类切换 → 更新子分类
  const chips = overlay.querySelectorAll('.category-chip-btn');
  const subSelect = overlay.querySelector('#recordSubCategory');
  const customInput = overlay.querySelector('#customSubInput');

  chips.forEach(chip => chip.addEventListener('click', () => {
    chips.forEach(c => c.classList.remove('active')); chip.classList.add('active');
    const cat = chip.dataset.category;
    overlay.querySelector('#selectedCategory').value = cat;
    subSelect.innerHTML = buildSubOptions(cat);
    customInput.style.display = 'none';
    subSelect.style.display = 'block';
  }));
  chips[0]?.classList.add('active');

  // 子分类选择 → "自定义..."触发输入框
  subSelect.addEventListener('change', () => {
    if (subSelect.value === '__custom__') {
      subSelect.style.display = 'none';
      customInput.style.display = 'block';
      customInput.focus();
    }
  });

  overlay.querySelector('#closeAddRecord').onclick = () => overlay.remove();
  overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };

  overlay.querySelector('#saveRecord').onclick = () => {
    const amount = parseFloat(overlay.querySelector('#recordAmount').value);
    const note = overlay.querySelector('#recordNote').value.trim();
    const date = overlay.querySelector('#recordDate').value;
    const category = overlay.querySelector('#selectedCategory')?.value || '其他';
    let sub = subSelect.value === '__custom__' ? customInput.value.trim() : (subSelect.value || '');

    if (isNaN(amount) || amount <= 0) { showToast('请输入有效金额', 'error'); return; }

    // 保存自定义子分类
    if (category === '其他' && sub && subSelect.value === '__custom__') {
      saveCustomSubCategory(sub);
    }

    addRecord({ type: currentType, category: currentType === 'income' ? '收入' : category, subCategory: currentType === 'income' ? '' : sub, amount, note, date });
    overlay.remove();
    showToast('记录添加成功！', 'success');
    refreshAll();
  };

  // AI 备注识别
  window.handleNoteInput = function(value) {
    if (!value || value.trim().length < 2) {
      const s = overlay.querySelector('#aiSuggestion'); if (s) s.style.display = 'none';
      return;
    }
    const result = autoCategorize(value);
    if (result.confidence > 0) {
      const chips = overlay.querySelectorAll('.category-chip-btn');
      chips.forEach(c => { c.classList.remove('active'); if (c.dataset.category === result.category) c.classList.add('active'); });
      overlay.querySelector('#selectedCategory').value = result.category;
      subSelect.innerHTML = buildSubOptions(result.category);
      if (result.subCategory) {
        for (const opt of subSelect.options) { if (opt.value === result.subCategory) { opt.selected = true; break; } }
      }
      const s = overlay.querySelector('#aiSuggestion');
      if (s) { s.style.display = 'block'; s.innerHTML = `🤖 AI 识别：<strong>${result.category} / ${result.subCategory || '未指定'}</strong>（${(result.confidence*100).toFixed(0)}%）`; }
    }
  };
}
