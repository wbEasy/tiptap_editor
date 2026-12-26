<?php
/**
 * tiptap_editor/frontend_assets.php
 * What TipTap content needs on the published page. The core asks for it through
 * WysiwygEditor::frontendAssets(), so no content module has to do anything:
 * tiptap_editor_wysiwyg_assets() looks for the data-wbce-tiptap attribute the
 * editor writes (tiptap_mark_html()) and queues only what was found.
 *
 * Kept apart from include.php so the frontend does not pull in the editor
 * (include.php declares show_wysiwyg_editor()).
 *
 * A template can take over any of the files with its own copy in
 * templates/<template>/modules/tiptap_editor/ ; for a stylesheet,
 * <name>_overrides.css there only adds to the active one. For the colours of code
 * blocks, the template also has a switch and a file of its own, see
 * tiptap_code_stylesheets().
 *
 * @package      tiptap_editor
 * @author       Christian M. Stefan  (https://www.wbEasy.de)
 * @copyright    2026 Christian M. Stefan
 * @license      GNU GPL2 (see LICENSE.md)
 * @link         https://github.com/wbEasy/tiptap_editor
 * @requirements WBCE 1.7.0, PHP 8.1
 */
if (count(get_included_files()) === 1) { header('HTTP/1.0 404 Not Found'); exit('404'); }

