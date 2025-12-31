/**
 * Main - 主应用逻辑
 * 整合编辑器和差异管理功能
 */

// 全局变量
let editor;
let diffManager;
let currentDiffLines = [];
let markdownEnabled = false;

/**
 * 初始化应用
 */
function init() {
    // 创建编辑器实例
    editor = new Editor('originalEditor', 'modifiedEditor');

    // 创建差异管理器实例
    diffManager = new DiffManager();

    // 绑定事件
    bindEvents();

    console.log('Diff 编辑器初始化完成');
}

/**
 * 绑定事件监听器
 */
function bindEvents() {
    // 对比按钮
    document.getElementById('compareBtn').addEventListener('click', handleCompare);

    // 清空按钮
    document.getElementById('clearBtn').addEventListener('click', handleClear);

    // 复制按钮
    document.getElementById('copyBtn').addEventListener('click', handleCopy);

    // 加载示例按钮
    document.getElementById('loadSampleOriginal').addEventListener('click', () => {
        editor.loadSample();
    });

    document.getElementById('loadSampleModified').addEventListener('click', () => {
        editor.loadSample();
    });

    // Markdown 切换按钮
    document.getElementById('toggleMarkdownBtn').addEventListener('click', handleToggleMarkdown);
}

/**
 * 处理对比操作
 */
function handleCompare() {
    const originalText = editor.getOriginalText();
    const modifiedText = editor.getModifiedText();

    if (!originalText && !modifiedText) {
        showNotification('请输入要对比的内容', 'warning');
        return;
    }

    // 设置文本
    diffManager.setOriginalText(originalText);
    diffManager.setModifiedText(modifiedText);

    // 渲染差异（全文显示模式，按词标注）
    renderFullTextDiffWithWordHighlight();

    // 更新统计信息
    updateStats();

    showNotification('差异对比完成', 'success');
}

/**
 * 渲染完整文本差异（按词标注版本）
 */
function renderFullTextDiffWithWordHighlight() {
    const diffContainer = document.getElementById('diffContent');

    // 获取原始文本和修改后文本
    const originalLines = diffManager.originalText.split('\n');
    const modifiedLines = diffManager.modifiedText.split('\n');

    // 使用行级别差异来识别变化
    const lineDiff = diffManager.computeLineDiff();

    if (!lineDiff || lineDiff.length === 0) {
        diffContainer.innerHTML = `
            <div class="empty-state">
                <svg class="empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                </svg>
                <p class="empty-text">没有发现差异</p>
            </div>
        `;
        return;
    }

    // 构建完整文本视图
    let html = '<div class="full-text-diff">';
    let originalLineNum = 0;
    let modifiedLineNum = 0;
    let changeGroupId = 0;
    currentDiffLines = [];

    // 解析差异，按行分组
    const lineGroups = parseLineDiff(lineDiff);

    lineGroups.forEach((group) => {
        if (group.type === 'unchanged') {
            // 未修改的行
            group.lines.forEach(line => {
                originalLineNum++;
                modifiedLineNum++;
                html += renderUnchangedLine(originalLineNum, line);
            });
        } else if (group.type === 'change') {
            // 修改的行（可能是删除、新增或修改）
            const groupId = changeGroupId++;
            const groupData = {
                id: groupId,
                originalLines: group.originalLines || [],
                modifiedLines: group.modifiedLines || [],
                accepted: null
            };
            currentDiffLines.push(groupData);

            html += renderChangeGroup(groupId, group, originalLineNum, modifiedLineNum);

            originalLineNum += (group.originalLines || []).length;
            modifiedLineNum += (group.modifiedLines || []).length;
        }
    });

    html += '</div>';
    diffContainer.innerHTML = html;
}

/**
 * 解析行级差异，分组处理
 */
