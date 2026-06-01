/**
 * statistics.js — 统一统计计算模块
 *
 * 所有统计逻辑集中管理，使用缓存避免重复计算。
 * 缓存 key = 数据指纹 (记录数 + 最后更新时间戳)
 *
 * 调用 invalidateStatsCache() 强制刷新缓存。
 */

// ============================================================
// 缓存系统
// ============================================================

let _cacheFingerprint = null;
let _cache = {};

function getDataFingerprint() {
  const records = getRecords();
  return records.length + '|' + (records[0]?.id || '') + '|' + (records[0]?.date || '');
}

function isCacheValid() {
  return _cacheFingerprint === getDataFingerprint();
}

function invalidateStatsCache() {
  _cacheFingerprint = null;
  _cache = {};
}

/**
 * 带缓存的统计计算
 * @param {string} key - 缓存键
 * @param {Function} fn - 计算函数
 * @returns {*} 计算结果
 */
function cached(key, fn) {
  if (!isCacheValid()) {
    _cacheFingerprint = getDataFingerprint();
    _cache = {};
  }
  if (_cache[key] === undefined) {
    _cache[key] = fn();
  }
  return _cache[key];
}

// ============================================================
// Week Statistics
// ============================================================

/**
 * 获取指定周范围的统计数据
 * @param {string} weekStart - YYYY-MM-DD (周一)
 * @param {string} weekEnd   - YYYY-MM-DD (周日)
 * @returns {Object}
 */
function getWeekStats(weekStart, weekEnd) {
  const key = `week_${weekStart}_${weekEnd}`;
  return cached(key, () => {
    const records = getRecords().filter(r => r.date >= weekStart && r.date <= weekEnd);
    const incomes = records.filter(r => r.type === 'income');
    const expenses = records.filter(r => r.type === 'expense');

    const totalIncome = incomes.reduce((s, r) => s + r.amount, 0);
    const totalExpense = expenses.reduce((s, r) => s + r.amount, 0);

    // 每日支出分布
    const dailyExps = {};
    expenses.forEach(r => {
      dailyExps[r.date] = (dailyExps[r.date] || 0) + r.amount;
    });

    // 分类汇总（含子分类）
    const catSummary = {};
    expenses.forEach(r => {
      const cat = r.category || '其他';
      const sub = r.subCategory || '';
      if (!catSummary[cat]) {
        catSummary[cat] = { amount: 0, count: 0, subs: {} };
      }
      catSummary[cat].amount += r.amount;
      catSummary[cat].count++;
      if (sub) {
        catSummary[cat].subs[sub] = (catSummary[cat].subs[sub] || 0) + r.amount;
      }
    });

    // 每日趋势数据
    const trendData = [];
    const mon = new Date(weekStart);
    for (let i = 0; i < 7; i++) {
      const d = new Date(mon);
      d.setDate(d.getDate() + i);
      const ds = fmtDate(d);
      const dayExps = expenses.filter(r => r.date === ds);
      trendData.push({
        date: ds,
        label: ['周一','周二','周三','周四','周五','周六','周日'][i],
        expense: dayExps.reduce((s, r) => s + r.amount, 0),
        income: incomes.filter(r => r.date === ds).reduce((s, r) => s + r.amount, 0),
        count: dayExps.length
      });
    }

    return {
      totalIncome,
      totalExpense,
      balance: totalIncome - totalExpense,
      transactionCount: records.length,
      expenseCount: expenses.length,
      incomeCount: incomes.length,
      categorySummary: catSummary,
      dailyExps,
      trendData,
      records: expenses
    };
  });
}

/**
 * 获取当前周统计（系统时间自动计算）
 * @returns {Object}
 */
function getCurrentWeekStats() {
  const { weekStart, weekEnd } = getCurrentWeek();
  return getWeekStats(weekStart, weekEnd);
}

/**
 * 获取当前周支出
 */
function getWeekExpense() {
  return getCurrentWeekStats().totalExpense;
}

/**
 * 获取当前周收入
 */
function getWeekIncome() {
  return getCurrentWeekStats().totalIncome;
}

// ============================================================
// Month Statistics
// ============================================================

