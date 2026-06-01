/**
 * tagSearch.js — 标签系统与快捷搜索
 *
 * 功能：
 * - 标签过滤器（横向滚动标签 chip）
 * - 增强搜索（按分类/标签/金额/日期）
 * - 标签输入组件（添加记录时使用）
 * - 标签管理
 */

let activeTagFilters = [];
let searchDebounceTimer = null;

// ============================================================
// Tag Extraction
// ============================================================

/**
 * 从所有记录中提取不重复的标签
 * @returns {string[]}
 */
function getAllTagsFromRecords() {
  const tagSet = new Set();
  getRecords().forEach(r => {
    if (r.tags && Array.isArray(r.tags)) {
      r.tags.forEach(t => { if (t && t.trim()) tagSet.add(t.trim()); });
    }
  });
  return [...tagSet].sort();
}

// ============================================================
// Tag Filter Bar
// ============================================================

function renderTagFilters() {
  const bar = document.getElementById('tagFilterBar');
  if (!bar) return;

  const allTags = getAllTagsFromRecords();

  if (allTags.length === 0) {
    bar.style.display = 'none';
    return;
  }

  bar.style.display = 'flex';
  bar.innerHTML = `
    <span class="tag-filter-chip ${activeTagFilters.length === 0 ? 'active' : ''}" onclick="clearTagFilters()">
      全部
    </span>
    ${allTags.map(tag => `
      <span class="tag-filter-chip ${activeTagFilters.includes(tag) ? 'active' : ''}" onclick="toggleTagFilter('${tag.replace(/'/g, "\\'")}')">
        #${tag}
      </span>
    `).join('')}
  `;
}

function toggleTagFilter(tag) {
  const idx = activeTagFilters.indexOf(tag);
  if (idx >= 0) {
    activeTagFilters.splice(idx, 1);
  } else {
    activeTagFilters.push(tag);
  }
  renderTagFilters();
  applyTagFilters();
}

function clearTagFilters() {
  activeTagFilters = [];
  renderTagFilters();
  renderAllRecords();
}

function applyTagFilters() {
  if (activeTagFilters.length === 0) {
    renderAllRecords();
    return;
  }
  const filtered = getRecords().filter(r => {
    if (!r.tags || r.tags.length === 0) return false;
    return activeTagFilters.some(t => r.tags.includes(t));
  });
  renderRecordList(filtered, 'recordsList');
}

// ============================================================
// Enhanced Search (debounced)
// ============================================================

function quickSearch(keyword) {
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    handleSearch(keyword);
  }, 300);
}

// ============================================================
// Tag Input Component (for modals)
// ============================================================

/**
 * 渲染标签输入组件
 * @param {string} containerId - 容器元素 ID
 * @param {string[]} initialTags - 初始标签
 * @returns {string[]} 返回当前标签数组的引用（存放在 window._currentFormTags）
 */
function renderTagInput(containerId, initialTags) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const tags = initialTags ? [...initialTags] : [];
  window._currentFormTags = tags;

  const existingTags = getAllTagsFromRecords();

  container.innerHTML = `
    <div class="tag-input-wrap">
      <div class="tag-input-chips" id="${containerId}_chips">
        ${tags.map(t => `
          <span class="tag-input-chip">
            #${t}
            <span class="tag-input-chip-remove" onclick="removeFormTag('${containerId}', '${t.replace(/'/g, "\\'")}')">&times;</span>
          </span>
        `).join('')}
      </div>
      <input type="text" class="tag-input-field" id="${containerId}_input"
             placeholder="输入标签，按回车添加"
             onkeydown="handleTagInputKey(event, '${containerId}')"
             onfocus="showTagSuggestions('${containerId}')"
             onblur="setTimeout(() => hideTagSuggestions('${containerId}'), 200)"
             oninput="showTagSuggestions('${containerId}')"
             autocomplete="off">
    </div>
    <div class="tag-suggestions" id="${containerId}_suggestions" style="display:none;">
      ${existingTags.filter(t => !tags.includes(t)).slice(0, 8).map(t => `
        <div class="tag-suggestion-item" onmousedown="addFormTag('${containerId}', '${t.replace(/'/g, "\\'")}')">#${t}</div>
      `).join('')}
      ${existingTags.filter(t => !tags.includes(t)).length === 0 ? '<div class="tag-suggestion-empty">输入新标签名称</div>' : ''}
    </div>
  `;
}

