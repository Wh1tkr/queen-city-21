"""Measure actual GPU vertex displacements, including wrap boundaries."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

# Collect the production onBeforeCompile output with a bare vertex shader.
# Transform feedback observes the coordinates before camera projection.
CHECK = r"""source => {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) throw Error("WebGL2 unavailable");
  const THREE={PointsMaterial:class {}, Points:class {
    constructor(g,m){this.material=m}
  }};
  let cloud;
  const drift = new Function('THREE','keep','scenery','roomTime',source+';return drift')(
    THREE, x=>x, {add:c=>cloud=c}, {value:0});
  const results={};
  for(const kind of ['snow','bubble','spark','firefly']){
    drift({},kind,0,1);
    const shader={uniforms:{},fragmentShader:'',vertexShader:`
      out vec2 samplePoint;
      void main(){
        float i=float(gl_VertexID);
        vec3 position=vec3(sin(i)*20.,mod(i,13.)-5.,cos(i)*20.);
        vec3 transformed=position;
        #include <begin_vertex>
        samplePoint=vec2(transformed.y,lightness);
        gl_Position=vec4(transformed,1.);
      }`};
    cloud.material.onBeforeCompile(shader);
    const program=gl.createProgram();
    function attach(type,text){
      const obj=gl.createShader(type);
      gl.shaderSource(obj,'#version 300 es\nprecision highp float;\n'+text);
      gl.compileShader(obj);
      if(!gl.getShaderParameter(obj,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(obj));
      gl.attachShader(program,obj);
    }
    attach(gl.VERTEX_SHADER,shader.vertexShader.replace('varying float','out float').replace('#include <begin_vertex>',''));
    attach(gl.FRAGMENT_SHADER,'out vec4 c; void main(){c=vec4(1.);}');
    gl.transformFeedbackVaryings(program,['samplePoint'],gl.INTERLEAVED_ATTRIBS);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const buf=gl.createBuffer(),target=gl.TRANSFORM_FEEDBACK_BUFFER;
    gl.bindBufferBase(target,0,buf);
    gl.bufferData(target,256*8,gl.STREAM_READ);
    gl.enable(gl.RASTERIZER_DISCARD);
    const read=t=>{
      gl.uniform1f(gl.getUniformLocation(program,'roomTime'),t);
      gl.beginTransformFeedback(gl.POINTS);
      gl.drawArrays(gl.POINTS,0,256);
      gl.endTransformFeedback();
      const points=new Float32Array(512);
      gl.getBufferSubData(target,0,points);
      if(gl.getError()!==gl.NO_ERROR)throw Error('GPU readback failed');
      return points;
    };
    let up=0,down=0,wrap=0;
    for(const t of [0,.5,2,5,11,23,77,600]){
      const a=read(t),b=read(t+.1);
      for(let i=0;i<a.length;i+=2){
        const dy=b[i]-a[i];
        if(Math.abs(dy)>1){
          if(Math.max(a[i+1],b[i+1])>.23)throw Error(kind+' visible wrap');
          wrap++;
        }else if(dy>0)up++;
        else if(dy<0)down++;
      }
    }
    results[kind]={up,down,wrap};
    gl.deleteBuffer(buf);gl.deleteProgram(program);
  }
  return results;
}"""


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--executable')
    parser.add_argument('--source', type=Path, default=Path(__file__).resolve().parents[1] / 'table-scene.js')
    args = parser.parse_args()
    source = args.source.read_text()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.executable, args=[
            '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'])
        results = browser.new_page().evaluate(CHECK, source[source.index('  function drift('):source.index('  function swimmingSchool(')])
        browser.close()
    print(results)
    for kind, row in results.items():
        if kind == 'firefly':
            assert min(row['up'], row['down']) > 500 and row['wrap'] == 0
        else:
            assert row['wrap'] > 0 and row['up'] + row['down'] + row['wrap'] == 2048
            assert row['up' if kind == 'snow' else 'down'] == 0, kind


if __name__ == '__main__':
    main()