/**
 * 获取指定月的统计数据
 * @param {string} monthStr - "YYYY-MM"
 * @returns {Object}
 */
function getMonthStats(monthStr) {
  const key = `month_${monthStr}`;
  return cached(key, () => {
    const records = getRecords().filter(r => r.date && r.date.startsWith(monthStr));
    const incomes = records.filter(r => r.type === 'income');
    const expenses = records.filter(r => r.type === 'expense');

    const totalIncome = incomes.reduce((s, r) => s + r.amount, 0);
    const totalExpense = expenses.reduce((s, r) => s + r.amount, 0);
    const balance = totalIncome - totalExpense;
    const savingsRate = totalIncome > 0 ? (balance / totalIncome) * 100 : 0;

    // 每日支出
    const dailyExps = {};
    expenses.forEach(r => {
      dailyExps[r.date] = (dailyExps[r.date] || 0) + r.amount;
    });

    // 分类汇总（含子分类）
    const catSummary = {};
    expenses.forEach(r => {
      const cat = r.category || '其他';
      const sub = r.subCategory || '';
      if (!catSummary[cat]) {
        catSummary[cat] = { amount: 0, count: 0, subs: {} };
      }
      catSummary[cat].amount += r.amount;
      catSummary[cat].count++;
      if (sub) {
        catSummary[cat].subs[sub] = (catSummary[cat].subs[sub] || 0) + r.amount;
      }
    });

    // 预算
    const budget = getMonthlyBudget();
    const budgetUsage = budget > 0 ? (totalExpense / budget) * 100 : 0;
    const catBudgets = getCategoryBudgets();

    // 上月对比
    const [y, m] = monthStr.split('-').map(Number);
    const prevMonth = m === 1
      ? `${y - 1}-12`
      : `${y}-${String(m - 1).padStart(2, '0')}`;
    const prevExpense = getRecords()
      .filter(r => r.type === 'expense' && r.date && r.date.startsWith(prevMonth))
      .reduce((s, r) => s + r.amount, 0);

    return {
      month: monthStr,
      totalIncome,
      totalExpense,
      balance,
      savingsRate,
      transactionCount: expenses.length,
      expenseCount: expenses.length,
      incomeCount: incomes.length,
      categorySummary: catSummary,
      dailyExps,
      budget,
      budgetUsage,
      catBudgets,
      prevMonthExpense: prevExpense,
      prevMonthChange: prevExpense > 0 ? ((totalExpense - prevExpense) / prevExpense) * 100 : 0,
      records: expenses
    };
  });
}

/**
 * 获取当前月统计
 */
function getCurrentMonthStats() {
  const { monthStr } = getCurrentMonth();
  return getMonthStats(monthStr);
}

/**
 * 获取当前月支出
 */
function getMonthExpense() {
  return getCurrentMonthStats().totalExpense;
}

/**
 * 获取当前月收入
 */
function getMonthIncome() {
  return getCurrentMonthStats().totalIncome;
}

// ============================================================
// Category Summary
// ============================================================

/**
 * 获取分类汇总（支持周/月模式）
 * @param {string} mode - 'week' | 'month'
 * @param {string} [weekStart] - 周起始（mode=week 时需要）
 * @param {string} [weekEnd]   - 周结束
 * @param {string} [monthStr]  - 月份（mode=month 时需要）
 * @returns {Object}
 */
