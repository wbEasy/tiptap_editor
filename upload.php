<?php
/**
 * tiptap_editor/upload.php
 * Handles pasted / dropped image uploads from the editor.
 * Returns JSON: {"url": "..."} on success, {"error": "..."} on failure.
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

$T = tiptap_texts();

header('Content-Type: application/json; charset=utf-8');

// Session must be active
if (!isset($_SESSION['USER_ID']) || !$_SESSION['USER_ID']) {
    http_response_code(403);
    echo json_encode(['error' => $T['err_not_authenticated'] ?? 'Not authenticated']);
    exit;
}

// FTAN / CSRF check via Wbce (frontend SecureForm)
$wb = new Wbce();
if (!$wb->checkFTAN()) {
    http_response_code(403);
    echo json_encode(['error' => $T['err_invalid_token'] ?? 'Invalid token']);
    exit;
}

// File present?
if (empty($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
    http_response_code(400);
    echo json_encode(['error' => $T['err_no_file'] ?? 'No file or upload error']);
    exit;
}

$file = $_FILES['file'];

// Allow only images
$finfo = new finfo(FILEINFO_MIME_TYPE);
$mime  = $finfo->file($file['tmp_name']);
$allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'];
if (!in_array($mime, $allowed, true)) {
    http_response_code(415);
    echo json_encode(['error' => $T['err_file_type'] ?? 'File type not allowed']);
    exit;
}

// Extension map
$extMap = [
    'image/jpeg'    => 'jpg',
    'image/png'     => 'png',
    'image/gif'     => 'gif',
    'image/webp'    => 'webp',
    'image/svg+xml' => 'svg',
];
$ext = $extMap[$mime];

// Target directory: {WB_PATH}/media/pasted/YYYY-MM/
$subDir  = 'pasted/' . date('Y-m');
$destDir = WB_PATH . '/media/' . $subDir;
if (!is_dir($destDir) && !mkdir($destDir, 0755, true)) {
    http_response_code(500);
    echo json_encode(['error' => $T['err_mkdir'] ?? 'Cannot create upload directory']);
    exit;
}

// Unique filename
$filename = bin2hex(random_bytes(8)) . '_' . time() . '.' . $ext;
$destPath = $destDir . '/' . $filename;

if (!move_uploaded_file($file['tmp_name'], $destPath)) {
    http_response_code(500);
    echo json_encode(['error' => $T['err_save'] ?? 'Could not save file']);
    exit;
}

$url = WB_URL . '/media/' . $subDir . '/' . $filename;
echo json_encode(['url' => $url]);
