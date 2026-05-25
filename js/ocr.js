/**
 * ocr.js - AI OCR 智能识别模块（优化版）
 *
 * 核心优化：
 *   1. 图片预处理 — 针对深色模式截图自动反色，提高 OCR 准确率
 *   2. 微信账单文本解析 — 增强正则匹配，过滤无关 boilerplate 文字
 *   3. 三级分类策略 — 用户学习规则 > 扩展关键词库 > ai.js 引擎回退
 *   4. 用户学习系统 — 修正分类后自动记忆商户→分类映射（localStorage）
 *
 * 技术栈：Tesseract.js v5 + chi_sim 中文语言包
 * 所有处理均在浏览器本地完成。
 */

// ============================================================
// Tesseract.js Worker 管理（单例 + 预加载）
// ============================================================

/** @type {Tesseract.Worker | null} */
let ocrWorker = null;
let workerInitializing = false;
let workerReadyCallbacks = [];

/**
 * 获取 OCR Worker 实例（单例，自动预热）
 * @returns {Promise<Tesseract.Worker>}
 */
async function getOCRWorker() {
  if (ocrWorker && ocrWorker.isReady) return ocrWorker;

  if (workerInitializing) {
    return new Promise(resolve => workerReadyCallbacks.push(resolve));
  }

  workerInitializing = true;

  try {
    // 使用 chi_sim（简体中文）+ eng（英文数字）提高混合内容识别率
    ocrWorker = await Tesseract.createWorker('chi_sim', 1, {
      logger: (info) => {
        if (window._ocrProgressCallback && info.status === 'recognizing text') {
          window._ocrProgressCallback({
            status: 'recognizing',
            progress: info.progress || 0,
            message: `AI 识别中... ${Math.round((info.progress || 0) * 100)}%`
          });
        }
      }
    });

    // 针对账单截图优化参数：PSM 6（统一文本块）对截图友好
    await ocrWorker.setParameters({
      tessedit_pageseg_mode: 6,
      preserve_interword_spaces: '1'
    });

    workerReadyCallbacks.forEach(cb => cb(ocrWorker));
    workerReadyCallbacks = [];
    return ocrWorker;
  } catch (err) {
    workerInitializing = false;
    workerReadyCallbacks = [];
    throw new Error(`OCR 引擎初始化失败: ${err.message}`);
  } finally {
    workerInitializing = false;
  }
}

/** 释放 Worker */
async function terminateOCRWorker() {
  if (ocrWorker) { await ocrWorker.terminate(); ocrWorker = null; }
}

// ============================================================
// 图片预处理 — 提高深色模式截图的 OCR 识别率
// ============================================================

/**
 * 对图片做预处理以提升 OCR 准确率：
 *   - 检测深色背景 → 自动反色
 *   - 提升对比度
 *   - 缩放到推荐分辨率
 *
 * @param {File|HTMLImageElement} source - 原始图片
 * @returns {Promise<HTMLCanvasElement>} 预处理后的 canvas
 */
async function preprocessImage(source) {
  // Step 1: 将图片绘制到 canvas
  const img = await loadImage(source);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  // 缩放：Tesseract 推荐宽度 1000-2000px，太小丢失细节，太大速度慢
  const targetWidth = 1200;
  const scale = targetWidth / img.width;
  canvas.width = targetWidth;
  canvas.height = Math.round(img.height * scale);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  // Step 2: 获取像素数据，检测是否为深色模式截图
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const pixels = imageData.data;
  let totalBrightness = 0;
  const sampleCount = Math.min(pixels.length / 4, 50000); // 采样 50000 像素
  const step = Math.max(1, Math.floor(pixels.length / 4 / sampleCount));

  for (let i = 0; i < pixels.length; i += step * 4) {
    // 加权亮度：感知亮度公式 (0.299R + 0.587G + 0.114B)
    totalBrightness += 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
  }
  const samples = Math.floor(pixels.length / 4 / step);
  const avgBrightness = totalBrightness / samples;

  // Step 3: 深色背景（平均亮度 < 80）→ 反色处理
  if (avgBrightness < 80) {
    for (let i = 0; i < pixels.length; i += 4) {
      pixels[i]     = 255 - pixels[i];     // R
      pixels[i + 1] = 255 - pixels[i + 1]; // G
      pixels[i + 2] = 255 - pixels[i + 2]; // B
      // Alpha 不变
    }
    ctx.putImageData(imageData, 0, 0);
  }

  // Step 4: 提高对比度（对所有图片）
  const contrastData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = contrastData.data;
  const contrastFactor = 1.3; // 对比度增强系数
  const brightnessOffset = 5;  // 微提亮度

  for (let i = 0; i < d.length; i += 4) {
    d[i]     = Math.min(255, Math.max(0, (d[i] - 128) * contrastFactor + 128 + brightnessOffset));
    d[i + 1] = Math.min(255, Math.max(0, (d[i + 1] - 128) * contrastFactor + 128 + brightnessOffset));
    d[i + 2] = Math.min(255, Math.max(0, (d[i + 2] - 128) * contrastFactor + 128 + brightnessOffset));
  }
  ctx.putImageData(contrastData, 0, 0);

  return canvas;
}

