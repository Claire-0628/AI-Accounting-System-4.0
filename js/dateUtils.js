/**
 * dateUtils.js — 日期工具模块
 *
 * 所有日期计算集中管理，不依赖外部库。
 * 周定义：周一至周日（ISO 8601 风格但周日仍为周日）
 */

/**
 * 获取当前日期字符串 YYYY-MM-DD
 * @returns {string}
 */
function todayStr() {
  return new Date().toISOString().split('T')[0];
}

/**
 * 获取指定日期所在周的周一日期
 * @param {Date} [date=new Date()] - 参考日期
 * @returns {Date} 周一 00:00:00
 */
function getMonday(date) {
  const d = new Date(date || new Date());
  const day = d.getDay();
  const offset = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + offset);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * 获取指定日期所在周的周日日期
 * @param {Date} [date=new Date()] - 参考日期
 * @returns {Date} 周日 23:59:59
 */
function getSunday(date) {
  const d = new Date(date || new Date());
  const day = d.getDay();
  const offset = day === 0 ? 0 : 7 - day;
  d.setDate(d.getDate() + offset);
  d.setHours(23, 59, 59, 999);
  return d;
}

/**
 * 获取指定日期所在周的范围
 * @param {Date} [date=new Date()]
 * @returns {{ weekStart: string, weekEnd: string, label: string }}
 *   weekStart = "YYYY-MM-DD" (周一), weekEnd = "YYYY-MM-DD" (周日)
 */
function getWeekRange(date) {
  const ref = date || new Date();
  const mon = getMonday(ref);
  const sun = getSunday(ref);
  const fmt = d => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };
  return {
    weekStart: fmt(mon),
    weekEnd: fmt(sun),
    label: `${mon.getMonth() + 1}/${mon.getDate()} - ${sun.getMonth() + 1}/${sun.getDate()}`
  };
}

/**
 * 获取当前周范围（基于系统时间）
 * @returns {{ weekStart: string, weekEnd: string, label: string }}
 */
function getCurrentWeek() {
  return getWeekRange(new Date());
}

/**
 * 获取相对当前周的偏移周范围
 * @param {number} offset - 0=本周, -1=上周, +1=下周
 * @returns {{ weekStart: string, weekEnd: string, label: string }}
 */
function getRelativeWeek(offset) {
  const d = new Date();
  d.setDate(d.getDate() + offset * 7);
  return getWeekRange(d);
}

/**
 * 获取指定日期所在月的范围
 * @param {Date} [date=new Date()]
 * @returns {{ monthStart: string, monthEnd: string, monthStr: string, label: string }}
 */
function getMonthRange(date) {
  const ref = date || new Date();
  const y = ref.getFullYear();
  const m = ref.getMonth();
  const first = new Date(y, m, 1);
  const last = new Date(y, m + 1, 0);
  const fmt = d => {
    const yy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
  };
  const monthStr = `${y}-${String(m + 1).padStart(2, '0')}`;
  return {
    monthStart: fmt(first),
    monthEnd: fmt(last),
    monthStr,
    label: `${y}年${m + 1}月`
  };
}

/**
 * 获取当前月范围
 * @returns {{ monthStart: string, monthEnd: string, monthStr: string, label: string }}
 */
function getCurrentMonth() {
  return getMonthRange(new Date());
}

/**
 * 获取相对当前月的偏移月范围
 * @param {number} offset - 0=本月, -1=上月, +1=下月
 * @returns {{ monthStart: string, monthEnd: string, monthStr: string, label: string }}
 */
function getRelativeMonth(offset) {
  const d = new Date();
  d.setMonth(d.getMonth() + offset);
  return getMonthRange(d);
}

/**
 * 格式化日期为 YYYY-MM-DD
 * @param {Date} d
 * @returns {string}
 */
function fmtDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * 获取本周起始日期（兼容旧接口）
 * @returns {string} YYYY-MM-DD
 */
function thisMondayStr() {
  return getCurrentWeek().weekStart;
}

/**
 * 获取本月第一天日期（兼容旧接口）
 * @returns {string} YYYY-MM-DD
 */
function thisMonthFirstStr() {
  return getCurrentMonth().monthStart;
}

/**
 * 获取上月字符串（兼容旧接口）
 * @returns {string} YYYY-MM
 */
function lastMonthStr() {
  return getRelativeMonth(-1).monthStr;
}