function parseLineDiff(lineDiff) {
    const groups = [];
    let i = 0;

    while (i < lineDiff.length) {
        const part = lineDiff[i];

        if (!part.added && !part.removed) {
            // 未修改的部分
            const lines = part.value.split('\n').filter(l => l !== '' || part.value.endsWith('\n'));
            if (lines[lines.length - 1] === '') lines.pop();

            groups.push({
                type: 'unchanged',
                lines: lines
            });
            i++;
        } else {
            // 修改的部分 - 收集连续的删除和新增
            const originalLines = [];
            const modifiedLines = [];

            // 收集删除的行
            if (part.removed) {
                const lines = part.value.split('\n').filter(l => l !== '' || part.value.endsWith('\n'));
                if (lines[lines.length - 1] === '') lines.pop();
                originalLines.push(...lines);
                i++;
            }

            // 收集新增的行
            if (i < lineDiff.length && lineDiff[i].added) {
                const lines = lineDiff[i].value.split('\n').filter(l => l !== '' || lineDiff[i].value.endsWith('\n'));
                if (lines[lines.length - 1] === '') lines.pop();
                modifiedLines.push(...lines);
                i++;
            }

            groups.push({
                type: 'change',
                originalLines: originalLines,
                modifiedLines: modifiedLines
            });
        }
    }

    return groups;
}

/**
 * 渲染未修改的行（可编辑，支持 Markdown）
 */
function renderUnchangedLine(lineNum, content) {
    const displayContent = markdownEnabled ? renderContent(content) : escapeHtml(content);

    return `
        <div class="diff-line diff-line-unchanged" data-line-num="${lineNum}">
            <span class="line-number">${lineNum}</span>
            <span class="line-prefix"> </span>
            <span class="line-content ${markdownEnabled ? 'markdown-body editable-markdown' : 'editable-content'}" 
                  contenteditable="true"
                  data-original-content="${escapeHtml(content)}"
                  data-is-markdown="${markdownEnabled}"
                  spellcheck="false"
                  onfocus="handleLineFocus(${lineNum}, this)"
                  onblur="handleLineBlur(${lineNum}, this)"
                  onkeydown="handleLineKeydown(event, this)">${displayContent}</span>
        </div>
    `;
}

/**
 * 渲染修改组（包含删除和新增的行，按词标注）
 */
function renderChangeGroup(groupId, group, startLineNum, startModifiedLineNum) {
    const hasOriginal = group.originalLines && group.originalLines.length > 0;
    const hasModified = group.modifiedLines && group.modifiedLines.length > 0;

    let html = `<div class="change-block" data-group-id="${groupId}">`;
    html += `<div class="change-block-header">`;

    // 标题
    if (hasOriginal && hasModified) {
        html += `<span class="change-block-label">✎ 修改内容</span>`;
    } else if (hasOriginal) {
        html += `<span class="change-block-label">- 删除内容</span>`;
    } else {
        html += `<span class="change-block-label">+ 新增内容</span>`;
    }

    // 操作按钮
    html += `<div class="change-block-actions">`;
    html += `<button class="action-btn accept-btn" onclick="handleAcceptChange(${groupId})">
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path d="M5 13l4 4L19 7"/>
        </svg>
        接受
    </button>`;
    html += `<button class="action-btn reject-btn" onclick="handleRejectChange(${groupId})">
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path d="M6 18L18 6M6 6l12 12"/>
        </svg>
        拒绝
    </button>`;
    html += `</div></div>`;

    // 如果同时有删除和新增，合并为单行显示
    if (hasOriginal && hasModified) {
        const maxLines = Math.max(group.originalLines.length, group.modifiedLines.length);

        for (let idx = 0; idx < maxLines; idx++) {
            const originalLine = group.originalLines[idx] || '';
            const modifiedLine = group.modifiedLines[idx] || '';
            const lineNum = startLineNum + idx + 1;

            // 使用合并的词级差异渲染
            const lineContent = renderMergedWordDiff(originalLine, modifiedLine);

            html += `
                <div class="diff-line diff-line-modified">
                    <span class="line-number">${lineNum}</span>
                    <span class="line-prefix">~</span>
                    <span class="line-content">${lineContent}</span>
                </div>
            `;
        }
    } else if (hasOriginal) {
        // 只有删除
        group.originalLines.forEach((line, idx) => {
            const lineNum = startLineNum + idx + 1;
            const lineContent = `<span class="word-remove">${escapeHtml(line)}</span>`;

            html += `
                <div class="diff-line diff-line-remove">
                    <span class="line-number">${lineNum}</span>
                    <span class="line-prefix">-</span>
                    <span class="line-content">${lineContent}</span>
                </div>
            `;
        });
    } else if (hasModified) {
        // 只有新增
        group.modifiedLines.forEach((line, idx) => {
            const lineNum = startModifiedLineNum + idx + 1;
            const lineContent = `<span class="word-add">${escapeHtml(line)}</span>`;

            html += `
                <div class="diff-line diff-line-add">
                    <span class="line-number">${lineNum}</span>
                    <span class="line-prefix">+</span>
                    <span class="line-content">${lineContent}</span>
                </div>
            `;
        });
    }

    html += `</div>`;
    return html;
}