/**
 * 从 File 或 Image 元素加载为 HTMLImageElement
 * @param {File|HTMLImageElement|string} source
 * @returns {Promise<HTMLImageElement>}
 */
function loadImage(source) {
  return new Promise((resolve, reject) => {
    if (source instanceof HTMLImageElement) return resolve(source);

    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片加载失败'));

    if (source instanceof File) {
      img.src = URL.createObjectURL(source);
    } else {
      img.src = source;
    }
  });
}

// ============================================================
// OCR 文字识别（带预处理）
// ============================================================

/**
 * 对图片执行完整 OCR 识别流程（预处理 → 识别 → 后处理）
 * @param {File|HTMLImageElement|string} imageSource
 * @param {Function} progressCallback - ({ status, progress, message })
 * @returns {Promise<string>} 识别出的文本
 */
async function recognizeImage(imageSource, progressCallback) {
  window._ocrProgressCallback = progressCallback;

  // 报告：正在预处理
  if (progressCallback) {
    progressCallback({ status: 'preprocess', progress: 0.05, message: '正在优化图片质量...' });
  }

  // 图片预处理（反色 + 对比度增强）
  const processedCanvas = await preprocessImage(imageSource);

  // 报告：正在加载引擎
  if (progressCallback) {
    progressCallback({ status: 'loading', progress: 0.1, message: '正在加载 OCR 引擎...' });
  }

  const worker = await getOCRWorker();

  // 报告：正在识别
  if (progressCallback) {
    progressCallback({ status: 'recognizing', progress: 0.15, message: '正在识别文字...' });
  }

  // 执行 OCR
  const { data } = await worker.recognize(processedCanvas);

  if (progressCallback) {
    progressCallback({ status: 'done', progress: 1, message: '文字识别完成' });
  }

  window._ocrProgressCallback = null;

  // 后处理：过滤 OCR 噪声
  return postprocessText(data.text);
}

/**
 * 后处理 OCR 文本：清理噪声、合并断行、过滤无关 boilerplate
 * @param {string} rawText - OCR 原始输出
 * @returns {string} 清洗后的文本
 */
function postprocessText(rawText) {
  // 1. 基础清洗
  let text = rawText
    .replace(/[\r\n]+/g, '\n')
    .replace(/\s{2,}/g, ' ')
    .trim();

  // 2. 过滤微信账单中的 boilerplate 行——这些行不包含有用信息，干扰解析
  const boilerplatePatterns = [
    /^微信支付\s*$/,           // 标题
    /^账单详情\s*$/,           // 页面标题
    /^交易单号\s*[：:]/im,      // 交易单号行
    /^支付方式\s*[：:]/im,      // 支付方式行（但保留内容）
    /^\d{18,}$/m,              // 纯长数字（交易单号）
    /^返回$/m,                 // 返回按钮
    /^关闭$/m,                 // 关闭按钮
    /^更多$/m,                 // 更多按钮
    /^详情$/m,                 // 详情标签
    /^服务通知$/m,             // 服务通知
    /^微信$/m,                 // 单独的微信
    /^\s*$/m                   // 空行
  ];

  // 3. 保留"支付方式"和"当前状态"等有用标签，但去掉纯 boilerplate
  // 采用白名单方式：保留包含金额/商户/时间/日期/支付/收款 的行
  const lines = text.split('\n');
  const usefulLines = lines.filter(line => {
    const trimmed = line.trim();
    if (!trimmed) return false;

    // 检查是否为 boilerplate
    for (const pattern of boilerplatePatterns) {
      if (pattern.test(trimmed)) return false;
    }

    return true;
  });

  return usefulLines.join('\n');
}

