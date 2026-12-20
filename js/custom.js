/**
 * Kratos主题自定义JavaScript
 * 基于官方文档增强功能
 */

(function() {
    'use strict';
    
    // DOM加载完成后执行
    document.addEventListener('DOMContentLoaded', function() {
        initCustomFeatures();
    });
    
    /**
     * 初始化自定义功能
     */
    function initCustomFeatures() {
        initBackToTop();
        initSearchEnhancement();
        initCodeCopyButtons();
        initScrollAnimation();
        initImageEnhancement();
        initTableOfContentsEnhancement();
        initSocialShareEnhancement();
        initReadingProgress();
        initSmoothScroll();
        initLazyLoad();
        initThemeToggle();
    }
    
    /**
     * 回到顶部按钮
     */
    function initBackToTop() {
        // 创建回到顶部按钮
        const backToTopButton = document.createElement('button');
        backToTopButton.className = 'back-to-top';
        backToTopButton.innerHTML = '↑';
        backToTopButton.setAttribute('aria-label', '回到顶部');
        document.body.appendChild(backToTopButton);
        
        // 滚动事件监听
        window.addEventListener('scroll', function() {
            if (window.pageYOffset > 300) {
                backToTopButton.classList.add('visible');
            } else {
                backToTopButton.classList.remove('visible');
            }
        });
        
        // 点击事件
        backToTopButton.addEventListener('click', function() {
            window.scrollTo({
                top: 0,
                behavior: 'smooth'
            });
        });
    }
    
    /**
     * 搜索功能增强
     */
    function initSearchEnhancement() {
        const searchInput = document.querySelector('.search-input');
        if (!searchInput) return;
        
        // 添加搜索建议功能
        let searchTimeout;
        searchInput.addEventListener('input', function() {
            clearTimeout(searchTimeout);
            const query = this.value.trim();
            
            if (query.length > 2) {
                searchTimeout = setTimeout(() => {
                    performSearchSuggestions(query);
                }, 300);
            }
        });
        
        // 添加快捷键支持
        document.addEventListener('keydown', function(e) {
            // Ctrl+K 快速打开搜索
            if (e.ctrlKey && e.key === 'k') {
                e.preventDefault();
                searchInput.focus();
            }
            
            // ESC 清除搜索
            if (e.key === 'Escape' && document.activeElement === searchInput) {
                searchInput.value = '';
                clearSearchSuggestions();
            }
        });
    }
    
    /**
     * 执行搜索建议
     */
    function performSearchSuggestions(query) {
        // 这里可以集成实际的搜索API或本地搜索
        console.log('搜索建议:', query);
    }
    
    /**
     * 清除搜索建议
     */
    function clearSearchSuggestions() {
        const suggestions = document.querySelector('.search-suggestions');
        if (suggestions) {
            suggestions.remove();
        }
    }
    
    /**
     * 代码复制按钮
     */
    function initCodeCopyButtons() {
        const codeBlocks = document.querySelectorAll('pre code, .code-block');
        
        codeBlocks.forEach(function(block) {
            const wrapper = document.createElement('div');
            wrapper.style.position = 'relative';
            block.parentNode.insertBefore(wrapper, block);
            wrapper.appendChild(block);
            
            const copyButton = document.createElement('button');
            copyButton.className = 'copy-button';
            copyButton.textContent = '复制';
            copyButton.setAttribute('aria-label', '复制代码');
            wrapper.appendChild(copyButton);
            
            copyButton.addEventListener('click', function() {
                const code = block.textContent;
                copyToClipboard(code);
                
                copyButton.textContent = '已复制!';
                copyButton.style.background = '#4CAF50';
                
                setTimeout(() => {
                    copyButton.textContent = '复制';
                    copyButton.style.background = '';
                }, 2000);
            });
        });
    }
    
    /**
     * 复制到剪贴板
     */
    function copyToClipboard(text) {
        if (navigator.clipboard) {
            navigator.clipboard.writeText(text);
        } else {
            // 备用方案
            const textArea = document.createElement('textarea');
            textArea.value = text;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
        }
    }
    
    /**
     * 滚动动画
     */
    function initScrollAnimation() {
        const animatedElements = document.querySelectorAll('.post-card, .widget, h2, h3');
        
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('fade-in-up');
                }
            });
        }, {
            threshold: 0.1,
            rootMargin: '0px 0px -50px 0px'
        });
        
        animatedElements.forEach(el => {
            observer.observe(el);
        });
    }
    
    /**
     * 图片增强功能
     */
    function initImageEnhancement() {
        const images = document.querySelectorAll('.post-content img');
        
        images.forEach(img => {
            // 添加点击放大功能
            img.style.cursor = 'zoom-in';
            img.addEventListener('click', function() {
                showImageModal(this.src, this.alt);
            });
            
            // 添加加载失败处理
            img.addEventListener('error', function() {
                this.style.display = 'none';
            });
        });
    }
    
    /**
     * 显示图片模态框
     */
    function showImageModal(src, alt) {
        const modal = document.createElement('div');
        modal.className = 'image-modal';
        modal.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.9);
            display: flex;
            justify-content: center;
            align-items: center;
            z-index: 9999;
            cursor: zoom-out;
        `;
        
        const img = document.createElement('img');
        img.src = src;
        img.alt = alt;
        img.style.cssText = `
            max-width: 90%;
            max-height: 90%;
            border-radius: 8px;
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
        `;
        
        modal.appendChild(img);
        document.body.appendChild(modal);
        
        // 点击关闭
        modal.addEventListener('click', function() {
            document.body.removeChild(modal);
        });
        
        // ESC键关闭
        document.addEventListener('keydown', function closeModal(e) {
            if (e.key === 'Escape') {
                if (document.body.contains(modal)) {
                    document.body.removeChild(modal);
                }
                document.removeEventListener('keydown', closeModal);
            }
        });
    }
    
    /**
     * 目录增强功能
     */
    function initTableOfContentsEnhancement() {
        const tocLinks = document.querySelectorAll('.toc-link, .table-of-contents a');
        
        tocLinks.forEach(link => {
            link.addEventListener('click', function(e) {
                e.preventDefault();
                const targetId = this.getAttribute('href').substring(1);
                const targetElement = document.getElementById(targetId);
                
                if (targetElement) {
                    targetElement.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start'
                    });
                    
                    // 更新当前活跃的目录项
                    updateActiveTocItem(this);
                }
            });
        });
    }
    
    /**
     * 更新当前活跃的目录项
     */
    function updateActiveTocItem(activeLink) {
        const tocLinks = document.querySelectorAll('.toc-link, .table-of-contents a');
        tocLinks.forEach(link => link.classList.remove('active'));
        activeLink.classList.add('active');
    }
    
    /**
     * 社交分享增强
     */
    function initSocialShareEnhancement() {
        const shareButtons = document.querySelectorAll('.share-button, .social-share');
        
        shareButtons.forEach(button => {
            button.addEventListener('click', function(e) {
                e.preventDefault();
                
                const url = encodeURIComponent(window.location.href);
                const title = encodeURIComponent(document.title);
                const description = encodeURIComponent(
                    document.querySelector('meta[name="description"]')?.content || ''
                );
                
                const platform = this.dataset.platform || this.getAttribute('data-platform');
                
                let shareUrl = '';
                switch(platform) {
                    case 'weibo':
                        shareUrl = `https://service.weibo.com/share/share.php?url=${url}&title=${title}`;
                        break;
                    case 'qq':
                        shareUrl = `https://connect.qq.com/widget/shareqq/index.html?url=${url}&title=${title}`;
                        break;
                    case 'twitter':
                        shareUrl = `https://twitter.com/intent/tweet?url=${url}&text=${title}`;
                        break;
                    case 'facebook':
                        shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${url}`;
                        break;
                    default:
                        return;
                }
                
                window.open(shareUrl, '_blank', 'width=600,height=400');
            });
        });
    }
    
    /**
     * 阅读进度条
     */
    function initReadingProgress() {
        const progressBar = document.createElement('div');
        progressBar.className = 'reading-progress';
        progressBar.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 0%;
            height: 3px;
            background: linear-gradient(90deg, #667eea, #764ba2);
            z-index: 9999;
            transition: width 0.3s ease;
        `;
        document.body.appendChild(progressBar);
        
        window.addEventListener('scroll', function() {
            const winScroll = document.body.scrollTop || document.documentElement.scrollTop;
            const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
            const scrolled = (winScroll / height) * 100;
            progressBar.style.width = scrolled + '%';
        });
    }
    
    /**
     * 平滑滚动
     */
    function initSmoothScroll() {
        const anchorLinks = document.querySelectorAll('a[href^="#"]');
        
        anchorLinks.forEach(link => {
            link.addEventListener('click', function(e) {
                const targetId = this.getAttribute('href').substring(1);
                const targetElement = document.getElementById(targetId);
                
                if (targetElement) {
                    e.preventDefault();
                    targetElement.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start'
                    });
                }
            });
        });
    }
    
    /**
     * 懒加载
     */
    function initLazyLoad() {
        if ('IntersectionObserver' in window) {
            const imageObserver = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        const img = entry.target;
                        if (img.dataset.src) {
                            img.src = img.dataset.src;
                            img.classList.remove('lazy');
                            imageObserver.unobserve(img);
                        }
                    }
                });
            });
            
            const lazyImages = document.querySelectorAll('img[data-src]');
            lazyImages.forEach(img => imageObserver.observe(img));
        }
    }
    
    /**
     * 主题切换
     */
    function initThemeToggle() {
        const themeToggle = document.getElementById('theme-toggle');
        if (!themeToggle) return;
        
        // 检查本地存储的主题偏好
        const savedTheme = localStorage.getItem('kratos-theme');
        if (savedTheme) {
            document.body.classList.toggle('dark-mode', savedTheme === 'dark');
        }
        
        themeToggle.addEventListener('click', function() {
            document.body.classList.toggle('dark-mode');
            const isDark = document.body.classList.contains('dark-mode');
            localStorage.setItem('kratos-theme', isDark ? 'dark' : 'light');
        });
    }
    
    /**
     * 错误处理
     */
    window.addEventListener('error', function(e) {
        console.error('Kratos主题脚本错误:', e.error);
    });
    
})();

