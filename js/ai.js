/**
 * ai.js — AI 智能分析引擎 v2
 *
 * 分类体系（两级）：
 *   三餐   → 外卖 / 食堂 / 聚餐
 *   加餐   → 饮品 / 零食
 *   娱乐   → 电影 / 游戏 / KTV / 旅游 / 会员订阅 / 其他娱乐
 *   出行   → 地铁公交 / 打车 / 高铁火车 / 共享单车 / 加油 / 其他出行
 *   生活缴费 → 话费 / 水电费 / 网费 / 房租 / 日用品 / 医疗 / 其他缴费
 *   学习   → 课程 / 书籍 / 文具 / 考试 / 自习
 *   其他   → 用户自定义
 *
 * 分类逻辑：关键词精确匹配 → 模糊匹配 → 默认"其他"
 */

// ============================================================
// 分类关键词映射表（每行：关键词 → 一级分类, 二级分类）
// ============================================================

const CATEGORY_RULES = [
  // ─── 三餐 / 外卖 ───
  { kw: ['美团外卖','美团','饿了么','叮咚买菜','朴朴','盒马','每日优鲜','叮咚'], cat: '三餐', sub: '外卖' },

  // ─── 三餐 / 食堂 ───
  { kw: ['食堂','餐厅','饭堂','校园餐厅','学生餐厅','教工餐厅'], cat: '三餐', sub: '食堂' },

  // ─── 三餐 / 聚餐 ───
  { kw: ['聚餐','海底捞','呷哺','小龙坎','大龙燚','谭鸭血','巴奴','火锅',
         '烧烤','木屋烧烤','很久以前','丰茂烤串','烤肉','烤鱼',
         '西贝','外婆家','绿茶','新白鹿','太二','探鱼','江边城外',
         '全聚德','东来顺','鼎泰丰','避风塘','点都德','广州酒家','陶陶居',
         '费大厨','农耕记','杨国福','张亮麻辣烫','麻辣烫',
         '麦当劳','肯德基','kfc','汉堡王','必胜客','赛百味','subway',
         '德克士','华莱士','塔斯汀','老乡鸡','真功夫','永和大王','永和豆浆',
         '吉野家','食其家','味千拉面','和府捞面',
         '饭店','酒店','大排档','私房菜','中餐','西餐','日料','韩料',
         '饺子','馄饨','抄手','面条','米线','米粉','螺蛳粉','酸辣粉',
         '黄焖鸡','猪脚饭','煲仔饭','盖浇饭','炒饭','麻辣香锅','香锅','干锅'], cat: '三餐', sub: '聚餐' },

  // ─── 加餐 / 饮品 ───
  { kw: ['瑞幸','luckin','星巴克','starbucks','喜茶','奈雪','蜜雪冰城',
         '茶百道','coco都可','coco','一点点','古茗','书亦烧仙草','沪上阿姨',
         '霸王茶姬','茶颜悦色','益禾堂','甜啦啦','库迪咖啡','manner','mstand',
         'tims','太平洋咖啡','挪瓦咖啡','nowwa',
         '奶茶','咖啡','茶','饮品','饮料','酸奶','牛奶','豆浆','果汁','冰沙','奶盖'], cat: '加餐', sub: '饮品' },

  // ─── 加餐 / 零食 ───
  { kw: ['零食','水果','蛋糕','面包','烘焙','甜品','卤味','绝味','周黑鸭',
         '久久丫','良品铺子','来伊份','三只松鼠','百果园','鲜丰水果',
         '便利店','711','7-eleven','全家','罗森','lawson','便利蜂','超市',
         '永辉超市','大润发','华润万家','物美','联华','家乐福','沃尔玛','山姆'], cat: '加餐', sub: '零食' },

  // ─── 娱乐 / 电影 ───
  { kw: ['电影','影院','电影院','万达影城','cgv','博纳','中影','猫眼','淘票票'], cat: '娱乐', sub: '电影' },

  // ─── 娱乐 / 游戏 ───
  { kw: ['steam','epic','switch','ps5','ps4','xbox','nintendo','王者荣耀','原神',
         '崩坏','和平精英','英雄联盟','lol','pubg','氪金','游戏充值','游戏','网吧','网咖','电竞'], cat: '娱乐', sub: '游戏' },

  // ─── 娱乐 / KTV ───
  { kw: ['ktv','唱歌','量贩','歌厅','麦乐迪','纯k'], cat: '娱乐', sub: 'KTV' },

  // ─── 娱乐 / 旅游 ───
  { kw: ['旅游','景点','门票','酒店','民宿','airbnb','携程旅行','马蜂窝','迪士尼',
         '环球影城','欢乐谷','长隆','游乐园','主题乐园','滑雪','温泉'], cat: '娱乐', sub: '旅游' },

  // ─── 娱乐 / 会员订阅 ───
  { kw: ['腾讯视频','爱奇艺','优酷','芒果tv','哔哩哔哩','bilibili','b站',
         '网易云音乐','网易云','qq音乐','酷狗','酷我','spotify','apple music',
         '视频会员','音乐会员','会员','订阅','斗鱼','虎牙','yy直播','抖音','快手'], cat: '娱乐', sub: '会员订阅' },

  // ─── 娱乐 / 其他娱乐 ───
  { kw: ['演唱会','音乐节','livehouse','展览','博物馆','美术馆','画廊',
         '剧本杀','密室逃脱','密室','桌游','麻将','棋牌','台球','保龄球',
         '溜冰','酒吧','club','夜店','live'], cat: '娱乐', sub: '其他娱乐' },

  // ─── 出行 / 地铁公交 ───
  { kw: ['地铁','公交','公交车','轨道交通','一卡通','交通卡','乘车码',
         '亿通行','北京一卡通','上海交通卡','深圳通','羊城通','天府通'], cat: '出行', sub: '地铁公交' },

  // ─── 出行 / 打车 ───
  { kw: ['滴滴出行','滴滴','花小猪','曹操出行','曹操','T3出行','T3','首汽约车',
         '神州专车','嘀嗒出行','嘀嗒','如祺出行','享道出行','阳光出行','万顺叫车',
         '出租车','网约车','顺风车'], cat: '出行', sub: '打车' },

  // ─── 出行 / 高铁火车 ───
  { kw: ['12306','铁路','高铁','动车','火车票','火车','机票','飞机','航空','航班',
         '携程','去哪儿','飞猪','同程','东方航空','南方航空','中国国航','海南航空','春秋航空'], cat: '出行', sub: '高铁火车' },

  // ─── 出行 / 共享单车 ───
  { kw: ['哈啰','哈啰出行','哈罗','美团单车','摩拜','mobike','青桔单车','青桔','小遛','喵走','街兔'], cat: '出行', sub: '共享单车' },

  // ─── 出行 / 加油 ───
  { kw: ['中石化','中石油','加油站','加油','充电桩','特来电','星星充电'], cat: '出行', sub: '加油' },

  // ─── 出行 / 其他出行 ───
  { kw: ['高速','etc','停车','停车场','停简单','捷停车','洗车'], cat: '出行', sub: '其他出行' },

  // ─── 生活缴费 / 话费 ───
  { kw: ['中国移动','中国联通','中国电信','移动','联通','电信','话费','流量','手机充值','话费充值'], cat: '生活缴费', sub: '话费' },

  // ─── 生活缴费 / 水电费 ───
  { kw: ['电费','水费','燃气','天然气','暖气','自来水','国家电网','南方电网','电力','水务','燃气公司'], cat: '生活缴费', sub: '水电费' },

  // ─── 生活缴费 / 网费 ───
  { kw: ['宽带','网费','校园网','wifi'], cat: '生活缴费', sub: '网费' },

  // ─── 生活缴费 / 房租 ───
  { kw: ['房租','租金','物业','物业费','房产中介','链家','贝壳','自如'], cat: '生活缴费', sub: '房租' },

  // ─── 生活缴费 / 日用品 ───
  { kw: ['日用品','洗漱','纸巾','洗衣液','沐浴露','洗发水','牙膏','毛巾','洗衣','干洗','理发','美发','剪发','发型'], cat: '生活缴费', sub: '日用品' },

  // ─── 生活缴费 / 医疗 ───
  { kw: ['医院','挂号','门诊','体检','药店','药房','买药','医保','社保','牙科','口腔','眼科','耳鼻喉'], cat: '生活缴费', sub: '医疗' },

  // ─── 生活缴费 / 其他缴费 ───
  { kw: ['保险','人寿','平安','太平洋保险','快递费','运费','邮费','顺丰','中通','圆通','韵达','申通','极兔','菜鸟'], cat: '生活缴费', sub: '其他缴费' },

  // ─── 学习 / 课程 ───
  { kw: ['课程','网课','培训班','辅导班','补习班','公开课','慕课','mooc','coursera',
         '网易云课堂','腾讯课堂','学堂在线','中国大学mooc','得到','极客时间',
         '知识星球','小鹅通','千聊','荔枝微课','知乎live','在行'], cat: '学习', sub: '课程' },

  // ─── 学习 / 书籍 ───
  { kw: ['图书','书籍','课本','教材','二手书','教辅','考研','考公','考编',
         '多抓鱼','孔夫子','当当网','kindle','微信读书','得到电子书',
         '豆瓣阅读','多看','蜗牛读书'], cat: '学习', sub: '书籍' },

  // ─── 学习 / 文具 ───
  { kw: ['文具','笔','本子','笔记本','文具店','晨光','得力','无印良品','muji',
         '百乐','三菱','斑马','国誉','修正带','橡皮','尺子','文具盒'], cat: '学习', sub: '文具' },

  // ─── 学习 / 考试 ───
  { kw: ['考试','报名费','考试费','四六级','cet','托福','toefl','雅思','ielts',
         'gre','gmat','acca','cfa','cpa','法考','教资','考研报名',
         '驾校','驾照','普通话','计算机二级','软考'], cat: '学习', sub: '考试' },

  // ─── 学习 / 自习 ───
  { kw: ['自习','自习室','图书馆','打印','复印','打印店','扫描','论文查重',
         '知网','查重','降重','文献','知网研学'], cat: '学习', sub: '自习' },

  // ─── 网购（归入其他） ───
  { kw: ['淘宝','天猫','京东','拼多多','唯品会','得物','闲鱼','1688','苏宁易购',
         '苏宁','当当','网易考拉','亚马逊','amazon','优衣库','nike','adidas',
         '小米商城','华为商城','apple store'], cat: '其他', sub: '网购' },
];

