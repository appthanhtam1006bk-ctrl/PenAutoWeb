// designer.icons — emojisToSvg: 20 icon mode/palette mới + click modes đồng bộ SVG.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { emojisToSvg, EMOJI_SVG } from '../src/ui/designer.icons.js';

const ADDED = ['👆', '⚖', '⛓', '⛶', '💥', '📜', '📞', '🔂', '🔤', '🔵', '🕒', '🖱', '🖼', '😴', '🟣', '❄', '📑', '🔠', '🔽', '🖨'];

describe('designer.icons · emojisToSvg', () => {
  it('20 icon mới đều map → SVG', () => {
    for (const e of ADDED) {
      assert.ok(EMOJI_SVG[e], `${e} phải có trong EMOJI_SVG`);
      assert.ok(emojisToSvg(e).startsWith('<svg'), `${e} → ${emojisToSvg(e).slice(0, 24)}`);
    }
  });

  it('click modes 👆🎯🎬 đều thành SVG (đồng bộ style)', () => {
    for (const e of ['👆', '🎯', '🎬']) assert.ok(emojisToSvg(e).startsWith('<svg'), e);
  });

  it('emoji ngoài map giữ nguyên (không crash)', () => {
    assert.equal(emojisToSvg('🦄'), '🦄');
  });

  it('text thường không đổi', () => {
    assert.equal(emojisToSvg('Click thông thường'), 'Click thông thường');
  });

  it('chuỗi trộn: emoji→svg, text giữ', () => {
    const out = emojisToSvg('👆 Cơ bản');
    assert.ok(out.startsWith('<svg'));
    assert.ok(out.includes('Cơ bản'));
  });
});
