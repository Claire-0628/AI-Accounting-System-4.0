/**
 * storage.js - localStorage 数据管理层
 * 负责所有账单记录的增删改查操作
 */

// 本地存储的 key 名称
const STORAGE_KEY = 'ai_accounting_records';
const THEME_KEY = 'ai_accounting_theme';
const BUDGET_KEY = 'ai_accounting_budget';

/**
 * 获取所有账单记录
 * @returns {Array} 账单记录数组
 */
function getRecords() {
  const data = localStorage.getItem(STORAGE_KEY);
  return data ? JSON.parse(data) : [];
}

/**
 * 保存所有账单记录
 * @param {Array} records - 账单记录数组
 */
function saveRecords(records) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

/**
 * 添加一条新记录
 * @param {Object} record - 单条记录 { id, type, category, subCategory, amount, note, date }
 */
function addRecord(record) {
  const records = getRecords();
  // 生成唯一 ID（时间戳 + 随机数）
  record.id = Date.now().toString(36) + Math.random().toString(36).substring(2, 7);
  record.date = record.date || new Date().toISOString().split('T')[0];
  records.unshift(record); // 最新记录放在最前面
  saveRecords(records);
  return record;
}

/**
 * 根据 ID 删除一条记录
 * @param {string} id - 记录 ID
 * @returns {boolean} 是否删除成功
 */
function deleteRecord(id) {
  const records = getRecords();
  const index = records.findIndex(r => r.id === id);
  if (index !== -1) {
    records.splice(index, 1);
    saveRecords(records);
    return true;
  }
  return false;
}

/**
 * 搜索记录（按备注或分类名称模糊匹配）
 * @param {string} keyword - 搜索关键词
 * @returns {Array} 匹配的记录数组
 */
function searchRecords(keyword) {
  const records = getRecords();
  if (!keyword || keyword.trim() === '') return records;
  const kw = keyword.toLowerCase().trim();
  return records.filter(r =>
    (r.note && r.note.toLowerCase().includes(kw)) ||
    (r.category && r.category.toLowerCase().includes(kw)) ||
    (r.subCategory && r.subCategory.toLowerCase().includes(kw))
  );
}

/**
 * 获取今日总支出
 * @returns {number}
 */
function getTodayExpense() {
  const today = new Date().toISOString().split('T')[0];
  return getRecords()
    .filter(r => r.type === 'expense' && r.date === today)
    .reduce((sum, r) => sum + r.amount, 0);
}

/**
 * 获取本周总支出（周一到周日）
 * @returns {number}
 */
function getWeekExpense() {
  const now = new Date();
  const dayOfWeek = now.getDay();
  // 计算本周一的日期（周日为0，改为周一为起始）
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(now);
  monday.setDate(now.getDate() + mondayOffset);
  const mondayStr = monday.toISOString().split('T')[0];

  return getRecords()
    .filter(r => r.type === 'expense' && r.date >= mondayStr)
    .reduce((sum, r) => sum + r.amount, 0);
}

/**
 * 获取本周总收入
 * @returns {number}
 */
function getWeekIncome() {
  const now = new Date();
  const dayOfWeek = now.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(now);
  monday.setDate(now.getDate() + mondayOffset);
  const mondayStr = monday.toISOString().split('T')[0];

  return getRecords()
    .filter(r => r.type === 'income' && r.date >= mondayStr)
    .reduce((sum, r) => sum + r.amount, 0);
}

/**
 * 获取本月总支出
 * @returns {number}
 */
function getMonthExpense() {
  const monthPrefix = new Date().toISOString().substring(0, 7); // "YYYY-MM"
  return getRecords()
    .filter(r => r.type === 'expense' && r.date.startsWith(monthPrefix))
    .reduce((sum, r) => sum + r.amount, 0);
}

/**
 * 获取本月总收入
 * @returns {number}
 */
function getMonthIncome() {
  const monthPrefix = new Date().toISOString().substring(0, 7);
  return getRecords()
    .filter(r => r.type === 'income' && r.date.startsWith(monthPrefix))
    .reduce((sum, r) => sum + r.amount, 0);
}

/**
 * 计算总余额（总收入 - 总支出）
 * @returns {number}
 */
function getTotalBalance() {
  const records = getRecords();
  const totalIncome = records
    .filter(r => r.type === 'income')
    .reduce((sum, r) => sum + r.amount, 0);
  const totalExpense = records
    .filter(r => r.type === 'expense')
    .reduce((sum, r) => sum + r.amount, 0);
  return totalIncome - totalExpense;
}

/**
 * 获取每月预算
 * @returns {number}
 */
function getMonthlyBudget() {
  const budget = localStorage.getItem(BUDGET_KEY);
  return budget ? parseFloat(budget) : 0;
}

/**
 * 设置每月预算
 * @param {number} amount - 预算金额
 */
function setMonthlyBudget(amount) {
  localStorage.setItem(BUDGET_KEY, amount.toString());
}

/**
 * 获取本月各分类支出汇总
 * @returns {Object} { 分类名: 金额 }
 */
function getCategoryExpenses() {
  const monthPrefix = new Date().toISOString().substring(0, 7);
  const expenses = getRecords().filter(
    r => r.type === 'expense' && r.date.startsWith(monthPrefix)
  );
  const summary = {};
  expenses.forEach(r => {
    const cat = r.category || '其他';
    summary[cat] = (summary[cat] || 0) + r.amount;
  });
  return summary;
}

/**
 * 获取今日记录
 * @returns {Array}
 */
function getTodayRecords() {
  const today = new Date().toISOString().split('T')[0];
  return getRecords().filter(r => r.date === today);
}

/**
 * 获取所有月份标签（用于报告选择）
 * @returns {Array<string>}
 */
function getAvailableMonths() {
  const months = new Set();
  getRecords().forEach(r => {
    if (r.date) {
      months.add(r.date.substring(0, 7));
    }
  });
  return Array.from(months).sort().reverse();
}

/**
 * 获取指定月份的记录
 * @param {string} monthStr - "YYYY-MM"
 * @returns {Array}
 */
function getMonthRecords(monthStr) {
  return getRecords().filter(r => r.date && r.date.startsWith(monthStr));
}
