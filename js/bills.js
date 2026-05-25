/**
 * bills.js — 每日/每周/每月 账单分析引擎
 *
 * 功能介绍：
 *   - generateDailyBill()   今日账单详情
 *   - generateWeeklyBill()  本周（周一到周日）账单
 *   - generateMonthlyBill() 本月账单（含环比对比）
 *   - getHighFrequencyMerchants() 高频消费商户 Top-N
 *
 * 每份账单返回结构化数据，供 UI 渲染和图表使用。
 */

// ============================================================
// 工具函数
// ============================================================

/** 获取今天的日期字符串 YYYY-MM-DD */
function todayStr() {
  return new Date().toISOString().split('T')[0];
}

/** 获取本周一的日期字符串 */
function thisMondayStr() {
  const now = new Date();
  const day = now.getDay();
  const offset = day === 0 ? -6 : 1 - day;
  const mon = new Date(now);
  mon.setDate(now.getDate() + offset);
  return mon.toISOString().split('T')[0];
}

/** 获取本月第一天的日期字符串 */
function thisMonthFirstStr() {
  return new Date().toISOString().substring(0, 7) + '-01';
}

/** 获取上月字符串 YYYY-MM */
function lastMonthStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth(); // 0-based, so 0=Jan means last month is Dec of prev year
  if (m === 0) return `${y - 1}-12`;
  return `${y}-${String(m).padStart(2, '0')}`;
}

// ============================================================
// 1. 每日账单
// ============================================================

/**
 * 生成今日账单
 * @returns {{
 *   date: string,
 *   dayLabel: string,
 *   totalIncome: number,
 *   totalExpense: number,
 *   balance: number,
 *   transactionCount: number,
 *   records: Array,
 *   categoryBreakdown: Object,
 *   topCategory: { name: string, amount: number }|null,
 *   largestTransaction: Object|null,
 *   hourlyDistribution: Object
 * }}
 */
function generateDailyBill() {
  const date = todayStr();
  const allRecords = getRecords().filter(r => r.date === date);
  const incomes = allRecords.filter(r => r.type === 'income');
  const expenses = allRecords.filter(r => r.type === 'expense');

  const totalIncome = incomes.reduce((s, r) => s + r.amount, 0);
  const totalExpense = expenses.reduce((s, r) => s + r.amount, 0);

  // 分类汇总
  const catBreakdown = {};
  expenses.forEach(r => {
    const cat = r.category || '其他';
    catBreakdown[cat] = (catBreakdown[cat] || 0) + r.amount;
  });

  // 最高消费分类
  let topCat = null;
  let topAmount = 0;
  for (const [cat, amt] of Object.entries(catBreakdown)) {
    if (amt > topAmount) { topAmount = amt; topCat = { name: cat, amount: amt }; }
  }

  // 最大单笔
  const largest = expenses.length > 0
    ? expenses.reduce((max, r) => r.amount > max.amount ? r : max, expenses[0])
    : null;

  return {
    date,
    dayLabel: formatDate(date),
    totalIncome,
    totalExpense,
    balance: totalIncome - totalExpense,
    transactionCount: allRecords.length,
    expenseCount: expenses.length,
    incomeCount: incomes.length,
    records: allRecords,
    categoryBreakdown: catBreakdown,
    topCategory: topCat,
    largestTransaction: largest
  };
}

// ============================================================
// 2. 每周账单
// ============================================================

/**
 * 生成本周账单（周一到周日）
 * @returns {{
 *   startDate: string,
 *   endDate: string,
 *   totalIncome: number,
 *   totalExpense: number,
 *   balance: number,
 *   transactionCount: number,
 *   dailyExpenses: Object,
 *   categoryBreakdown: Object,
 *   avgDailyExpense: number,
 *   highestDay: { date: string, amount: number }|null,
 *   topCategory: Object|null,
 *   weekendVsWeekday: { weekendAvg: number, weekdayAvg: number },
 *   highFrequency: Array
 * }}
 */
