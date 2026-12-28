<?php
/**
 * tiptap_editor/upload.php
 * Handles pasted / dropped image uploads from the editor. PNG and JPEG are stored
 * as WebP; GIF (animation), SVG and WebP are stored as they come. If the
 * conversion is not possible, the original file is stored.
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

// A request above post_max_size arrives with empty $_POST and $_FILES: say so,
// instead of reporting the (missing) token as invalid.
if (empty($_POST) && empty($_FILES) && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) {
    http_response_code(413);
    echo json_encode(['error' => $T['err_too_large'] ?? 'The file is larger than the server allows']);
    exit;
}

// FTAN / CSRF check via Wbce (frontend SecureForm)
$wb = new Wbce();
if (!$wb->checkFTAN()) {
    http_response_code(403);
    echo json_encode(['error' => $T['err_invalid_token'] ?? 'Invalid token']);
    exit;
}

// An upload puts a file into the media library: same right as uploading there.
// Admin() without a section name only gives access to the permission check.
if (!(new Admin())->get_permission('media_upload')) {
    http_response_code(403);
    echo json_encode(['error' => $T['err_no_permission'] ?? 'No permission to upload media']);
    exit;
}

// File present?
if (in_array($_FILES['file']['error'] ?? null, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true)) {
    http_response_code(413);
    echo json_encode(['error' => $T['err_too_large'] ?? 'The file is larger than the server allows']);
    exit;
}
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

// Removes script and what else does not draw (WBCE 1.7.0 and newer)
if ($ext === 'svg' && class_exists('MediaSvg')) {
    try {
        MediaSvg::prepare($file['tmp_name']);
    } catch (DomainException $e) {
        http_response_code(415);
        echo json_encode(['error' => $T['err_file_type'] ?? 'File type not allowed']);
        exit;
    }
}

// Target directory: {WB_PATH}/media/pasted/YYYY-MM/
$subDir  = 'pasted/' . date('Y-m');
$destDir = WB_PATH . '/media/' . $subDir;
if (!is_dir($destDir) && !@mkdir($destDir, 0755, true) && !is_dir($destDir)) {
    http_response_code(500);
    echo json_encode(['error' => $T['err_mkdir'] ?? 'Cannot create upload directory']);
    exit;
}

// Unique filename
$basename = bin2hex(random_bytes(8)) . '_' . time();
$filename = '';

// PNG and JPEG become WebP (core library claviska/SimpleImage). Any problem falls
// back to storing the original: a paste must not fail because of the conversion.
$library = WB_PATH . '/include/claviska/SimpleImage.php';
if (($mime === 'image/png' || $mime === 'image/jpeg') && function_exists('imagewebp') && is_file($library)) {
    $size = @getimagesize($file['tmp_name']);
    // WebP ends at 16383 px per side; GD needs the whole bitmap in memory, and
    // running out of it could not be caught.
    $limit = trim((string) ini_get('memory_limit'));
    $bytes = (int) $limit;
    if ($bytes > 0) {
        $unit  = strtoupper(substr($limit, -1));
        $bytes *= $unit === 'G' ? 1024 ** 3 : ($unit === 'M' ? 1024 ** 2 : ($unit === 'K' ? 1024 : 1));
    }
    if ($size && max($size[0], $size[1]) <= 16383
        && ($bytes <= 0 || $size[0] * $size[1] * 10 < $bytes - memory_get_usage())) {
        require_once $library;
        $target = $destDir . '/' . $basename . '.webp';
        try {
            $image = new \claviska\SimpleImage();
            $image->fromFile($file['tmp_name'])->autoOrient()->toFile($target, 'image/webp', 82);
            clearstatcache(true, $target);
            if (is_file($target) && filesize($target) > 0) {
                $filename = $basename . '.webp';
            }
        } catch (\Throwable $e) {
            // fall through to the plain move below
        }
        if ($filename === '' && is_file($target)) {
            @unlink($target);
        }
    }
}

if ($filename === '') {
    $filename = $basename . '.' . $ext;
    if (!move_uploaded_file($file['tmp_name'], $destDir . '/' . $filename)) {
        http_response_code(500);
        echo json_encode(['error' => $T['err_save'] ?? 'Could not save file']);
        exit;
    }
}

if (function_exists('change_mode')) {
    change_mode($destDir . '/' . $filename);
}

$url = WB_URL . '/media/' . $subDir . '/' . $filename;
echo json_encode(['url' => $url]);