function getCategorySummary(mode, weekStart, weekEnd, monthStr) {
  let expenses;
  if (mode === 'week') {
    expenses = getRecords().filter(r => r.type === 'expense' && r.date >= weekStart && r.date <= weekEnd);
  } else {
    const m = monthStr || getCurrentMonth().monthStr;
    expenses = getRecords().filter(r => r.type === 'expense' && r.date && r.date.startsWith(m));
  }

  const totalExpense = expenses.reduce((s, r) => s + r.amount, 0);

  const cats = {};
  expenses.forEach(r => {
    const cat = r.category || '其他';
    const sub = r.subCategory || '';
    if (!cats[cat]) {
      cats[cat] = { amount: 0, count: 0, subs: {}, records: [] };
    }
    cats[cat].amount += r.amount;
    cats[cat].count++;
    cats[cat].records.push(r);
    if (sub) {
      if (!cats[cat].subs[sub]) {
        cats[cat].subs[sub] = { amount: 0, count: 0, records: [] };
      }
      cats[cat].subs[sub].amount += r.amount;
      cats[cat].subs[sub].count++;
      cats[cat].subs[sub].records.push(r);
    }
  });

  // 转为排序数组
  const categories = Object.entries(cats)
    .map(([name, data]) => ({
      name,
      emoji: getCategoryEmoji(name),
      amount: data.amount,
      count: data.count,
      ratio: totalExpense > 0 ? data.amount / totalExpense : 0,
      subs: Object.entries(data.subs)
        .map(([sub, sd]) => ({
          name: sub,
          amount: sd.amount,
          count: sd.count,
          ratio: totalExpense > 0 ? sd.amount / totalExpense : 0,
          records: sd.records.sort((a, b) => b.date.localeCompare(a.date))
        }))
        .sort((a, b) => b.amount - a.amount),
      records: data.records.sort((a, b) => b.date.localeCompare(a.date))
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    totalExpense,
    totalCount: expenses.length,
    categories
  };
}

// ============================================================
// Trend Data (for charts)
// ============================================================

/**
 * 获取指定天数的每日趋势
 * @param {number} days - 天数 (7 / 30 / 90)
 * @returns {Array<{date: string, expense: number, income: number, count: number}>}
 */
function getDailyTrend(days) {
  const key = `daily_trend_${days}`;
  return cached(key, () => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - days + 1);
    start.setHours(0, 0, 0, 0);

    const trend = [];
    for (let i = 0; i < days; i++) {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      const ds = fmtDate(d);
      const dayRecords = getRecords().filter(r => r.date === ds);
      trend.push({
        date: ds,
        label: `${d.getMonth() + 1}/${d.getDate()}`,
        expense: dayRecords.filter(r => r.type === 'expense').reduce((s, r) => s + r.amount, 0),
        income: dayRecords.filter(r => r.type === 'income').reduce((s, r) => s + r.amount, 0),
        count: dayRecords.filter(r => r.type === 'expense').length
      });
    }
    return trend;
  });
}

/**
 * 获取指定周数的周趋势
 * @param {number} weeks - 周数 (12)
 * @returns {Array}
 */
function getWeeklyTrend(weeks) {
  const key = `weekly_trend_${weeks}`;
  return cached(key, () => {
    const trend = [];
    for (let i = weeks - 1; i >= 0; i--) {
      const { weekStart, weekEnd, label } = getRelativeWeek(-i);
      const expenses = getRecords().filter(r =>
        r.type === 'expense' && r.date >= weekStart && r.date <= weekEnd
      );
      trend.push({
        label,
        weekStart,
        weekEnd,
        totalExpense: expenses.reduce((s, r) => s + r.amount, 0),
        count: expenses.length
      });
    }
    return trend;
  });
}

/**
 * 获取指定月数的月趋势
 * @param {number} months - 月数 (12)
 * @returns {Array}
 */
function getMonthlyTrend(months) {
  const key = `monthly_trend_${months}`;
  return cached(key, () => {
    const trend = [];
    for (let i = months - 1; i >= 0; i--) {
      const { monthStr, label } = getRelativeMonth(-i);
      const records = getRecords().filter(r => r.date && r.date.startsWith(monthStr));
      const expenses = records.filter(r => r.type === 'expense');
      trend.push({
        month: monthStr,
        label,
        totalExpense: expenses.reduce((s, r) => s + r.amount, 0),
        totalIncome: records.filter(r => r.type === 'income').reduce((s, r) => s + r.amount, 0),
        count: expenses.length
      });
    }
    return trend;
  });
}

// ============================================================
// Budget Analysis
// ============================================================

/**
 * 获取预算分析数据
 * @param {string} [monthStr] - 月份（默认本月）
 * @returns {Object}
 */
