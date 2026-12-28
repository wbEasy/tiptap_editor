<?php
/**
 * tiptap_editor/GalleryFiles.php — class TiptapGalleryFiles
 * The images of galleries: their folder, their three versions, their names.
 *
 * @package      tiptap_editor
 * @author       Christian M. Stefan  (https://www.wbEasy.de)
 * @copyright    2026 Christian M. Stefan
 * @license      GNU GPL2 (see LICENSE.md)
 * @link         https://github.com/wbEasy/tiptap_editor
 * @requirements WBCE 1.7.0, PHP 8.1
 */

declare(strict_types=1);

defined('WB_PATH') or die('No direct access');

/**
 * Each section has a folder of its own, media/tiptap/sid_<section_id>/; sid_0 is
 * for editors that belong to no section. Every image is there three times:
 *
 *   foto__original.avif   as it came, at most 2000 × 2000; edits start from it
 *   foto.avif             what the gallery shows large, at most 1600 × 1600
 *   foto_thmb.avif        the preview, 400 × 400
 *
 * in AVIF, else WebP, else the format it had. SVG and animated images are one
 * file, foto.svg, and cannot be edited.
 *
 * An image from the media library is copied; the file it came from is never
 * changed. Renaming makes copies as well, and removing an image from a gallery
 * deletes nothing: the published page and the editor's undo still need the
 * files. clean() takes away what nothing uses any more.
 *
 * Errors are DomainExceptions; the message is a key of MEDIA_LIBRARY, or
 * ERR_RESERVED.
 */
final class TiptapGalleryFiles
{
    public const FOLDER = 'tiptap';
    public const THUMB  = '_thmb';

    private const OWNER = 'tiptap_editor';

    /** Longest side in px; the preview is a square that is filled. */
    private const ORIGINAL_SIDE = 2000;
    private const IMAGE_SIDE    = 1600;
    private const THUMB_SIDE    = 400;

    /** The original is saved a little better than what is made of it. */
    private const ORIGINAL_QUALITY = ['avif' => 85, 'webp' => 92, '' => 92];