/**
 * 为评论系统添加扩展功能
 */
(function() {
    'use strict';
    
    // 评论表情支持
    function initCommentEmojis() {
        const commentTextareas = document.querySelectorAll('textarea[name="comment"], #comment-textarea');
        
        commentTextareas.forEach(textarea => {
            const emojiButton = document.createElement('button');
            emojiButton.textContent = '😀';
            emojiButton.className = 'emoji-button';
            emojiButton.type = 'button';
            
            textarea.parentNode.insertBefore(emojiButton, textarea.nextSibling);
            
            emojiButton.addEventListener('click', function() {
                showEmojiPicker(this, textarea);
            });
        });
    }
    
    // 显示表情选择器
    function showEmojiPicker(button, textarea) {
        const emojis = ['😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '😊', '😇', '🙂', '🙃', '😉', '😌', '😍', '🥰', '😘', '😗', '😙', '😚', '😋', '😛', '😝', '😜', '🤪', '🤨', '🧐', '🤓', '😎', '🤩', '🥳', '😏', '😒', '😞', '😔', '😟', '😕', '🙁', '☹️', '😣', '😖', '😫', '😩', '🥺', '😢', '😭', '😤', '😠', '😡', '🤬', '🤯', '😳', '🥵', '🥶', '😱', '😨', '😰', '😥', '😓', '🤗', '🤔', '🤭', '🤫', '🤥', '😶', '😐', '😑', '😬', '🙄', '😯', '😦', '😧', '😮', '😲', '🥱', '😴', '🤤', '😪', '😵', '🤐', '🥴', '🤢', '🤮', '🤧', '😷', '🤒', '🤕', '🤑', '🤠', '😈', '👿', '👹', '👺', '🤡', '💩', '👻', '💀', '☠️', '👽', '👾', '🤖', '🎃', '😺', '😸', '😹', '😻', '😼', '😽', '🙀', '😿', '😾'];
        
        const emojiPicker = document.createElement('div');
        emojiPicker.className = 'emoji-picker';
        emojiPicker.style.cssText = `
            position: absolute;
            background: white;
            border: 1px solid #ddd;
            border-radius: 8px;
            padding: 10px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
            max-height: 200px;
            overflow-y: auto;
            z-index: 1000;
            display: grid;
            grid-template-columns: repeat(8, 1fr);
            gap: 5px;
        `;
        
        emojis.forEach(emoji => {
            const emojiButton = document.createElement('button');
            emojiButton.textContent = emoji;
            emojiButton.style.cssText = `
                background: none;
                border: none;
                font-size: 20px;
                cursor: pointer;
                padding: 5px;
                border-radius: 4px;
                transition: background-color 0.2s;
            `;
            
            emojiButton.addEventListener('mouseenter', function() {
                this.style.backgroundColor = '#f0f0f0';
            });
            
            emojiButton.addEventListener('mouseleave', function() {
                this.style.backgroundColor = 'transparent';
            });
            
            emojiButton.addEventListener('click', function() {
                const cursorPos = textarea.selectionStart;
                const textBefore = textarea.value.substring(0, cursorPos);
                const textAfter = textarea.value.substring(cursorPos);
                textarea.value = textBefore + emoji + textAfter;
                textarea.focus();
                textarea.setSelectionRange(cursorPos + emoji.length, cursorPos + emoji.length);
                emojiPicker.remove();
            });
            
            emojiPicker.appendChild(emojiButton);
        });
        
        document.body.appendChild(emojiPicker);
        
        // 定位表情选择器
        const rect = button.getBoundingClientRect();
        emojiPicker.style.top = rect.bottom + window.scrollY + 'px';
        emojiPicker.style.left = rect.left + window.scrollX + 'px';
        
        // 点击外部关闭
        function closeEmojiPicker(e) {
            if (!emojiPicker.contains(e.target) && e.target !== button) {
                emojiPicker.remove();
                document.removeEventListener('click', closeEmojiPicker);
            }
        }
        
        setTimeout(() => {
            document.addEventListener('click', closeEmojiPicker);
        }, 0);
    }
    
    // 初始化评论表情功能
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initCommentEmojis);
    } else {
        initCommentEmojis();
    }
    
})();