function getBudgetAnalysis(monthStr) {
  const m = monthStr || getCurrentMonth().monthStr;
  const stats = getMonthStats(m);
  const catBudgets = getCategoryBudgets();
  const catSummary = stats.categorySummary;

  const categoryAnalysis = Object.entries(catSummary).map(([cat, data]) => {
    const budget = catBudgets[cat] || 0;
    const used = data.amount;
    const remaining = budget - used;
    const usage = budget > 0 ? (used / budget) * 100 : 0;
    let status = 'normal';
    if (budget > 0 && usage > 100) status = 'over';
    else if (budget > 0 && usage > 80) status = 'warning';
    return {
      category: cat,
      emoji: getCategoryEmoji(cat),
      budget,
      used,
      remaining,
      usage,
      status
    };
  }).sort((a, b) => b.usage - a.usage);

  return {
    totalBudget: stats.budget,
    totalUsed: stats.totalExpense,
    totalRemaining: stats.budget - stats.totalExpense,
    totalUsage: stats.budgetUsage,
    categoryAnalysis
  };
}

// ============================================================
// Category Budget Storage
// ============================================================

const BUDGET_CATEGORIES_KEY = 'ai_accounting_category_budgets';

/**
 * 获取所有分类预算
 * @returns {Object} { 分类名: 金额 }
 */
function getCategoryBudgets() {
  try {
    const data = localStorage.getItem(BUDGET_CATEGORIES_KEY);
    return data ? JSON.parse(data) : {};
  } catch (e) { return {}; }
}

/**
 * 设置分类预算
 * @param {string} category - 分类名
 * @param {number} amount - 预算金额
 */
function setCategoryBudget(category, amount) {
  const budgets = getCategoryBudgets();
  if (amount <= 0) {
    delete budgets[category];
  } else {
    budgets[category] = amount;
  }
  localStorage.setItem(BUDGET_CATEGORIES_KEY, JSON.stringify(budgets));
  invalidateStatsCache();
}

/**
 * 保存所有分类预算
 * @param {Object} budgets - { 分类名: 金额 }
 */
function saveCategoryBudgets(budgets) {
  localStorage.setItem(BUDGET_CATEGORIES_KEY, JSON.stringify(budgets));
  invalidateStatsCache();
}

// ============================================================
// Hooks — 拦截 addRecord / deleteRecord 以刷新缓存
// ============================================================

const _origAddRecord = addRecord;
const _origDeleteRecord = deleteRecord;

addRecord = function(record) {
  const result = _origAddRecord(record);
  invalidateStatsCache();
  return result;
};

deleteRecord = function(id) {
  const result = _origDeleteRecord(id);
  invalidateStatsCache();
  return result;
};

// 兼容旧版 bills.js 中的 getCategoryExpenses 调用
function getCategoryExpenses() {
  const stats = getCurrentMonthStats();
  const result = {};
  Object.entries(stats.categorySummary).forEach(([cat, data]) => {
    result[cat] = data.amount;
  });
  return result;
}

// 兼容旧版 bills.js 中的 getHighFrequencyMerchants 调用
function getHighFrequencyMerchants(startDate, endDate, limit) {
  const records = getRecords().filter(r =>
    r.type === 'expense' && r.date >= startDate && r.date <= endDate
  );
  const merchantMap = {};
  records.forEach(r => {
    const key = r.note || r.category || '未知';
    if (!merchantMap[key]) {
      merchantMap[key] = { merchant: key, count: 0, total: 0, category: r.category };
    }
    merchantMap[key].count++;
    merchantMap[key].total += r.amount;
  });
  return Object.values(merchantMap)
    .sort((a, b) => b.count - a.count || b.total - a.total)
    .slice(0, limit || 5);
}

// ============================================================
// Period Comparison
// ============================================================

/**
 * 计算百分比变化
 * @param {number} cur - 当前值
 * @param {number} prev - 上期值
 * @returns {number} 百分比 (正数=增长, 负数=减少, 0=持平)
 */
function calcChange(cur, prev) {
  if (prev === 0 && cur === 0) return 0;
  if (prev === 0) return 100; // 从上期0到本期有值，视为100%增长
  return ((cur - prev) / Math.abs(prev)) * 100;
}

/**
 * 计算分类变化
 * @param {Object} curCats - 当前分类汇总 { cat: { amount, count, subs } }
 * @param {Object} prevCats - 上期分类汇总
 * @returns {Array<{category, curAmount, prevAmount, changePct, changeAmt}>}
 */