    private const TYPES = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'bmp', 'svg'];

    /** What only the versions of an image may be called. */
    private const RESERVED = '/(' . MediaLibrary::ORIGINAL . '|' . self::THUMB . ')$/i';

    /** Characters of a name, so the versions stay below the media library's 120. */
    private const NAME = 100;

    /** Seconds: how often clean() looks, and how long something has to be unused. */
    private const DAY = 86400;

    private string $folder;
    private string $state;
    private ?MediaLibrary $library = null;

    /**
     * @param ?string $mediaDir another media directory (tests)
     * @param ?string $state    another place for what the class remembers (tests)
     */
    public function __construct(int $sectionId, private ?string $mediaDir = null, ?string $state = null)
    {
        $this->folder = self::FOLDER . '/sid_' . max(0, $sectionId);
        $this->state  = $state ?? self::stateFile();
    }

    /**
     * Who may edit the page of the section and use its module, like
     * modules/admin.php; without a section: the right media_upload.
     */
    public static function mayUse(Admin $admin, int $sectionId): bool
    {
        if (!$admin->is_authenticated()) {
            return false;
        }
        if ($sectionId <= 0) {
            return $admin->get_permission('media_upload');
        }
        $section = $GLOBALS['database']->fetchRow('SELECT `page_id`, `module` FROM `{TP}sections` WHERE `section_id` = ?', [$sectionId]);
        return $section
            && $admin->get_permission('pages_modify')
            && $admin->get_permission($section['module'], 'module')
            && $admin->get_page_permission((int) $section['page_id']);
    }

    // ── New images ──────────────────────────────────────────────────────────

    /**
     * Take one piece of an upload, see MediaUpload::receive().
     *
     * @param string $owner whose upload it is: session_id()
     * @return array{offset: int, image: ?array} image: see image(), once complete
     * @throws DomainException
     */
    public function receive(string $owner, string $id, string $name, int $offset, int $total, array $piece): array
    {
        [$stem, $ext] = self::split(MediaLibrary::cleanName($name));
        if (!in_array($ext, self::TYPES, true)) {
            throw new DomainException('ERR_TYPE');
        }
        $name   = self::plain($stem) . '.' . $ext;
        $answer = (new MediaUpload($this->library(), $owner))->receive(
            $id, $this->folder, $name, $offset, $total, $piece,
            fn (string $file): string => $this->prepare($file, $name)
        );
        return ['offset' => $answer['offset'], 'image' => $answer['path'] === null ? null : $this->image($answer['path'])];
    }

    /**
     * Copy an image into this section's folder. If it has an original it comes
     * along, and the copy looks like the image that was chosen.
     *
     * @param MediaLibrary $from what the user may see: MediaLibrary::forUser()
     * @param string       $url  address of the image
     * @return array see image()
     * @throws DomainException
     */
    public function copy(MediaLibrary $from, string $url): array
    {
        $path = (string) MediaLibrary::pathOf($url);
        if (dirname($path) === $this->folder) {
            $from = $this->library();                // who may edit here may see it, too
        } elseif (!$from->may('view')) {
            throw new DomainException('ERR_RIGHTS');
        }
        $entry = $path === '' ? null : $from->file($path);
        if ($entry !== null && preg_match('/' . self::THUMB . '$/i', $entry['stem'])) {
            // someone chose a preview: take the image it was made of
            $entry = $from->file(substr($entry['path'], 0, -strlen(self::THUMB . '.' . $entry['ext'])) . '.' . $entry['ext']) ?? $entry;
        }
        if ($entry === null) {
            throw new DomainException('ERR_GONE');
        }
        if (!in_array($entry['ext'], self::TYPES, true)) {
            throw new DomainException('ERR_TYPE');
        }
        $original = $from->file(MediaLibrary::originalPath($entry['path']));
        $thumb    = $original === null ? null : $from->file(self::thumbPath($entry['path']));

        $parts = [];
        $part  = static function (?array $entry) use ($from, &$parts): ?string {
            return $entry === null ? null : $parts[] = self::copyFile((string) $from->absolute($entry['path']));
        };
        try {
            $file = (string) $part($original ?? $entry);
            $name = self::plain($entry['stem']) . '.' . strtolower($entry['ext']);
            $name = $this->prepare($file, $name, $part($original === null ? null : $entry), $part($thumb));
            return $this->image($this->library()->addFile($this->folder, $name, $file));
        } finally {
            self::remove($parts);
        }
    }

    /**
     * Make the versions of an image, save the original and the preview, and
     * leave the image itself in $file. Whoever has called saves that one under
     * the name returned here, which is free.
     *
     * @param string  $file  absolute path of a file that may be changed
     * @param string  $name  the name it should get, without a reserved ending
     * @param ?string $image if $file is the original of an image that is there
     *                       already: that image, and its preview
     * @throws DomainException
     */
    private function prepare(string $file, string $name, ?string $image = null, ?string $thumb = null): string
    {
        $format  = self::format();
        $quality = self::ORIGINAL_QUALITY[$format];
        $side    = self::ORIGINAL_SIDE;
        $unsized = !(@getimagesize($file)[0] ?? 1);  // AVIF before PHP 8.2 tells its size only once converted
        for ($i = 0; $i <= (int) $unsized; $i++) {
            ['name' => $name, 'ok' => $ok] = MediaEditor::fit($file, $name, $side, $side, $format, $quality);
        }
        [$stem, $ext] = self::split($name);
        $stem = self::plain($stem);
        if ($ext === 'svg' || MediaEditor::isAnimated($file, self::kind($file))) {
            return $this->locked(fn (array &$state): string => $this->free($stem, $state) . '.' . $ext);
        }
        if (!$ok) {
            throw new DomainException(MediaThumbs::fitsInMemory($file, 10) ? 'ERR_NO_IMAGE' : 'ERR_TOO_LARGE');
        }

        $parts = [];
        try {
            $parts[] = $original = self::copyFile($file);
            if ($image !== null && !@copy($image, $file)) {
                throw new DomainException('ERR_WRITE');
            }
            if ($thumb === null) {
                $parts[] = $thumb = self::copyFile($file);
            }
            foreach ([[$file, self::IMAGE_SIDE, false], [$thumb, self::THUMB_SIDE, true]] as [$part, $side, $crop]) {
                $made = MediaEditor::fit($part, 'x.' . $ext, $side, $side, $format, 0, $crop);
                if (!$made['ok'] || $made['name'] !== 'x.' . $ext) {
                    throw new DomainException('ERR_WRITE');
                }
            }
            $now = time();                           // all alike: not edited yet, see image()
            array_map(static fn (string $part): bool => @touch($part, $now), [$file, $original, $thumb]);

            return $this->locked(function (array &$state) use ($stem, $ext, $original, $thumb): string {
                $stem = $this->free($stem, $state);
                $this->library()->addFile($this->folder, $stem . MediaLibrary::ORIGINAL . '.' . $ext, $original);
                $this->library()->addFile($this->folder, $stem . self::THUMB . '.' . $ext, $thumb);
                return $stem . '.' . $ext;
            });
        } finally {
            self::remove($parts);
        }
    }

    // ── Images that are there ───────────────────────────────────────────────

    /**
     * The path of an image in this section's folder, null if the address leads
     * elsewhere: a gallery that was copied from another section still shows that
     * section's files. copy() them before they are changed.
     */
    public function own(string $url): ?string
    {
        $path = (string) MediaLibrary::pathOf($url);
        $file = dirname($path) === $this->folder ? $this->library()->file($path) : null;
        return $file !== null && $file['kind'] === 'image' && !preg_match(self::RESERVED, $file['stem']) ? $file['path'] : null;
    }

    /**
     * What the editor has to know about an image.
     *
     * @param string $path as copy(), own() and rename() mean it
     * @return array{src: string, thumb: string, name: string, ext: string, width: int, height: int, thumbWidth: int, thumbHeight: int, edit: bool}
     *         thumb: the image itself if it has no preview; 0 = size unknown (some SVG)
     * @throws DomainException
     */
    public function image(string $path): array
    {
        $library = $this->library();
        $image   = $library->file($path) ?? throw new DomainException('ERR_GONE');
        $thumb   = $library->file(self::thumbPath($path)) ?? $image;
        $since   = $library->file(MediaLibrary::originalPath($path))['mtime'] ?? PHP_INT_MAX;
        // edited under its name: browsers would show the old one for a while
        $url     = static fn (array $file): string => MediaLibrary::url($file['path']) . ($file['mtime'] > $since ? '?t=' . $file['mtime'] : '');
        $size    = $library->dimensions($image) ?? [0, 0];
        $small   = $library->dimensions($thumb) ?? [0, 0];
        return [
            'src'         => $url($image),
            'thumb'       => $url($thumb),
            'name'        => $image['stem'],
            'ext'         => $image['ext'],
            'width'       => $size[0],
            'height'      => $size[1],
            'thumbWidth'  => $small[0],
            'thumbHeight' => $small[1],
            'edit'        => $this->canEdit($path),
        ];
    }

    /**
     * What the image editor has to load, always the original, and what is made
     * of the result.
     *
     * @return array{url: string, width: int, height: int, crop: bool}
     * @throws DomainException
     */
    public function source(string $path, bool $thumb): array
    {
        if (!$this->canEdit($path)) {
            throw new DomainException('ERR_EDIT');
        }
        $original = $this->library()->file(MediaLibrary::originalPath($path));
        $side     = $thumb ? self::THUMB_SIDE : self::IMAGE_SIDE;
        return ['url' => MediaLibrary::url($original['path']) . '?t=' . $original['mtime'], 'width' => $side, 'height' => $side, 'crop' => $thumb];
    }

    /**
     * Do the steps with the original and save the result as the image or as its
     * preview; the other one stays as it is.
     *
     * @param array{0: int, 1: int} $size  of the image source() has given
     * @param list<array>           $steps see MediaEditor; none: as after the upload
     * @return array see image()
     * @throws DomainException
     */
    public function edit(string $path, bool $thumb, array $size, array $steps): array
    {
        ['width' => $side, 'crop' => $crop] = $this->source($path, $thumb);
        $library = $this->library();
        $target  = $thumb ? self::thumbPath($path) : $path;
        (new MediaEditor($library))->saveOver($target, $size, $steps, $side, $side, 0, $crop, $path);
        $this->markEdited($target, $path);
        return $this->image($path);
    }

    /**
     * Give an image another name, all versions of it. The files under the old
     * name stay for the published page and for undo; going back to it is
     * possible, although it is taken.
     *
     * @param string $name with or without an ending; the file keeps its own
     * @return array see image()
     * @throws DomainException ERR_NAME, ERR_RESERVED, ERR_EXISTS
     */
    public function rename(string $path, string $name): array
    {
        $image = $this->library()->file($path) ?? throw new DomainException('ERR_GONE');
        $name  = trim((string) preg_replace('/\.(' . implode('|', self::TYPES) . ')$/i', '', trim($name)), ' .');
        if ($name === '') {
            throw new DomainException('ERR_NAME');
        }
        $stem = self::short(self::split(MediaLibrary::cleanName($name . '.' . $image['ext']))[0]);
        if (preg_match(self::RESERVED, $stem)) {
            throw new DomainException('ERR_RESERVED');
        }
        if ($stem === $image['stem']) {
            return $this->image($path);
        }

        // the image last: with it the new name is complete
        $parts = [];
        try {
            foreach ([MediaLibrary::ORIGINAL, self::THUMB, ''] as $version) {
                $file = $this->library()->absolute($this->folder . '/' . $image['stem'] . $version . '.' . $image['ext']);
                if ($file !== null) {
                    $parts[$stem . $version . '.' . $image['ext']] = self::copyFile($file);
                }
            }
            $now = time();
            array_map(static fn (string $part): bool => @touch($part, $now), $parts);
            $this->locked(function (array &$state) use ($image, $stem, $parts): void {
                $names = &$state['names'];
                $old   = $this->folder . '/' . strtolower($image['stem']);
                $new   = $this->folder . '/' . strtolower($stem);
                $names[$old] ??= bin2hex(random_bytes(8));   // the names of one image have the same mark
                if ($this->taken($stem) && ($new === $old || ($names[$new] ?? '') !== $names[$old])) {
                    throw new DomainException('ERR_EXISTS');
                }
                $names[$new] = $names[$old];
                foreach ($parts as $name => $part) {
                    $target = $this->library()->absolute($this->folder . '/' . $name);
                    if ($target === null) {
                        $this->library()->addFile($this->folder, $name, $part);
                    } elseif (hash_file('sha256', $target) !== hash_file('sha256', $part)) {
                        $this->library()->replaceFile($this->folder . '/' . $name, $part);
                        $this->markEdited($this->folder . '/' . $name, $this->folder . '/' . $stem . '.' . $image['ext']);
                    }
                }
            });
        } finally {
            self::remove($parts);
        }
        return $this->image($this->folder . '/' . $stem . '.' . $image['ext']);
    }

    // ── Cleaning up ─────────────────────────────────────────────────────────

    /**
     * Delete the images nothing uses, in the folders of all sections, deleted
     * ones too; into the media library's trash if it is on. Looks once a day and
     * takes only what was unused the last time already, at least a day ago:
     * until then someone may undo, or save a form that is still open.
     *
     * Used is what MediaUsage finds, earlier versions of a page included. If the
     * search fails, nothing is deleted.
     *
     * @param ?string $trashDir another trash (tests)
     * @return int number of deleted images
     */
    public static function clean(Database $db, ?string $mediaDir = null, ?string $state = null, ?string $trashDir = null): int
    {
        $files = new self(0, $mediaDir, $state);
        $now   = time();
        $due   = $files->locked(static function (array &$state) use ($now): bool {
            $due = $state['looked'] <= $now - self::DAY;
            $state['looked'] = $due ? $now : $state['looked'];
            return $due;
        });
        $library = $due ? MediaLibrary::forModule(self::FOLDER, self::OWNER, $mediaDir, 'admin') : null;
        if ($library === null) {
            return 0;
        }

        $images = $folders = $empty = [];            // images: folder/stem => its files
        foreach ($library->browse(self::FOLDER)['folders'] ?? [] as $folder) {
            if (!preg_match('/^sid_\d+$/', $folder['name'])) {
                continue;
            }
            $folders[] = $folder['path'];
            if ($folder['count'] === 0 && $folder['mtime'] < $now - self::DAY) {
                $empty[] = $folder['path'];
            }
            foreach ($library->browse($folder['path'])['files'] ?? [] as $file) {
                $images[$folder['path'] . '/' . strtolower(self::plain($file['stem']))][] = $file;
            }
        }
        $old = array_filter($images, static fn (array $set): bool => max(array_column($set, 'mtime')) < $now - self::DAY);
        try {
            $used = $old ? (new MediaUsage($db))->find(array_column(array_merge(...array_values($old)), 'path'), $folders) : [];
        } catch (DomainException) {
            return 0;
        }
        $unused = array_filter($old, static fn (array $set): bool => !array_intersect_key($used, array_flip(array_column($set, 'path'))));

        $since = $files->locked(static function (array &$state) use ($unused, $images, $now): array {
            // still unused: since then; used again: forgotten
            $state['unused'] = array_intersect_key($state['unused'], $unused) + array_fill_keys(array_keys($unused), $now);
            $state['names']  = array_intersect_key($state['names'], $images);
            return $state['unused'];
        });
        foreach ($empty as $folder) {
            try {
                $library->delete($folder);
            } catch (DomainException) {
                // holds something that is not listed
            }
        }
        $trash = MediaTrash::enabled() ? new MediaTrash($library, '', $trashDir) : null;
        $count = 0;
        foreach ($unused as $key => $set) {
            if ($since[$key] > $now - self::DAY) {
                continue;
            }
            try {
                foreach ($set as $file) {
                    $trash ? $trash->put($file['path']) : $library->delete($file['path']);
                }
                $count++;
            } catch (DomainException) {
                // stays until next time
            }
        }
        return $count;
    }

    // ── Internals ───────────────────────────────────────────────────────────

    private static function stateFile(): string
    {
        return WB_PATH . '/var/tiptap_editor/gallery.json';
    }

    /** @throws DomainException */
    private function library(): MediaLibrary
    {
        return $this->library ??= MediaLibrary::forModule($this->folder, self::OWNER, $this->mediaDir, 'admin')
            ?? throw new DomainException('ERR_WRITE');
    }

    /**
     * Do something no other request does at the same time, with what the class
     * remembers: names (which belong to one image), unused (since when), looked
     * (last time of clean()).
     */
    private function locked(callable $do): mixed
    {
        $dir = dirname($this->state);
        if (!is_dir($dir) && !@mkdir($dir, defined('OCTAL_DIR_MODE') ? OCTAL_DIR_MODE : 0755, true) && !is_dir($dir)) {
            throw new DomainException('ERR_WRITE');
        }
        $handle = @fopen($this->state, 'c+');
        if (!$handle) {
            throw new DomainException('ERR_WRITE');
        }
        try {
            flock($handle, LOCK_EX);
            $before = (string) stream_get_contents($handle);
            $state  = (array) json_decode($before, true) + ['names' => [], 'unused' => [], 'looked' => time()];
            $result = $do($state);
            $after  = (string) json_encode($state, JSON_UNESCAPED_SLASHES);
            if ($after !== $before) {
                ftruncate($handle, 0);
                rewind($handle);
                fwrite($handle, $after);
                fflush($handle);
            }
            return $result;
        } finally {
            fclose($handle);
        }
    }

    /** The first name nothing has in any version: foto, foto-1, … */
    private function free(string $stem, array &$state): string
    {
        $stem = self::short($stem);
        for ($i = 0; $this->taken($free = $stem . ($i ? '-' . $i : '')); $i++);
        unset($state['names'][$this->folder . '/' . strtolower($free)]);     // of an image that is gone
        return $free;
    }

    /** Whatever the ending: foto.svg and foto.avif would look like one image. */
    private function taken(string $stem): bool
    {
        foreach ($this->library()->browse($this->folder)['files'] ?? [] as $file) {
            if (strcasecmp(self::plain($file['stem']), $stem) === 0) {
                return true;
            }
        }
        return false;
    }

    private function canEdit(string $path): bool
    {
        $library  = $this->library();
        $original = $library->file(MediaLibrary::originalPath($path));
        // without a size (AVIF before PHP 8.2) the editor's steps cannot be checked
        return $original !== null && $library->file(self::thumbPath($path)) !== null
            && $library->dimensions($original) !== null && (new MediaEditor($library))->canEdit($original);
    }

    /** Newer than the original, also within the second it was saved: see image(). */
    private function markEdited(string $file, string $image): void
    {
        $since = $this->library()->file(MediaLibrary::originalPath($image))['mtime'] ?? 0;
        @touch((string) $this->library()->absolute($file), max(time(), $since + 1));
        clearstatcache();
    }

    /** AVIF, else WebP; '' = every image keeps its format. */
    private static function format(): string
    {
        $can = MediaEditor::formats();
        return PHP_VERSION_ID >= 80200 && in_array('avif', $can, true) ? 'avif' : (in_array('webp', $can, true) ? 'webp' : '');
    }

    /** What the file is, whatever its name says: gif, png, webp, … */
    private static function kind(string $file): string
    {
        return substr((string) (@getimagesize($file)['mime'] ?? ''), 6);
    }

    private static function thumbPath(string $path): string
    {
        [$stem, $ext] = self::split($path);
        return $stem . self::THUMB . '.' . $ext;
    }

    /** @return array{0: string, 1: string} without the ending, and the ending */
    private static function split(string $path): array
    {
        $ext = pathinfo($path, PATHINFO_EXTENSION);
        return [$ext === '' ? $path : substr($path, 0, -strlen($ext) - 1), $ext];
    }

    /** foto__original and foto_thmb become foto. */
    private static function plain(string $stem): string
    {
        while (($short = (string) preg_replace('/(?<=.)' . substr(self::RESERVED, 1), '', $stem)) !== $stem) {
            $stem = $short;
        }
        return $stem;
    }

    private static function short(string $stem): string
    {
        return rtrim(substr($stem, 0, self::NAME), '-. ');
    }

    /** @throws DomainException */
    private static function copyFile(string $file): string
    {
        $part = WB_PATH . '/temp/tiptap_gallery_' . getmypid() . '_' . bin2hex(random_bytes(8)) . '.part';
        if (!@copy($file, $part)) {
            throw new DomainException('ERR_WRITE');
        }
        return $part;
    }

    private static function remove(array $files): void
    {
        foreach ($files as $file) {
            if (is_file($file)) {
                @unlink($file);
            }
        }
    }
}
