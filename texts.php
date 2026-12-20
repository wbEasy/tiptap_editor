<?php
/**
 * tiptap_editor/texts.php
 * The module's texts, from languages/<LANGUAGE>.php. English is always loaded
 * first, so a language file may leave keys out and still gets a complete set.
 * Used by include.php (editor interface) and the helper endpoints (error messages).
 *
 * @package      tiptap_editor
 * @author       Christian M. Stefan  (https://www.wbEasy.de)
 * @copyright    2026 Christian M. Stefan
 * @license      GNU GPL2 (see LICENSE.md)
 * @link         https://github.com/wbEasy/tiptap_editor
 * @requirements WBCE 1.7.0, PHP 8.1
 */
if (count(get_included_files()) === 1) { header('HTTP/1.0 404 Not Found'); exit('404'); }

if (!function_exists('tiptap_texts')) {
    /**
     * @param string|null $lang WBCE language code (EN, DE, ...); null = the current LANGUAGE
     * @return array<string,string>
     */
    function tiptap_texts(?string $lang = null): array
    {
        static $cache = [];

        $code = strtoupper((string)($lang ?? (defined('LANGUAGE') ? LANGUAGE : 'EN')));
        $code = preg_replace('/[^A-Z]/', '', $code);
        if ($code === '') {
            $code = 'EN';
        }
        if (isset($cache[$code])) {
            return $cache[$code];
        }

        // Language files set $MOD_TIPTAP (and $module_name / $module_description,
        // which the core reads itself). Include them in a private scope.
        $load = static function (string $file): array {
            $MOD_TIPTAP = [];
            if (is_file($file)) {
                include $file;
            }
            return is_array($MOD_TIPTAP) ? $MOD_TIPTAP : [];
        };

        $dir   = __DIR__ . '/languages/';
        $texts = $load($dir . 'EN.php');
        if ($code !== 'EN') {
            $texts = array_replace($texts, $load($dir . $code . '.php'));
        }
        return $cache[$code] = $texts;
    }
}
