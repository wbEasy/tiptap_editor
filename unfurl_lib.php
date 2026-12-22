<?php
/**
 * tiptap_editor/unfurl_lib.php
 * Fetching and reading a page for the link preview (see unfurl.php).
 *
 * The address comes from a user, so every request is guarded against SSRF:
 * http/https on port 80 or 443 only, the host is resolved here and every
 * address it has must be a public one, curl is pinned to the checked address
 * (no second DNS lookup, so no rebinding), and each redirect goes through the
 * same checks again. Time and size are limited.
 *
 * @package      tiptap_editor
 * @author       Christian M. Stefan  (https://www.wbEasy.de)
 * @copyright    2026 Christian M. Stefan
 * @license      GNU GPL2 (see LICENSE.md)
 * @link         https://github.com/wbEasy/tiptap_editor
 * @requirements WBCE 1.7.0, PHP 8.1, curl, dom, mbstring
 */
if (count(get_included_files()) === 1) { header('HTTP/1.0 404 Not Found'); exit('404'); }

if (!function_exists('tiptap_unfurl_fetch')) {

    /** Is this IP address a public one? IPv6 is allow-listed: global unicast only. */
    function tiptap_unfurl_public_ip(string $ip): bool
    {
        if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) {
            // ranges that are not on the public internet
            static $blocked = [
                '0.0.0.0/8', '10.0.0.0/8', '100.64.0.0/10', '127.0.0.0/8', '169.254.0.0/16',
                '172.16.0.0/12', '192.0.0.0/24', '192.0.2.0/24', '192.88.99.0/24', '192.168.0.0/16',
                '198.18.0.0/15', '198.51.100.0/24', '203.0.113.0/24', '224.0.0.0/4', '240.0.0.0/4',
            ];
            $long = ip2long($ip);
            foreach ($blocked as $range) {
                [$net, $bits] = explode('/', $range);
                $mask = -1 << (32 - (int) $bits);
                if (($long & $mask) === (ip2long($net) & $mask)) {
                    return false;
                }
            }
            return true;
        }
        if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV6)) {
            $bin = inet_pton($ip);
            // only 2000::/3 — loopback, link-local, unique-local, multicast,
            // IPv4-mapped and NAT64 addresses all lie outside of it
            if ($bin === false || (ord($bin[0]) & 0xE0) !== 0x20) {
                return false;
            }
            $hex = bin2hex($bin);
            // 2001:0000::/32 (Teredo) and 2002::/16 (6to4) carry an IPv4 address inside,
            // 2001:db8::/32 is documentation
            return !str_starts_with($hex, '20010000') && !str_starts_with($hex, '2002')
                && !str_starts_with($hex, '20010db8');
        }
        return false;
    }

    /**
     * Check an address and resolve its host.
     *
     * @param  array $opts only for tests: 'ports', 'allow_ips', 'resolve' (host => ips)
     * @return array{url:string,host:string,port:int,ip:string,literal:bool}|null
     */
    function tiptap_unfurl_check_url(string $url, array $opts = []): ?array
    {
        $url = trim($url);
        if ($url === '' || strlen($url) > 2000 || preg_match('/[\x00-\x20\x7f\\\\]/', $url)) {
            return null;
        }
        $p = parse_url($url);
        if (!is_array($p) || empty($p['host']) || isset($p['user']) || isset($p['pass'])) {
            return null;
        }
        $scheme = strtolower($p['scheme'] ?? '');
        if ($scheme !== 'http' && $scheme !== 'https') {
            return null;
        }
        $port = $p['port'] ?? ($scheme === 'https' ? 443 : 80);
        if (!in_array($port, $opts['ports'] ?? [80, 443], true)) {
            return null;
        }

        $host    = strtolower(trim($p['host'], '[]'));
        $literal = filter_var($host, FILTER_VALIDATE_IP) !== false;
        if ($literal) {
            $ips = [$host];
        } else {
            if (!preg_match('/^[\x21-\x7e]+$/', $host) && function_exists('idn_to_ascii')) {
                $ascii = idn_to_ascii($host, IDNA_DEFAULT, INTL_IDNA_VARIANT_UTS46);
                if ($ascii === false) {
                    return null;
                }
                $url  = str_replace($p['host'], $ascii, $url);
                $host = $ascii;
            }
            // a real host name: letters in the last label. This refuses the numeric
            // spellings of an address (2130706433, 0x7f.1, 127.1) and bare names.
            if (!preg_match('/^([a-z0-9_-]+\.)+([a-z]{2,}|xn--[a-z0-9-]+)\.?$/', $host)) {
                return null;
            }
            if (isset($opts['resolve'])) {
                $ips = $opts['resolve'][$host] ?? [];
            } else {
                $ips = gethostbynamel($host) ?: [];
                foreach (@dns_get_record($host, DNS_AAAA) ?: [] as $record) {
                    if (!empty($record['ipv6'])) {
                        $ips[] = $record['ipv6'];
                    }
                }
            }
        }
        if (!$ips) {
            return null;
        }
        // one internal address among public ones is enough to refuse the host
        foreach ($ips as $ip) {
            if (!tiptap_unfurl_public_ip($ip) && !in_array($ip, $opts['allow_ips'] ?? [], true)) {
                return null;
            }
        }
        return ['url' => $url, 'host' => $host, 'port' => (int) $port, 'ip' => $ips[0], 'literal' => $literal];
    }

    /** Resolve a Location header or a relative link against the page's address. */
    function tiptap_unfurl_absolute(string $base, string $ref): string
    {
        $ref = trim($ref);
        if ($ref === '' || preg_match('#^[a-z][a-z0-9+.-]*:#i', $ref)) {
            return $ref;
        }
        $p = parse_url($base);
        $origin = ($p['scheme'] ?? 'http') . '://' . ($p['host'] ?? '') . (isset($p['port']) ? ':' . $p['port'] : '');
        if (str_starts_with($ref, '//')) {
            return ($p['scheme'] ?? 'http') . ':' . $ref;
        }
        if (str_starts_with($ref, '/')) {
            return $origin . $ref;
        }
        $path = $p['path'] ?? '/';
        if (str_starts_with($ref, '?')) {
            return $origin . $path . $ref;
        }
        return $origin . substr($path, 0, (int) strrpos($path, '/') + 1) . $ref;
    }

    /**
     * GET an address with all guards.
     *
     * @param  int  $maxBytes size limit of the body
     * @param  bool $truncate true: keep the first $maxBytes; false: fail when larger
     * @param  array $opts    only for tests, see tiptap_unfurl_check_url()
     * @return array{url:string,type:string,body:string}|null
     */
    function tiptap_unfurl_fetch(string $url, int $maxBytes, bool $truncate = true, array $opts = []): ?array
    {
        if (!function_exists('curl_init')) {
            return null;
        }
        $deadline = microtime(true) + 8;

        for ($hop = 0; $hop <= 4; $hop++) {
            $target = tiptap_unfurl_check_url($url, $opts);
            $left   = (int) (($deadline - microtime(true)) * 1000);
            if ($target === null || $left < 200) {
                return null;
            }
            $body     = '';
            $tooLarge = false;
            $location = '';
            $type     = '';

            $ch = curl_init($target['url']);
            curl_setopt_array($ch, [
                CURLOPT_FOLLOWLOCATION    => false,
                CURLOPT_PROTOCOLS         => CURLPROTO_HTTP | CURLPROTO_HTTPS,
                CURLOPT_PROXY             => '',
                CURLOPT_NOPROXY           => '*',
                CURLOPT_CONNECTTIMEOUT_MS => min(3000, $left),
                CURLOPT_TIMEOUT_MS        => min(5000, $left),
                CURLOPT_SSL_VERIFYPEER    => true,
                CURLOPT_SSL_VERIFYHOST    => 2,
                CURLOPT_ENCODING          => '',   // the limit counts the unpacked bytes
                CURLOPT_USERAGENT         => 'Mozilla/5.0 (compatible; WBCE-LinkPreview/1.0)',
                CURLOPT_HTTPHEADER        => ['Accept: text/html,application/xhtml+xml,application/json,image/*;q=0.9,*/*;q=0.5'],
                CURLOPT_HEADERFUNCTION    => static function ($ch, string $line) use (&$location, &$type): int {
                    if (stripos($line, 'Location:') === 0) {
                        $location = trim(substr($line, 9));
                    } elseif (stripos($line, 'Content-Type:') === 0) {
                        $type = trim(substr($line, 13));
                    }
                    return strlen($line);
                },
                CURLOPT_WRITEFUNCTION     => static function ($ch, string $data) use (&$body, &$tooLarge, $maxBytes): int {
                    $body .= $data;
                    if (strlen($body) > $maxBytes) {
                        $tooLarge = true;
                        $body     = substr($body, 0, $maxBytes);
                        return 0;   // stops the transfer
                    }
                    return strlen($data);
                },
            ]);
            if (!$target['literal']) {
                $ip = str_contains($target['ip'], ':') ? '[' . $target['ip'] . ']' : $target['ip'];
                curl_setopt($ch, CURLOPT_RESOLVE, [$target['host'] . ':' . $target['port'] . ':' . $ip]);
            }
            $ok     = curl_exec($ch);
            $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
            $used   = (string) curl_getinfo($ch, CURLINFO_PRIMARY_IP);
            curl_close($ch);

            // second line of defence: what curl really connected to
            if ($used !== '' && !tiptap_unfurl_public_ip($used) && !in_array($used, $opts['allow_ips'] ?? [], true)) {
                return null;
            }
            if ($status >= 300 && $status < 400 && $location !== '') {
                $url = tiptap_unfurl_absolute($target['url'], $location);
                continue;
            }
            if (($ok === false && !$tooLarge) || ($tooLarge && !$truncate) || $status < 200 || $status >= 300) {
                return null;
            }
            return ['url' => $target['url'], 'type' => $type, 'body' => $body];
        }
        return null;
    }

    /** One line of plain text, cut to length, without characters that upset HTML attributes. */
    function tiptap_unfurl_text(string $text, int $length): string
    {
        $text = mb_scrub($text, 'UTF-8');
        $text = html_entity_decode($text, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        // WBCE's save scripts search tags with a pattern that ends at ">"
        $text = str_replace(['<', '>'], ['‹', '›'], $text);
        // the text ends up in page content: a foreign page must not be able to call a Droplet
        // ([[...]]) or a system placeholder there
        $text = (string) preg_replace(['/\[(?=\[)/', '/\](?=\])/', '/\{(?=SYSVAR:)/'], ['[ ', '] ', '{ '], $text);
        $text = trim((string) preg_replace('/[\s\p{Cc}]+/u', ' ', $text));
        return mb_strlen($text) > $length ? rtrim(mb_substr($text, 0, $length - 1)) . '…' : $text;
    }

    /** The YouTube video id of an address, or ''. */
    function tiptap_unfurl_youtube_id(string $url): string
    {
        $p    = parse_url(trim($url));
        $host = preg_replace('/^(www|m|music)\./', '', strtolower($p['host'] ?? ''));
        $path = $p['path'] ?? '';
        $id   = '';
        if ($host === 'youtu.be') {
            $id = explode('/', ltrim($path, '/'))[0];
        } elseif ($host === 'youtube.com' || $host === 'youtube-nocookie.com') {
            if ($path === '/watch') {
                parse_str($p['query'] ?? '', $query);
                $id = is_string($query['v'] ?? null) ? $query['v'] : '';
            } elseif (preg_match('#^/(?:shorts|embed|live)/([^/]+)#', $path, $m)) {
                $id = $m[1];
            }
        }
        return preg_match('/^[A-Za-z0-9_-]{11}$/', $id) ? $id : '';
    }

    /**
     * An address on X (Twitter): null for other hosts, else the account and post
     * number; both are '' when the address is not a single post.
     *
     * @return array{user:string,id:string}|null
     */
    function tiptap_unfurl_x_address(string $url): ?array
    {
        $p    = parse_url(trim($url));
        $host = preg_replace('/^(www|mobile)\./', '', strtolower($p['host'] ?? ''));
        if ($host !== 'x.com' && $host !== 'twitter.com') {
            return null;
        }
        return preg_match('#^/(\w{1,20}|i/web)/status(?:es)?/(\d{1,25})(?:/|$)#', $p['path'] ?? '', $m)
            ? ['user' => $m[1] === 'i/web' ? 'i' : $m[1], 'id' => $m[2]]
            : ['user' => '', 'id' => ''];
    }

    /**
     * Card data from X's oEmbed answer for a post: who wrote it and the text.
     * X hands out no pictures this way.
     */
    function tiptap_unfurl_x_post(array $data): ?array
    {
        $html = is_string($data['html'] ?? null) ? $data['html'] : '';
        $name = tiptap_unfurl_text(is_string($data['author_name'] ?? null) ? $data['author_name'] : '', 80);
        if ($name === '' || !preg_match('#<p\b[^>]*>(.*?)</p>#s', $html, $m)) {
            return null;
        }
        $handle = basename((string) parse_url(is_string($data['author_url'] ?? null) ? $data['author_url'] : '', PHP_URL_PATH));
        $author = preg_match('/^\w{1,20}$/', $handle) ? $name . ' (@' . $handle . ')' : $name;

        $text = strip_tags((string) preg_replace('#<br\s*/?>#i', ' ', $m[1]));
        // the short links X appends for attached pictures and cards say nothing
        $text = (string) preg_replace('#(?:\s*(?:pic\.twitter\.com/\w+|https://t\.co/\w+))+\s*$#', '', $text);

        return [
            'title'       => $author . ' on X',
            'description' => tiptap_unfurl_text($text, 300),
            'image'       => '',
            'site'        => 'X',
            'video'       => '',
            'x_author'    => $author,   // unfurl.php words the title in the user's language
        ];
    }

    /**
     * Title, description, image and site name of an HTML page (Open Graph,
     * Twitter card, <title>, meta description) and its oEmbed address.
     *
     * @return array{title:string,description:string,image:string,site:string,oembed:string}
     */
    function tiptap_unfurl_parse(string $html, string $contentType, string $url): array
    {
        $charset = '';
        if (preg_match('/charset=["\']?([\w-]+)/i', $contentType, $m)
            || preg_match('/<meta[^>]+charset=["\']?([\w-]+)/i', substr($html, 0, 4096), $m)) {
            $charset = strtoupper($m[1]);
        }
        if ($charset !== '' && $charset !== 'UTF-8') {
            try {
                $html = mb_convert_encoding($html, 'UTF-8', $charset);
            } catch (\ValueError $e) {
                // unknown name: read it as it is
            }
        }
        $meta = [];
        $title = $oembed = '';
        if (trim($html) !== '') {
            $dom      = new DOMDocument();
            $previous = libxml_use_internal_errors(true);
            $dom->loadHTML('<?xml encoding="UTF-8">' . mb_scrub($html, 'UTF-8'), LIBXML_NONET | LIBXML_NOWARNING | LIBXML_NOERROR);
            libxml_clear_errors();
            libxml_use_internal_errors($previous);

            foreach ($dom->getElementsByTagName('meta') as $el) {
                $key = strtolower($el->getAttribute('property') ?: $el->getAttribute('name'));
                if ($key !== '' && !isset($meta[$key])) {
                    $meta[$key] = $el->getAttribute('content');
                }
            }
            $node = $dom->getElementsByTagName('title')->item(0);
            $title = $node ? $node->textContent : '';
            foreach ($dom->getElementsByTagName('link') as $el) {
                if (strtolower($el->getAttribute('type')) === 'application/json+oembed') {
                    $oembed = tiptap_unfurl_absolute($url, $el->getAttribute('href'));
                    break;
                }
            }
        }
        $pick = static function (string ...$keys) use ($meta): string {
            foreach ($keys as $key) {
                if (trim($meta[$key] ?? '') !== '') {
                    return $meta[$key];
                }
            }
            return '';
        };
        $image = trim($pick('og:image:secure_url', 'og:image', 'og:image:url', 'twitter:image', 'twitter:image:src'));
        return [
            'title'       => tiptap_unfurl_text($pick('og:title', 'twitter:title') ?: $title, 200),
            'description' => tiptap_unfurl_text($pick('og:description', 'twitter:description', 'description'), 300),
            'image'       => $image === '' ? '' : tiptap_unfurl_absolute($url, html_entity_decode($image)),
            'site'        => tiptap_unfurl_text($pick('og:site_name'), 80),
            'oembed'      => $oembed,
        ];
    }

    /** The fields of an oEmbed answer we use, or [] when it cannot be read. */
    function tiptap_unfurl_oembed(string $url, array $opts = []): array
    {
        $response = tiptap_unfurl_fetch($url, 262144, false, $opts);
        $data     = $response ? json_decode($response['body'], true) : null;
        if (!is_array($data)) {
            return [];
        }
        $string = static fn(string $key): string => is_string($data[$key] ?? null) ? $data[$key] : '';
        return [
            'title'  => tiptap_unfurl_text($string('title'), 200),
            'author' => tiptap_unfurl_text($string('author_name'), 120),
            'site'   => tiptap_unfurl_text($string('provider_name'), 80),
            'image'  => $string('thumbnail_url'),
        ];
    }

    /**
     * Everything the editor needs about an address. 'image' is still the remote
     * address. Returns null when the page cannot be read.
     */
    function tiptap_unfurl_read(string $url, array $opts = []): ?array
    {
        $video = tiptap_unfurl_youtube_id($url);
        if ($video !== '') {
            $data = tiptap_unfurl_oembed(
                'https://www.youtube.com/oembed?format=json&url=' . rawurlencode('https://www.youtube.com/watch?v=' . $video),
                $opts
            );
            if (empty($data['title'])) {
                return null;
            }
            return [
                'title'       => $data['title'],
                'description' => $data['author'],
                'image'       => 'https://i.ytimg.com/vi/' . $video . '/hqdefault.jpg',
                'site'        => 'YouTube',
                'video'       => $video,
            ];
        }

        // X shows a fetching server only an empty page; its oEmbed service knows posts
        $x = tiptap_unfurl_x_address($url);
        if ($x !== null) {
            if ($x['id'] === '') {
                return null;   // a profile or search page: better a plain link than an empty card
            }
            $response = tiptap_unfurl_fetch(
                'https://publish.x.com/oembed?omit_script=1&dnt=true&url=' . rawurlencode('https://x.com/' . $x['user'] . '/status/' . $x['id']),
                262144, false, $opts
            );
            $data = $response ? json_decode($response['body'], true) : null;
            return is_array($data) ? tiptap_unfurl_x_post($data) : null;
        }

        $response = tiptap_unfurl_fetch($url, 1048576, true, $opts);
        if ($response === null || ($response['type'] !== '' && !preg_match('#(text/html|application/xhtml)#i', $response['type']))) {
            return null;
        }
        $data = tiptap_unfurl_parse($response['body'], $response['type'], $response['url']);
        if ($data['oembed'] !== '' && ($data['title'] === '' || $data['image'] === '')) {
            $extra = tiptap_unfurl_oembed($data['oembed'], $opts);
            $data['title'] = $data['title'] ?: ($extra['title'] ?? '');
            $data['image'] = $data['image'] ?: ($extra['image'] ?? '');
            $data['site']  = $data['site'] ?: ($extra['site'] ?? '');
        }
        if ($data['title'] === '') {
            return null;
        }
        unset($data['oembed']);
        return $data + ['video' => ''];
    }

    /**
     * Download the preview image and keep a copy in $dir (WebP where possible,
     * at most 1200 px). The same source address gives the same file.
     *
     * @return array{file:string,width:int,height:int}|null
     */
    function tiptap_unfurl_store_image(string $url, string $dir, string $simpleImage, array $opts = []): ?array
    {
        $response = tiptap_unfurl_fetch($url, 5242880, false, $opts);
        if ($response === null) {
            return null;
        }
        $size  = @getimagesizefromstring($response['body']);
        $types = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/gif' => 'gif', 'image/webp' => 'webp'];
        // SVG is left out on purpose: it can carry scripts and comes from a stranger here
        if (!$size || !isset($types[$size['mime']]) || $size[0] * $size[1] > 25000000) {
            return null;
        }
        if (!is_dir($dir) && !@mkdir($dir, 0755, true) && !is_dir($dir)) {
            return null;
        }
        $name = substr(hash('sha256', $url), 0, 24);
        $file = '';
        if (function_exists('imagewebp') && is_file($simpleImage)) {
            require_once $simpleImage;
            try {
                $image = new \claviska\SimpleImage();
                $image->fromString($response['body']);
                if ($image->getWidth() > 1200 || $image->getHeight() > 1200) {
                    $image->bestFit(1200, 1200);
                }
                $image->toFile($dir . '/' . $name . '.webp', 'image/webp', 82);
                $written = @getimagesize($dir . '/' . $name . '.webp');
                if ($written) {
                    $file = $name . '.webp';
                    $size = $written;
                }
            } catch (\Throwable $e) {
                // keep the original below
            }
        }
        if ($file === '') {
            $file = $name . '.' . $types[$size['mime']];
            if (file_put_contents($dir . '/' . $file, $response['body']) === false) {
                return null;
            }
        }
        if (function_exists('change_mode')) {
            change_mode($dir . '/' . $file);
        }
        return ['file' => $file, 'width' => $size[0], 'height' => $size[1]];
    }
}