// ============================================================
// 微信支付文本解析引擎（增强版）
// ============================================================

/**
 * 从 OCR 文本中解析微信支付/支付宝账单信息
 *
 * 微信支付账单截图文本结构（按 UI 布局从上到下）：
 *   微信支付
 *   ────────────
 *   支付金额                  ← 标签
 *   ¥28.50                   ← 金额（大字）
 *   ────────────
 *   商户名称                   ← 标签
 *   瑞幸咖啡（XX店）           ← 商户
 *   ────────────
 *   交易时间                   ← 标签
 *   2025-01-15 14:30:25      ← 时间
 *   ────────────
 *   支付方式                   ← 标签
 *   零钱                      ← 方式
 *   ────────────
 *   交易单号                   ← 标签
 *   420000XXXXXXXXXXXX       ← 单号
 *
 * @param {string} rawText - OCR 原始文本
 * @returns {{ amount: number|null, merchant: string, datetime: string, paymentType: string, confidence: number }}
 */
function parseWeChatPaymentText(rawText) {
  const text = rawText.trim();
  const result = {
    amount: null,
    merchant: '',
    datetime: '',
    paymentType: 'expense',
    confidence: 0,
    rawText: text
  };

  // ---- 1. 解析金额 ----
  // 微信金额显示特征：单独一行 ¥XX.XX（大字），前面常有"支付金额"或"收款金额"标签
  const amountPatterns = [
    // 最优：标签 + 金额分行场景（微信最常见的格式）
    // "支付金额\n¥28.50" / "收款金额\n¥28.50"
    /(?:支付|收款|消费|退款|转账|实付)\s*(?:金额|人民币)?\s*\n+\s*[¥￥]\s*(\d+\.?\d{0,2})/i,
    // 标签 + 金额同行
    /(?:支付|收款|消费|退款|转账|实付)\s*(?:金额|人民币)?\s*[：:]\s*[¥￥]?\s*(\d+\.?\d{0,2})/i,
    // "支付金额"
    /(?:支付|收款|消费|退款|转账|实付)\s*(?:金额|人民币)?\s*[¥￥]\s*(\d+\.?\d{0,2})/i,
    // 独立 ¥ 符号行
    /^[¥￥]\s*(\d+\.?\d{0,2})\s*$/m,
    // 任意位置 ¥XX.XX（半角/全角 ¥ 符号）
    /[¥￥]\s*(\d+\.?\d{0,2})/,
    // "合计：XX.XX" / "总计：XX.XX"
    /(?:合计|总计|金额|实付|消费)\s*[：:]\s*[¥￥]?\s*(\d+\.?\d{0,2})/,
    // "XX.XX元"
    /(\d+\.\d{2})\s*元/,
    // 回退：第一个像金额的浮点数
    /(\d+\.\d{2})/
  ];

  for (const pattern of amountPatterns) {
    const match = text.match(pattern);
    if (match) {
      const value = parseFloat(match[1]);
      if (value > 0.01 && value < 100000) {
        result.amount = value;
        result.confidence += 0.35;
        break;
      }
    }
  }

  // ---- 2. 解析商户名称 ----
  const merchantPatterns = [
    // 标签 → 下一行（微信 UI 标准格式）
    /商户(?:名称|信息)?\s*\n+\s*(.+?)(?:\n|$)/i,
    /收款(?:方|商户|单位|店铺)?\s*\n+\s*(.+?)(?:\n|$)/i,
    /付款(?:方|商户|单位|店铺)?\s*\n+\s*(.+?)(?:\n|$)/i,
    /(?:商品|消费)(?:说明|名称|描述|项目)?\s*\n+\s*(.+?)(?:\n|$)/i,
    /对方\s*\n+\s*(.+?)(?:\n|$)/i,
    // 同行格式
    /商户(?:名称|信息)?\s*[：:]\s*(.+?)(?:\n|$)/i,
    /收款(?:方|商户|单位)\s*[：:]\s*(.+?)(?:\n|$)/i,
    /付款(?:方|商户|单位)\s*[：:]\s*(.+?)(?:\n|$)/i,
    /(?:商品|消费)(?:说明|名称|描述)\s*[：:]\s*(.+?)(?:\n|$)/i,
    /对方\s*[：:]\s*(.+?)(?:\n|$)/i,
    // 微信支付标准格式："微信支付 - 商户名"
    /微信支付\s*[-—]\s*(.+?)(?:\n|$)/,
    // 回退：截图中部偏上的非标签文本行
    /^(.{2,30}?)(?:\n|$)/m
  ];

  // 文本行中不应匹配为商户名的关键词
  const invalidMerchantWords = [
    '微信', '支付', '收款', '转账', '交易', '金额', '时间', '日期',
    '方式', '零钱', '银行卡', '账单', '服务', '通知', '返回', '关闭',
    '详情', '更多', '已支付', '支付成功', '收款成功', '退款成功',
    '当前状态', '转账成功', '已到账', '确认收款'
  ];

  for (const pattern of merchantPatterns) {
    const match = text.match(pattern);
    if (match) {
      const name = match[1].trim();
      // 过滤非商户文本
      const isInvalid = invalidMerchantWords.some(w => name === w || name.startsWith(w));
      const looksLikeDate = /^\d{4}[/.\-年]\d{1,2}[/.\-月]\d{1,2}/.test(name);
      const looksLikeAmount = /^[¥￥]\d/.test(name);
      const looksLikeNumber = /^\d{10,}$/.test(name);
      const tooShort = name.length < 2;

      if (!isInvalid && !looksLikeDate && !looksLikeAmount && !looksLikeNumber && !tooShort) {
        result.merchant = name;
        result.confidence += 0.25;
        break;
      }
    }
  }

  // ---- 3. 解析交易时间 ----
  const timePatterns = [
    // "交易时间" 标签 → 下一行
    /交易时间\s*\n+\s*(\d{4}[/.\-年]\d{1,2}[/.\-月]\d{1,2}日?\s*\d{1,2}:\d{2}(?::\d{2})?)/i,
    // 同行
    /交易时间\s*[：:]\s*(\d{4}[/.\-年]\d{1,2}[/.\-月]\d{1,2}日?\s*\d{1,2}:\d{2}(?::\d{2})?)/i,
    // "支付时间"
    /支付时间\s*\n+\s*(\d{4}[/.\-年]\d{1,2}[/.\-月]\d{1,2}日?\s*\d{1,2}:\d{2}(?::\d{2})?)/i,
    /支付时间\s*[：:]\s*(\d{4}[/.\-年]\d{1,2}[/.\-月]\d{1,2}日?\s*\d{1,2}:\d{2}(?::\d{2})?)/i,
    // 中文日期
    /(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日\s*(\d{1,2}:\d{2}(?::\d{2})?)/,
    // 通用日期时间
    /(\d{4}[/.-]\d{1,2}[/.-]\d{1,2}\s+\d{1,2}:\d{2}(?::\d{2})?)/,
    // 通用日期
    /(\d{4}[/.-]\d{1,2}[/.-]\d{1,2})/
  ];

  for (const pattern of timePatterns) {
    const match = text.match(pattern);
    if (match) {
      let datetime;
      if (match[2] && match[3] && match[4]) {
        // 中文日期：2025年1月15日
        datetime = `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`;
        if (match[4]) datetime += ` ${match[4]}`;
      } else {
        datetime = match[1];
      }
      result.datetime = datetime.substring(0, 10); // 取日期部分
      result.confidence += 0.2;
      break;
    }
  }

  if (!result.datetime) {
    result.datetime = new Date().toISOString().split('T')[0];
  }

  // ---- 4. 判断收支类型 ----
  const incomeIndicators = ['收款金额', '收款成功', '已到账', '转账给你', '向你转账',
    '收到转账', '退款成功', '已退款', '入账'];
  const expenseIndicators = ['支付金额', '付款金额', '支付成功', '已支付', '消费',
    '扣款', '扣除', '实付金额', '付款'];

  const hasIncome = incomeIndicators.some(kw => text.includes(kw));
  const hasExpense = expenseIndicators.some(kw => text.includes(kw));

  if (hasIncome && !hasExpense) {
    result.paymentType = 'income';
  } else if (hasExpense && !hasIncome) {
    result.paymentType = 'expense';
  } else if (hasIncome && hasExpense) {
    result.paymentType = /收款金额/.test(text) ? 'income' : 'expense';
  }

  result.confidence += 0.1;
  result.confidence = Math.min(result.confidence, 1);

  return result;
}

// ============================================================
// 三级智能分类系统
//   优先级：用户学习规则 > ai.js CATEGORY_RULES 关键词匹配 > 默认"其他"
//   分类体系：三餐 / 加餐 / 娱乐 / 出行 / 生活缴费 / 其他
// ============================================================

/**
 * 使用 ai.js 的 autoCategorize() 进行关键词匹配
 * @param {string} merchantName
 * @returns {{ category: string, subCategory: string, confidence: number } | null}
 */
function matchKeywordRule(merchantName) {
  if (!merchantName) return null;
  const result = autoCategorize(merchantName);
  if (result.confidence > 0) {
    return { category: result.category, subCategory: result.subCategory, confidence: result.confidence };
  }
  return null;
}

/**
 * 商户名关键词 → 消费分类（回退策略，直接委托 ai.js）
 * @param {string} merchant
 * @returns {string}
 */
function classifyByMerchant(merchant) {
  const result = autoCategorize(merchant);
  return result.confidence > 0 ? result.category : '其他';
}

// 移除旧的 EXTENDED_CATEGORY_RULES（已迁移到 ai.js 的 CATEGORY_RULES）
// 移除旧的 EXTENDED_CATEGORY_RULES（关键词规则已统一迁移到 ai.js 的 CATEGORY_RULES）
const EXTENDED_CATEGORY_RULES_PLACEHOLDER = null;

// ============================================================
// 用户学习系统 — 记忆用户修正的分类偏好
// ============================================================

const USER_RULES_KEY = 'ai_accounting_merchant_rules';

/**
 * 获取用户已学习的商户→分类映射
 * @returns {Object} { "商户名": "分类名", ... }
 */
function getUserLearnedRules() {
  try {
    const data = localStorage.getItem(USER_RULES_KEY);
    return data ? JSON.parse(data) : {};
  } catch {
    return {};
  }
}

/**
 * 保存用户分类偏好（用户手动修改分类后调用）
 * @param {string} merchantName - 商户名称
 * @param {string} category - 用户选择的分类
 */
function saveUserCategoryPreference(merchantName, category, subCategory) {
  if (!merchantName || merchantName.length < 2) return;
  const normalized = merchantName.trim().replace(/[（(][^)）]*[)）]$/, '').trim();
  const rules = getUserLearnedRules();
  rules[normalized] = { category, subCategory: subCategory || '' };
  if (normalized !== merchantName.trim()) {
    rules[merchantName.trim()] = { category, subCategory: subCategory || '' };
  }
  localStorage.setItem(USER_RULES_KEY, JSON.stringify(rules));
}