function calcCategoryChanges(curCats, prevCats) {
  const allCats = new Set([...Object.keys(curCats || {}), ...Object.keys(prevCats || {})]);
  const changes = [];
  allCats.forEach(cat => {
    const curAmt = (curCats && curCats[cat] && curCats[cat].amount) || 0;
    const prevAmt = (prevCats && prevCats[cat] && prevCats[cat].amount) || 0;
    changes.push({
      category: cat,
      emoji: getCategoryEmoji(cat),
      curAmount: curAmt,
      prevAmount: prevAmt,
      changePct: calcChange(curAmt, prevAmt),
      changeAmt: curAmt - prevAmt
    });
  });
  return changes.sort((a, b) => Math.abs(b.changeAmt) - Math.abs(a.changeAmt));
}

/**
 * 构建周期对比数据
 * @param {Object} current - 当前周期统计
 * @param {Object} previous - 上一周期统计
 * @param {string} mode - 'week' | 'month'
 * @returns {Object}
 */
function buildComparison(current, previous, mode) {
  return {
    mode,
    current: {
      income: current.totalIncome || 0,
      expense: current.totalExpense || 0,
      balance: current.balance || 0,
      count: current.expenseCount || current.transactionCount || 0,
      incomeCount: current.incomeCount || 0,
      categorySummary: current.categorySummary || {}
    },
    previous: {
      income: previous.totalIncome || 0,
      expense: previous.totalExpense || 0,
      balance: previous.balance || 0,
      count: previous.expenseCount || previous.transactionCount || 0,
      incomeCount: previous.incomeCount || 0,
      categorySummary: previous.categorySummary || {}
    },
    changes: {
      incomePct: calcChange(current.totalIncome || 0, previous.totalIncome || 0),
      expensePct: calcChange(current.totalExpense || 0, previous.totalExpense || 0),
      balancePct: calcChange(current.balance || 0, previous.balance || 0),
      countPct: calcChange(current.expenseCount || current.transactionCount || 0, previous.expenseCount || previous.transactionCount || 0),
      incomeCountPct: calcChange(current.incomeCount || 0, previous.incomeCount || 0),
      categoryChanges: calcCategoryChanges(current.categorySummary, previous.categorySummary)
    }
  };
}

/**
 * 获取本周对比数据（本周 vs 上周）
 * @returns {Object}
 */
function getWeeklyComparison() {
  const key = 'weekly_comparison';
  return cached(key, () => {
    const current = getCurrentWeekStats();
    const prevRange = getRelativeWeek(-1);
    const previous = getWeekStats(prevRange.weekStart, prevRange.weekEnd);
    return buildComparison(current, previous, 'week');
  });
}

/**
 * 获取本月对比数据（本月 vs 上月）
 * @returns {Object}
 */
function getMonthlyComparison() {
  const key = 'monthly_comparison';
  return cached(key, () => {
    const current = getCurrentMonthStats();
    const prevRange = getRelativeMonth(-1);
    const previous = getMonthStats(prevRange.monthStr);
    return buildComparison(current, previous, 'month');
  });
}

// ============================================================
// Period Details (for detail windows)
// ============================================================

/**
 * 获取指定周期的完整明细
 * @param {string} mode - 'week' | 'month'
 * @param {string} [weekStart] - 周起始日期
 * @param {string} [weekEnd] - 周结束日期
 * @param {string} [monthStr] - 月份 "YYYY-MM"
 * @returns {Object}
 */
