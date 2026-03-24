/**
 * תפריט נגישות — ללא צד שלישי.
 * מסננים על #site-content; הגדלת טקסט ב-zoom על #site-content בלבד (לא על html).
 */

import AOS from 'aos';

const STORAGE_PREFIX = 'moyal-a11y-';

const KEYS = {
    fontScale: STORAGE_PREFIX + 'font-scale',
    grayscale: STORAGE_PREFIX + 'grayscale',
    highContrast: STORAGE_PREFIX + 'high-contrast',
    readableFont: STORAGE_PREFIX + 'readable-font',
    linksHighlight: STORAGE_PREFIX + 'links-highlight',
};

const FONT_MIN = 0.85;
const FONT_MAX = 1.35;
const FONT_STEP = 0.05;
const FONT_DEFAULT = 1;

const TOGGLE_MAP = {
    grayscale: 'a11y-grayscale',
    'high-contrast': 'a11y-high-contrast',
    'readable-font': 'a11y-readable-font',
    'links-highlight': 'a11y-links-highlight',
};

function $(id) {
    return document.getElementById(id);
}

function getSiteContent() {
    return document.getElementById('site-content');
}

function readBool(key) {
    try {
        return sessionStorage.getItem(key) === '1';
    } catch {
        return false;
    }
}

function writeBool(key, value) {
    try {
        sessionStorage.setItem(key, value ? '1' : '0');
    } catch {
        /* ignore */
    }
}

function readFontScale() {
    try {
        const raw = sessionStorage.getItem(KEYS.fontScale);
        if (raw == null) return FONT_DEFAULT;
        const n = parseFloat(raw);
        if (Number.isNaN(n)) return FONT_DEFAULT;
        return Math.min(FONT_MAX, Math.max(FONT_MIN, n));
    } catch {
        return FONT_DEFAULT;
    }
}

function writeFontScale(n) {
    try {
        sessionStorage.setItem(KEYS.fontScale, String(n));
    } catch {
        /* ignore */
    }
}

function refreshAos() {
    try {
        AOS.refresh();
    } catch {
        /* ignore */
    }
}

/** מגדיל/מקטין רק את תוכן האתר — הפאנל נשאר בגודל יציב */
function applyContentZoom(siteContent, scale) {
    if (!siteContent) return;
    if (Math.abs(scale - FONT_DEFAULT) < 0.001) {
        siteContent.style.removeProperty('--a11y-zoom');
        siteContent.removeAttribute('data-a11y-zoom-active');
        try {
            sessionStorage.removeItem(KEYS.fontScale);
        } catch {
            /* ignore */
        }
    } else {
        siteContent.style.setProperty('--a11y-zoom', String(scale));
        siteContent.setAttribute('data-a11y-zoom-active', 'true');
    }
    refreshAos();
}

function applyToggleClass(siteContent, name, active) {
    const cls = TOGGLE_MAP[name];
    if (!cls || !siteContent) return;
    siteContent.classList.toggle(cls, active);
}

