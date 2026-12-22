<?php
/**
 * tiptap_editor/unfurl.php
 * Link preview for the editor: reads a page's title, description and image.
 * POST url + FTAN, needs a logged-in user.
 * Returns JSON: {url,title,description,image,width,height,site,video} or {"error": "..."}.
 *
 * The preview image is copied to media/unfurl/ (so the published page loads
 * nothing from other servers). Storing a file needs the media upload right;
 * without it the preview comes without an image.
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
require_once __DIR__ . '/unfurl_lib.php';

$T = tiptap_texts();

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$fail = static function (int $status, string $message): void {
    http_response_code($status);
    echo json_encode(['error' => $message]);
    exit;
};

if (empty($_SESSION['USER_ID'])) {
    $fail(403, $T['err_not_authenticated'] ?? 'Not authenticated');
}
$wb = new Wbce();
if (!$wb->checkFTAN()) {
    $fail(403, $T['err_invalid_token'] ?? 'Invalid token');
}

// at most 30 previews a minute per session
$now    = time();
$recent = array_filter((array) ($_SESSION['TIPTAP_UNFURL'] ?? []), static fn($t) => $t > $now - 60);
if (count($recent) >= 30) {
    $fail(429, $T['link_too_many'] ?? 'Too many requests, please wait a moment');
}
$recent[] = $now;
$_SESSION['TIPTAP_UNFURL'] = $recent;

$url      = is_string($_POST['url'] ?? null) ? trim($_POST['url']) : '';
$mayStore = (new Admin())->get_permission('media_upload');

// reading a remote page takes a while: do not keep the session locked meanwhile
session_write_close();

$data = tiptap_unfurl_read($url);
if ($data === null) {
    $fail(422, $T['link_failed'] ?? 'No preview available for this address');
}

if (!empty($data['x_author'])) {
    $data['title'] = str_replace('{name}', $data['x_author'], $T['link_post_x'] ?? '{name} on X');
}

$image = ['file' => '', 'width' => 0, 'height' => 0];
if ($mayStore && $data['image'] !== '') {
    $image = tiptap_unfurl_store_image($data['image'], WB_PATH . '/media/unfurl', WB_PATH . '/include/claviska/SimpleImage.php') ?? $image;
}

echo json_encode([
    'url'         => $url,
    'title'       => $data['title'],
    'description' => $data['description'],
    'image'       => $image['file'] === '' ? '' : WB_URL . '/media/unfurl/' . $image['file'],
    'width'       => $image['width'],
    'height'      => $image['height'],
    'site'        => $data['site'],
    'video'       => $data['video'],
]);
