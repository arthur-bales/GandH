import Phaser from 'phaser';
import type { Grade } from '../config/visuals';
import type { LightMap } from './LightMap';

const HEAD = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 outTexCoord;
uniform sampler2D uMainSampler;
const vec3 LUMA = vec3(0.299, 0.587, 0.114);
`;

/** Bright pixels that a light shines on, at a quarter of the size. */
const BRIGHT = `${HEAD}
uniform sampler2D uLight;
uniform vec3 uAmbient;
uniform float uThreshold;
void main() {
  vec3 c = texture2D(uMainSampler, outTexCoord).rgb;
  float lit = dot(texture2D(uLight, outTexCoord).rgb - uAmbient, LUMA);
  float k = smoothstep(uThreshold, 1.0, max(c.r, max(c.g, c.b))) * smoothstep(0.03, 0.28, lit);
  gl_FragColor = vec4(c * k, 1.0);
}`;

const BLUR = `${HEAD}
uniform vec2 uStep;
void main() {
  vec3 c = texture2D(uMainSampler, outTexCoord).rgb * 0.227;
  c += (texture2D(uMainSampler, outTexCoord + uStep * 1.385).rgb + texture2D(uMainSampler, outTexCoord - uStep * 1.385).rgb) * 0.316;
  c += (texture2D(uMainSampler, outTexCoord + uStep * 3.231).rgb + texture2D(uMainSampler, outTexCoord - uStep * 3.231).rgb) * 0.0703;
  gl_FragColor = vec4(c, 1.0);
}`;

/** Each pixel is read where it is: the picture stays as sharp as before. */
const FINAL = `${HEAD}
uniform sampler2D uLight;
uniform sampler2D uBloom;
uniform vec2 uPixel;
uniform vec2 uLightPixel;
uniform vec3 uShadows;
uniform vec3 uHighlights;
uniform vec4 uGrade;  // contrast, saturation, vignette, bloom
uniform float uRelief;

float scene(vec2 d) { return dot(texture2D(uMainSampler, outTexCoord + d).rgb, LUMA); }
float light(vec2 d) { return dot(texture2D(uLight, outTexCoord + d).rgb, LUMA); }

void main() {
  vec4 src = texture2D(uMainSampler, outTexCoord);
  vec3 c = src.rgb;

  // relief: the painted volumes catch the light on the side of the lamp
  float l0 = light(vec2(0.0));
  float h0 = dot(c, LUMA);
  vec2 l = vec2(light(vec2(uLightPixel.x, 0.0)), light(vec2(0.0, uLightPixel.y))) - l0;
  vec2 h = vec2(scene(vec2(uPixel.x, 0.0)), scene(vec2(0.0, uPixel.y))) - h0;
  c *= 1.0 + clamp(-dot(l, h) * uRelief * 32.0, -0.22, 0.3);

  vec3 b = texture2D(uBloom, outTexCoord).rgb * uGrade.w;
  c = 1.0 - (1.0 - c) * (1.0 - min(b, 1.0));

  float y = dot(c, LUMA);
  c = mix(vec3(y), c, uGrade.y);
  c = (c - 0.42) * uGrade.x + 0.42;
  c += uShadows * (1.0 - y) * (1.0 - y);
  c *= mix(vec3(1.0), uHighlights, y);

  vec2 p = outTexCoord - 0.5;
  c *= 1.0 - uGrade.z * smoothstep(0.18, 0.62, dot(p, p) * 1.25);

  // half a level of noise: no bands in the soft gradients
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), src.a);
}`;

/**
 * Final pass of a level's camera: controlled bloom, relief near the lights, colour
 * grading and a light vignette. The HUD has its own camera and is never touched.
 * Cost: one full-screen pass, plus three on a sixteenth of the pixels.
 */
export class GradePipeline extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  static readonly KEY = 'LevelGrade';
  map?: LightMap;
  grade?: Grade;

  constructor(game: Phaser.Game) {
    super({
      game,
      name: GradePipeline.KEY,
      renderTarget: [{ scale: 1 }, { scale: 0.25 }, { scale: 0.25 }],
      shaders: [
        { name: 'bright', fragShader: BRIGHT },
        { name: 'blur', fragShader: BLUR },
        { name: 'final', fragShader: FINAL },
      ],
    } as unknown as Phaser.Types.Renderer.WebGL.WebGLPipelineConfig);
  }

  static attach(scene: Phaser.Scene, map: LightMap, grade: Grade): GradePipeline {
    const renderer = scene.sys.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
    const cam = scene.cameras.main;
    renderer.pipelines.addPostPipeline(GradePipeline.KEY, GradePipeline);
    cam.setPostPipeline(GradePipeline.KEY);
    const p = cam.getPostPipeline(GradePipeline.KEY);
    const pipe = (Array.isArray(p) ? p[0] : p) as GradePipeline;
    pipe.map = map;
    pipe.grade = grade;
    return pipe;
  }

  /** Takes it off its camera and frees its textures (Phaser keeps them when a scene ends). */
  detach(): void {
    const cam = this.gameObject as unknown as Phaser.Cameras.Scene2D.Camera | undefined;
    const list = cam?.postPipelines as Phaser.Renderer.WebGL.Pipelines.PostFXPipeline[] | undefined;
    const i = list?.indexOf(this) ?? -1;
    if (list && i >= 0) list.splice(i, 1);
    if (cam && list) cam.hasPostPipeline = list.length > 0;
    this.destroy();
  }

  onDraw(target: Phaser.Renderer.WebGL.RenderTarget): void {
    const { map, grade: g } = this;
    const mapTexture = map?.texture.renderTarget?.texture?.webGLTexture;
    if (!map || !g || !mapTexture) {
      this.bindAndDraw(target);
      return;
    }
    const gl = this.gl;
    const [bright, blur, final] = this.shaders;
    const small1 = this.renderTargets[1];
    const small2 = this.renderTargets[2];
    const bindAt = (unit: number, tex: WebGLTexture) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.activeTexture(gl.TEXTURE0);
    };

    bindAt(1, mapTexture);
    this.set1i('uLight', 1, bright);
    this.set3f('uAmbient', map.ambient.r / 2, map.ambient.g / 2, map.ambient.b / 2, bright);
    this.set1f('uThreshold', g.bloomThreshold, bright);
    this.bindAndDraw(target, small1, true, false, bright);
    this.set2f('uStep', 1.4 / small1.width, 0, blur);
    this.bindAndDraw(small1, small2, true, false, blur);
    this.set2f('uStep', 0, 1.4 / small1.height, blur);
    this.bindAndDraw(small2, small1, true, false, blur);

    bindAt(1, mapTexture);
    bindAt(2, small1.texture!.webGLTexture!);
    this.set1i('uLight', 1, final);
    this.set1i('uBloom', 2, final);
    this.set2f('uPixel', 1 / target.width, 1 / target.height, final);
    this.set2f('uLightPixel', 2 / map.texture.width, 2 / map.texture.height, final);
    this.set3f('uShadows', g.shadows[0], g.shadows[1], g.shadows[2], final);
    this.set3f('uHighlights', g.highlights[0], g.highlights[1], g.highlights[2], final);
    this.set4f('uGrade', g.contrast, g.saturation, g.vignette, g.bloom, final);
    this.set1f('uRelief', g.relief, final);
    this.bindAndDraw(target, undefined, true, true, final);
  }
}
