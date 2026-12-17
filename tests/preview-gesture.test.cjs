const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const src = readFileSync('table-scene.js', 'utf8');
const extract = (from, to) => src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from)));
const fixture = new Function('document', 'host', `
  const width=400, height=200, mounted=true, state={preview:true};
  let previewDrag, previewYaw=0, previewPitch=.61;
  function previewCamera(){}
  ${extract('function localPoint(', '// A control remains')}
  ${extract('function turnPreview(', 'function resize()')}
  return e => { turnPreview(e); return [previewYaw, previewPitch]; };
`);

for (const rotated of [false, true]) {
  test('preview release includes final coordinates and cancel ignores them, rotated=' + rotated, () => {
    const send = fixture({documentElement:{classList:{contains:()=>rotated}}}, {
      setPointerCapture(){},
      getBoundingClientRect:()=>({left:20, top:30, width:rotated?200:400, height:rotated?400:200})
    });
    let prevented = 0;
    const at = (type, x, y) => send({type, isPrimary:true, button:0, pointerId:7, cancelable:true, preventDefault(){prevented++;},
      clientX:20+(rotated?200-y:x), clientY:30+(rotated?x:y)});
    at('pointerdown',200,100);
    assert.equal(prevented,1);
    at('pointermove',210,106);
    const end=at('pointerup',240,130);
    assert.deepEqual(end,[-Math.PI/10, .76]);
    assert.deepEqual(at('pointermove',300,160),end);
    for (const event of ['pointercancel','lostpointercapture']) {
      at('pointerdown',200,100);
      assert.deepEqual(at(event,0,0),end);
      assert.deepEqual(at('pointerup',100,50),end);
    }
  });
}
