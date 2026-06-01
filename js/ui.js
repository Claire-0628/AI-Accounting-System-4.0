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
  const tagsHtml = (record.tags && record.tags.length > 0)
    ? `<div class="record-tags">${record.tags.map(t => `<span class="record-tag">#${t}</span>`).join('')}</div>`
    : '';

  return `
    <div class="record-card ${typeClass}" data-id="${record.id}">
      <div class="record-left">
        <div class="record-icon">${emoji}</div>
        <div class="record-info">
          <div class="record-category">${record.category || '其他'}</div>
          <div class="record-note">${record.note || '无备注'}</div>
          ${tagsHtml}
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
        <div class="date-group-header">
          <span class="date-group-label">${formatDate(date)}</span>
          <span class="date-group-summary">
            ${dayExpense > 0 ? `<span style="color:var(--expense)">支出 ¥${dayExpense.toFixed(2)}</span>` : ''}
            ${dayIncome > 0 ? `<span style="color:var(--income)">收入 ¥${dayIncome.toFixed(2)}</span>` : ''}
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
 * 数字滚动动画 — countUp
 * @param {HTMLElement} el - 目标元素
 * @param {number} target - 目标数值
 * @param {string} prefix - 前缀（如 '¥'）
 * @param {number} duration - 动画时长 ms
 */
function countUp(el, target, prefix, duration) {
  if (!el) return;
  const currentText = el.textContent.replace(/[^0-9.-]/g, '');
  const start = parseFloat(currentText) || 0;
  if (Math.abs(start - target) < 0.01) {
    el.textContent = prefix + target.toFixed(2);
    return;
  }
  const startTime = performance.now();
  const diff = target - start;

  // pop 动画
  el.classList.add('updating');
  setTimeout(() => el.classList.remove('updating'), 400);

  function step(now) {
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / duration, 1);
    // ease-out-expo
    const eased = progress >= 1 ? 1 : 1 - Math.pow(1 - progress, 3);
    const current = start + diff * eased;
    el.textContent = prefix + current.toFixed(2);
    if (progress < 1) {
      requestAnimationFrame(step);
    }
  }
  requestAnimationFrame(step);
}

/**
 * 更新首页统计数据（含数字滚动动画）
 */
function updateDashboardStats() {
  const monthExpense = getMonthExpense();
  const monthIncome = getMonthIncome();
  const weekExpense = getWeekExpense();
  const weekIncome = getWeekIncome();

  countUp(document.getElementById('weekExpense'), weekExpense, '¥', 600);
  countUp(document.getElementById('weekIncome'), weekIncome, '¥', 600);
  countUp(document.getElementById('monthExpense'), monthExpense, '¥', 600);
  countUp(document.getElementById('monthIncome'), monthIncome, '¥', 600);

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

  // Toast notification at thresholds (once per session)
  if (percent >= 100 && !window._budgetAlerted100) {
    window._budgetAlerted100 = true;
    setTimeout(() => showToast(`⚠️ 本月预算已用完！超出 ¥${(monthExpense - budget).toFixed(2)}`, 'error', 4000), 500);
  } else if (percent >= 80 && !window._budgetAlerted80) {
    window._budgetAlerted80 = true;
    setTimeout(() => showToast(`⚡ 本月预算已使用 ${percent.toFixed(0)}%，剩余 ¥${(budget - monthExpense).toFixed(2)}`, 'warning', 3500), 500);
  }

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
 * 显示分类管理弹窗（新增 / 编辑）
 * @param {Object} options
 * @param {string} [options.categoryName] - 编辑时传入旧名称
 * @param {string} [options.categoryEmoji] - 编辑时传入旧 emoji
 * @param {Function} onSave - 保存回调 ({ name, emoji })
 * @param {Function} [onDelete] - 删除回调（仅编辑模式）
 */
function showCategoryManageModal(options, onSave, onDelete) {
  const isEdit = !!options.categoryName;
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal cat-manage-modal">
      <div class="modal-header">
        <h3>${isEdit ? '✏️ 编辑分类' : '➕ 添加分类'}</h3>
        <button class="modal-close" id="closeCatManage">&times;</button>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label>分类名称</label>
          <input type="text" id="catNameInput" class="form-input" placeholder="输入分类名称" value="${escHtml(options.categoryName || '')}" maxlength="10">
        </div>
        <div class="form-group">
          <label>图标 Emoji</label>
          <div class="emoji-input-row">
            <input type="text" id="catEmojiInput" class="form-input" placeholder="📌" value="${options.categoryEmoji || ''}" maxlength="4">
            <div class="emoji-presets">
              <span class="emoji-preset" data-emoji="🍚">🍚</span>
              <span class="emoji-preset" data-emoji="🧋">🧋</span>
              <span class="emoji-preset" data-emoji="🎮">🎮</span>
              <span class="emoji-preset" data-emoji="🚌">🚌</span>
              <span class="emoji-preset" data-emoji="🏠">🏠</span>
              <span class="emoji-preset" data-emoji="📚">📚</span>
              <span class="emoji-preset" data-emoji="📌">📌</span>
              <span class="emoji-preset" data-emoji="💊">💊</span>
              <span class="emoji-preset" data-emoji="👗">👗</span>
              <span class="emoji-preset" data-emoji="🐱">🐱</span>
              <span class="emoji-preset" data-emoji="🎁">🎁</span>
              <span class="emoji-preset" data-emoji="💻">💻</span>
            </div>
          </div>
        </div>
        <div style="display:flex;gap:8px;margin-top:16px;">
          ${isEdit ? '<button class="btn btn-danger" id="catDeleteBtn" style="margin-right:auto;">🗑 删除</button>' : ''}
          <button class="btn btn-outline" id="catCancelBtn" style="${isEdit ? '' : 'margin-left:auto;'}">取消</button>
          <button class="btn btn-primary" id="catSaveBtn">保存</button>
        </div>
      </div>
    </div>`;

  document.body.appendChild(overlay);
  setTimeout(() => overlay.querySelector('.modal').classList.add('show'), 10);

  const close = () => overlay.remove();
  overlay.querySelector('#closeCatManage').onclick = close;
  overlay.querySelector('#catCancelBtn').onclick = close;
  overlay.onclick = e => { if (e.target === overlay) close(); };

  // emoji 预设点击
  overlay.querySelectorAll('.emoji-preset').forEach(el => {
    el.addEventListener('click', () => {
      overlay.querySelector('#catEmojiInput').value = el.dataset.emoji;
    });
  });

  overlay.querySelector('#catSaveBtn').onclick = () => {
    const name = overlay.querySelector('#catNameInput').value.trim();
    const emoji = overlay.querySelector('#catEmojiInput').value.trim() || '📌';
    if (!name) { showToast('请输入分类名称', 'warning'); return; }
    close();
    onSave({ name, emoji });
  };

  if (isEdit && onDelete) {
    overlay.querySelector('#catDeleteBtn').onclick = async () => {
      if (await showConfirm('删除后其子分类也会被删除，是否继续？')) {
        close();
        onDelete();
      }
    };
  }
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

  // 构建分类 chip HTML
  const buildCategoryChips = () => {
    const cats = getCategories().filter(c => c.name !== '其他');
    return cats.map(cat => `
      <div class="category-chip-btn-wrap" data-category="${cat.name}">
        <div class="category-chip-btn" data-category="${cat.name}">
          <span class="chip-btn-emoji">${cat.emoji}</span>${cat.name}
        </div>
        <div class="cat-chip-actions">
          <span class="cat-chip-edit" data-action="edit" title="编辑">✎</span>
          ${cat.name !== '其他' ? `<span class="cat-chip-del" data-action="delete" title="删除">✕</span>` : ''}
        </div>
      </div>`).join('');
  };

  // 构建子分类 chip HTML
  const buildSubChips = (cat) => {
    const subs = getSubCategoriesFor(cat);
    const defaults = DEFAULT_SUBS[cat] || [];
    if (!subs.length) return '<span style="font-size:0.72rem;color:var(--text-muted);">暂无子分类</span>';
    return subs.map(s => {
      const isDefault = defaults.includes(s);
      return `<div class="sub-chip-wrap" data-sub="${s}">
        <div class="sub-chip-btn" data-sub="${s}">${s}</div>
        ${!isDefault ? `<span class="sub-chip-del" data-sub="${s}" title="删除">✕</span>` : ''}
      </div>`;
    }).join('');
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
          <div class="form-label-row">
            <label>一级分类</label>
            <button class="cat-add-btn" id="addCategoryBtn" title="添加分类">+ 添加分类</button>
          </div>
          <div class="category-grid" id="categoryGrid">
            ${buildCategoryChips()}
            <div class="category-chip-btn-wrap add-new" id="addCatChip"><div class="category-chip-btn add-cat-btn">+ 添加</div></div>
          </div>
          <input type="hidden" id="selectedCategory" value="${getCategories().find(c => c.name !== '其他')?.name || '三餐'}">
        </div>

        <!-- 子分类 -->
        <div class="form-group" id="subCategoryGroup">
          <div class="form-label-row">
            <label>子分类</label>
            <div class="sub-label-actions">
              <button class="sub-add-btn" id="addSubBtn" title="添加子分类">+ 添加</button>
              <button class="sub-edit-btn" id="editSubBtn" title="编辑子分类" style="display:none;">✎ 编辑</button>
            </div>
          </div>
          <div class="sub-category-grid" id="subCategoryGrid">
            ${buildSubChips('三餐')}
          </div>
          <div id="subEditRow" style="display:none;margin-top:6px;">
            <div class="sub-edit-input-row">
              <input type="text" id="subEditInput" class="form-input" placeholder="子分类名称" maxlength="10">
              <button class="btn btn-primary btn-sm" id="subEditSave">保存</button>
              <button class="btn btn-outline btn-sm" id="subEditCancel">取消</button>
            </div>
          </div>
          <input type="hidden" id="recordSubCategory" value="">
        </div>

        <!-- 标签 -->
        <div class="form-group" id="tagGroup">
          <label>标签（可选，按回车添加）</label>
          <div id="recordTagInput"></div>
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

  // ---- 类型切换 ----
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

  // ---- 一级分类选择 ----
  const categoryGrid = overlay.querySelector('#categoryGrid');
  let selectedCategory = overlay.querySelector('#selectedCategory').value;
  let selectedSub = '';

  const updateCategorySelection = (catName, initialSub) => {
    selectedCategory = catName;
    overlay.querySelector('#selectedCategory').value = catName;
    selectedSub = initialSub || '';
    overlay.querySelector('#recordSubCategory').value = selectedSub;
    // 更新高亮
    categoryGrid.querySelectorAll('.category-chip-btn').forEach(c => {
      c.classList.toggle('active', c.dataset.category === catName);
    });
    // 更新子分类
    refreshSubGrid(catName, initialSub);
  };

  // 渲染子分类区域
  const subGrid = overlay.querySelector('#subCategoryGrid');
  const subEditRow = overlay.querySelector('#subEditRow');
  const subEditInput = overlay.querySelector('#subEditInput');
  let subEditMode = null; // 'add' | 'edit' | null
  let editingSubName = null;

  const refreshSubGrid = (cat, initialSub) => {
    subGrid.innerHTML = buildSubChips(cat);
    bindSubChipEvents(cat);
    // 恢复子分类选中
    if (initialSub) {
      setTimeout(() => {
        subGrid.querySelectorAll('.sub-chip-btn').forEach(c => {
          c.classList.toggle('active', c.dataset.sub === initialSub);
        });
      }, 30);
    }
  };

  const bindSubChipEvents = (cat) => {
    // 子分类选择
    subGrid.querySelectorAll('.sub-chip-btn').forEach(chip => {
      chip.addEventListener('click', () => {
        subGrid.querySelectorAll('.sub-chip-btn').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        selectedSub = chip.dataset.sub;
        overlay.querySelector('#recordSubCategory').value = selectedSub;
      });
    });
    // 子分类删除
    subGrid.querySelectorAll('.sub-chip-del').forEach(del => {
      del.addEventListener('click', (e) => {
        e.stopPropagation();
        const name = del.dataset.sub;
        deleteSubCategory(cat, name);
        if (selectedSub === name) { selectedSub = ''; overlay.querySelector('#recordSubCategory').value = ''; }
        refreshSubGrid(cat);
        showToast(`已删除「${name}」`, 'info');
      });
    });
  };

  // 绑定分类 chip 事件
  const bindCatChipEvents = () => {
    categoryGrid.querySelectorAll('.category-chip-btn').forEach(chip => {
      chip.addEventListener('click', () => {
        updateCategorySelection(chip.dataset.category);
      });
    });
    // 编辑按钮
    categoryGrid.querySelectorAll('.cat-chip-edit').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const wrap = btn.closest('.category-chip-btn-wrap');
        const catName = wrap.dataset.category;
        const cats = getCategories();
        const cat = cats.find(c => c.name === catName);
        showCategoryManageModal(
          { categoryName: catName, categoryEmoji: cat ? cat.emoji : '' },
          (result) => {
            updateCategory(catName, result.name, result.emoji);
            refreshCategoryGrid();
            if (selectedCategory === catName) {
              updateCategorySelection(result.name);
            }
            showToast(`分类已更新`, 'success');
          },
          () => {
            if (deleteCategory(catName)) {
              refreshCategoryGrid();
              const firstCat = getCategories().find(c => c.name !== '其他');
              if (firstCat) updateCategorySelection(firstCat.name);
              showToast(`已删除「${catName}」`, 'info');
            }
          }
        );
      });
    });
    // 删除按钮
    categoryGrid.querySelectorAll('.cat-chip-del').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const wrap = btn.closest('.category-chip-btn-wrap');
        const catName = wrap.dataset.category;
        if (await showConfirm('删除后其子分类也会被删除，是否继续？')) {
          if (deleteCategory(catName)) {
            refreshCategoryGrid();
            const firstCat = getCategories().find(c => c.name !== '其他');
            if (firstCat) updateCategorySelection(firstCat.name);
            showToast(`已删除「${catName}」`, 'info');
          }
        }
      });
    });
  };

  const refreshCategoryGrid = () => {
    categoryGrid.innerHTML = buildCategoryChips() + `<div class="category-chip-btn-wrap add-new" id="addCatChip"><div class="category-chip-btn add-cat-btn">+ 添加</div></div>`;
    bindCatChipEvents();
    bindAddCatBtn();
    // 恢复选中状态
    const stillExists = getCategories().find(c => c.name === selectedCategory && c.name !== '其他');
    if (!stillExists) {
      const firstCat = getCategories().find(c => c.name !== '其他');
      if (firstCat) updateCategorySelection(firstCat.name);
    } else {
      categoryGrid.querySelectorAll('.category-chip-btn').forEach(c => {
        c.classList.toggle('active', c.dataset.category === selectedCategory);
      });
    }
  };

  const bindAddCatBtn = () => {
    const addBtn = overlay.querySelector('#addCatChip');
    if (addBtn) {
      addBtn.addEventListener('click', () => {
        showCategoryManageModal({}, (result) => {
          if (addCategory(result.name, result.emoji)) {
            refreshCategoryGrid();
            updateCategorySelection(result.name);
            showToast(`已添加「${result.name}」`, 'success');
          } else {
            showToast('分类名已存在或无效', 'warning');
          }
        });
      });
    }
  };

  // 初始化标签输入
  setTimeout(() => renderTagInput('recordTagInput', []), 50);

  // 初始绑定
  bindCatChipEvents();
  bindAddCatBtn();
  bindSubChipEvents('三餐');
  // 初始选中第一个非"其他"分类
  const firstCat = getCategories().find(c => c.name !== '其他');
  if (firstCat) {
    updateCategorySelection(firstCat.name);
    categoryGrid.querySelectorAll('.category-chip-btn').forEach(c => {
      if (c.dataset.category === firstCat.name) c.classList.add('active');
    });
  }

  // ---- 添加分类按钮（label 行） ----
  overlay.querySelector('#addCategoryBtn').addEventListener('click', () => {
    showCategoryManageModal({}, (result) => {
      if (addCategory(result.name, result.emoji)) {
        refreshCategoryGrid();
        updateCategorySelection(result.name);
        showToast(`已添加「${result.name}」`, 'success');
      } else {
        showToast('分类名已存在或无效', 'warning');
      }
    });
  });

  // ---- 子分类管理 ----
  overlay.querySelector('#addSubBtn').addEventListener('click', () => {
    subEditMode = 'add';
    editingSubName = null;
    subEditInput.value = '';
    subEditInput.placeholder = '输入新子分类名称';
    subEditRow.style.display = 'block';
    overlay.querySelector('#editSubBtn').style.display = 'none';
    subEditInput.focus();
  });

  overlay.querySelector('#editSubBtn').addEventListener('click', () => {
    if (!selectedSub) { showToast('请先选择一个子分类', 'warning'); return; }
    const defaults = DEFAULT_SUBS[selectedCategory] || [];
    if (defaults.includes(selectedSub)) {
      showToast('默认子分类不可编辑', 'warning');
      return;
    }
    subEditMode = 'edit';
    editingSubName = selectedSub;
    subEditInput.value = selectedSub;
    subEditInput.placeholder = '修改子分类名称';
    subEditRow.style.display = 'block';
    subEditInput.focus();
  });

  overlay.querySelector('#subEditSave').addEventListener('click', () => {
    const val = subEditInput.value.trim();
    if (!val) { showToast('请输入名称', 'warning'); return; }
    if (subEditMode === 'add') {
      if (addSubCategory(selectedCategory, val)) {
        refreshSubGrid(selectedCategory);
        showToast(`已添加「${val}」`, 'success');
      } else {
        showToast('子分类已存在', 'warning');
      }
    } else if (subEditMode === 'edit' && editingSubName) {
      if (updateSubCategory(selectedCategory, editingSubName, val)) {
        if (selectedSub === editingSubName) {
          selectedSub = val;
          overlay.querySelector('#recordSubCategory').value = val;
        }
        refreshSubGrid(selectedCategory);
        showToast(`已更新「${val}」`, 'success');
      } else {
        showToast('更新失败', 'error');
      }
    }
    subEditRow.style.display = 'none';
    overlay.querySelector('#editSubBtn').style.display = 'none';
    subEditMode = null;
    editingSubName = null;
  });

  overlay.querySelector('#subEditCancel').addEventListener('click', () => {
    subEditRow.style.display = 'none';
    overlay.querySelector('#editSubBtn').style.display = 'none';
    subEditMode = null;
    editingSubName = null;
  });

  // 当选择子分类时显示编辑按钮
  subGrid.addEventListener('click', (e) => {
    const chip = e.target.closest('.sub-chip-btn');
    if (chip) {
      const defaults = DEFAULT_SUBS[selectedCategory] || [];
      const editBtn = overlay.querySelector('#editSubBtn');
      if (!defaults.includes(chip.dataset.sub)) {
        editBtn.style.display = 'inline-flex';
      } else {
        editBtn.style.display = 'none';
      }
    }
  });

  // ---- 关闭 / 保存 ----
  overlay.querySelector('#closeAddRecord').onclick = () => overlay.remove();
  overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };

  overlay.querySelector('#saveRecord').onclick = () => {
    const amount = parseFloat(overlay.querySelector('#recordAmount').value);
    const note = overlay.querySelector('#recordNote').value.trim();
    const date = overlay.querySelector('#recordDate').value;
    const category = currentType === 'income' ? '收入' : selectedCategory;
    const sub = currentType === 'income' ? '' : selectedSub;

    if (isNaN(amount) || amount <= 0) { showToast('请输入有效金额', 'error'); return; }

    const tags = (window._currentFormTags || []).filter(t => t && t.trim());
    addRecord({ type: currentType, category, subCategory: sub, amount, note, date, tags });
    // Save tags to global list
    tags.forEach(t => addTag(t));
    syncTagsFromRecords();
    overlay.remove();
    showToast('记录添加成功！', 'success');
    refreshAll();
  };

  // ---- AI 备注识别 ----
  window.handleNoteInput = function(value) {
    if (!value || value.trim().length < 2) {
      const s = overlay.querySelector('#aiSuggestion'); if (s) s.style.display = 'none';
      return;
    }
    const result = autoCategorize(value);
    if (result.confidence > 0) {
      updateCategorySelection(result.category, result.subCategory || '');
      const s = overlay.querySelector('#aiSuggestion');
      if (s) { s.style.display = 'block'; s.innerHTML = `🤖 AI 识别：<strong>${result.category} / ${result.subCategory || '未指定'}</strong>（${(result.confidence*100).toFixed(0)}%）`; }
    }
  };
}
