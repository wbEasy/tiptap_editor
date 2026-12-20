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
 */

if (!function_exists('tiptap_instance')) {
    function tiptap_instance($name, $id, $content, $width = '100%', $height = '400px', $toolbar = '')
    {
        static $assetsLoaded = false;

        $modUrl    = WB_URL  . '/modules/tiptap_editor/assets';
        $uploadUrl = WB_URL  . '/modules/tiptap_editor/upload.php';
        $lang      = defined('LANGUAGE') ? strtolower(substr(LANGUAGE, 0, 2)) : 'en';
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
            // The core's select widget — used for the code language and the callout
            // colour pickers. Optional: without it they stay plain <select>s.
            if (class_exists('I') && method_exists('I', 'loadPlugin')
                && defined('WB_PATH') && is_file(WB_PATH . '/include/wbeSelect/plugin.json')) {
                I::loadPlugin('include/wbeSelect');
            }
            echo '<link rel="stylesheet" href="' . $modUrl . '/editor.css?v=30">' . "\n";
            echo '<script src="' . $modUrl . '/marked.min.js"></script>' . "\n";
            echo '<script src="' . $modUrl . '/dompurify.min.js"></script>' . "\n";
            // filetree.css/js render the FileTree/PageTree node views' live
            // preview with the very same code the frontend uses. Loaded before
            // the bundle: the node views call WbceFileTree.render() as soon as
            // the editor paints its first tree block.
            echo '<link rel="stylesheet" href="' . $modUrl . '/filetree.css?v=22">' . "\n";
            echo '<script src="' . $modUrl . '/filetree.js?v=22"></script>' . "\n";
            echo '<script src="' . $modUrl . '/tiptap.bundle.js?v=34"></script>' . "\n";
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