// ============================================================
// 默认分类定义
// ============================================================

const DEFAULT_CATEGORIES = [
  { name: '三餐',   emoji: '🍚' },
  { name: '加餐',   emoji: '🧋' },
  { name: '娱乐',   emoji: '🎮' },
  { name: '出行',   emoji: '🚌' },
  { name: '生活缴费', emoji: '🏠' },
  { name: '学习',   emoji: '📚' },
  { name: '其他',   emoji: '📌' },
];

/** 一级分类 + 默认子分类列表 */
const DEFAULT_SUBS = {
  '三餐':   ['外卖', '食堂', '聚餐'],
  '加餐':   ['饮品', '零食'],
  '娱乐':   ['电影', '游戏', 'KTV', '旅游', '会员订阅', '其他娱乐'],
  '出行':   ['地铁公交', '打车', '高铁火车', '共享单车', '加油', '其他出行'],
  '生活缴费': ['话费', '水电费', '网费', '房租', '日用品', '医疗', '其他缴费'],
  '学习':   ['课程', '书籍', '文具', '考试', '自习'],
  '其他':   []
};

// Backward-compat alias
const CATEGORY_TREE = DEFAULT_SUBS;

// ============================================================
// 分类持久化存储
// ============================================================

const CATEGORIES_STORAGE_KEY = 'ai_accounting_categories';
const SUBCATEGORIES_STORAGE_KEY = 'ai_accounting_subcategories';