/**
 * 渲染合并的词级差异（在同一行中显示删除和新增）
 */
function renderMergedWordDiff(oldText, newText) {
    if (typeof Diff === 'undefined') {
        return escapeHtml(newText || oldText);
    }

    // 使用 jsdiff 进行按词对比
    const wordDiff = Diff.diffWordsWithSpace(oldText, newText);
    let html = '';

    wordDiff.forEach(part => {
        const text = escapeHtml(part.value);

        if (part.removed) {
            // 删除的词
            html += `<span class="word-remove">${text}</span>`;
        } else if (part.added) {
            // 新增的词
            html += `<span class="word-add">${text}</span>`;
        } else {
            // 未修改的词
            html += `<span class="word-unchanged">${text}</span>`;
        }
    });

    return html;
}

/**
 * 渲染按词差异
 */
function renderWordDiff(oldText, newText, mode) {
    if (typeof Diff === 'undefined') {
        return escapeHtml(mode === 'add' ? newText : oldText);
    }

    // 使用 jsdiff 进行按词对比
    const wordDiff = Diff.diffWordsWithSpace(oldText, newText);
    let html = '';

    wordDiff.forEach(part => {
        const text = escapeHtml(part.value);

        if (mode === 'remove') {
            // 删除行模式：只显示删除和未变化的部分
            if (part.removed) {
                html += `<span class="word-remove">${text}</span>`;
            } else if (!part.added) {
                html += `<span class="word-unchanged">${text}</span>`;
            }
        } else if (mode === 'add') {
            // 新增行模式：只显示新增和未变化的部分
            if (part.added) {
                html += `<span class="word-add">${text}</span>`;
            } else if (!part.removed) {
                html += `<span class="word-unchanged">${text}</span>`;
            }
        }
    });

    return html;
}

/**
 * 转义 HTML
 */
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

/**
 * 处理接受修改
 */
function handleAcceptChange(groupId) {
    const group = currentDiffLines.find(g => g.id === groupId);
    if (!group) return;

    group.accepted = true;

    const groupElement = document.querySelector(`[data-group-id="${groupId}"]`);
    if (groupElement) {
        // 将修改块转换为正常的未修改行
        convertChangeBlockToNormal(groupElement, group, true);
    }

    showNotification('已接受修改', 'success');
    updateResultPreview();
}

/**
 * 处理拒绝修改
 */
function handleRejectChange(groupId) {
    const group = currentDiffLines.find(g => g.id === groupId);
    if (!group) return;

    group.accepted = false;

    const groupElement = document.querySelector(`[data-group-id="${groupId}"]`);
    if (groupElement) {
        // 将修改块转换为正常的未修改行
        convertChangeBlockToNormal(groupElement, group, false);
    }

    showNotification('已拒绝修改', 'info');
    updateResultPreview();
}

/**
 * 将修改块转换为正常的未修改行
 */
function convertChangeBlockToNormal(groupElement, group, accepted) {
    // 确定要显示的内容
    const linesToShow = accepted ? group.modifiedLines : group.originalLines;

    if (!linesToShow || linesToShow.length === 0) {
        // 如果没有内容，直接隐藏该块
        groupElement.style.display = 'none';
        return;
    }

    // 创建新的正常行
    let normalLinesHTML = '';
    const firstLineNum = parseInt(groupElement.querySelector('.line-number')?.textContent || 1);

    linesToShow.forEach((line, idx) => {
        const lineNum = firstLineNum + idx;
        const displayContent = markdownEnabled ? renderContent(line) : escapeHtml(line);

        normalLinesHTML += `
            <div class="diff-line diff-line-unchanged" data-line-num="${lineNum}">
                <span class="line-number">${lineNum}</span>
                <span class="line-prefix"> </span>
                <span class="line-content ${markdownEnabled ? 'markdown-body editable-markdown' : 'editable-content'}" 
                      contenteditable="true"
                      data-original-content="${escapeHtml(line)}"
                      data-is-markdown="${markdownEnabled}"
                      spellcheck="false"
                      onfocus="handleLineFocus(${lineNum}, this)"
                      onblur="handleLineBlur(${lineNum}, this)"
                      onkeydown="handleLineKeydown(event, this)">${displayContent}</span>
            </div>
        `;
    });

    // 替换修改块为正常行
    groupElement.outerHTML = normalLinesHTML;
}

