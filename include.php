<?php
if (count(get_included_files()) === 1) { header('HTTP/1.0 404 Not Found'); exit('404'); }
/**
 * tiptap_editor/include.php
 *
 * Provides two entry points:
 *   tiptap_instance()      — always available after this file is included; use this
 *                            when you need TipTap specifically (e.g. docs_section).
 *   show_wysiwyg_editor()  — WBCE contract function; only defined if not yet declared
 *                            by another module so multiple modules on one page are safe.
 *
 * @package      tiptap_editor
 * @author       Christian M. Stefan  (https://www.wbEasy.de)
 * @copyright    2026 Christian M. Stefan
 * @license      GNU GPL2 (see LICENSE.md)
 * @link         https://github.com/wbEasy/tiptap_editor
 * @requirements WBCE 1.7.0, PHP 8.1
 */

require_once __DIR__ . '/texts.php';

if (!function_exists('tiptap_instance')) {
    function tiptap_instance($name, $id, $content, $width = '100%', $height = '400px', $toolbar = '')
    {
        static $assetsLoaded = false;

        $modUrl    = WB_URL  . '/modules/tiptap_editor/assets';
        $uploadUrl = WB_URL  . '/modules/tiptap_editor/upload.php';
        $lang      = defined('LANGUAGE') ? strtolower(substr(LANGUAGE, 0, 2)) : 'en';
        // Every interface text, from languages/<LANGUAGE>.php (English where one is missing).
        // The HEX flags keep the JSON safe inside this inline <script>.
        $stringsJson = json_encode(tiptap_texts(), JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
        $mediaUrl  = (defined('WB_PATH') && is_dir(WB_PATH . '/modules/elfinder'))
                   ? WB_URL . '/modules/elfinder/ef/elfinder_postmessage.php'
                   : '';

        $editorId   = 'tiptap_' . preg_replace('/[^a-zA-Z0-9_]/', '_', $id);
        $textareaId = 'tiptap_ta_' . preg_replace('/[^a-zA-Z0-9_]/', '_', $id);

        $oApp = isset($GLOBALS['admin']) ? $GLOBALS['admin'] : (isset($GLOBALS['wb']) ? $GLOBALS['wb'] : null);
        if ($oApp) {
            $ftanPair  = $oApp->getFTAN(false);
            $ftanParts = explode('=', $ftanPair, 2);
            $ftanName  = $ftanParts[0];
            $ftanValue = isset($ftanParts[1]) ? $ftanParts[1] : '';
        } else {
            $ftanName  = defined('WB_SECFORM_TOKENNAME') ? WB_SECFORM_TOKENNAME : 'formtoken';
            $ftanValue = '';
        }

        // modify.php already ran htmlspecialchars() before passing $content here.
        // Decode once so we have raw HTML, then encode exactly once for the textarea.
        $safeContent = htmlspecialchars(htmlspecialchars_decode($content, ENT_QUOTES), ENT_QUOTES, 'UTF-8');
        $stickyTop = DEFAULT_THEME == 'wbce_flat_theme' ? '100' : '-8';

        if (!$assetsLoaded) {
            $assetsLoaded = true;
            // The core's link dialog (page tree, module items, mail, phone, media).
            // Optional: without it — or on a page that never prints the asset
            // queue — the bundle falls back to its own one-field URL popup.
            if (class_exists('I') && method_exists('I', 'loadPlugin')
                && defined('WB_PATH') && is_file(WB_PATH . '/include/LinkWidget/plugin.php')) {
                I::loadPlugin('include/LinkWidget');
            }
            // The core's modal (the image dialog: alt, title, caption). Optional: without it the
            // dialog opens with the editor's own fallback handling.
            if (class_exists('I') && method_exists('I', 'loadPlugin')
                && defined('WB_PATH') && is_file(WB_PATH . '/include/micromodal/plugin.json')) {
                I::loadPlugin('include/micromodal');
            }
            // The core's select widget — used for the code language and the callout
            // colour pickers. Optional: without it they stay plain <select>s.
            if (class_exists('I') && method_exists('I', 'loadPlugin')
                && defined('WB_PATH') && is_file(WB_PATH . '/include/wbeSelect/plugin.json')) {
                I::loadPlugin('include/wbeSelect');
            }
            echo '<link rel="stylesheet" href="' . $modUrl . '/editor.css?v=38">' . "\n";
            // Code in the editor uses the same font as on the published page (see
            // tiptap_frontend_assets()); without the CodeMirror_Config module the stack falls back.
            $codeFont = '/modules/CodeMirror_Config/codemirror/fonts/Proggy.woff';
            if (defined('WB_PATH') && is_file(WB_PATH . $codeFont)) {
                echo '<style>@font-face{font-family:"Proggy";src:url("' . WB_URL . $codeFont . '") format("woff");'
                   . 'font-weight:400;font-display:swap}</style>' . "\n";
            }
            echo '<script src="' . $modUrl . '/marked.min.js"></script>' . "\n";
            echo '<script src="' . $modUrl . '/dompurify.min.js"></script>' . "\n";
            // filetree.css/js render the FileTree/PageTree node views' live
            // preview with the very same code the frontend uses. Loaded before
            // the bundle: the node views call WbceFileTree.render() as soon as
            // the editor paints its first tree block.
            echo '<link rel="stylesheet" href="' . $modUrl . '/filetree.css?v=22">' . "\n";
            echo '<script src="' . $modUrl . '/filetree.js?v=22"></script>' . "\n";
            echo '<script src="' . $modUrl . '/tiptap.bundle.js?v=48"></script>' . "\n";
            echo '<script>(function(){' .
                 'function setToolbarTop(){' .
                 'var top=0;' .
                 'document.querySelectorAll("body>*").forEach(function(el){' .
                 'var s=window.getComputedStyle(el);' .
                 'if((s.position==="fixed"||s.position==="sticky")&&parseFloat(s.top||0)<=0)' .
                 'top=Math.max(top,el.getBoundingClientRect().height);' .
                 '});' .
                 'document.documentElement.style.setProperty("--ev-sticky-top",(top||'.$stickyTop.')+"px");' .
                 '}' .
                 'document.readyState==="loading"' .
                 '?document.addEventListener("DOMContentLoaded",setToolbarTop)' .
                 ':setToolbarTop();' .
                 '}());</script>' . "\n";
        }

        $rawHeight = $height ?: '400px';
        $minHeight = is_numeric($rawHeight) ? $rawHeight . 'px' : htmlspecialchars($rawHeight, ENT_QUOTES, 'UTF-8');
        $widthCss  = htmlspecialchars($width, ENT_QUOTES, 'UTF-8');

        echo <<<HTML
<div class="tiptap-editor-wrap" style="width:{$widthCss}">
  <div id="{$editorId}" style="min-height:{$minHeight}" class="ev-editor-wrap"></div>
  <textarea id="{$textareaId}" name="{$name}" style="display:none">{$safeContent}</textarea>
</div>
<script>
(function() {
  function boot() {
    if (typeof WbceTiptap === 'undefined' || !WbceTiptap.init) { return setTimeout(boot, 50); }
    WbceTiptap.init({
      editorId:   '{$editorId}',
      textareaId: '{$textareaId}',
      uploadUrl:  '{$uploadUrl}',
      ftan:       '{$ftanValue}',
      ftanName:   '{$ftanName}',
      lang:       '{$lang}',
      strings:    {$stringsJson},
      mediaUrl:   '{$mediaUrl}',
    });
  }
  document.readyState === 'loading'
    ? document.addEventListener('DOMContentLoaded', boot)
    : boot();
})();
</script>
HTML;
    }
}

/**
 * The stylesheets that style TipTap content on the published page, in load order.
 *
 * A template can take over the styling without touching this module:
 *
 *   templates/<template>/modules/tiptap_editor/prose.css
 *       replaces the module's own prose.css
 *   templates/<template>/modules/tiptap_editor/prose_overrides.css
 *       is loaded after the active prose.css (the template's own, or the
 *       module's when the template has none) and only adds to / overrides it
 *
 * "<template>" is the template of the page being shown (TEMPLATE), so each
 * template can look different. Returns a list of ['url' => ..., 'path' => ...].
 */
if (!function_exists('tiptap_prose_stylesheets')) {
    function tiptap_prose_stylesheets(?string $template = null): array
    {
        if ($template === null) {
            $template = defined('TEMPLATE') ? TEMPLATE
                      : (defined('DEFAULT_TEMPLATE') ? DEFAULT_TEMPLATE : '');
        }

        $base = [
            'path' => WB_PATH . '/modules/tiptap_editor/assets/prose.css',
            'url'  => WB_URL  . '/modules/tiptap_editor/assets/prose.css',
        ];
        $overrides = null;

        // Template names are folder names; refuse anything that is not.
        if ($template !== '' && preg_match('/^[A-Za-z0-9_.-]+$/', $template) && $template !== '.' && $template !== '..') {
            $dir = WB_PATH . '/templates/' . $template . '/modules/tiptap_editor/';
            $url = WB_URL  . '/templates/' . $template . '/modules/tiptap_editor/';
            if (is_file($dir . 'prose.css')) {
                $base = ['path' => $dir . 'prose.css', 'url' => $url . 'prose.css'];
            }
            if (is_file($dir . 'prose_overrides.css')) {
                $overrides = ['path' => $dir . 'prose_overrides.css', 'url' => $url . 'prose_overrides.css'];
            }
        }

        return $overrides ? [$base, $overrides] : [$base];
    }
}

/**
 * Queue what a page needs to show TipTap content: the prose stylesheet(s) (see
 * tiptap_prose_stylesheets()) and prose.js. The content itself must sit in an
 * element with class "wbce-prose". Pass $fileTree = true when the content holds
 * a file or page tree. Safe to call any number of times.
 */
if (!function_exists('tiptap_frontend_assets')) {
    function tiptap_frontend_assets(bool $fileTree = false): void
    {
        static $queued = false, $treeQueued = false;
        if (!class_exists('I')) {
            return;
        }
        $assets = WB_URL . '/modules/tiptap_editor/assets/';
        if (!$queued) {
            $queued = true;
            foreach (tiptap_prose_stylesheets() as $i => $css) {
                I::insertCssFile($css['url'], 'head_late', [], $i === 0 ? 'tiptap-prose' : 'tiptap-prose-overrides');
            }
            I::insertJsFile($assets . 'prose.js', 'body_late');
            // Code in the published text uses the font of the CodeMirror_Config module (when it is
            // installed). AssetQueue writes the @font-face (self-hosted, nothing is fetched elsewhere);
            // prose.css puts the family first in its monospace stack.
            $codeFont = '/modules/CodeMirror_Config/codemirror/fonts/Proggy.woff';
            if (is_file(WB_PATH . $codeFont)) {
                I::insertFont(WB_URL . $codeFont, ['family' => 'Proggy', 'weight' => '400', 'display' => 'swap']);
            }
        }
        if ($fileTree && !$treeQueued) {
            $treeQueued = true;
            I::insertCssFile($assets . 'filetree.css');
            I::insertJsFile($assets . 'filetree.js', 'body_late');
        }
    }
}

if (!function_exists('show_wysiwyg_editor')) {
    function show_wysiwyg_editor($name, $id, $content, $width = '100%', $height = '400px', $toolbar = '')
    {
        tiptap_instance($name, $id, $content, $width, $height, $toolbar);
    }
}

/**
 * WysiwygEditor dispatcher entry (see framework/WysiwygEditor.php). Lets callers
 * request TipTap via an editor chain, e.g. WysiwygEditor::init($id, $html,
 * ['editor' => 'tiptap_editor>tinymce_wbce']). Returns the editor HTML.
 *
 * TipTap syncs its content into the hidden <textarea name="{$name}"> on every
 * change, so it needs no entry in window.WBCE_WYSIWYG_FLUSH for editor-agnostic
 * AJAX saves — reading the form field by name is always current.
 */
if (!function_exists('tiptap_editor_wysiwyg_render')) {
    function tiptap_editor_wysiwyg_render(string $id, string $content, array $opts): string
    {
        ob_start();
        tiptap_instance(
            (string) ($opts['name']   ?? $id),
            $id,
            $content,
            (string) ($opts['width']  ?? '100%'),
            (string) ($opts['height'] ?? '400px'),
            (string) ($opts['config'] ?? '')
        );
        return (string) ob_get_clean();
    }
}
