<?php
/**
 * tiptap_editor — precheck.php
 *
 * Read by the WBCE addon installer before the module is installed or upgraded.
 * If one check fails, the installer refuses the module and says which one.
 *
 * (The extension "fileinfo" is used by upload.php to check the MIME type of
 * pasted and dropped images.)
 *
 * @package      tiptap_editor
 * @author       Christian M. Stefan  (https://www.wbEasy.de)
 * @copyright    2026 Christian M. Stefan
 * @license      GNU GPL2 (see LICENSE.md)
 * @link         https://github.com/wbEasy/tiptap_editor
 * @requirements WBCE 1.7.0, PHP 8.1
 */

if (!defined('WB_PATH')) {
    if (!headers_sent()) { header('Location: ../index.php', true, 301); }
    die('<head><title>Access denied</title></head><body><h2 style="color:red;margin:3em auto;text-align:center;">Cannot access this file directly</h2></body></html>');
}

$PRECHECK = [];

// WBCE 1.7.0 or newer (module API, PDO database layer, LinkResolver, wbeSelect)
$PRECHECK['WBCE_VERSION'] = [
    'VERSION'  => '1.7.0',
    'OPERATOR' => '>=',
];

// The same minimum as WBCE 1.7 itself
$PRECHECK['PHP_VERSION'] = [
    'VERSION'  => '8.1.0',
    'OPERATOR' => '>=',
];

// finfo, used by upload.php
$PRECHECK['PHP_EXTENSIONS'] = ['fileinfo'];