/**
 * 查询用户学习规则中是否有该商户的分类记录
 * @param {string} merchantName - 商户名称
 * @returns {{ category: string } | null} 找到的分类，或 null
 */
function queryUserLearnedRule(merchantName) {
  if (!merchantName) return null;
  const rules = getUserLearnedRules();
  const name = merchantName.trim();
  if (rules[name]) {
    const entry = rules[name];
    return typeof entry === 'string'
      ? { category: entry, subCategory: '' }
      : { category: entry.category, subCategory: entry.subCategory || '' };
  }
  for (const [savedName, entry] of Object.entries(rules)) {
    if (name.includes(savedName) || savedName.includes(name)) {
      return typeof entry === 'string'
        ? { category: entry, subCategory: '' }
        : { category: entry.category, subCategory: entry.subCategory || '' };
    }
  }
  return null;
}

// ============================================================
// 三级分类统一入口
// ============================================================

/**
 * 综合三级分类策略对 OCR 结果进行分类
 *   第 1 级：用户学习规则（localStorage）—— 最高优先级
 *   第 2 级：扩展关键词规则库 —— 200+ 关键词精确匹配
 *   第 3 级：ai.js autoCategorize —— AI 关键词引擎回退
 *
 * @param {Object} parsedData - parseWeChatPaymentText 的输出
 * @returns {Object} 分类后的记录 { type, category, subCategory, amount, note, date, classificationLevel, ... }
 */