function syncToggleButtons(siteContent) {
    document.querySelectorAll('[data-a11y-toggle]').forEach(function (btn) {
        const key = btn.getAttribute('data-a11y-toggle');
        const cls = TOGGLE_MAP[key];
        if (!cls || !siteContent) return;
        const on = siteContent.classList.contains(cls);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
}

function restoreFromStorage(siteContent) {
    applyContentZoom(siteContent, readFontScale());
    applyToggleClass(siteContent, 'grayscale', readBool(KEYS.grayscale));
    applyToggleClass(siteContent, 'high-contrast', readBool(KEYS.highContrast));
    applyToggleClass(siteContent, 'readable-font', readBool(KEYS.readableFont));
    applyToggleClass(siteContent, 'links-highlight', readBool(KEYS.linksHighlight));
    syncToggleButtons(siteContent);
}

function resetAll(siteContent) {
    try {
        sessionStorage.removeItem(KEYS.fontScale);
    } catch {
        /* ignore */
    }
    applyContentZoom(siteContent, FONT_DEFAULT);
    Object.keys(TOGGLE_MAP).forEach(function (k) {
        applyToggleClass(siteContent, k, false);
    });
    writeBool(KEYS.grayscale, false);
    writeBool(KEYS.highContrast, false);
    writeBool(KEYS.readableFont, false);
    writeBool(KEYS.linksHighlight, false);
    syncToggleButtons(siteContent);
    refreshAos();
}

function getFocusableIn(container) {
    if (!container) return [];
    const sel = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    return Array.prototype.slice.call(container.querySelectorAll(sel)).filter(function (el) {
        return el.offsetParent !== null || el.getClientRects().length > 0;
    });
}

function initA11yPanel() {
    const siteContent = getSiteContent();
    const panel = $('a11y-panel');
    const fab = $('a11y-fab');
    const backdrop = $('a11y-backdrop');
    const closeBtn = $('a11y-close');
    const root = $('a11y-root');

    if (!siteContent || !panel || !fab) {
        return;
    }

    let open = false;
    let lastFocus = null;
    let savedOverflow = '';

    function setBodyScrollLocked(locked) {
        if (locked) {
            savedOverflow = document.documentElement.style.overflow;
            document.documentElement.style.overflow = 'hidden';
        } else {
            document.documentElement.style.overflow = savedOverflow || '';
        }
    }

    function setInert(on) {
        if (siteContent && 'inert' in HTMLElement.prototype) {
            siteContent.inert = on;
        }
    }

    function trapTab(e) {
        if (!open || e.key !== 'Tab') return;
        const list = getFocusableIn(panel);
        if (list.length === 0) return;
        const first = list[0];
        const last = list[list.length - 1];
        const active = document.activeElement;
        if (e.shiftKey) {
            if (active === first || !panel.contains(active)) {
                e.preventDefault();
                last.focus({ preventScroll: true });
            }
        } else if (active === last) {
            e.preventDefault();
            first.focus({ preventScroll: true });
        }
    }

    const floatCtaSelector = '[data-a11y-float-ctas] a, [data-a11y-float-ctas] button';
    let floatTabStash = [];

    function stashFloatCtaTabindex(disable) {
        if (disable) {
            floatTabStash = [];
            document.querySelectorAll(floatCtaSelector).forEach(function (el) {
                floatTabStash.push({ el: el, tab: el.getAttribute('tabindex') });
                el.tabIndex = -1;
            });
        } else {
            floatTabStash.forEach(function (entry) {
                if (entry.tab == null || entry.tab === '') {
                    entry.el.removeAttribute('tabindex');
                } else {
                    entry.el.setAttribute('tabindex', entry.tab);
                }
            });
            floatTabStash = [];
        }
    }

    function setOpen(next) {
        open = next;
        panel.classList.toggle('is-open', open);
        fab.setAttribute('aria-expanded', open ? 'true' : 'false');
        fab.setAttribute('aria-label', open ? 'סגור כלי נגישות' : 'פתחו כלי נגישות');
        panel.setAttribute('aria-hidden', open ? 'false' : 'true');
        if (backdrop) {
            backdrop.classList.toggle('is-visible', open);
            backdrop.setAttribute('aria-hidden', open ? 'false' : 'true');
        }
        setBodyScrollLocked(open);
        setInert(open);
        stashFloatCtaTabindex(open);
        if (open) {
            lastFocus = document.activeElement;
            const focusTarget = closeBtn || panel.querySelector('button');
            if (focusTarget && typeof focusTarget.focus === 'function') {
                requestAnimationFrame(function () {
                    focusTarget.focus({ preventScroll: true });
                });
            }
        } else {
            if (lastFocus && typeof lastFocus.focus === 'function') {
                lastFocus.focus({ preventScroll: true });
            }
            lastFocus = null;
        }
    }

    fab.addEventListener('click', function (e) {
        e.stopPropagation();
        setOpen(!open);
    });

    panel.addEventListener('click', function (e) {
        e.stopPropagation();
    });

    if (closeBtn) {
        closeBtn.addEventListener('click', function () {
            setOpen(false);
        });
    }

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && open) {
            e.preventDefault();
            setOpen(false);
        }
        trapTab(e);
    });

    document.addEventListener(
        'click',
        function (e) {
            if (!open) return;
            const t = e.target;
            if (root && root.contains(t)) return;
            setOpen(false);
        },
        true,
    );

    function bumpFont(delta) {
        let s = readFontScale();
        s = Math.round((s + delta) / FONT_STEP) * FONT_STEP;
        s = Math.min(FONT_MAX, Math.max(FONT_MIN, s));
        applyContentZoom(siteContent, s);
        if (Math.abs(s - FONT_DEFAULT) >= 0.001) {
            writeFontScale(s);
        }
    }

    const fontDown = $('a11y-font-down');
    const fontUp = $('a11y-font-up');
    const fontReset = $('a11y-font-reset');
    if (fontDown) {
        fontDown.addEventListener('click', function (e) {
            e.stopPropagation();
            bumpFont(-FONT_STEP);
        });
    }
    if (fontUp) {
        fontUp.addEventListener('click', function (e) {
            e.stopPropagation();
            bumpFont(FONT_STEP);
        });
    }
    if (fontReset) {
        fontReset.addEventListener('click', function (e) {
            e.stopPropagation();
            try {
                sessionStorage.removeItem(KEYS.fontScale);
            } catch {
                /* ignore */
            }
            applyContentZoom(siteContent, FONT_DEFAULT);
        });
    }

    document.querySelectorAll('[data-a11y-toggle]').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
            e.stopPropagation();
            const key = btn.getAttribute('data-a11y-toggle');
            const cls = TOGGLE_MAP[key];
            if (!cls || !siteContent) return;
            const next = !siteContent.classList.contains(cls);
            siteContent.classList.toggle(cls, next);
            if (key === 'grayscale') writeBool(KEYS.grayscale, next);
            if (key === 'high-contrast') writeBool(KEYS.highContrast, next);
            if (key === 'readable-font') writeBool(KEYS.readableFont, next);
            if (key === 'links-highlight') writeBool(KEYS.linksHighlight, next);
            syncToggleButtons(siteContent);
            refreshAos();
        });
    });

    const resetAllBtn = $('a11y-reset-all');
    if (resetAllBtn) {
        resetAllBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            resetAll(siteContent);
            setOpen(false);
        });
    }

    restoreFromStorage(siteContent);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initA11yPanel);
} else {
    initA11yPanel();
}

export { initA11yPanel };