/**
 * 获取所有一级分类（含用户自定义）
 * @returns {Array<{name: string, emoji: string}>}
 */
function getCategories() {
  try {
    const stored = localStorage.getItem(CATEGORIES_STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // 迁移：确保默认分类都存在
        let changed = false;
        for (const dc of DEFAULT_CATEGORIES) {
          if (!parsed.find(c => c.name === dc.name)) {
            parsed.push({ name: dc.name, emoji: dc.emoji });
            changed = true;
          }
        }
        if (changed) localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(parsed));
        return parsed;
      }
    }
  } catch (e) { /* ignore */ }
  localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(DEFAULT_CATEGORIES));
  return [...DEFAULT_CATEGORIES];
}

function saveCategories(list) {
  localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(list));
}

function addCategory(name, emoji) {
  if (!name || !name.trim()) return false;
  const trimmed = name.trim();
  const list = getCategories();
  if (list.find(c => c.name === trimmed)) return false; // 重名
  list.push({ name: trimmed, emoji: emoji || '📌' });
  saveCategories(list);
  return true;
}

function updateCategory(oldName, newName, newEmoji) {
  if (!newName || !newName.trim()) return false;
  const trimmed = newName.trim();
  const list = getCategories();
  const idx = list.findIndex(c => c.name === oldName);
  if (idx === -1) return false;
  // 检查重名（排除自身）
  if (list.find((c, i) => i !== idx && c.name === trimmed)) return false;
  list[idx].name = trimmed;
  if (newEmoji) list[idx].emoji = newEmoji;
  saveCategories(list);

  // 同步更新子分类 key
  if (oldName !== trimmed) {
    const subs = getAllSubCategories();
    if (subs[oldName]) { subs[trimmed] = subs[oldName]; delete subs[oldName]; }
    saveAllSubCategories(subs);
  }
  return true;
}