function handleTagInputKey(event, containerId) {
  if (event.key === 'Enter') {
    event.preventDefault();
    const input = document.getElementById(containerId + '_input');
    const value = (input?.value || '').trim();
    if (value) {
      addFormTag(containerId, value);
      if (input) input.value = '';
      showTagSuggestions(containerId);
    }
  }
}

function addFormTag(containerId, tag) {
  if (!tag || !tag.trim()) return;
  const trimmed = tag.trim();
  if (!window._currentFormTags) window._currentFormTags = [];
  if (window._currentFormTags.includes(trimmed)) return;
  if (window._currentFormTags.length >= 10) return; // max 10 tags

  window._currentFormTags.push(trimmed);
  refreshTagInputUI(containerId);
}

function removeFormTag(containerId, tag) {
  if (!window._currentFormTags) return;
  const idx = window._currentFormTags.indexOf(tag);
  if (idx >= 0) {
    window._currentFormTags.splice(idx, 1);
  }
  refreshTagInputUI(containerId);
}

function refreshTagInputUI(containerId) {
  const chips = document.getElementById(containerId + '_chips');
  if (!chips) return;
  const tags = window._currentFormTags || [];
  chips.innerHTML = tags.map(t => `
    <span class="tag-input-chip">
      #${t}
      <span class="tag-input-chip-remove" onclick="removeFormTag('${containerId}', '${t.replace(/'/g, "\\'")}')">&times;</span>
    </span>
  `).join('');
}

function showTagSuggestions(containerId) {
  const suggestions = document.getElementById(containerId + '_suggestions');
  if (!suggestions) return;

  const input = document.getElementById(containerId + '_input');
  const query = (input?.value || '').trim().toLowerCase();
  const currentTags = window._currentFormTags || [];
  const existingTags = getAllTagsFromRecords().filter(t => !currentTags.includes(t));

  let filtered;
  if (query) {
    filtered = existingTags.filter(t => t.toLowerCase().includes(query));
    if (!existingTags.some(t => t.toLowerCase() === query) && query.length >= 2 && !currentTags.includes(query)) {
      filtered.unshift(query + ' (新建)');
    }
  } else {
    filtered = existingTags;
  }

  if (filtered.length === 0 && !query) {
    suggestions.innerHTML = '<div class="tag-suggestion-empty">暂无标签，输入新标签按回车添加</div>';
    suggestions.style.display = 'block';
    return;
  }

  if (filtered.length === 0) {
    if (query && query.length >= 2 && !currentTags.includes(query)) {
      suggestions.innerHTML = `<div class="tag-suggestion-item" onmousedown="addFormTag('${containerId}', '${query.replace(/'/g, "\\'")}')">+ 创建标签 "${query}"</div>`;
      suggestions.style.display = 'block';
    } else {
      suggestions.style.display = 'none';
    }
    return;
  }

  suggestions.innerHTML = filtered.slice(0, 8).map(t => {
    if (t.endsWith(' (新建)')) {
      const newTag = t.replace(' (新建)', '');
      return `<div class="tag-suggestion-item new" onmousedown="addFormTag('${containerId}', '${newTag.replace(/'/g, "\\'")}')">+ 新建 "${newTag}"</div>`;
    }
    return `<div class="tag-suggestion-item" onmousedown="addFormTag('${containerId}', '${t.replace(/'/g, "\\'")}')">#${t}</div>`;
  }).join('');
  suggestions.style.display = 'block';
}

function hideTagSuggestions(containerId) {
  const suggestions = document.getElementById(containerId + '_suggestions');
  if (suggestions) suggestions.style.display = 'none';
}

/**
 * 解析标签输入字符串
 * @param {string} inputStr - 逗号/空格分隔的标签字符串
 * @returns {string[]}
 */
function parseTagsFromInput(inputStr) {
  if (!inputStr || !inputStr.trim()) return [];
  return inputStr
    .split(/[,，\s]+/)
    .map(t => t.trim())
    .filter(t => t.length >= 1 && t.length <= 20);
}
