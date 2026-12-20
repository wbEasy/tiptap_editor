<?php
/**
 * Directory guard: sends visitors away from the language folder.
 *
 * @package      tiptap_editor
 * @author       Christian M. Stefan  (https://www.wbEasy.de)
 * @copyright    2026 Christian M. Stefan
 * @license      GNU GPL2 (see LICENSE.md)
 */
// no directory access
header("Location: ../index.php", true, 301);
