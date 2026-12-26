<?php
/**
 * tiptap_editor/gallery.php — the images of galleries, see GalleryFiles.php.
 * POST: do, section_id, and the token. "src" is the address of an image.
 *
 *   do=upload  name, id, offset, total, chunk (file)
 *              {"ok": true, "offset": 4194304, "image": null}   send on from here
 *   do=copy    src            an image of the media library
 *   do=rename  src, name
 *   do=open    src, which (image or thumb)
 *              {"ok": true, "image": {…}, "url": "…", "width": 400, "height": 400, "crop": true}
 *              the original, and what is made of it. With dialog=1 also "html",
 *              the image editor's dialog, and "cfg" for media-edit.js
 *   do=save    src, which, width, height, steps (JSON), see MediaEditor
 *
 *   {"ok": true, "image": {"src": "…", "thumb": "…", …}}   see TiptapGalleryFiles::image()
 *   {"ok": false, "message": "…"}                          refused
 *
 * "image" may have another src than the one that was sent, also after "open": an
 * image of another section is copied before it is changed.
 *
 * @package      tiptap_editor
 * @author       Christian M. Stefan  (https://www.wbEasy.de)
 * @copyright    2026 Christian M. Stefan
 * @license      GNU GPL2 (see LICENSE.md)
 * @link         https://github.com/wbEasy/tiptap_editor
 * @requirements WBCE 1.7.0, PHP 8.1
 */
require_once dirname(__DIR__, 2) . '/config.php';
require_once __DIR__ . '/GalleryFiles.php';
require_once __DIR__ . '/texts.php';

$admin = new Admin('Start', 'start', false, false);
if (!$admin->is_authenticated()) {
    BackendAjax::deny(BackendAjax::SESSION_EXPIRED);
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST' || !$admin->checkFTAN()) {
    BackendAjax::deny(BackendAjax::TOKEN_EXPIRED);
}
$text    = static fn (string $key): string => is_string($_POST[$key] ?? null) ? $_POST[$key] : '';
$section = (int) $text('section_id');
if (!TiptapGalleryFiles::mayUse($admin, $section)) {
    BackendAjax::deny(BackendAjax::FORBIDDEN);
}
Lang::loadLanguage(ADMIN_PATH . '/media');
$owner = session_id();
$files = new TiptapGalleryFiles($section);
$do    = $text('do');
$thumb = $text('which') === 'thumb';
$added = false;

try {
    if ($do === 'open' && $text('dialog') !== '') {
        ob_start();
        $admin->getThemeFile('media_edit.twig', ['over' => true]);
        $dialog = ['html' => (string) ob_get_clean(), 'cfg' => [
            'over'     => true,
            'editing'  => L_('MEDIA_LIBRARY:EDIT_X'),
            'noChange' => L_('MEDIA_LIBRARY:NO_CHANGE'),
            'noImage'  => L_('MEDIA_LIBRARY:ERR_EDIT'),
        ]];
    }
    $user = MediaLibrary::forUser($admin);
    session_write_close();                   // several images at once

    if ($do === 'upload') {
        $answer = $files->receive($owner, $text('id'), $text('name'), (int) $text('offset'), (int) $text('total'), $_FILES['chunk'] ?? []);
        $added  = $answer['image'] !== null;
    } elseif ($do === 'copy') {
        $answer = ['image' => $files->copy($user, $text('src'))];
        $added  = true;
    } elseif (in_array($do, ['open', 'save', 'rename'], true)) {
        $path = $files->own($text('src'))
            ?? MediaLibrary::pathOf($files->copy($user, $text('src'))['src'])
            ?? throw new DomainException('ERR_GONE');
        if ($do === 'open') {
            $answer = $files->source($path, $thumb) + ['image' => $files->image($path)] + ($dialog ?? []);
        } elseif ($do === 'save') {
            $steps  = json_decode($text('steps'), true, 4);
            $answer = ['image' => $files->edit(
                $path,
                $thumb,
                [(int) $text('width'), (int) $text('height')],
                is_array($steps) ? $steps : [null]       // refused; [] would be the original again
            )];
        } else {
            $answer = ['image' => $files->rename($path, $text('name'))];
        }
    } else {
        throw new DomainException('ERR_UPLOAD');
    }
    $answer = ['ok' => true] + $answer;
} catch (DomainException $e) {
    $key    = $e->getMessage();
    $answer = ['ok' => false, 'message' => $key === 'ERR_RESERVED' ? tiptap_texts()['gallery_err_reserved'] : L_('MEDIA_LIBRARY:' . $key)];
}

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
echo json_encode($answer);

if ($added) {
    if (function_exists('fastcgi_finish_request')) {
        fastcgi_finish_request();                        // nobody has to wait for it
    }
    try {
        TiptapGalleryFiles::clean($database);
    } catch (DomainException) {
        // next time
    }
}