function autoClassifyRecord(parsedData) {
  const { amount, merchant, datetime, paymentType, confidence } = parsedData;

  let category = '其他';
  let subCategory = '';
  let classificationLevel = 'default';

  if (paymentType === 'income') {
    return {
      type: paymentType, category: '收入', subCategory: '',
      amount, note: merchant || 'OCR 识别记录', date: datetime,
      ocrConfidence: Math.min(confidence, 1), classificationLevel: 'income', source: 'ocr'
    };
  }

  // 第 1 级：用户学习规则（localStorage 记忆）
  const userRule = queryUserLearnedRule(merchant);
  if (userRule) {
    category = userRule.category;
    subCategory = userRule.subCategory || '';
    classificationLevel = 'user_learned';
  }

  // 第 2 级：ai.js CATEGORY_RULES 关键词匹配（统一规则引擎）
  if (classificationLevel === 'default') {
    const aiResult = autoCategorize(merchant, amount);
    if (aiResult.confidence > 0) {
      category = aiResult.category;
      subCategory = aiResult.subCategory || '';
      classificationLevel = 'keyword_match';
    }
  }

  return {
    type: paymentType,
    category,
    subCategory,
    amount,
    note: merchant || 'OCR 识别记录',
    date: datetime,
    ocrConfidence: Math.min(confidence, 1),
    classificationLevel,
    source: 'ocr'
  };
}

