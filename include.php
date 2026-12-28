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
require_once __DIR__ . '/frontend_assets.php';

if (!function_exists('tiptap_editor_template')) {
    /**
     * Template of the page being edited (the default one where there is none):
     * whose code colours the editor shows.
     */
    function tiptap_editor_template(): string
    {
        $default = defined('DEFAULT_TEMPLATE') ? DEFAULT_TEMPLATE : '';
        $pageId  = (int) ($GLOBALS['page_id'] ?? $_GET['page_id'] ?? 0);
        if ($pageId <= 0 || !isset($GLOBALS['database'])) {
            return $default;
        }
        $template = (string) $GLOBALS['database']->fetchValue('SELECT `template` FROM `{TP}pages` WHERE `page_id` = ?', [$pageId]);
        return $template !== '' ? $template : $default;
    }
}

if (!function_exists('tiptap_gallery_config')) {
    /**
     * What the gallery needs to reach the server; null if this user may not put
     * images there, then the editor does not offer galleries.
     */
    function tiptap_gallery_config(?int $sectionId): ?array
    {
        require_once __DIR__ . '/GalleryFiles.php';
        $sectionId ??= (int) ($GLOBALS['section_id'] ?? 0);
        $admin = ($GLOBALS['admin'] ?? null) instanceof Admin ? $GLOBALS['admin'] : new Admin();
        $files = static fn (string $path, string $url, string ...$names): array => array_map(
            static fn (string $name): string => $url . $name . '?' . (int) @filemtime($path . $name),
            $names
        );
        return !TiptapGalleryFiles::mayUse($admin, $sectionId) ? null : [
            'url'     => WB_URL . '/modules/tiptap_editor/gallery.php',
            'section' => $sectionId,
            'chunk'   => MediaUpload::chunkSize(),
            'editor'  => [                               // loaded when an image is edited
                'WbeSelect'       => $files(WB_PATH . '/include/wbeSelect/', WB_URL . '/include/wbeSelect/', 'wbeSelect.css', 'wbeSelect.js'),
                'WbceMediaEditor' => $files(ADMIN_PATH . '/media/', ADMIN_URL . '/media/', 'media-icons.css', 'media-edit.css', 'media-edit.js'),
            ],
        ];
    }
}

if (!function_exists('tiptap_instance')) {
    /**
     * @param int|null $sectionId section whose folder takes the images of galleries;
     *                            null = the one being edited, 0 = none
     */
    function tiptap_instance($name, $id, $content, $width = '100%', $height = '400px', $toolbar = '', ?int $sectionId = null)
    {
        static $assetsLoaded = false;

        $modUrl    = WB_URL  . '/modules/tiptap_editor/assets';
        // Our own files, addressed with their change time: browsers fetch them
        // anew after every change. Plain tags rather than I::insert…File(), as the
        // editor also runs where the asset queue is never printed.
        $asset = static fn (string $name): string => $modUrl . '/' . $name . '?' . (int) @filemtime(__DIR__ . '/assets/' . $name);
        $uploadUrl = WB_URL  . '/modules/tiptap_editor/upload.php';
        $lang      = defined('LANGUAGE') ? strtolower(substr(LANGUAGE, 0, 2)) : 'en';
        // Every interface text, from languages/<LANGUAGE>.php (English where one is missing).
        // The HEX flags keep the JSON safe inside this inline <script>.
        $stringsJson = json_encode(tiptap_texts(), JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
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
        $galleryJson = json_encode(tiptap_gallery_config($sectionId), JSON_UNESCAPED_SLASHES | JSON_HEX_TAG);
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
            // The core's file picker. As plain tags, not through the asset queue:
            // the editor also runs in bare popups that never print the queue.
            // Optional: without it the media entries are left out.
            $pickerConfig = WB_PATH . '/include/MediaPicker/MediaPickerConfig.php';
            if (is_file($pickerConfig)) {
                require_once $pickerConfig;
                echo MediaPickerConfig::scriptTags();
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
            echo '<link rel="stylesheet" href="' . $asset('editor.css') . '">' . "\n";
            // code colours, as the edited page's template chooses them
            foreach (tiptap_code_stylesheets(tiptap_editor_template()) as $css) {
                echo '<link rel="stylesheet" href="' . $css['url'] . '?' . (int) @filemtime($css['path']) . '">' . "\n";
            }
            // Code in the editor uses the same font as on the published page (see
            // tiptap_frontend_assets()); without the CodeMirror_Config module the stack falls back.
            $codeFont = '/modules/CodeMirror_Config/codemirror/fonts/Proggy.woff';
            if (defined('WB_PATH') && is_file(WB_PATH . $codeFont)) {
                echo '<style>@font-face{font-family:"Proggy";src:url("' . WB_URL . $codeFont . '") format("woff");'
                   . 'font-weight:400;font-display:swap}</style>' . "\n";
            }
            echo '<script src="' . $asset('marked.min.js') . '"></script>' . "\n";
            echo '<script src="' . $asset('dompurify.min.js') . '"></script>' . "\n";
            // filetree.css/js render the FileTree/PageTree node views' live
            // preview with the very same code the frontend uses. Loaded before
            // the bundle: the node views call WbceFileTree.render() as soon as
            // the editor paints its first tree block.
            echo '<link rel="stylesheet" href="' . $asset('filetree.css') . '">' . "\n";
            echo '<script src="' . $asset('filetree.js') . '"></script>' . "\n";
            echo '<script src="' . $asset('tiptap.bundle.js') . '"></script>' . "\n";
            echo '<script src="' . $asset('marker.js') . '"></script>' . "\n";
            // names and operators in code blocks (also used on the published page)
            echo '<script src="' . $asset('code-tokens.js') . '"></script>' . "\n";
            // link previews: plugs into the bundle, so it comes right after it
            echo '<link rel="stylesheet" href="' . $asset('unfurl.css') . '">' . "\n";
            echo '<script src="' . $asset('unfurl.js') . '"></script>' . "\n";
            // galleries: the same, and the backend's messages for "Undo"
            echo '<link rel="stylesheet" href="' . $asset('gallery-editor.css') . '">' . "\n";
            echo '<script src="' . $asset('gallery.js') . '"></script>' . "\n";
            Alerts::ensureToastAssets();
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
      gallery:    {$galleryJson},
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
 * Queue everything a page needs to show TipTap content inside an element with
 * class "wbce-prose": the typography (prose.css) on top of what the constructs
 * need. Pass $fileTree = true when the content holds a file or page tree.
 * Safe to call any number of times.
 *
 * Content printed without that wrapper needs no call: the core finds TipTap's
 * constructs itself (frontend_assets.php).
 */
if (!function_exists('tiptap_frontend_assets')) {
    function tiptap_frontend_assets(bool $fileTree = false): void
    {
        // content.css first, so prose.css and a template's prose_overrides.css come after it
        tiptap_queue_css('content.css');
        tiptap_queue_code_colors();
        tiptap_queue_css('unfurl.css');
        tiptap_queue_css('prose.css');
        tiptap_queue_js('unfurl-front.js');
        tiptap_queue_gallery();
        tiptap_queue_js('code-tokens.js');
        tiptap_queue_js('prose.js');
        tiptap_queue_code_font();
        if ($fileTree) {
            tiptap_queue_css('filetree.css');
            tiptap_queue_js('filetree.js');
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
            (string) ($opts['config'] ?? ''),
            isset($opts['section_id']) ? (int) $opts['section_id'] : null
        );
        return (string) ob_get_clean();
    }
}