function generateWeeklyBill() {
  const start = thisMondayStr();
  const end = todayStr();
  const allRecords = getRecords().filter(r => r.date >= start && r.date <= end);
  const incomes = allRecords.filter(r => r.type === 'income');
  const expenses = allRecords.filter(r => r.type === 'expense');

  const totalIncome = incomes.reduce((s, r) => s + r.amount, 0);
  const totalExpense = expenses.reduce((s, r) => s + r.amount, 0);

  // 每日支出
  const dailyExps = {};
  expenses.forEach(r => {
    dailyExps[r.date] = (dailyExps[r.date] || 0) + r.amount;
  });

  const daysWithData = Object.keys(dailyExps).length || 1;
  const avgDaily = totalExpense / daysWithData;

  // 消费最高的一天
  let highDay = null, highAmt = 0;
  for (const [d, a] of Object.entries(dailyExps)) {
    if (a > highAmt) { highAmt = a; highDay = { date: d, amount: a }; }
  }

  // 工作日 vs 周末
  let wdSum = 0, wdCount = 0, weSum = 0, weCount = 0;
  for (const [d, a] of Object.entries(dailyExps)) {
    const dow = new Date(d).getDay();
    if (dow === 0 || dow === 6) { weSum += a; weCount++; }
    else { wdSum += a; wdCount++; }
  }

  // 分类汇总
  const catBreakdown = {};
  expenses.forEach(r => {
    const cat = r.category || '其他';
    catBreakdown[cat] = (catBreakdown[cat] || 0) + r.amount;
  });

  let topCat = null, topAmt = 0;
  for (const [c, a] of Object.entries(catBreakdown)) {
    if (a > topAmt) { topAmt = a; topCat = { name: c, amount: a }; }
  }

  // 高频商户
  const highFreq = getHighFrequencyMerchants(start, end, 5);

  return {
    startDate: start,
    endDate: end,
    totalIncome,
    totalExpense,
    balance: totalIncome - totalExpense,
    transactionCount: allRecords.length,
    expenseCount: expenses.length,
    incomeCount: incomes.length,
    dailyExpenses: dailyExps,
    categoryBreakdown: catBreakdown,
    avgDailyExpense: avgDaily,
    highestDay: highDay,
    topCategory: topCat,
    weekendVsWeekday: {
      weekendAvg: weCount > 0 ? weSum / weCount : 0,
      weekdayAvg: wdCount > 0 ? wdSum / wdCount : 0
    },
    highFrequency: highFreq
  };
}

// ============================================================
// 3. 每月账单
// ============================================================

/**
 * 生成本月账单（含上月对比）
 * @returns {{
 *   month: string,
 *   totalIncome: number,
 *   totalExpense: number,
 *   balance: number,
 *   savingsRate: number,
 *   transactionCount: number,
 *   categoryBreakdown: Object,
 *   dailyExpenses: Object,
 *   avgDailyExpense: number,
 *   topCategory: Object|null,
 *   highFrequency: Array,
 *   lastMonthComparison: { expense: number, income: number, change: number },
 *   budget: number,
 *   budgetUsage: number
 * }}
 */
function generateMonthlyBill() {
  const month = new Date().toISOString().substring(0, 7);
  const monthStart = month + '-01';
  const allRecords = getRecords().filter(r => r.date && r.date.startsWith(month));
  const incomes = allRecords.filter(r => r.type === 'income');
  const expenses = allRecords.filter(r => r.type === 'expense');

  const totalIncome = incomes.reduce((s, r) => s + r.amount, 0);
  const totalExpense = expenses.reduce((s, r) => s + r.amount, 0);
  const balance = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? (balance / totalIncome) * 100 : 0;

  // 每日支出
  const dailyExps = {};
  expenses.forEach(r => {
    dailyExps[r.date] = (dailyExps[r.date] || 0) + r.amount;
  });

  // 分类汇总
  const catBreakdown = {};
  expenses.forEach(r => {
    const cat = r.category || '其他';
    catBreakdown[cat] = (catBreakdown[cat] || 0) + r.amount;
  });

  let topCat = null, topAmt = 0;
  for (const [c, a] of Object.entries(catBreakdown)) {
    if (a > topAmt) { topAmt = a; topCat = { name: c, amount: a }; }
  }

  // 上月对比
  const lastMonth = lastMonthStr();
  const lastRecords = getRecords().filter(r => r.date && r.date.startsWith(lastMonth));
  const lastExpense = lastRecords.filter(r => r.type === 'expense').reduce((s, r) => s + r.amount, 0);
  const lastIncome = lastRecords.filter(r => r.type === 'income').reduce((s, r) => s + r.amount, 0);

  // 预算
  const budget = getMonthlyBudget();
  const budgetUsage = budget > 0 ? (totalExpense / budget) * 100 : 0;

  // 高频商户
  const highFreq = getHighFrequencyMerchants(monthStart, todayStr(), 8);

  const days = Object.keys(dailyExps).length || 1;

  return {
    month,
    totalIncome,
    totalExpense,
    balance,
    savingsRate,
    transactionCount: expenses.length,
    expenseCount: expenses.length,
    incomeCount: incomes.length,
    categoryBreakdown: catBreakdown,
    dailyExpenses: dailyExps,
    avgDailyExpense: totalExpense / days,
    topCategory: topCat,
    highFrequency: highFreq,
    lastMonthComparison: {
      expense: lastExpense,
      income: lastIncome,
      change: lastExpense > 0 ? ((totalExpense - lastExpense) / lastExpense) * 100 : 0
    },
    budget,
    budgetUsage
  };
}

// ============================================================
// 4. 高频消费商户
// ============================================================