/**
 * 更新结果预览
 */
function updateResultPreview() {
    const originalLines = diffManager.originalText.split('\n');
    const modifiedLines = diffManager.modifiedText.split('\n');

    let result = [];
    let originalIdx = 0;
    let modifiedIdx = 0;

    // 重新解析差异
    const lineDiff = diffManager.computeLineDiff();
    const lineGroups = parseLineDiff(lineDiff);

    lineGroups.forEach((group, groupIdx) => {
        if (group.type === 'unchanged') {
            // 未修改的行直接添加
            result.push(...group.lines);
        } else {
            // 查找对应的修改组
            const changeGroup = currentDiffLines.find(g => {
                // 简单匹配：通过索引关联
                return g.originalLines.join('\n') === (group.originalLines || []).join('\n') &&
                    g.modifiedLines.join('\n') === (group.modifiedLines || []).join('\n');
            });

            if (changeGroup) {
                if (changeGroup.accepted === true) {
                    // 接受修改：使用新内容
                    result.push(...changeGroup.modifiedLines);
                } else if (changeGroup.accepted === false) {
                    // 拒绝修改：使用原内容
                    result.push(...changeGroup.originalLines);
                } else {
                    // 未决定：使用原内容
                    result.push(...changeGroup.originalLines);
                }
            } else {
                // 找不到对应组，使用原内容
                if (group.originalLines) {
                    result.push(...group.originalLines);
                }
            }
        }
    });

    // 更新修改后的编辑器
    editor.setModifiedText(result.join('\n'));
}

/**
 * 更新统计信息
 */
function updateStats() {
    const stats = diffManager.getStats();
    const statsContainer = document.getElementById('diffStats');

    statsContainer.innerHTML = `
        <div class="stat-item stat-add">
            <span>+${stats.additions}</span>
        </div>
        <div class="stat-item stat-remove">
            <span>-${stats.deletions}</span>
        </div>
    `;
}

/**
 * 处理清空操作
 */
function handleClear() {
    if (confirm('确定要清空所有内容吗?')) {
        editor.clear();
        document.getElementById('diffContent').innerHTML = `
            <div class="empty-state">
                <svg class="empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                </svg>
                <p class="empty-text">点击"对比差异"按钮查看代码变更</p>
            </div>
        `;
        document.getElementById('diffStats').innerHTML = '';
        currentDiffLines = [];
        showNotification('已清空', 'info');
    }
}

/**
 * 处理复制操作
 */
function handleCopy() {
    const modifiedText = editor.getModifiedText();

    if (!modifiedText) {
        showNotification('没有可复制的内容', 'warning');
        return;
    }

    navigator.clipboard.writeText(modifiedText).then(() => {
        showNotification('已复制到剪贴板', 'success');
    }).catch(() => {
        showNotification('复制失败', 'error');
    });
}

/**
 * 显示通知
 */