function deleteCategory(name) {
  if (name === '其他') return false; // 保护"其他"
  const list = getCategories();
  const idx = list.findIndex(c => c.name === name);
  if (idx === -1) return false;
  list.splice(idx, 1);
  saveCategories(list);

  // 同时删除其子分类
  const subs = getAllSubCategories();
  delete subs[name];
  saveAllSubCategories(subs);
  return true;
}

/** 一级分类 emoji（从持久化数据读取） */
function getCategoryEmoji(category) {
  if (category === '收入') return '💰';
  const list = getCategories();
  const found = list.find(c => c.name === category);
  return found ? found.emoji : '📌';
}

// ============================================================
// 子分类持久化存储
// ============================================================

/** 获取所有子分类数据 */
function getAllSubCategories() {
  try {
    const stored = localStorage.getItem(SUBCATEGORIES_STORAGE_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch (e) { return {}; }
}

function saveAllSubCategories(map) {
  localStorage.setItem(SUBCATEGORIES_STORAGE_KEY, JSON.stringify(map));
}

/** 获取完整的子分类列表（含自定义） */
function getSubCategoriesFor(category) {
  const defaults = DEFAULT_SUBS[category] || [];
  const allStored = getAllSubCategories();
  const customs = allStored[category] || [];
  // 合并去重：默认 + 自定义（排除已在默认中的）
  const merged = [...defaults];
  customs.forEach(s => { if (!merged.includes(s)) merged.push(s); });
  return merged;
}

function addSubCategory(category, name) {
  if (!name || !name.trim()) return false;
  const trimmed = name.trim();
  const allStored = getAllSubCategories();
  if (!allStored[category]) allStored[category] = [];
  if (allStored[category].includes(trimmed)) return false;
  // 也不允许与默认重名
  const defaults = DEFAULT_SUBS[category] || [];
  if (defaults.includes(trimmed)) return false;
  allStored[category].push(trimmed);
  saveAllSubCategories(allStored);
  return true;
}

function updateSubCategory(category, oldName, newName) {
  if (!newName || !newName.trim()) return false;
  const trimmed = newName.trim();
  const allStored = getAllSubCategories();
  if (!allStored[category]) return false;
  const idx = allStored[category].indexOf(oldName);
  if (idx === -1) return false;
  allStored[category][idx] = trimmed;
  saveAllSubCategories(allStored);
  return true;
}

function deleteSubCategory(category, name) {
  // 不允许删除默认子分类（只允许删除自定义的）
  const defaults = DEFAULT_SUBS[category] || [];
  if (defaults.includes(name)) return false;
  const allStored = getAllSubCategories();
  if (!allStored[category]) return false;
  const idx = allStored[category].indexOf(name);
  if (idx === -1) return false;
  allStored[category].splice(idx, 1);
  saveAllSubCategories(allStored);
  return true;
}

// ============================================================
// 兼容旧版接口
// ============================================================

const CUSTOM_SUB_KEY = 'ai_accounting_custom_subs';

function getCustomSubCategories() {
  try { const d = localStorage.getItem(CUSTOM_SUB_KEY); return d ? JSON.parse(d) : []; }
  catch { return []; }
}

function saveCustomSubCategory(name) {
  if (!name || name.trim().length < 2) return;
  const trimmed = name.trim();
  // 迁移到新存储
  addSubCategory('其他', trimmed);
  // 同时维护旧版兼容
  const list = getCustomSubCategories();
  if (!list.includes(trimmed)) { list.push(trimmed); localStorage.setItem(CUSTOM_SUB_KEY, JSON.stringify(list)); }
}

// ============================================================
// AI 自动分类
// ============================================================

/**
 * 根据备注/商户名自动识别分类
 * @param {string} note - 消费备注/商户名称
 * @param {number} amount - 金额（可选，用于辅助判断）
 * @returns {{ category: string, subCategory: string, confidence: number, emoji: string }}
 */
function autoCategorize(note, amount) {
  if (!note || note.trim() === '') {
    return { category: '其他', subCategory: '', confidence: 0, emoji: '📌' };
  }

  const text = note.toLowerCase().trim();

  // 精确关键词匹配
  for (const rule of CATEGORY_RULES) {
    for (const keyword of rule.kw) {
      if (text.includes(keyword.toLowerCase())) {
        return {
          category: rule.cat,
          subCategory: rule.sub,
          confidence: 0.85,
          emoji: getCategoryEmoji(rule.cat)
        };
      }
    }
  }

  return { category: '其他', subCategory: '', confidence: 0, emoji: '📌' };
}

/** 别名：供外部以旧接口调用 */
function getCategoryConfig() {
  return CATEGORY_RULES.reduce((acc, rule) => {
    acc[rule.cat] = { keywords: rule.kw, emoji: getCategoryEmoji(rule.cat), budgetRatio: 0.2 };
    return acc;
  }, {});
}

// ============================================================
// 消费习惯分析
// ============================================================

function analyzeHabits(monthStr) {
  const monthPrefix = monthStr || new Date().toISOString().substring(0, 7);
  const records = getRecords().filter(r => r.type === 'expense' && r.date && r.date.startsWith(monthPrefix));

  if (records.length === 0) {
    return { summary: '本月暂无消费记录，开始记账吧！', tips: [], alerts: [], details: {} };
  }

  const totalExpense = records.reduce((s, r) => s + r.amount, 0);
  const categoryExpenses = {};
  const dailyExpenses = {};

  records.forEach(r => {
    const cat = r.category || '其他';
    categoryExpenses[cat] = (categoryExpenses[cat] || 0) + r.amount;
    dailyExpenses[r.date] = (dailyExpenses[r.date] || 0) + r.amount;
  });

  const sorted = Object.entries(categoryExpenses).sort((a, b) => b[1] - a[1]);
  const topCat = sorted[0];
  const days = Object.keys(dailyExpenses).length || 1;
  const avgDaily = totalExpense / days;

  // 周末 vs 工作日
  let weSum = 0, weDays = 0, wdSum = 0, wdDays = 0;
  for (const [d, a] of Object.entries(dailyExpenses)) {
    const dow = new Date(d).getDay();
    if (dow === 0 || dow === 6) { weSum += a; weDays++; }
    else { wdSum += a; wdDays++; }
  }

  let summary = `本月共支出 ¥${totalExpense.toFixed(2)}，${records.length} 笔。`;
  summary += `日均 ¥${avgDaily.toFixed(2)}，`;
  if (topCat) summary += `最多「${topCat[0]}」¥${topCat[1].toFixed(2)}（${(topCat[1]/totalExpense*100).toFixed(0)}%）。`;

  const tips = generateTips(categoryExpenses, totalExpense, weSum, wdSum, weDays, wdDays);
  const alerts = generateAlerts(categoryExpenses, totalExpense);

  return {
    summary, tips, alerts,
    details: { totalExpense, transactionCount: records.length, avgDaily, topCategory: topCat ? { name: topCat[0], amount: topCat[1] } : null, categoryBreakdown: categoryExpenses, dailyBreakdown: dailyExpenses }
  };
}

function generateTips(catExps, total, weSum, wdSum, weDays, wdDays) {
  const tips = [];
  const ratio = (cat, pct) => ({ cat, amt: catExps[cat] || 0, pct: ((catExps[cat]||0)/total*100) });

  const meals = ratio('三餐', 0);
  if (meals.pct > 55) tips.push({ icon:'🍚', title:'三餐消费偏高', content:`三餐占 ${meals.pct.toFixed(0)}%，建议多在食堂就餐。`, type:'warning' });
  else if (meals.pct < 10 && total > 0) tips.push({ icon:'🍚', title:'三餐消费偏低', content:'注意规律饮食哦！', type:'info' });

  const snacks = ratio('加餐', 0);
  if (snacks.pct > 30) tips.push({ icon:'🧋', title:'加餐消费偏高', content:'饮品零食占比超过30%，可适当控制。', type:'warning' });

  const fun = ratio('娱乐', 0);
  if (fun.pct > 35) tips.push({ icon:'🎮', title:'娱乐支出偏高', content:'多参加学校免费活动，减少娱乐开支。', type:'warning' });

  if (weDays > 0 && wdDays > 0) {
    const weAvg = weSum/weDays, wdAvg = wdSum/wdDays;
    if (weAvg > wdAvg * 2) tips.push({ icon:'📊', title:`周末日均消费是平日的${(weAvg/wdAvg).toFixed(1)}倍`, content:'提前规划周末预算。', type:'info' });
  }

  if (total > 0) tips.push({ icon:'💰', title:'储蓄提醒', content:'建议每月存下收入的 20%-30%。', type:'tip' });
  return tips;
}

function generateAlerts(catExps, total) {
  const alerts = [];
  const budget = getMonthlyBudget();
  if (budget > 0 && total > budget) {
    const over = ((total-budget)/budget*100).toFixed(0);
    alerts.push({ icon:'🚨', title:'月度预算超支！', content:`超出预算 ¥${(total-budget).toFixed(2)}（${over}%）。`, type:'danger' });
  } else if (budget > 0) {
    const d = new Date().getDate(), dim = new Date(new Date().getFullYear(), new Date().getMonth()+1, 0).getDate();
    if ((total/budget) > (d/dim)*1.3) alerts.push({ icon:'⚠️', title:'消费进度过快', content:'注意控制消费节奏。', type:'warning' });
  }
  return alerts;
}

// ============================================================
// 月度报告
// ============================================================

function generateMonthlyReport(monthStr) {
  const month = monthStr || new Date().toISOString().substring(0, 7);
  const records = getRecords().filter(r => r.date && r.date.startsWith(month));
  const expenses = records.filter(r => r.type === 'expense');
  const incomes = records.filter(r => r.type === 'income');
  const totalExpense = expenses.reduce((s, r) => s + r.amount, 0);
  const totalIncome = incomes.reduce((s, r) => s + r.amount, 0);
  const balance = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? (balance/totalIncome)*100 : 0;

  const catStats = {};
  expenses.forEach(r => { const c = r.category||'其他'; if(!catStats[c]) catStats[c]={amount:0,count:0,emoji:getCategoryEmoji(c)}; catStats[c].amount+=r.amount; catStats[c].count++; });
  const breakdown = Object.entries(catStats).map(([n,d]) => ({name:n,...d,ratio:d.amount/totalExpense})).sort((a,b)=>b.amount-a.amount);

  const habits = analyzeHabits(month);
  const budget = getMonthlyBudget();
  const budgetUsage = budget>0?(totalExpense/budget*100):0;

  let grade, ge, gc;
  if (balance>0 && savingsRate>=30) { grade='A'; ge='🌟'; gc='太棒了！理财能力超过90%的大学生！'; }
  else if (balance>0 && savingsRate>=15) { grade='B'; ge='👍'; gc='表现不错，还有提升空间。'; }
  else if (balance>0) { grade='C'; ge='💪'; gc='勉强及格，建议制定预算计划。'; }
  else if (totalExpense<=totalIncome*1.2) { grade='D'; ge='⚠️'; gc='本月超支，需要反思消费习惯。'; }
  else { grade='E'; ge='🚨'; gc='严重超支！建议立即控制非必要支出。'; }

  return { month, totalExpense, totalIncome, balance, savingsRate, budget, budgetUsage, categoryBreakdown:breakdown, transactionCount:expenses.length, incomeCount:incomes.length, grade, gradeEmoji:ge, gradeComment:gc, habits };
}

// ============================================================
// Enhanced AI Analysis
// ============================================================

/**
 * 根据周期对比数据生成 AI 分析
 * @param {Object} comparisonData - 来自 getComparisonAnalysis()
 * @returns {{ summary: string, insights: Array, warnings: Array, suggestions: Array }}
 */
function analyzePeriodComparison(comparisonData) {
  const { changes } = comparisonData.comparison;
  const periodLabel = comparisonData.periodLabel;
  const insights = [];
  const warnings = [];
  const suggestions = [];

  // 总体趋势
  if (changes.expensePct < -5) {
    insights.push({ icon: '📉', text: `本${periodLabel}支出下降 ${Math.abs(changes.expensePct).toFixed(1)}%，消费控制在改善`, type: 'good' });
  } else if (changes.expensePct > 10) {
    warnings.push({ icon: '📈', text: `本${periodLabel}支出增长 ${changes.expensePct.toFixed(1)}%，注意控制消费节奏`, type: 'warning' });
  }

  if (changes.incomePct > 5) {
    insights.push({ icon: '💰', text: `本${periodLabel}收入增长 ${changes.incomePct.toFixed(1)}%，财务状况改善`, type: 'good' });
  } else if (changes.incomePct < -10) {
    warnings.push({ icon: '⚠️', text: `本${periodLabel}收入下降 ${Math.abs(changes.incomePct).toFixed(1)}%，请关注收入来源`, type: 'warning' });
  }

  // 分类变化分析
  if (comparisonData.growingCategories.length > 0) {
    const topGrow = comparisonData.growingCategories[0];
    insights.push({
      icon: '🔺',
      text: `「${topGrow.category}」消费增长最快（+${topGrow.changePct.toFixed(0)}%），本期 ¥${topGrow.curAmount.toFixed(2)}`,
      type: 'info'
    });
  }

  if (comparisonData.decliningCategories.length > 0) {
    const topDecline = comparisonData.decliningCategories[0];
    insights.push({
      icon: '🔻',
      text: `「${topDecline.category}」消费下降最多（${topDecline.changePct.toFixed(0)}%），节省 ¥${Math.abs(topDecline.changeAmt).toFixed(2)}`,
      type: 'good'
    });
  }

  if (comparisonData.newCategories.length > 0) {
    insights.push({
      icon: '🆕',
      text: `新增消费分类：${comparisonData.newCategories.map(c => c.category).join('、')}`,
      type: 'info'
    });
  }

  // 建议
  if (changes.expensePct > 15) {
    suggestions.push({ icon: '💡', text: '支出增长较快，建议制定明确的预算计划并严格执行', type: 'tip' });
  }

  if (comparisonData.growingCategories.some(c => c.category === '娱乐' && c.changePct > 30)) {
    suggestions.push({ icon: '🎮', text: '娱乐消费增长明显，建议设置娱乐预算上限', type: 'tip' });
  }

  // Summary
  const summaryParts = [];
  if (changes.expensePct > 0) {
    summaryParts.push(`支出增长 ${changes.expensePct.toFixed(1)}%`);
  } else if (changes.expensePct < 0) {
    summaryParts.push(`支出下降 ${Math.abs(changes.expensePct).toFixed(1)}%`);
  } else {
    summaryParts.push('支出持平');
  }
  if (changes.incomePct > 0) {
    summaryParts.push(`收入增长 ${changes.incomePct.toFixed(1)}%`);
  } else if (changes.incomePct < 0) {
    summaryParts.push(`收入下降 ${Math.abs(changes.incomePct).toFixed(1)}%`);
  }

  return {
    summary: `本${periodLabel}${summaryParts.join('，')}。`,
    insights,
    warnings,
    suggestions
  };
}

/**
 * 上下文感知的 AI 分析（适用于 Drawer AI Tab）
 * @param {Object} context - { mode, stats, comparison, budget }
 * @returns {{ summary: string, insights: Array, warnings: Array, suggestions: Array }}
 */
function analyzeContext(context) {
  const { mode, stats, comparison, budget } = context;
  const periodLabel = mode === 'week' ? '本周' : '本月';
  const insights = [];
  const warnings = [];
  const suggestions = [];

  if (!stats || stats.totalExpense === 0) {
    return {
      summary: `${periodLabel}暂无消费记录，开始记账后 AI 将自动分析。`,
      insights: [],
      warnings: [],
      suggestions: [{ icon: '📝', text: '上传微信截图或手动添加一笔记录吧！', type: 'tip' }]
    };
  }

  // Basic stats
  const totalExpense = stats.totalExpense || 0;
  const totalIncome = stats.totalIncome || 0;
  const balance = totalIncome - totalExpense;
  const count = stats.expenseCount || stats.transactionCount || 0;

  insights.push({
    icon: '📊',
    text: `共消费 ¥${totalExpense.toFixed(2)}（${count} 笔），${mode === 'week' ? '日均 ¥' + (totalExpense / 7).toFixed(2) : '月均日支出 ¥' + (totalExpense / 30).toFixed(2)}`,
    type: 'info'
  });

  if (balance < 0) {
    warnings.push({
      icon: '⚠️',
      text: `${periodLabel}出现赤字 ¥${Math.abs(balance).toFixed(2)}，支出大于收入`,
      type: 'danger'
    });
  }

  // Category analysis
  const catEntries = Object.entries(stats.categorySummary || {}).sort((a, b) => b[1].amount - a[1].amount);
  if (catEntries.length > 0) {
    const topCat = catEntries[0];
    const topRatio = totalExpense > 0 ? (topCat[1].amount / totalExpense * 100) : 0;
    insights.push({
      icon: '🔝',
      text: `最大支出：「${topCat[0]}」¥${topCat[1].amount.toFixed(2)}（${topRatio.toFixed(0)}%）`,
      type: 'info'
    });

    if (topRatio > 50) {
      warnings.push({
        icon: '📊',
        text: `「${topCat[0]}」占比 ${topRatio.toFixed(0)}%，消费过于集中`,
        type: 'warning'
      });
    }
  }

  // Budget warnings
  if (budget && budget.totalBudget > 0 && mode === 'month') {
    const usage = budget.totalUsage || 0;
    if (usage > 100) {
      warnings.push({
        icon: '🚨',
        text: `已超出预算 ¥${(totalExpense - budget.totalBudget).toFixed(2)}（${usage.toFixed(0)}%）`,
        type: 'danger'
      });
      suggestions.push({
        icon: '💡',
        text: '建议立即减少非必要开支，下月制定更合理的预算',
        type: 'tip'
      });
    } else if (usage > 80) {
      warnings.push({
        icon: '⚡',
        text: `预算已使用 ${usage.toFixed(0)}%，剩余 ¥${budget.totalRemaining.toFixed(2)}`,
        type: 'warning'
      });
    }
  }

  // Comparison insights
  if (comparison) {
    const changes = comparison.changes || {};
    if (Math.abs(changes.expensePct || 0) > 5) {
      const dir = (changes.expensePct || 0) > 0 ? '增长' : '减少';
      insights.push({
        icon: (changes.expensePct || 0) > 0 ? '📈' : '📉',
        text: `较上${periodLabel}${dir} ${Math.abs(changes.expensePct || 0).toFixed(1)}%`,
        type: (changes.expensePct || 0) > 0 ? 'warning' : 'good'
      });
    }
  }

  // Food analysis
  const foodTotal = (stats.categorySummary['三餐']?.amount || 0) + (stats.categorySummary['加餐']?.amount || 0);
  if (totalExpense > 0 && foodTotal / totalExpense > 0.55) {
    suggestions.push({
      icon: '🍚',
      text: '饮食消费占比超过55%，建议多在食堂就餐，预计每月可节省15%-20%',
      type: 'tip'
    });
  }

  return {
    summary: `${periodLabel}消费 ¥${totalExpense.toFixed(2)}，${count} 笔。${balance >= 0 ? '收支平衡良好。' : '注意控制支出。'}`,
    insights,
    warnings,
    suggestions
  };
}

/**
 * 生成省钱建议（基于分类和预算）
 * @param {Object} categoryBreakdown - { 分类名: { amount, count } }
 * @param {number} budget - 总预算
 * @returns {Array<{category: string, suggestion: string, savingAmount: number}>}
 */
function generateSavingSuggestions(categoryBreakdown, budget) {
  const suggestions = [];
  const categories = Object.entries(categoryBreakdown || {})
    .map(([name, data]) => ({ name, amount: data.amount || 0, count: data.count || 0 }))
    .sort((a, b) => b.amount - a.amount);

  categories.forEach(cat => {
    const idealRatios = {
      '三餐': 0.35,
      '加餐': 0.10,
      '娱乐': 0.15,
      '出行': 0.10,
      '生活缴费': 0.20,
      '学习': 0.10
    };

    const idealRatio = idealRatios[cat.name];
    if (idealRatio && budget > 0 && cat.amount > budget * idealRatio * 1.2) {
      const targetAmount = budget * idealRatio;
      const savingPotential = cat.amount - targetAmount;
      suggestions.push({
        category: cat.name,
        suggestion: `「${cat.name}」超理想占比，可削减约 ¥${savingPotential.toFixed(0)}`,
        savingAmount: savingPotential
      });
    }
  });

  return suggestions.sort((a, b) => b.savingAmount - a.savingAmount);
}

/**
 * 检测消费模式
 * @param {Array} records - 记录数组
 * @param {number} days - 分析天数
 * @returns {Array<{pattern: string, severity: string, suggestion: string}>}
 */
function detectSpendingPatterns(records, days) {
  const patterns = [];
  if (!records || records.length < 5) return patterns;

  const expenses = records.filter(r => r.type === 'expense');

  // Weekend vs weekday
  let weSum = 0, weCount = 0, wdSum = 0, wdCount = 0;
  expenses.forEach(r => {
    const dow = new Date(r.date).getDay();
    if (dow === 0 || dow === 6) { weSum += r.amount; weCount++; }
    else { wdSum += r.amount; wdCount++; }
  });

  const weAvg = weCount > 0 ? weSum / weCount : 0;
  const wdAvg = wdCount > 0 ? wdSum / wdCount : 0;

  if (weAvg > wdAvg * 1.5 && weCount > 0) {
    patterns.push({
      pattern: '周末高消费',
      severity: 'warning',
      suggestion: `周末日均消费 ¥${weAvg.toFixed(0)}，是工作日的 ${(weAvg / wdAvg).toFixed(1)} 倍。建议提前规划周末预算。`
    });
  }

  // Small frequent purchases
  const smallPurchases = expenses.filter(r => r.amount < 20);
  if (smallPurchases.length > expenses.length * 0.4) {
    patterns.push({
      pattern: '小额高频消费',
      severity: 'info',
      suggestion: `小额消费（<¥20）占总支出的 ${(smallPurchases.length / expenses.length * 100).toFixed(0)}%，积少成多。`
    });
  }

  // Single large purchase
  const sorted = [...expenses].sort((a, b) => b.amount - a.amount);
  if (sorted.length > 0 && sorted[0].amount > (wdAvg + weAvg) * 3) {
    patterns.push({
      pattern: '大额单笔消费',
      severity: 'warning',
      suggestion: `最大单笔「${sorted[0].note || '未知'}」¥${sorted[0].amount.toFixed(2)}，注意大额消费的预算规划。`
    });
  }

  return patterns;
}