if (!function_exists('tiptap_editor_wysiwyg_assets')) {

    /**
     * Folder and URL of the template's own tiptap_editor files, or null.
     *
     * @return array{path:string,url:string}|null
     */
    function tiptap_template_dir(?string $template = null): ?array
    {
        if ($template === null) {
            $template = defined('TEMPLATE') ? TEMPLATE
                      : (defined('DEFAULT_TEMPLATE') ? DEFAULT_TEMPLATE : '');
        }
        // Template names are folder names; refuse anything that is not.
        if ($template === '' || $template === '.' || $template === '..' || !preg_match('/^[A-Za-z0-9_.-]+$/', $template)) {
            return null;
        }
        return [
            'path' => WB_PATH . '/templates/' . $template . '/modules/tiptap_editor/',
            'url'  => WB_URL  . '/templates/' . $template . '/modules/tiptap_editor/',
        ];
    }

    /**
     * A frontend file: the template's copy when it has one, else the module's.
     *
     * @return array{path:string,url:string}
     */
    function tiptap_asset(string $file, ?string $template = null): array
    {
        $own = tiptap_template_dir($template);
        if ($own !== null && is_file($own['path'] . $file)) {
            return ['path' => $own['path'] . $file, 'url' => $own['url'] . $file];
        }
        return [
            'path' => WB_PATH . '/modules/tiptap_editor/assets/' . $file,
            'url'  => WB_URL  . '/modules/tiptap_editor/assets/' . $file,
        ];
    }

    /**
     * A stylesheet in load order: tiptap_asset(), then the template's
     * <name>_overrides.css when there is one.
     *
     * @return list<array{path:string,url:string}>
     */
    function tiptap_stylesheets(string $file, ?string $template = null): array
    {
        $sheets = [tiptap_asset($file, $template)];
        $own    = tiptap_template_dir($template);
        $more   = substr($file, 0, -4) . '_overrides.css';
        if ($own !== null && is_file($own['path'] . $more)) {
            $sheets[] = ['path' => $own['path'] . $more, 'url' => $own['url'] . $more];
        }
        return $sheets;
    }

    /**
     * The colours of code blocks, in load order:
     *   1. code-colorize.css         the rules and the light colours
     *   2. a scheme, when the template switches one on with a file named
     *      code-colorize-dark or code-colorize-classic (dark wins)
     *   3. the template's code-colorize-custom.css, which has the last word
     *
     * The switch may be empty and may end in .txt or .css (Windows likes to add an
     * ending). A .css switch with content replaces the module's scheme file.
     *
     * @return list<array{path:string,url:string}>
     */
    function tiptap_code_stylesheets(?string $template = null): array
    {
        $sheets = tiptap_stylesheets('code-colorize.css', $template);
        $own    = tiptap_template_dir($template);
        if ($own === null) {
            return $sheets;
        }
        foreach (['dark', 'classic'] as $scheme) {
            $name = 'code-colorize-' . $scheme;
            $css  = $own['path'] . $name . '.css';
            if (!is_file($own['path'] . $name) && !is_file($own['path'] . $name . '.txt') && !is_file($css)) {
                continue;
            }
            $sheets[] = is_file($css) && filesize($css) > 0
                ? ['path' => $css, 'url' => $own['url'] . $name . '.css']
                : ['path' => WB_PATH . '/modules/tiptap_editor/assets/' . $name . '.css',
                   'url'  => WB_URL  . '/modules/tiptap_editor/assets/' . $name . '.css'];
            break;
        }
        $custom = 'code-colorize-custom.css';
        if (is_file($own['path'] . $custom)) {
            $sheets[] = ['path' => $own['path'] . $custom, 'url' => $own['url'] . $custom];
        }
        return $sheets;
    }

    /**
     * Everything a .wbce-prose page needs, in load order: content.css (what TipTap
     * builds, code blocks included), the code colours, then prose.css (typography).
     */
    function tiptap_prose_stylesheets(?string $template = null): array
    {
        return [
            ...tiptap_stylesheets('content.css', $template),
            ...tiptap_code_stylesheets($template),
            ...tiptap_stylesheets('prose.css', $template),
        ];
    }

    /** Queue a stylesheet (with the template's overrides) once. */
    function tiptap_queue_css(string $file): void
    {
        static $queued = [];
        if (isset($queued[$file]) || !class_exists('I')) {
            return;
        }
        $queued[$file] = true;
        $id = 'tiptap-' . substr($file, 0, -4);
        foreach (tiptap_stylesheets($file) as $i => $css) {
            I::insertCssFile($css['url'], 'head_late', [], $i === 0 ? $id : $id . '-overrides');
        }
    }

    /** Queue the code colours once. */
    function tiptap_queue_code_colors(): void
    {
        static $queued = false;
        if ($queued || !class_exists('I')) {
            return;
        }
        $queued = true;
        foreach (tiptap_code_stylesheets() as $css) {
            I::insertCssFile($css['url'], 'head_late', [], 'tiptap-' . basename($css['path'], '.css'));
        }
    }

    /** Queue a script once. */
    function tiptap_queue_js(string $file): void
    {
        static $queued = [];
        if (isset($queued[$file]) || !class_exists('I')) {
            return;
        }
        $queued[$file] = true;
        I::insertJsFile(tiptap_asset($file)['url'], 'body_late');
    }

    /**
     * Code in the published text uses the font of the CodeMirror_Config module
     * (when it is installed). AssetQueue writes the @font-face, self-hosted.
     */
    function tiptap_queue_code_font(): void
    {
        static $queued = false;
        $font = '/modules/CodeMirror_Config/codemirror/fonts/Proggy.woff';
        if (!$queued && class_exists('I') && is_file(WB_PATH . $font)) {
            $queued = true;
            I::insertFont(WB_URL . $font, ['family' => 'Proggy', 'weight' => '400', 'display' => 'swap']);
        }
    }

    /** Galleries and the lightbox their images open in. */
    function tiptap_queue_gallery(): void
    {
        tiptap_queue_css('gallery.css');
        if (class_exists('I') && is_file(WB_PATH . '/include/litebox/plugin.json')) {
            I::loadPlugin('include/litebox');
            tiptap_queue_js('gallery-front.js');
        }
    }

    /** Called by WysiwygEditor::frontendAssets() with the finished page. */
    function tiptap_editor_wysiwyg_assets(string $html): void
    {
        if (!str_contains($html, 'data-wbce-tiptap=') || !preg_match_all('/\sdata-wbce-tiptap="([a-z]+)"/', $html, $m)) {
            return;
        }
        $kinds = array_flip($m[1]);

        tiptap_queue_css('content.css');
        if (isset($kinds['link'])) {
            tiptap_queue_css('unfurl.css');
            tiptap_queue_js('unfurl-front.js');
        }
        if (isset($kinds['gallery'])) {
            tiptap_queue_gallery();
        }
        if (isset($kinds['filetree']) || isset($kinds['pagetree'])) {
            tiptap_queue_css('filetree.css');
            tiptap_queue_js('filetree.js');
        }
        // the colour scheme covers code blocks and both kinds of tree
        if (isset($kinds['code']) || isset($kinds['filetree']) || isset($kinds['pagetree'])) {
            tiptap_queue_code_colors();
        }
        if (isset($kinds['code'])) {
            tiptap_queue_js('code-tokens.js');
            tiptap_queue_js('prose.js');   // highlighting, language badge, copy button
            tiptap_queue_code_font();
        }
    }

    /**
     * The same marking as assets/marker.js, for content written without the
     * editor (AgentBridge). Running it twice changes nothing.
     */
    function tiptap_mark_html(string $html): string
    {
        $marked = preg_replace_callback(
            '/<([a-zA-Z][\w-]*)((?:"[^"]*+"|\'[^\']*+\'|[^<>"\']++)*+)>/',
            static function (array $m): string {
                [$tag, $name, $attributes] = $m;
                if (preg_match('/(?:^|\s)data-wbce-tiptap\s*=/', $attributes)) {
                    return $tag;
                }
                $classes = preg_match('/(?:^|\s)class\s*=\s*"([^"]*)"/', $attributes, $c) ? preg_split('/\s+/', $c[1]) : [];
                $has     = static fn(string $class): bool => in_array($class, $classes, true);
                $kind    = match (strtolower($name)) {
                    'div'     => $has('ev-callout') ? 'callout' : ($has('ev-link') ? 'link' : ($has('ev-gallery') ? 'gallery' : '')),
                    'details' => $has('ev-toggle') ? 'toggle' : '',
                    'figure'  => $has('ev-figure') ? 'figure' : '',
                    'ul'      => preg_match('/(?:^|\s)data-type\s*=\s*"taskList"/', $attributes) ? 'tasks' : '',
                    'span'    => preg_match('/(?:^|\s)data-datetime\s*=/', $attributes) ? 'date' : '',
                    'pre'     => $has('file-tree') ? 'filetree' : ($has('page-tree') ? 'pagetree' : 'code'),
                    default   => '',
                };
                return $kind === '' ? $tag : '<' . $name . ' data-wbce-tiptap="' . $kind . '"' . $attributes . '>';
            },
            $html
        );
        return $marked ?? $html;
    }
}
