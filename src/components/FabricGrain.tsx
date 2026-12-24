"use client";

import { useEffect, useRef } from "react";

const VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
/** A twill weave lit from the pointer, drifting as if the cloth were hanging. */
const FRAGMENT = `precision mediump float;uniform vec2 r,m;uniform float t;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float drape(vec2 p){return n(p*vec2(3.2,.9)+vec2(t*.05,t*.02))*.7+n(p*vec2(7.,1.6)-vec2(t*.03,0.))*.3;}
void main(){vec2 u=gl_FragCoord.xy/r.y;vec2 e=vec2(.004,0.);float d=drape(u);
vec3 nrm=normalize(vec3((d-drape(u+e.xy))*26.,(d-drape(u+e.yx))*14.,1.));
vec2 q=gl_FragCoord.xy+d*14.;
float w=.5+.5*sin((q.x+q.y)*1.15);w*=.75+.25*h(floor(q*.5));
vec3 l=normalize(vec3(m*vec2(r.x/r.y,1.)-u,.55));
float k=pow(max(dot(nrm,l),0.),2.2);
float a=k*(.10+.13*w);gl_FragColor=vec4(vec3(.86,.76,.58)*a,a);}`;

/** High tier only: the caller must check `capabilities.enableWebGL` before mounting. */
export default function FabricGrain({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.parentElement;
    const gl = canvas?.getContext("webgl", { alpha: true, antialias: false, powerPreference: "low-power" });
    if (!canvas || !host || !gl) return;

    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const [r, m, t] = [uniform("r"), uniform("m"), uniform("t")];

    const target = { x: 0.7, y: 0.7 };
    const light = { ...target };
    const onMove = (e: PointerEvent) => {
      const box = host.getBoundingClientRect();
      target.x = (e.clientX - box.left) / box.width;
      target.y = 1 - (e.clientY - box.top) / box.height;
    };
    const resize = new ResizeObserver(() => {
      canvas.width = Math.min(1280, host.clientWidth);
      canvas.height = Math.round((canvas.width * host.clientHeight) / host.clientWidth);
      gl.viewport(0, 0, canvas.width, canvas.height);
    });

    let frame = 0;
    let last = 0;
    let visible = false;
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (now - last < 33) return; // 30fps is plenty for a slow drift
      last = now;
      light.x += (target.x - light.x) * 0.08;
      light.y += (target.y - light.y) * 0.08;
      gl.uniform2f(r, canvas.width, canvas.height);
      gl.uniform2f(m, light.x, light.y);
      gl.uniform1f(t, now / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      if (visible && !document.hidden) frame = requestAnimationFrame(draw);
    };
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });

    resize.observe(host);
    seen.observe(host);
    host.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("visibilitychange", sync);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      seen.disconnect();
      host.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className={className} />;
}
