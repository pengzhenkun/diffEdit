/**
 * Editor - 编辑器模块
 * 负责管理双栏编辑器的交互和同步
 */

class Editor {
    constructor(originalEditorId, modifiedEditorId) {
        this.originalEditor = document.getElementById(originalEditorId);
        this.modifiedEditor = document.getElementById(modifiedEditorId);

        this.setupEventListeners();
    }

    /**
     * 设置事件监听器
     */
    setupEventListeners() {
        // 同步滚动
        this.originalEditor.addEventListener('scroll', () => {
            this.syncScroll(this.originalEditor, this.modifiedEditor);
        });

        this.modifiedEditor.addEventListener('scroll', () => {
            this.syncScroll(this.modifiedEditor, this.originalEditor);
        });

        // Tab 键支持
        this.originalEditor.addEventListener('keydown', (e) => {
            this.handleTabKey(e);
        });

        this.modifiedEditor.addEventListener('keydown', (e) => {
            this.handleTabKey(e);
        });
    }

    /**
     * 同步滚动
     */
    syncScroll(source, target) {
        const scrollPercentage = source.scrollTop / (source.scrollHeight - source.clientHeight);
        target.scrollTop = scrollPercentage * (target.scrollHeight - target.clientHeight);
    }

    /**
     * 处理 Tab 键
     */
    handleTabKey(e) {
        if (e.key === 'Tab') {
            e.preventDefault();

            const start = e.target.selectionStart;
            const end = e.target.selectionEnd;
            const value = e.target.value;

            // 插入 4 个空格
            e.target.value = value.substring(0, start) + '    ' + value.substring(end);

            // 移动光标
            e.target.selectionStart = e.target.selectionEnd = start + 4;
        }
    }

    /**
     * 获取原始文本
     */
    getOriginalText() {
        return this.originalEditor.value;
    }

    /**
     * 获取修改后文本
     */
    getModifiedText() {
        return this.modifiedEditor.value;
    }

    /**
     * 设置原始文本
     */
    setOriginalText(text) {
        this.originalEditor.value = text;
    }

    /**
     * 设置修改后文本
     */
    setModifiedText(text) {
        this.modifiedEditor.value = text;
    }

    /**
     * 清空编辑器
     */
    clear() {
        this.originalEditor.value = '';
        this.modifiedEditor.value = '';
    }

    /**
     * 加载示例代码
     */
    loadSample() {
        const sampleOriginal = `function calculateTotal(items) {
    let total = 0;
    for (let i = 0; i < items.length; i++) {
        total += items[i].price;
    }
    return total;
}

const cart = [
    { name: 'Apple', price: 1.5 },
    { name: 'Banana', price: 0.8 }
];

console.log('Total:', calculateTotal(cart));`;

        const sampleModified = `function calculateTotal(items) {
    // 使用 reduce 方法简化代码
    return items.reduce((sum, item) => sum + item.price, 0);
}

const cart = [
    { name: 'Apple', price: 1.5 },
    { name: 'Banana', price: 0.8 },
    { name: 'Orange', price: 1.2 }
];

const total = calculateTotal(cart);
console.log(\`购物车总价: $\${total.toFixed(2)}\`);`;

        this.setOriginalText(sampleOriginal);
        this.setModifiedText(sampleModified);
    }
}

// 导出为全局变量
window.Editor = Editor;
