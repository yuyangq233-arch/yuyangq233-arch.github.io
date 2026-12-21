// GIF 扩展块及压缩像素都可能包含 0x2c，只有图像描述符才算一帧。
function isAnimatedGif(bytes) {
    if (bytes.length < 14 || !/^GIF8[79]a$/.test(String.fromCharCode(...bytes.subarray(0, 6)))) {
        return false;
    }
    const paletteSize = packed => (packed & 128) ? 3 * (2 << (packed & 7)) : 0;
    let offset = 13 + paletteSize(bytes[10]);
    let frames = 0;
    while (offset < bytes.length) {
        const block = bytes[offset++];
        if (block === 0x3b) return frames >= 2;
        if (block === 0x21) {
            offset++; // 扩展标签
        } else if (block === 0x2c) {
            if (offset + 9 > bytes.length) return false;
            offset += 9 + paletteSize(bytes[offset + 8]);
            offset++; // LZW 最小码长
            if (!bytes[offset]) return false;
            frames++;
        } else {
            return false;
        }
        // 每个数据子块以一个长度字节开始，长度为零表示结束。
        while (bytes[offset]) offset += bytes[offset] + 1;
        offset++;
    }
    return false;
}

if (typeof module !== 'undefined') module.exports = isAnimatedGif;
