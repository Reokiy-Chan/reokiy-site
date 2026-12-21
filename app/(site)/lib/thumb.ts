/** 480 px copy of a gallery photo (tools/gen-thumbs.mjs writes them next to the originals); any other url comes back untouched. */
export const thumb = (src: string) => src.replace(/^(\/images\/family\/[a-z]+\/\d+)\.webp$/, '$1-480.webp')
