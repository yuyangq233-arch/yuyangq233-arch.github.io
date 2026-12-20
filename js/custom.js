/**
 * 将原有博客交互接入 ParticleX。代码复制、图片预览和搜索过滤沿用主题实现。
 */
(function() {
    'use strict';

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    function initCustomFeatures() {
        initThemeToggle();
        initReadingControls();
        initSearchEnhancement();
        initScrollAnimation();
        initTableOfContentsEnhancement();
        initSocialShareEnhancement();
        initLazyLoad();
    }

    function initThemeToggle() {
        const button = document.getElementById('theme-toggle');
        if (!button) return;

        // 页头已应用首屏主题，保持图标、提示和按钮状态与根元素一致。
        const root = document.documentElement;
        const icon = button.querySelector('i');
        button.setAttribute('aria-label', '深色模式');

        function updateButton() {
            const dark = root.classList.contains('dark-mode');
            button.title = dark ? '切换到浅色模式' : '切换到深色模式';
            button.setAttribute('aria-pressed', String(dark));
            if (icon) {
                icon.classList.toggle('fa-sun', dark);
                icon.classList.toggle('fa-moon', !dark);
            }
        }

        updateButton();
        button.addEventListener('click', function() {
            const dark = root.classList.toggle('dark-mode');
            updateButton();
            try {
                localStorage.setItem('kratos-theme', dark ? 'dark' : 'light');
            } catch {
                // 浏览器禁用本地存储时，本页依然可以切换主题。
            }
        });
    }

    function initReadingControls() {
        if (!document.querySelector('#home-posts, .article')) return;

        const progress = document.createElement('div');
        progress.className = 'reading-progress';
        progress.setAttribute('role', 'progressbar');
        progress.setAttribute('aria-label', '阅读进度');

        const backToTop = document.createElement('button');
        backToTop.type = 'button';
        backToTop.className = 'back-to-top';
        backToTop.textContent = '↑';
        backToTop.title = '回到顶部';
        backToTop.setAttribute('aria-label', '回到顶部');
        document.body.append(progress, backToTop);

        backToTop.addEventListener('click', function() {
            window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
        });

        function update() {
            const root = document.documentElement;
            const height = root.scrollHeight - root.clientHeight;
            const top = Math.max(0, window.scrollY);
            const percent = height > 0 ? Math.min(100, top / height * 100) : 0;
            progress.hidden = height <= 0;
            progress.style.width = percent + '%';
            progress.setAttribute('aria-valuenow', String(Math.round(percent)));

            const visible = height > 0 && top > Math.min(300, height / 2);
            backToTop.classList.toggle('visible', visible);
            backToTop.disabled = !visible;
        }

        update();
        window.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update);
        window.addEventListener('pageshow', update);
        if ('ResizeObserver' in window) {
            new ResizeObserver(update).observe(document.body);
        }
    }

    function initSearchEnhancement() {
        const search = document.getElementById('search-bar');
        if (!search) return;

        search.setAttribute('aria-label', '搜索文章标题');
        search.setAttribute('aria-keyshortcuts', 'Control+K Meta+K');
        document.addEventListener('keydown', function(event) {
            if (event.isComposing || event.defaultPrevented) return;
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                search.focus();
                search.select();
            } else if (event.key === 'Escape' && document.activeElement === search) {
                search.value = '';
                // 触发 ParticleX 的 v-model，让归档恢复全部标题。
                search.dispatchEvent(new Event('input', { bubbles: true }));
            }
        });
    }

    function initScrollAnimation() {
        if (reducedMotion.matches || !('IntersectionObserver' in window)) return;

        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                if (!reducedMotion.matches) entry.target.classList.add('fade-in-up');
                observer.unobserve(entry.target);
            });
        }, { rootMargin: '0px 0px -50px 0px' });

        const targets = '.post, #card-style, .article .content h2, .article .content h3';
        document.querySelectorAll(targets).forEach(element => observer.observe(element));
    }

    function initTableOfContentsEnhancement() {
        const links = document.querySelectorAll('.toc-link[href^="#"], .table-of-contents a[href^="#"]');
        if (!links.length) return;

        // 保留原生锚点跳转和浏览器前进、后退行为，兼容中文标题。
        function fragment(hash) {
            try {
                return decodeURIComponent(hash);
            } catch {
                return hash;
            }
        }

        function update() {
            const current = fragment(window.location.hash);
            links.forEach(link => {
                const active = current !== '' && fragment(link.hash) === current;
                link.classList.toggle('active', active);
                if (active) link.setAttribute('aria-current', 'location');
                else link.removeAttribute('aria-current');
            });
        }

        update();
        window.addEventListener('hashchange', update);
    }

    function initSocialShareEnhancement() {
        const buttons = document.querySelectorAll('.share-button[data-platform], .social-share[data-platform]');
        buttons.forEach(button => {
            button.addEventListener('click', function(event) {
                const url = encodeURIComponent(window.location.href);
                const title = encodeURIComponent(document.title);
                let shareUrl;
                switch (button.dataset.platform) {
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

                event.preventDefault();
                window.open(shareUrl, '_blank', 'noopener,noreferrer,width=600,height=400');
            });
        });
    }

    function initLazyLoad() {
        document.querySelectorAll('img[data-src]').forEach(image => {
            if (!image.dataset.src) return;
            image.loading = 'lazy';
            image.src = image.dataset.src;
            image.classList.remove('lazy');
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initCustomFeatures);
    } else {
        initCustomFeatures();
    }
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