function showNotification(message, type = 'info') {
    // 创建通知元素
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 80px;
        right: 20px;
        padding: 12px 20px;
        border-radius: 8px;
        font-size: 14px;
        font-weight: 500;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        z-index: 1000;
        animation: slideIn 0.3s ease-out;
    `;

    // 设置颜色
    const colors = {
        success: { bg: '#10b981', color: 'white' },
        error: { bg: '#ef4444', color: 'white' },
        warning: { bg: '#f59e0b', color: 'white' },
        info: { bg: '#3b82f6', color: 'white' }
    };

    notification.style.background = colors[type].bg;
    notification.style.color = colors[type].color;

    document.body.appendChild(notification);

    // 3秒后自动移除
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease-out';
        setTimeout(() => {
            document.body.removeChild(notification);
        }, 300);
    }, 3000);
}

// 添加动画样式
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

/**
 * 处理 Markdown 切换
 */
function handleToggleMarkdown() {
    markdownEnabled = !markdownEnabled;

    const btn = document.getElementById('toggleMarkdownBtn');
    if (markdownEnabled) {
        btn.classList.add('active');
        btn.style.background = 'var(--color-primary)';
        btn.style.color = 'white';
        showNotification('Markdown 渲染已启用', 'success');
    } else {
        btn.classList.remove('active');
        btn.style.background = '';
        btn.style.color = '';
        showNotification('Markdown 渲染已禁用', 'info');
    }

    // 重新渲染差异视图
    if (diffManager.originalText && diffManager.modifiedText) {
        renderFullTextDiffWithWordHighlight();
    }
}

/**
 * 渲染内容（支持 Markdown）
 */
function renderContent(text) {
    if (!text) return '';

    if (markdownEnabled && typeof marked !== 'undefined') {
        try {
            // 配置 marked
            marked.setOptions({
                breaks: true,
                gfm: true,
                headerIds: false,
                mangle: false
            });

            return marked.parse(text);
        } catch (e) {
            console.error('Markdown 渲染错误:', e);
            return escapeHtml(text);
        }
    }

    return escapeHtml(text);
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', init);

// 暴露全局函数供 HTML 调用
window.handleAcceptChange = handleAcceptChange;
window.handleRejectChange = handleRejectChange;
window.handleLineFocus = handleLineFocus;
window.handleLineBlur = handleLineBlur;
window.handleLineEdit = handleLineEdit;
window.handleLineKeydown = handleLineKeydown;

/**
 * 处理行聚焦（进入编辑模式）
 */
function handleLineFocus(lineNum, element) {
    const isMarkdown = element.getAttribute('data-is-markdown') === 'true';

    if (isMarkdown) {
        // Markdown 模式下，显示原始文本以便编辑
        const originalContent = element.getAttribute('data-original-content');
        element.innerHTML = escapeHtml(originalContent);

        // 移除 markdown-body 类，使用普通编辑样式
        element.classList.remove('markdown-body');
        element.classList.add('editing-markdown');
    }
}

/**
 * 处理行失焦（退出编辑模式）
 */
function handleLineBlur(lineNum, element) {
    const isMarkdown = element.getAttribute('data-is-markdown') === 'true';
    const newContent = element.textContent;
    const originalContent = element.getAttribute('data-original-content');

    // 如果内容有变化，更新
    if (newContent !== originalContent) {
        element.setAttribute('data-original-content', newContent);
        updateEditorFromDiff();
        showNotification('行内容已更新', 'success');
    }

    if (isMarkdown) {
        // Markdown 模式下，重新渲染为 Markdown
        element.innerHTML = renderContent(newContent);
        element.classList.remove('editing-markdown');
        element.classList.add('markdown-body');
    }
}

/**
 * 处理行编辑
 */
function handleLineEdit(lineNum, element) {
    const newContent = element.textContent;
    const originalContent = element.getAttribute('data-original-content');

    // 如果内容没有变化，不做处理
    if (newContent === originalContent) {
        return;
    }

    // 更新原始内容属性
    element.setAttribute('data-original-content', newContent);

    // 更新编辑器中的内容
    updateEditorFromDiff();

    // 显示提示
    showNotification('行内容已更新', 'success');
}

/**
 * 处理行编辑的键盘事件
 */
function handleLineKeydown(event, element) {
    // 按 Enter 键时失去焦点（触发 blur 事件保存）
    if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        element.blur();
    }

    // 按 Escape 键时取消编辑
    if (event.key === 'Escape') {
        event.preventDefault();
        const originalContent = element.getAttribute('data-original-content');
        element.textContent = originalContent;
        element.blur();
    }
}

/**
 * 从差异视图更新编辑器内容
 */
function updateEditorFromDiff() {
    const lines = [];

    // 收集所有未修改的行
    const unchangedLines = document.querySelectorAll('.diff-line-unchanged');
    unchangedLines.forEach(line => {
        const content = line.querySelector('.editable-content, .editable-markdown');
        if (content) {
            lines.push({
                lineNum: parseInt(line.getAttribute('data-line-num')),
                content: content.textContent
            });
        }
    });

    // 重建完整文本
    const originalLines = diffManager.originalText.split('\n');
    const modifiedLines = diffManager.modifiedText.split('\n');

    // 更新未修改的行
    lines.forEach(({ lineNum, content }) => {
        if (lineNum > 0 && lineNum <= originalLines.length) {
            originalLines[lineNum - 1] = content;
        }
        if (lineNum > 0 && lineNum <= modifiedLines.length) {
            modifiedLines[lineNum - 1] = content;
        }
    });

    // 更新编辑器
    editor.setOriginalText(originalLines.join('\n'));
    editor.setModifiedText(modifiedLines.join('\n'));

    // 更新差异管理器
    diffManager.setOriginalText(originalLines.join('\n'));
    diffManager.setModifiedText(modifiedLines.join('\n'));
}
