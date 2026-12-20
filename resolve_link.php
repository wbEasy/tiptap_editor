<?php
/**
 * tiptap_editor/resolve_link.php
 * Turns a WBCE link token ([pagelink:5], [Blog:3], legacy [wblink5], optionally
 * followed by #anchor) into the real address — for the editor's "Open link".
 * Returns JSON: {"url": "..."}; "url" is empty when nothing could be resolved.
 * Logged-in users only; read-only, nothing is stored.
 *
 * @package      tiptap_editor
 * @author       Christian M. Stefan  (https://www.wbEasy.de)
 * @copyright    2026 Christian M. Stefan
 * @license      GNU GPL2 (see LICENSE.md)
 * @link         https://github.com/wbEasy/tiptap_editor
 * @requirements WBCE 1.7.0, PHP 8.1
 */

define('WB_PATH', realpath(dirname(__FILE__) . '/../..'));
require WB_PATH . '/config.php';
require_once __DIR__ . '/texts.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

if (empty($_SESSION['USER_ID'])) {
    http_response_code(403);
    echo json_encode(['error' => tiptap_texts()['err_not_authenticated'] ?? 'Not authenticated']);
    exit;
}

// page_link() (used by the resolver) looks for a global $wb
$wb   = new Wbce();
$href = substr((string)($_GET['href'] ?? ''), 0, 500);
$url  = LinkResolver::resolveContent($href);

// Unchanged = no token was resolved. Anything still holding a token is unusable too.
if ($url === $href || preg_match('/\[(?:[a-z0-9_]+:[0-9]+|wblink[0-9]+)\]/i', $url)) {
    $url = '';
}
echo json_encode(['url' => $url], JSON_UNESCAPED_SLASHES);