/**
 * 获取指定日期范围内消费频率最高的商户
 * @param {string} startDate - YYYY-MM-DD
 * @param {string} endDate   - YYYY-MM-DD
 * @param {number} limit     - 返回前 N 个
 * @returns {Array<{ merchant: string, count: number, total: number, category: string }>}
 */
function getHighFrequencyMerchants(startDate, endDate, limit = 5) {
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
    .slice(0, limit);
}

// ============================================================
// 5. AI 分析文本生成
// ============================================================

/**
 * 根据账单数据生成人类可读的 AI 分析摘要
 * @param {Object} bill - generateXxxBill() 返回的账单对象
 * @param {string} period - 'daily' | 'weekly' | 'monthly'
 * @returns {{ summary: string, highlights: string[], suggestions: string[] }}
 */
function generateBillInsights(bill, period) {
  const highlights = [];
  const suggestions = [];

  // 总览
  if (bill.totalExpense === 0) {
    return {
      summary: period === 'daily' ? '今天还没有消费记录，继续保持！⭐' :
               period === 'weekly' ? '本周暂无消费记录。' : '本月暂无消费记录。',
      highlights: [],
      suggestions: ['开始记一笔账吧！上传微信截图或手动添加都可以哦。']
    };
  }

  // 消费水平评价
  if (period === 'daily') {
    if (bill.totalExpense < 30) highlights.push('今日消费控制得很好，给你一颗星星 ⭐');
    else if (bill.totalExpense < 80) highlights.push('今日消费在正常范围');
    else highlights.push('今日消费偏高，可以回顾一下是否必要');

    if (bill.largestTransaction && bill.largestTransaction.amount > 50) {
      highlights.push(`最大单笔「${bill.largestTransaction.note || '未知'}」¥${bill.largestTransaction.amount.toFixed(2)}`);
    }
  }

  if (period === 'weekly') {
    const avg = bill.avgDailyExpense;
    if (avg < 40) highlights.push('本周日均消费控制优秀 ⭐');
    else if (avg < 80) highlights.push('本周日均消费正常');
    else highlights.push('本周日均消费偏高，下周注意控制');

    if (bill.highestDay) {
      highlights.push(`${formatDate(bill.highestDay.date)} 消费最高 ¥${bill.highestDay.amount.toFixed(2)}`);
    }

    const wdVWe = bill.weekendVsWeekday;
    if (wdVWe.weekendAvg > wdVWe.weekdayAvg * 1.5) {
      suggestions.push('周末消费明显高于工作日，可以规划周末预算');
    }
  }

  if (period === 'monthly') {
    if (bill.savingsRate >= 30) highlights.push(`储蓄率 ${bill.savingsRate.toFixed(0)}%，太棒了！🌟`);
    else if (bill.savingsRate > 0) highlights.push(`储蓄率 ${bill.savingsRate.toFixed(0)}%，还有提升空间`);
    else highlights.push('本月支出大于收入，需要注意收支平衡');

    if (bill.lastMonthComparison.change !== 0) {
      const dir = bill.lastMonthComparison.change > 0 ? '增长' : '下降';
      highlights.push(`较上月${dir} ${Math.abs(bill.lastMonthComparison.change).toFixed(0)}%`);
    }

    if (bill.budget > 0) {
      if (bill.budgetUsage > 90) suggestions.push('预算即将用完，请控制非必要支出！');
      else if (bill.budgetUsage > 70) suggestions.push('预算已使用 ' + bill.budgetUsage.toFixed(0) + '%，注意节奏');
    }
  }

  // 分类建议
  if (bill.topCategory) {
    const catRatio = (bill.topCategory.amount / bill.totalExpense) * 100;
    if (catRatio > 50) {
      suggestions.push(`「${bill.topCategory.name}」占总支出 ${catRatio.toFixed(0)}%，占比偏高`);
    }
  }

  // 高频消费提醒
  if (bill.highFrequency && bill.highFrequency.length > 0) {
    const top = bill.highFrequency[0];
    if (top.count >= 3) {
      highlights.push(`最常消费：「${top.merchant}」共 ${top.count} 次，合计 ¥${top.total.toFixed(2)}`);
    }
  }

  // 饮食/外卖专项分析
  const foodTotal = (bill.categoryBreakdown?.['饮食'] || 0) + (bill.categoryBreakdown?.['外卖'] || 0);
  if (foodTotal > 0 && bill.totalExpense > 0) {
    const foodRatio = (foodTotal / bill.totalExpense) * 100;
    if (foodRatio > 60) {
      suggestions.push('饮食+外卖占比超过 60%，建议多在食堂就餐以降低饮食成本');
    }
  }

  const summary = highlights.length > 0
    ? highlights[0]
    : '消费情况正常，继续保持良好的记账习惯！';

  return { summary, highlights: highlights.slice(1), suggestions };
}