function getPeriodDetails(mode, weekStart, weekEnd, monthStr) {
  let records, label;
  if (mode === 'week') {
    records = getRecords().filter(r => r.date >= weekStart && r.date <= weekEnd);
    label = `${weekStart} ~ ${weekEnd}`;
  } else {
    const m = monthStr || getCurrentMonth().monthStr;
    records = getRecords().filter(r => r.date && r.date.startsWith(m));
    label = m;
  }

  const incomes = records.filter(r => r.type === 'income');
  const expenses = records.filter(r => r.type === 'expense');

  const totalIncome = incomes.reduce((s, r) => s + r.amount, 0);
  const totalExpense = expenses.reduce((s, r) => s + r.amount, 0);

  // 收入分类汇总
  const incomeCats = {};
  incomes.forEach(r => {
    const cat = r.category || '收入';
    if (!incomeCats[cat]) incomeCats[cat] = { amount: 0, count: 0, records: [] };
    incomeCats[cat].amount += r.amount;
    incomeCats[cat].count++;
    incomeCats[cat].records.push(r);
  });

  // 支出分类汇总（含子分类 + 记录）
  const expenseCats = {};
  expenses.forEach(r => {
    const cat = r.category || '其他';
    const sub = r.subCategory || '';
    if (!expenseCats[cat]) {
      expenseCats[cat] = { amount: 0, count: 0, subs: {}, records: [] };
    }
    expenseCats[cat].amount += r.amount;
    expenseCats[cat].count++;
    expenseCats[cat].records.push(r);
    if (sub) {
      if (!expenseCats[cat].subs[sub]) {
        expenseCats[cat].subs[sub] = { amount: 0, count: 0, records: [] };
      }
      expenseCats[cat].subs[sub].amount += r.amount;
      expenseCats[cat].subs[sub].count++;
      expenseCats[cat].subs[sub].records.push(r);
    }
  });

  // 转为排序数组
  const expenseCategories = Object.entries(expenseCats)
    .map(([name, data]) => ({
      name,
      emoji: getCategoryEmoji(name),
      amount: data.amount,
      count: data.count,
      ratio: totalExpense > 0 ? data.amount / totalExpense : 0,
      subs: Object.entries(data.subs)
        .map(([sub, sd]) => ({
          name: sub,
          amount: sd.amount,
          count: sd.count,
          records: sd.records.sort((a, b) => b.date.localeCompare(a.date))
        }))
        .sort((a, b) => b.amount - a.amount),
      records: data.records.sort((a, b) => b.date.localeCompare(a.date))
    }))
    .sort((a, b) => b.amount - a.amount);

  const incomeCategories = Object.entries(incomeCats)
    .map(([name, data]) => ({
      name,
      emoji: getCategoryEmoji(name),
      amount: data.amount,
      count: data.count,
      records: data.records.sort((a, b) => b.date.localeCompare(a.date))
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    mode,
    label,
    weekStart: weekStart || '',
    weekEnd: weekEnd || '',
    monthStr: monthStr || '',
    totalIncome,
    totalExpense,
    balance: totalIncome - totalExpense,
    transactionCount: records.length,
    expenseCount: expenses.length,
    incomeCount: incomes.length,
    expenseCategories,
    incomeCategories,
    expenseRecords: expenses.sort((a, b) => b.date.localeCompare(a.date)),
    incomeRecords: incomes.sort((a, b) => b.date.localeCompare(a.date)),
    allRecords: records.sort((a, b) => b.date.localeCompare(a.date))
  };
}

// ============================================================
// Comparison Analysis (for AI consumption)
// ============================================================

/**
 * 获取对比分析数据（供AI分析使用）
 * @param {string} mode - 'week' | 'month'
 * @returns {Object}
 */
function getComparisonAnalysis(mode) {
  const comparison = mode === 'week' ? getWeeklyComparison() : getMonthlyComparison();
  const { current, previous, changes } = comparison;

  // 高增长分类
  const growingCategories = changes.categoryChanges
    .filter(c => c.changePct > 20 && c.curAmount > 0)
    .slice(0, 3);

  // 高减少分类
  const decliningCategories = changes.categoryChanges
    .filter(c => c.changePct < -20)
    .slice(0, 3);

  // 新出现的分类
  const newCategories = changes.categoryChanges
    .filter(c => c.prevAmount === 0 && c.curAmount > 0);

  // 消失的分类
  const goneCategories = changes.categoryChanges
    .filter(c => c.curAmount === 0 && c.prevAmount > 0);

  return {
    comparison,
    growingCategories,
    decliningCategories,
    newCategories,
    goneCategories,
    periodLabel: mode === 'week' ? '周' : '月',
    summary: {
      isBetter: changes.expensePct < 0,
      isMoreIncome: changes.incomePct > 0,
      expenseChange: changes.expensePct,
      incomeChange: changes.incomePct,
      balanceChange: changes.balancePct,
      countChange: changes.countPct
    }
  };
}