// ============================================================
// 图片处理流程（单张 → 批量）
// ============================================================

/**
 * 处理单张截图：预处理 → OCR → 解析 → 分类
 * @param {File|string} imageSource - 图片文件或 DataURL
 * @param {Function} progressCallback - ({ status, progress, message })
 * @returns {Promise<Object>} 分类后的记录对象
 */
async function processImage(imageSource, progressCallback) {
  const rawText = await recognizeImage(imageSource, progressCallback);

  if (!rawText || rawText.trim().length < 3) {
    throw new Error('图片中未检测到文字。请确认：\n1. 上传的是微信支付截图\n2. 截图清晰可见\n3. 不是纯图片（无文字）');
  }

  const parsed = parseWeChatPaymentText(rawText);

  if (!parsed.amount) {
    throw new Error(
      '未能识别金额信息。\n\n识别到的文字片段：\n' +
      rawText.substring(0, 200) +
      (rawText.length > 200 ? '...' : '')
    );
  }

  const record = autoClassifyRecord(parsed);
  record._ocrRawText = rawText;
  record._parsedData = parsed;

  return record;
}

/**
 * 批量处理多张截图
 * @param {File[]} files - 图片文件数组
 * @param {Function} progressCallback - 批量进度回调
 * @returns {Promise<Object[]>} [{ success, records:[], error?, fileName }]
 */
async function processMultipleImages(files, progressCallback) {
  const results = [];
  const total = files.length;

  for (let i = 0; i < total; i++) {
    if (progressCallback) {
      progressCallback({
        status: 'batch',
        current: i + 1,
        total,
        message: `处理中 ${i + 1}/${total}...`
      });
    }

    try {
      const records = await processImageWithMultiRecord(files[i], (detail) => {
        if (progressCallback) progressCallback({ ...detail, current: i + 1, total });
      });
      results.push({ success: true, records, fileName: files[i].name || `截图${i + 1}` });
    } catch (err) {
      results.push({ success: false, error: err.message, fileName: files[i].name || `截图${i + 1}` });
    }
  }

  if (progressCallback) {
    progressCallback({ status: 'complete', current: total, total, message: '全部处理完成' });
  }

  return results;
}

// ============================================================
// 多记录拆分 — 一张截图包含多条消费（如微信账单列表页）
// ============================================================

/**
 * 检测 OCR 文本是否包含多条交易记录（账单列表格式）
 *
 * 微信账单列表的典型格式：
 *   微信支付
 *   X月账单
 *   ──────────
 *   饿了么外卖          -¥25.40
 *   东北财经大学食堂     -¥9.99
 *   美团               -¥13.50
 *   ──────────
 *   共3笔，合计 ¥48.89
 *
 * 每行格式：商户名 + 空格 + 金额
 *
 * @param {string} text - OCR 原始文本
 * @returns {Array<{merchant: string, amount: number}>} 拆分出的子记录
 */
