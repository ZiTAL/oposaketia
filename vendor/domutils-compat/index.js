// domutils 4 fixes several denial-of-service advisories but dropped the
// domhandler helpers that cheerio 1.2 and its dependencies import from it.
// Remove this package once cheerio depends on a patched domutils itself.
export * from 'domutils-patched';
export { isTag, isCDATA, isText, isComment, isDocument, hasChildren } from 'domhandler';
