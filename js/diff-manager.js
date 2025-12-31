/**
 * DiffManager - 差异管理模块
 * 负责使用 jsdiff 计算文本差异
 */

class DiffManager {
    constructor() {
        this.originalText = '';
        this.modifiedText = '';
        this.diffResult = null;
    }

    /**
     * 设置原始文本
     */
    setOriginalText(text) {
        this.originalText = text;
    }

    /**
     * 设置修改后文本
     */
    setModifiedText(text) {
        this.modifiedText = text;
    }

    /**
     * 计算按词级别的差异
     * @returns {Array} 差异数组
     */
    computeWordDiff() {
        if (typeof Diff === 'undefined') {
            console.error('jsdiff 库未加载');
            return [];
        }

        // 使用 diffWordsWithSpace 进行按词对比
        this.diffResult = Diff.diffWordsWithSpace(this.originalText, this.modifiedText);
        return this.diffResult;
    }

    /**
     * 计算按行级别的差异
     * @returns {Array} 差异数组
     */
    computeLineDiff() {
        if (typeof Diff === 'undefined') {
            console.error('jsdiff 库未加载');
            return [];
        }

        // 使用 diffLines 进行按行对比
        this.diffResult = Diff.diffLines(this.originalText, this.modifiedText);
        return this.diffResult;
    }

    /**
     * 生成 Unified Diff 格式
     * 用于 diff2html 渲染
     * @returns {string} unified diff 字符串
     */
    generateUnifiedDiff() {
        if (typeof Diff === 'undefined') {
            console.error('jsdiff 库未加载');
            return '';
        }

        // 创建 patch
        const patch = Diff.createPatch(
            'code',
            this.originalText,
            this.modifiedText,
            '原始内容',
            '修改后内容'
        );

        return patch;
    }

    /**
     * 获取差异统计信息
     * @returns {Object} 包含新增、删除、修改行数的对象
     */
    getStats() {
        if (!this.diffResult) {
            return { additions: 0, deletions: 0, changes: 0 };
        }

        let additions = 0;
        let deletions = 0;

        this.diffResult.forEach(part => {
            if (part.added) {
                additions += part.count || 0;
            } else if (part.removed) {
                deletions += part.count || 0;
            }
        });

        return {
            additions,
            deletions,
            changes: additions + deletions
        };
    }

    /**
     * 生成按词高亮的 HTML
     * @returns {string} HTML 字符串
     */
    generateWordDiffHTML() {
        if (!this.diffResult) {
            this.computeWordDiff();
        }

        let html = '<div class="word-diff-container">';
        
        this.diffResult.forEach((part, index) => {
            const value = this.escapeHtml(part.value);
            
            if (part.added) {
                html += `<span class="diff-word-add" data-index="${index}">${value}</span>`;
            } else if (part.removed) {
                html += `<span class="diff-word-remove" data-index="${index}">${value}</span>`;
            } else {
                html += `<span class="diff-word-unchanged">${value}</span>`;
            }
        });

        html += '</div>';
        return html;
    }

    /**
     * 转义 HTML 特殊字符
     */
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    /**
     * 应用指定索引的修改
     * @param {number} index - 差异部分的索引
     * @returns {string} 应用修改后的文本
     */
    applyChange(index) {
        if (!this.diffResult || index < 0 || index >= this.diffResult.length) {
            return this.originalText;
        }

        let result = '';
        this.diffResult.forEach((part, i) => {
            if (i === index) {
                // 应用此处的修改
                if (part.added) {
                    result += part.value;
                }
                // 如果是删除，则跳过（不添加到结果中）
            } else {
                // 保持其他部分不变
                if (!part.added && !part.removed) {
                    result += part.value;
                } else if (part.removed) {
                    result += part.value; // 保留未应用的删除
                }
            }
        });

        return result;
    }

    /**
     * 撤销指定索引的修改
     * @param {number} index - 差异部分的索引
     * @returns {string} 撤销修改后的文本
     */
    revertChange(index) {
        if (!this.diffResult || index < 0 || index >= this.diffResult.length) {
            return this.modifiedText;
        }

        let result = '';
        this.diffResult.forEach((part, i) => {
            if (i === index) {
                // 撤销此处的修改
                if (part.removed) {
                    result += part.value;
                }
                // 如果是新增，则跳过
            } else {
                // 保持其他部分不变
                if (!part.added && !part.removed) {
                    result += part.value;
                } else if (part.added) {
                    result += part.value; // 保留未撤销的新增
                }
            }
        });

        return result;
    }
}

// 导出为全局变量
window.DiffManager = DiffManager;