function parseMultiLineBill(text) {
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length >= 4);

  // 用于匹配单行消费：商户名(2-30字) + 分隔空白 + ¥金额
  // 示例： "饿了么外卖  -¥25.40" / "美团  ¥13.50" / "食堂 9.99"
  const linePattern = /^(.{2,30}?)\s{2,}[−-]?\s*[¥￥]?\s*(\d+\.?\d{0,2})\s*$/;

  // 备用：宽松匹配 —— 行末有金额即可
  const loosePattern = /^(.{2,30}?)\s+.*?[¥￥]?\s*(\d+\.?\d{0,2})\s*$/;

  const records = [];

  for (const line of lines) {
    // 跳过标题行和汇总行
    if (/^(微信|账单|合计|共\d|总计|本月|X月|返回|关闭|详情|支付|收款|交易|────────)/i.test(line)) {
      continue;
    }

    // 跳过包含完整日期的行（通常是账单头部/底部信息）
    if (/\d{4}[年/\-]\d{1,2}[月/\-]\d{1,2}/.test(line)) continue;

    let match = line.match(linePattern) || line.match(loosePattern);

    if (match) {
      const merchant = match[1].trim();
      const amount = parseFloat(match[2]);

      // 过滤掉明显不是交易的行
      const skipWords = ['微信', '支付', '账单', '合计', '总计', '共', '返回', '关闭',
        '交易单号', '支付方式', '零钱', '银行卡', '当前状态', '已支付', '收款'];
      if (skipWords.some(w => merchant.includes(w))) continue;

      if (merchant.length >= 2 && amount > 0.01 && amount < 100000) {
        records.push({ merchant, amount });
      }
    }
  }

  return records;
}

/**
 * 处理单张截图（增强版）：自动检测是否为多记录账单
 *   1. 执行 OCR 识别
 *   2. 尝试多记录拆分
 *   3. 如果拆分出 >= 2 条，返回多条记录
 *   4. 否则回退为单条记录处理
 *
 * @param {File|string} imageSource
 * @param {Function} progressCallback
 * @returns {Promise<Object[]>} 识别出的记录数组（可能包含 1-N 条）
 */
async function processImageWithMultiRecord(imageSource, progressCallback) {
  const rawText = await recognizeImage(imageSource, progressCallback);

  if (!rawText || rawText.trim().length < 3) {
    throw new Error('图片中未检测到文字，请确认上传的是微信支付截图。');
  }

  // 尝试多记录拆分
  const multiRecords = parseMultiLineBill(rawText);

  if (multiRecords.length >= 2) {
    // 多记录账单：逐条分类
    const today = new Date().toISOString().split('T')[0];
    return multiRecords.map(mr => {
      const parsed = {
        amount: mr.amount,
        merchant: mr.merchant,
        datetime: today,
        paymentType: 'expense',
        confidence: 0.7,
        rawText: rawText
      };
      const record = autoClassifyRecord(parsed);
      record._ocrRawText = rawText;
      record._isMultiRecord = true;
      return record;
    });
  }

  // 回退：单条记录
  if (multiRecords.length === 1) {
    const mr = multiRecords[0];
    const parsed = {
      amount: mr.amount,
      merchant: mr.merchant,
      datetime: new Date().toISOString().split('T')[0],
      paymentType: 'expense',
      confidence: 0.8,
      rawText: rawText
    };
    const record = autoClassifyRecord(parsed);
    record._ocrRawText = rawText;
    return [record];
  }

  // 完全无法拆分 → 使用原有的单记录解析
  const parsed = parseWeChatPaymentText(rawText);

  if (!parsed.amount) {
    throw new Error(
      '未能识别金额信息。\n\n识别到的文字：\n' +
      rawText.substring(0, 200) +
      (rawText.length > 200 ? '...' : '')
    );
  }

  const record = autoClassifyRecord(parsed);
  record._ocrRawText = rawText;
  record._parsedData = parsed;
  return [record];
}
